import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const code = readFileSync(fileURLToPath(new URL("../lib/client.js", import.meta.url)), "utf8");
const ROW_NS = "speech-to-text-local-voice";
const KEYS = ["OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "XAI_API_KEY", "GROQ_API_KEY", "MISTRAL_API_KEY"];

// The DOM must exist before React DOM initializes, or its event system never attaches listeners.
const dom = new JSDOM("<!doctype html><html><body><div id=\"root\"></div></body></html>", { url: "http://127.0.0.1/", pretendToBeVisual: true });
const window = dom.window;
const document = dom.window.document;
globalThis.window = window;
globalThis.document = document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });

const ReactModule = await import("react");
const React = ReactModule.default;
const { act } = ReactModule;
const { createRoot } = await import("react-dom/client");

after(() => {
	dom.window.close();
});

/** Load the browser bundle with a fake module loader. */
function loadBundle() {
	let registration;
	const hostWindow = { __ModuleLoader__: { load(value) { registration = value; } } };
	new Function("window", code)(hostWindow);
	assert.equal(registration.id, "dsh-local-voice");
	return registration.factory((specifier) => {
		if (specifier === "react") return React;
		throw new Error(`unexpected require: ${specifier}`);
	});
}

function makeHarness(overrides = {}) {
	const calls = { set: [], unset: [], mutate: [], describe: 0, describeKeys: 0, openBundle: [] };
	const state = {
		revision: 7,
		speechRevision: 3,
		models: ["parakeet-v3", "whisper-small"],
		cloudProviders: {
			openai: { enabled: true, defaultModel: "gpt-transcribe" },
			google: { enabled: true, defaultModel: "gemini-transcribe-1" },
			xai: { enabled: true, defaultModel: "grok-voice-transcribe-2.0" },
			groq: { enabled: true, defaultModel: "whisper-large-v3-turbo" },
			mistral: { enabled: true, defaultModel: "voxtral-mini-transcribe-3" }
		},
		keys: { OPENAI_API_KEY: { configured: true, source: "file", masked: "sk-…abcd", writable: true } },
		speech: { defaultProvider: "cloud-openai", language: "fr" },
		mutateError: undefined,
		setError: undefined,
		namespaceMissing: false,
		...overrides
	};
	const listeners = new Map();
	const slots = new Map();
	const disposers = [];
	const navigation = { openBundle: (name) => calls.openBundle.push(name) };
	const ctx = {
		effect(fn) { const dispose = fn(); if (typeof dispose === "function") disposers.push(dispose); return () => {}; },
		get(name) { return name === "pluginNavigation" ? navigation : undefined; },
		inject(names, callback) {
			if (names.every((name) => name === "pluginNavigation")) callback(ctx);
			return () => {};
		},
		locale: { register(ns, dicts) { state.dicts = dicts; return () => {}; } },
		slots: {
			inject(name, callback) { callback(); return () => {}; },
			register(options, Component) {
				const key = options.key ?? options.id;
				slots.set(`${options.name}:${key}`, { options, Component });
				return () => slots.delete(`${options.name}:${key}`);
			}
		},
		remote: {
			$on(event, handler) { listeners.set(event, handler); return () => listeners.delete(event); },
			settings: {
				async describe() {
					calls.describe++;
					const namespaces = [];
					if (!state.namespaceMissing) namespaces.push({ ns: ROW_NS, revision: state.revision, value: { models: state.models, cloudProviders: state.cloudProviders } });
					namespaces.push({ ns: "speech-to-text", revision: state.speechRevision, value: state.speech });
					return { ok: true, value: { writable: true, hasDocument: true, namespaces } };
				},
				async mutate(ns, ops, revision) {
					calls.mutate.push({ ns, ops, revision });
					if (state.mutateError !== undefined) {
						const error = state.mutateError;
						state.mutateError = undefined;
						return { ok: false, error };
					}
					for (const op of ops) {
						if (op.path[0] === "models") state.models = op.value;
						else if (op.path[0] === "cloudProviders") state.cloudProviders[op.path[1]][op.path[2]] = op.value;
					}
					state.revision++;
					return { ok: true, value: { ns, revision: state.revision, value: { models: [...state.models], cloudProviders: structuredClone(state.cloudProviders) } } };
				}
			},
			credentials: {
				async describe(refs) {
					calls.describeKeys++;
					assert.deepEqual(refs, KEYS);
					return { ok: true, value: { ...(state.envKeys ?? {}), ...state.keys } };
				},
				async set(ref, value) {
					calls.set.push({ ref, value });
					if (state.setError !== undefined) {
						const error = state.setError;
						state.setError = undefined;
						return { ok: false, error };
					}
					state.keys[ref] = { configured: true, source: "file", masked: "sk-…new1", writable: true };
					return { ok: true, value: undefined };
				},
				async unset(ref) {
					calls.unset.push(ref);
					delete state.keys[ref];
					return { ok: true, value: undefined };
				}
			}
		}
	};
	const bundle = loadBundle();
	bundle.apply(ctx);
	return { ctx, bundle, calls, state, slots, listeners, dispose() { for (const dispose of disposers) dispose(); } };
}

