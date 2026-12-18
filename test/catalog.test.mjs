import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, FAMILY_FILES, VAD, WHISPER_LANGUAGES } from "../lib/catalog.js";
import { CLOUD_SERVICES, GEMINI_LANGUAGES, XAI_LANGUAGES, MISTRAL_LANGUAGES, resolveCloudModel } from "../lib/cloud/catalog.js";
import { Config } from "../lib/index.js";
import { resolveLocalModels } from "../lib/local.js";
import { resolveCloudProviders } from "../lib/cloud.js";

const SHA256 = /^[a-f0-9]{64}$/;
const ENV_REF = /^[A-Z_][A-Z0-9_]*$/;

test("every catalog model has complete, pinned assets and a known family", () => {
	assert.match(VAD.sha256, SHA256);
	for (const [id, model] of Object.entries(CATALOG)) {
		assert.ok(model.name.length > 0, `${id} needs a display name`);
		assert.ok(Object.hasOwn(FAMILY_FILES, model.family), `${id} uses unknown family ${model.family}`);
		assert.equal(model.languages[0], "auto", `${id} must list auto first`);
		assert.ok(model.languages.includes("auto"), `${id} must accept auto`);
		assert.equal(new Set(model.languages).size, model.languages.length, `${id} has duplicate languages`);
		assert.deepEqual(Object.keys(model.files).sort(), [...FAMILY_FILES[model.family]].sort(), `${id} file roles`);
		assert.ok(model.memoryBytes > 0);
		for (const [role, asset] of Object.entries(model.files)) {
			assert.ok(asset.name.length > 0, `${id}.${role} name`);
			assert.match(asset.url, /^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/[a-f0-9]{40}\/.+$/, `${id}.${role} URL`);
			assert.ok(Number.isInteger(asset.bytes) && asset.bytes > 0, `${id}.${role} bytes`);
			assert.match(asset.sha256, SHA256, `${id}.${role} sha256`);
		}
	}
});

test("parakeet, canary, moonshine and omnilingual additions are present with expected languages", () => {
	for (const id of ["parakeet-ultra", "parakeet-v2", "canary-180m-flash", "moonshine-v2-tiny-en", "moonshine-v2-base-en", "omnilingual-300m"]) {
		assert.ok(CATALOG[id], `missing ${id}`);
	}
	assert.deepEqual(CATALOG["canary-180m-flash"].languages, ["auto", "en", "fr", "de", "es"]);
	assert.equal(CATALOG["canary-180m-flash"].translate, true);
	assert.deepEqual(CATALOG["omnilingual-300m"].languages, ["auto"]);
	assert.equal(CATALOG["moonshine-v2-tiny-en"].family, "moonshine-v2");
	assert.equal(CATALOG["parakeet-ultra"].family, "nemo-transducer");
	assert.ok(CATALOG["parakeet-ultra"].languages.includes("fr"));
});

test("cloud catalog entries are complete and consistent", () => {
	const adapters = new Set(["openai", "gemini", "xai", "groq", "mistral"]);
	for (const [id, service] of Object.entries(CLOUD_SERVICES)) {
		assert.equal(service.id, id);
		assert.ok(service.name && service.summary && service.docs && service.keyUrl, `${id} metadata`);
		assert.ok(service.envRefs.length > 0, `${id} env refs`);
		for (const ref of service.envRefs) assert.match(ref, ENV_REF, `${id} env ref`);
		assert.ok(adapters.has(service.adapter), `${id} adapter`);
		assert.match(service.baseURL, /^https:\/\//);
		assert.ok(service.languages[0] === "auto" && service.languages.includes("auto"), `${id} languages`);
		assert.ok(service.models.length > 0);
		assert.ok(service.models.some((model) => model.id === service.defaultModel), `${id} default model`);
		const ids = new Set();
		for (const model of service.models) {
			assert.ok(model.id && model.name && model.note, `${id} model`);
			assert.ok(!ids.has(model.id), `${id} duplicate model ${model.id}`);
			ids.add(model.id);
		}
		assert.ok(service.maxAudioBytes >= 46);
	}
	assert.equal(resolveCloudModel("openai", "gpt-transcribe").model.id, "gpt-transcribe");
	assert.throws(() => resolveCloudModel("nope", "x"), /Unknown cloud/);
	assert.throws(() => resolveCloudModel("openai", "nope"), /Unknown model/);
});

test("language tables contain the expected coverage", () => {
	assert.equal(GEMINI_LANGUAGES.fr, "fr-FR");
	assert.equal(GEMINI_LANGUAGES.zh, "cmn-Hans-CN");
	assert.equal(GEMINI_LANGUAGES.yue, "yue-Hant-HK");
	assert.equal(GEMINI_LANGUAGES.tl, "fil-PH");
	assert.equal(GEMINI_LANGUAGES.no, "nb-NO");
	assert.ok(Object.keys(GEMINI_LANGUAGES).length >= 75);
	assert.ok(XAI_LANGUAGES.includes("fr") && XAI_LANGUAGES.includes("tl") && XAI_LANGUAGES.includes("no"));
	assert.ok(MISTRAL_LANGUAGES.includes("fr") && MISTRAL_LANGUAGES.length >= 50);
	assert.ok(WHISPER_LANGUAGES.includes("fr") && WHISPER_LANGUAGES.length >= 99);
});

test("resolveLocalModels validates ids, duplicates, and custom model roles", () => {
	const models = resolveLocalModels({ models: ["parakeet-ultra", "canary-180m-flash"], customModels: [] });
	assert.deepEqual(models.map((model) => model.id), ["parakeet-ultra", "canary-180m-flash"]);
	assert.throws(() => resolveLocalModels({ models: ["nope"], customModels: [] }), /Unknown local voice model/);
	assert.throws(() => resolveLocalModels({ models: ["parakeet-v3", "parakeet-v3"], customModels: [] }), /Duplicate/);
	assert.throws(() => resolveLocalModels({ models: [], customModels: [{ id: "x", name: "X", family: "canary", directory: "/x", files: { encoder: "e" } }] }), /needs a "decoder" file/);
	assert.throws(() => resolveLocalModels({ models: [], customModels: [{ id: "x", name: "X", family: "nope", directory: "/x", files: {} }] }), /unknown family/);
});

test("Config defaults, validation, and volatile fields", () => {
	const config = Config({ dataRoot: "/tmp/voice" });
	assert.deepEqual(config.models.get(), ["parakeet-v3", "parakeet-ultra", "whisper-small", "whisper-turbo"]);
	assert.equal(config.cloudProviderPrefix, "cloud");
	assert.deepEqual(config.cloudProviders.get().openai, { enabled: true, defaultModel: "gpt-transcribe" });
	assert.equal(config.cloudProviders.get().xai.defaultModel, "grok-voice-transcribe-2.0");
	assert.throws(() => Config({}), /dataRoot/);
	assert.throws(() => Config({ dataRoot: "/tmp/voice", models: ["missing"] }), /expected/);
	assert.throws(() => Config({ dataRoot: "/tmp/voice", cloudProviders: { openai: { defaultModel: "nope" } } }), /expected/);
	const partial = Config({ dataRoot: "/tmp/voice", cloudProviders: { openai: { enabled: false } } });
	assert.equal(partial.cloudProviders.get().openai.enabled, false);
	assert.equal(partial.cloudProviders.get().openai.defaultModel, "gpt-transcribe");
	assert.equal(partial.cloudProviders.get().google.enabled, true);
});

test("resolveCloudProviders rejects invalid overrides and resolves defaults", () => {
	const resolved = resolveCloudProviders(Config({ dataRoot: "/tmp/voice" }));
	assert.equal(resolved.services.get("openai").model.id, "gpt-transcribe");
	assert.equal(resolved.services.get("google").model.id, "gemini-transcribe-1");
	assert.deepEqual(resolved.baseURLs, {});
	assert.throws(() => resolveCloudProviders({ cloudProviders: {}, cloudBaseURLs: { openai: "not-a-url" } }), /absolute http/);
	assert.throws(() => resolveCloudProviders({ cloudProviders: {}, cloudBaseURLs: { openai: "https://user:pass@example.com/v1" } }), /must not contain credentials/);
	assert.throws(() => resolveCloudProviders({ cloudProviders: {}, cloudBaseURLs: { unknown: "https://example.com" } }), /Unknown cloud voice service/);
	const withOverride = resolveCloudProviders({ cloudProviders: { openai: { enriched: false } }, cloudBaseURLs: { openai: "https://proxy.example/v1/" } });
	// Unknown fields are ignored by the resolver; the override is normalized without its trailing slash.
	assert.equal(withOverride.baseURLs.openai, "https://proxy.example/v1");
});