function translator(harness) {
	const dicts = harness.state.dicts;
	return (key, vars) => {
		let text = dicts.en[key] ?? key;
		for (const [name, value] of Object.entries(vars ?? {})) text = text.split(`{${name}}`).join(String(value));
		return text;
	};
}

function propsFor(entry, harness, extra = {}) {
	const injected = entry.options.inject ? entry.options.inject() : {};
	const props = { ...injected, ...extra };
	for (const [name, value] of Object.entries(injected.hooks ?? {})) {
		props[`use${name[0].toUpperCase()}${name.slice(1)}`] = (selector) => selector(value.get ? value.get() : value);
	}
	return props;
}

const flush = async () => {
	await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};

async function render(Component, props) {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const root = createRoot(container);
	await act(async () => { root.render(React.createElement(Component, props)); });
	await flush();
	await flush();
	return { container, root };
}

function click(element) {
	element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function setInput(input, value) {
	const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
	setter.call(input, value);
	input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function setSelect(select, value) {
	const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
	setter.call(select, value);
	select.dispatchEvent(new window.Event("change", { bubbles: true }));
}

test("settings page loads, shows status, and saves keys, models, and service switches", async () => {
	const harness = makeHarness();
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	assert.ok(entry, "settings page registered");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		assert.equal(harness.calls.describe, 1);
		assert.equal(harness.calls.describeKeys, 1);
		const text = container.textContent;
		assert.match(text, /Cloud providers/);
		assert.match(text, /Local models/);
		assert.match(text, /2 local models offered · 5 cloud services offered/);
		assert.match(text, /Active voice provider: OpenAI/);
		assert.equal(container.querySelectorAll(".dsh-lv-card[data-cloud]").length, 5);
		assert.equal(container.querySelectorAll(".dsh-lv-model input[type=checkbox]").length, 14);

		// The configured OpenAI key is shown masked with its source; other services show an input.
		const openai = container.querySelector('[data-cloud="openai"]');
		assert.match(openai.textContent, /Configured/);
		assert.match(openai.textContent, /sk-…abcd/);
		assert.match(openai.textContent, /Saved in DSH/);
		assert.equal(openai.querySelector('input[type="password"]'), null);
		const google = container.querySelector('[data-cloud="google"]');
		assert.match(google.textContent, /Not configured/);
		assert.ok(google.querySelector('input[type="password"]'));

		// "Open voice input settings" navigates to the official bundle.
		const settingsButton = [...container.querySelectorAll("button")].find((button) => button.textContent === "Open Voice input settings");
		await act(async () => { click(settingsButton); });
		assert.deepEqual(harness.calls.openBundle, ["@deepseek-ai/dsh-experimental-voice-input-bundle"]);

		// Replace the OpenAI key.
		const replace = [...openai.querySelectorAll("button")].find((button) => button.textContent === "Replace");
		await act(async () => { click(replace); });
		const input = openai.querySelector('input[type="password"]');
		assert.ok(input, "replace reveals the password field");
		await act(async () => { setInput(input, "  sk-new-secret  "); });
		await act(async () => { openai.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
		await flush();
		assert.deepEqual(harness.calls.set, [{ ref: "OPENAI_API_KEY", value: "sk-new-secret" }]);
		assert.match(container.textContent, /OpenAI API key saved/);
		assert.equal(openai.querySelector('input[type="password"]'), null);

		// Change the model.
		const select = openai.querySelector("select");
		await act(async () => { setSelect(select, "gpt-4o-mini-transcribe"); });
		await flush();
		assert.deepEqual(harness.calls.mutate.at(-1).ops, [{ op: "set", path: ["cloudProviders", "openai", "defaultModel"], value: "gpt-4o-mini-transcribe" }]);
		assert.equal(harness.calls.mutate.at(-1).revision, 7);

		// Turn OpenAI off through the switch.
		const toggle = openai.querySelector('[role="switch"]');
		assert.equal(toggle.getAttribute("aria-checked"), "true");
		await act(async () => { click(toggle); });
		await flush();
		assert.deepEqual(harness.calls.mutate.at(-1).ops, [{ op: "set", path: ["cloudProviders", "openai", "enabled"], value: false }]);
		assert.equal(openai.querySelector('[role="switch"]').getAttribute("aria-checked"), "false");
		assert.match(container.textContent, /4 cloud services offered/);

		// Enable a local model (Whisper Tiny is the first unchecked entry).
		const whisperTiny = [...container.querySelectorAll(".dsh-lv-model")].find((row) => row.textContent.includes("Whisper Tiny"));
		const checkbox = whisperTiny.querySelector("input[type=checkbox]");
		assert.equal(checkbox.checked, false);
		await act(async () => { click(checkbox); });
		await flush();
		assert.deepEqual(harness.calls.mutate.at(-1).ops, [{ op: "set", path: ["models"], value: ["parakeet-v3", "whisper-small", "whisper-tiny"] }]);
		assert.equal(whisperTiny.querySelector("input[type=checkbox]").checked, true);

		// Remove the OpenAI key with the inline confirmation.
		const remove = [...openai.querySelectorAll("button")].find((button) => button.textContent === "Remove saved key");
		await act(async () => { click(remove); });
		const confirm = [...openai.querySelectorAll("button")].find((button) => button.textContent === "Confirm removal");
		await act(async () => { click(confirm); });
		await flush();
		assert.deepEqual(harness.calls.unset, ["OPENAI_API_KEY"]);
		assert.match(container.textContent, /OpenAI API key removed/);
		assert.match(openai.textContent, /Not configured/);
		assert.ok(openai.querySelector('input[type="password"]'));
	} finally {
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});

test("settings page validates keys, reports store failures, and recovers from conflicts", async () => {
	const harness = makeHarness();
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		const google = container.querySelector('[data-cloud="google"]');
		const input = google.querySelector('input[type="password"]');

		// Quoted key is rejected before touching the store.
		await act(async () => { setInput(input, '"AIza-secret"'); });
		await act(async () => { google.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
		assert.match(google.querySelector('[role="alert"]').textContent, /no quotes|raw API key/i);
		assert.equal(harness.calls.set.length, 0);

		// A credential store failure is shown beside the service.
		harness.state.setError = { code: "credential/rejected", message: "store is read-only" };
		await act(async () => { setInput(input, "AIza-valid-key"); });
		await act(async () => { google.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
		await flush();
		assert.equal(harness.calls.set.length, 1);
		assert.match(google.querySelector('[role="alert"]').textContent, /store is read-only/);

		// A settings conflict reloads the page and reports it.
		const describeBefore = harness.calls.describe;
		harness.state.mutateError = { code: "settings/conflict", message: "changed" };
		const switchButton = container.querySelector('[data-cloud="groq"] [role="switch"]');
		await act(async () => { click(switchButton); });
		await flush();
		await flush();
		assert.ok(harness.calls.describe > describeBefore, "conflict triggers a reload");
		assert.match(container.textContent, /Settings changed elsewhere/);
		assert.equal(container.querySelector('[data-cloud="groq"] [role="switch"]').getAttribute("aria-checked"), "true");

		// A missing namespace disables controls and explains why.
		harness.dispose();
		const second = makeHarness({ namespaceMissing: true });
		const secondEntry = second.slots.get("plugins.bundle.config:dsh-local-voice");
		const rendered = await render(secondEntry.Component, propsFor(secondEntry, second, { t: translator(second), view: "page" }));
		try {
			assert.match(rendered.container.textContent, /Model settings are not available yet/);
			assert.equal(rendered.container.querySelector('[data-cloud="openai"] [role="switch"]').disabled, true);
		} finally {
			await act(async () => { rendered.root.unmount(); });
			rendered.container.remove();
			second.dispose();
		}
	} finally {
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});

test("the voice bundle page links back to the plugin settings", async () => {
	const harness = makeHarness();
	const entry = harness.slots.get("plugins.detail.section:dsh-local-voice-link");
	assert.ok(entry, "detail section registered");
	const t = translator(harness);
	const voiceSubject = { kind: "bundle", pkg: { name: "@deepseek-ai/dsh-experimental-voice-input-bundle", rows: [] } };
	const first = await render(entry.Component, propsFor(entry, harness, { t, subject: voiceSubject }));
	try {
		assert.match(first.container.textContent, /Local and cloud voice input/);
		const button = first.container.querySelector("button");
		assert.ok(button);
		assert.equal(button.disabled, false);
		await act(async () => { click(button); });
		assert.deepEqual(harness.calls.openBundle, ["dsh-local-voice"]);
	} finally {
		await act(async () => { first.root.unmount(); });
		first.container.remove();
	}
	const other = await render(entry.Component, propsFor(entry, harness, { t, subject: { kind: "bundle", pkg: { name: "some-other-plugin" } } }));
	try {
		assert.equal(other.container.textContent, "");
	} finally {
		await act(async () => { other.root.unmount(); });
		other.container.remove();
	}
	const row = await render(entry.Component, propsFor(entry, harness, { t, subject: { kind: "row", pkg: { name: "@deepseek-ai/dsh-experimental-voice-input-bundle" } } }));
	try {
		assert.equal(row.container.textContent, "", "row pages do not repeat the shortcut section");
	} finally {
		await act(async () => { row.root.unmount(); });
		row.container.remove();
	}
	const action = harness.slots.get("plugins.detail.actions:dsh-local-voice-action");
	assert.ok(action, "header action registered");
	const actionView = await render(action.Component, propsFor(action, harness, { t, subject: voiceSubject }));
	try {
		const button = actionView.container.querySelector("button");
		assert.ok(button);
		await act(async () => { click(button); });
		assert.equal(harness.calls.openBundle.at(-1), "dsh-local-voice");
	} finally {
		await act(async () => { actionView.root.unmount(); });
		actionView.container.remove();
		harness.dispose();
	}
});

test("settings page stays usable when the voice bundle is off", async () => {
	const harness = makeHarness({ speech: undefined, namespaceMissing: false });
	// Simulate an absent speech-to-text namespace row by removing it from the state.
	harness.state.speech = undefined;
	const original = harness.ctx.remote.settings.describe;
	harness.ctx.remote.settings.describe = async () => ({ ok: true, value: { writable: true, hasDocument: true, namespaces: [{ ns: ROW_NS, revision: harness.state.revision, value: { models: harness.state.models, cloudProviders: harness.state.cloudProviders } }] } });
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		assert.match(container.textContent, /The Voice input service is not available/);
		assert.match(container.textContent, /Voice input unavailable/);
		assert.ok(container.querySelector('[data-cloud="openai"] [role="switch"]'));
	} finally {
		harness.ctx.remote.settings.describe = original;
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});


test("a key from the environment is not presented as removable and still applies after a saved removal", async () => {
	const harness = makeHarness({
		keys: {},
		envKeys: { GROQ_API_KEY: { configured: true, source: "env", writable: true } },
		speech: { defaultProvider: "cloud-groq", language: "fr" }
	});
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		const groq = container.querySelector('[data-cloud="groq"]');
		assert.match(container.textContent, /Active voice provider: Groq/);
		assert.match(groq.textContent, /Configured/);
		assert.match(groq.textContent, /From the environment/);
		assert.match(groq.textContent, /Provided by the environment/);
		assert.equal([...groq.querySelectorAll("button")].some((button) => button.textContent === "Remove saved key"), false);

		// Saving a key overrides the environment value.
		const replace = [...groq.querySelectorAll("button")].find((button) => button.textContent === "Replace");
		await act(async () => { click(replace); });
		const input = groq.querySelector('input[type="password"]');
		await act(async () => { setInput(input, "gsk-saved-override"); });
		await act(async () => { groq.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
		await flush();
		assert.deepEqual(harness.calls.set, [{ ref: "GROQ_API_KEY", value: "gsk-saved-override" }]);
		assert.match(groq.textContent, /Saved in DSH/);
		const remove = [...groq.querySelectorAll("button")].find((button) => button.textContent === "Remove saved key");
		assert.ok(remove, "a saved key can be removed");

		// Removing the saved override falls back to the environment value instead of claiming removal.
		await act(async () => { click(remove); });
		const confirm = [...groq.querySelectorAll("button")].find((button) => button.textContent === "Confirm removal");
		await act(async () => { click(confirm); });
		await flush();
		assert.deepEqual(harness.calls.unset, ["GROQ_API_KEY"]);
		assert.match(container.textContent, /GROQ_API_KEY from the environment or a \.env file still applies/);
		assert.match(groq.textContent, /Configured/);
		assert.match(groq.textContent, /From the environment/);
		assert.equal([...groq.querySelectorAll("button")].some((button) => button.textContent === "Remove saved key"), false);
	} finally {
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});

test("missing cloud keys, disabled services, and save errors are reported beside the affected control", async () => {
	const harness = makeHarness({
		keys: {},
		speech: { defaultProvider: "cloud-mistral", language: "fr" }
	});
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		const mistral = container.querySelector('[data-cloud="mistral"]');
		assert.match(container.textContent, /Active voice provider: Mistral/);
		assert.match(container.textContent, /has no API key yet/);
		assert.equal([...container.querySelectorAll(".dsh-lv-pill")].find((pill) => pill.textContent.includes("Active voice provider")).getAttribute("data-tone"), "warn");

		// Turning the selected service off changes the guidance instead of showing a green "active" pill.
		await act(async () => { click(mistral.querySelector('[role="switch"]')); });
		await flush();
		assert.match(container.textContent, /is turned off below/);
		assert.equal(container.querySelector('[data-cloud="mistral"] [role="switch"]').getAttribute("aria-checked"), "false");

		// A failed cloud mutation is shown on that card, not only as a page-level error.
		harness.state.mutateError = { code: "settings/rejected", message: "schema refused" };
		await act(async () => { click(mistral.querySelector('[role="switch"]')); });
		await flush();
		assert.match(mistral.querySelector('[role="alert"]').textContent, /Could not save: schema refused/);
		assert.equal(container.querySelector(".dsh-lv > .dsh-lv-alert"), null);
		// Retrying clears the old card error on success.
		await act(async () => { click(mistral.querySelector('[role="switch"]')); });
		await flush();
		assert.equal(mistral.querySelector('[role="alert"]'), null);

		// A failed local mutation is shown beside the local models, and clears on retry.
		harness.state.mutateError = { code: "settings/rejected", message: "local refused" };
		const localSection = [...container.querySelectorAll(".dsh-lv-section")].find((section) => section.textContent.includes("Local models"));
		const whisperTiny = [...localSection.querySelectorAll(".dsh-lv-model")].find((row) => row.textContent.includes("Whisper Tiny"));
		await act(async () => { click(whisperTiny.querySelector("input[type=checkbox]")); });
		await flush();
		assert.match(localSection.querySelector('[role="alert"]').textContent, /Could not save: local refused/);
		await act(async () => { click(whisperTiny.querySelector("input[type=checkbox]")); });
		await flush();
		assert.equal(localSection.querySelector('[role="alert"]'), null);
	} finally {
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});

test("local model metadata shows detection limits without duplicating language counts", async () => {
	const harness = makeHarness();
	const entry = harness.slots.get("plugins.bundle.config:dsh-local-voice");
	const t = translator(harness);
	const { container, root } = await render(entry.Component, propsFor(entry, harness, { t, view: "page" }));
	try {
		const omnilingual = [...container.querySelectorAll(".dsh-lv-model")].find((row) => row.textContent.includes("Omnilingual ASR 300M"));
		assert.match(omnilingual.textContent, /No language hint is supported/);
		assert.ok(!omnilingual.textContent.includes("auto, en"));
		const canary = [...container.querySelectorAll(".dsh-lv-model")].find((row) => row.textContent.includes("Canary 180M Flash"));
		assert.match(canary.textContent, /Does not detect the language/);
		const whisper = [...container.querySelectorAll(".dsh-lv-model")].find((row) => row.textContent.includes("Whisper Small"));
		assert.match(whisper.textContent, /Detects language automatically/);
		assert.ok(!whisper.textContent.includes("101 languages"));
	} finally {
		await act(async () => { root.unmount(); });
		container.remove();
		harness.dispose();
	}
});
