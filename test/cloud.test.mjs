import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { CloudProviderSet, resolveCloudKey, resolveCloudProviders } from "../lib/cloud.js";
import { CLOUD_SERVICES } from "../lib/cloud/catalog.js";
import { transcribeCloud } from "../lib/cloud/adapters.js";
import { SpeechTranscriptionError } from "../lib/errors.js";

/** Build a canonical 16 kHz mono PCM16 WAV of `seconds` seconds. */
function makeWave(seconds = 1) {
	const samples = Math.round(seconds * 16000);
	const header = Buffer.alloc(44);
	header.write("RIFF", 0);
	header.writeUInt32LE(36 + samples * 2, 4);
	header.write("WAVE", 8);
	header.write("fmt ", 12);
	header.writeUInt32LE(16, 16);
	header.writeUInt16LE(1, 20);
	header.writeUInt16LE(1, 22);
	header.writeUInt32LE(16000, 24);
	header.writeUInt32LE(32000, 28);
	header.writeUInt16LE(2, 32);
	header.writeUInt16LE(16, 34);
	header.write("data", 36);
	header.writeUInt32LE(samples * 2, 40);
	return new Uint8Array(Buffer.concat([header, Buffer.alloc(samples * 2, 0x11)]));
}

async function withMock(handler, run) {
	const requests = [];
	const server = createServer(async (req, res) => {
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const body = Buffer.concat(chunks);
		const entry = { method: req.method, url: req.url, headers: req.headers, body };
		requests.push(entry);
		await handler(entry, res);
	});
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		return await run({ port: server.address().port, requests });
	} finally {
		server.closeAllConnections?.();
		await new Promise((resolve) => server.close(resolve));
	}
}

function respond(res, status, body) {
	res.writeHead(status, { "content-type": "application/json" });
	res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function options(baseURL, overrides = {}) {
	return {
		baseURL,
		timeoutMs: 5000,
		maxResponseBytes: 64 * 1024,
		translateToEnglish: false,
		customWords: [],
		removeFillerWords: false,
		...overrides
	};
}

const audio = makeWave(1);

test("OpenAI gpt-transcribe sends languages[] and keywords[] and parses text", async () => {
	await withMock((request, res) => respond(res, 200, { text: "bonjour", languages: [{ code: "fr" }] }), async ({ port, requests }) => {
		const result = await transcribeCloud({
			service: CLOUD_SERVICES.openai,
			model: CLOUD_SERVICES.openai.models[0],
			key: "sk-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`, { customWords: ["DeepSeek", "Kubernetes"] }),
			signal: new AbortController().signal
		});
		assert.equal(result.text, "bonjour");
		assert.equal(result.audioSeconds, 1);
		assert.ok(result.inferenceSeconds >= 0);
		const request = requests[0];
		assert.equal(request.url, "/v1/audio/transcriptions");
		assert.equal(request.headers.authorization, "Bearer sk-test");
		const body = request.body.toString("utf8");
		assert.match(body, /name="model"\r\n\r\ngpt-transcribe/);
		assert.match(body, /name="languages\[\]"\r\n\r\nfr/);
		assert.match(body, /name="keywords\[\]"\r\n\r\nDeepSeek/);
		assert.match(body, /name="keywords\[\]"\r\n\r\nKubernetes/);
		assert.ok(!body.includes('name="language"'));
		assert.equal(request.headers["content-type"]?.startsWith("multipart/form-data; boundary="), true);
	});
});

test("OpenAI legacy model and whisper-1 translation use their own fields and endpoints", async () => {
	await withMock((request, res) => respond(res, 200, { text: "hello" }), async ({ port, requests }) => {
		await transcribeCloud({
			service: CLOUD_SERVICES.openai,
			model: CLOUD_SERVICES.openai.models[1],
			key: "sk-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`, { customWords: ["DeepSeek"] }),
			signal: new AbortController().signal
		});
		let body = requests[0].body.toString("utf8");
		assert.match(body, /name="language"\r\n\r\nfr/);
		assert.match(body, /name="prompt"\r\n\r\nDeepSeek/);
		assert.ok(!body.includes('name="languages[]"'));
		await transcribeCloud({
			service: CLOUD_SERVICES.openai,
			model: CLOUD_SERVICES.openai.models[3],
			key: "sk-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`, { translateToEnglish: true, customWords: ["DeepSeek"] }),
			signal: new AbortController().signal
		});
		assert.equal(requests[1].url, "/v1/audio/translations");
		body = requests[1].body.toString("utf8");
		assert.match(body, /name="model"\r\n\r\nwhisper-1/);
		assert.ok(!body.includes('name="language"'));
	});
});

test("Groq uses OpenAI-compatible paths and translates only with whisper-large-v3", async () => {
	await withMock((request, res) => respond(res, 200, { text: "hi" }), async ({ port, requests }) => {
		await transcribeCloud({
			service: CLOUD_SERVICES.groq,
			model: CLOUD_SERVICES.groq.models[0],
			key: "gsk-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/openai/v1`, { translateToEnglish: true }),
			signal: new AbortController().signal
		});
		assert.equal(requests[0].url, "/openai/v1/audio/transcriptions");
		await transcribeCloud({
			service: CLOUD_SERVICES.groq,
			model: CLOUD_SERVICES.groq.models[1],
			key: "gsk-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/openai/v1`, { translateToEnglish: true }),
			signal: new AbortController().signal
		});
		assert.equal(requests[1].url, "/openai/v1/audio/translations");
	});
});

test("Mistral sends context_bias and reads usage duration", async () => {
	await withMock((request, res) => respond(res, 200, { text: "bonjour", usage: { prompt_audio_seconds: 2 } }), async ({ port, requests }) => {
		const result = await transcribeCloud({
			service: CLOUD_SERVICES.mistral,
			model: CLOUD_SERVICES.mistral.models[0],
			key: "mistral-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`, { customWords: ["DeepSeek", "Voxtral"] }),
			signal: new AbortController().signal
		});
		assert.equal(result.text, "bonjour");
		assert.equal(result.audioSeconds, 2);
		const body = requests[0].body.toString("utf8");
		assert.match(body, /name="model"\r\n\r\nvoxtral-mini-transcribe-3/);
		assert.match(body, /name="language"\r\n\r\nfr/);
		assert.match(body, /name="context_bias"\r\n\r\nDeepSeek/);
		assert.match(body, /name="context_bias"\r\n\r\nVoxtral/);
	});
});

test("xAI puts fields before the file, maps tl/no, caps keyterms, and preserves fillers by default", async () => {
	await withMock((request, res) => respond(res, 200, { text: "bonjour", duration: 1.25 }), async ({ port, requests }) => {
		const longWord = "x".repeat(60);
		const result = await transcribeCloud({
			service: CLOUD_SERVICES.xai,
			model: CLOUD_SERVICES.xai.models[0],
			key: "xai-test",
			audio,
			language: "tl",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`, { customWords: ["DeepSeek", longWord] }),
			signal: new AbortController().signal
		});
		assert.equal(result.text, "bonjour");
		assert.equal(result.audioSeconds, 1.25);
		const body = requests[0].body.toString("utf8");
		assert.equal(requests[0].url, "/v1/stt");
		assert.match(body, /name="language"\r\n\r\nfil/);
		assert.match(body, /name="keyterm"\r\n\r\nDeepSeek/);
		assert.ok(!body.includes(longWord));
		assert.match(body, /name="filler_words"\r\n\r\ntrue/);
		const fieldIndex = body.indexOf('name="filler_words"');
		const fileIndex = body.indexOf('name="file"');
		assert.ok(fieldIndex >= 0 && fileIndex > fieldIndex, "file must follow every field");
		assert.ok(body.slice(fileIndex).includes("recording.wav"));
	});
});

test("Gemini sends inline base64 audio and maps language codes and custom vocabulary", async () => {
	await withMock((request, res) => respond(res, 200, {
		status: "completed",
		steps: [{ type: "model_output", content: [{ type: "text", text: "bonjour tout le monde" }] }]
	}), async ({ port, requests }) => {
		const result = await transcribeCloud({
			service: CLOUD_SERVICES.google,
			model: CLOUD_SERVICES.google.models[0],
			key: "gemini-test",
			audio,
			language: "fr",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1beta`, { customWords: ["DeepSeek"] }),
			signal: new AbortController().signal
		});
		assert.equal(result.text, "bonjour tout le monde");
		const request = requests[0];
		assert.equal(request.url, "/v1beta/interactions");
		assert.equal(request.headers["x-goog-api-key"], "gemini-test");
		assert.equal(request.headers.authorization, undefined);
		const payload = JSON.parse(request.body.toString("utf8"));
		assert.equal(payload.model, "gemini-transcribe-1");
		assert.equal(payload.input[0].type, "audio");
		assert.equal(payload.input[0].mime_type, "audio/wav");
		assert.equal(payload.input[0].data, Buffer.from(audio).toString("base64"));
		assert.deepEqual(payload.generation_config.transcription_config.language_codes, ["fr-FR"]);
		assert.deepEqual(payload.generation_config.transcription_config.custom_vocabulary, ["DeepSeek"]);
	});
});

test("HTTP failures map to safe, actionable errors and never echo the key", async () => {
	const key = "sk-super-secret-value";
	const cases = [
		{ status: 401, body: { error: { message: `Incorrect API key provided: ${key}`, type: "invalid_request_error" } }, name: "Error", contains: "API key was rejected" },
		{ status: 429, body: { error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } }, name: "Error", contains: "quota" },
		{ status: 429, body: { error: { message: "Rate limit reached for requests" } }, name: "SpeechTranscriptionError", contains: "rate limited", code: "rate-limited" },
		{ status: 503, body: { error: { message: "Service unavailable" } }, name: "SpeechTranscriptionError", contains: "temporarily unavailable", code: "service-unavailable" },
		{ status: 413, body: { error: { message: "File too large" } }, name: "SpeechTranscriptionError", contains: "too large", code: "invalid-audio" },
		{ status: 400, body: { error: { message: "Unsupported audio format" } }, name: "Error", contains: "Unsupported audio format" },
		{ status: 504, body: { error: { message: "Gateway timeout" } }, name: "SpeechTranscriptionError", contains: "timed out", code: "timeout" }
	];
	for (const item of cases) {
		await withMock((request, res) => respond(res, item.status, item.body), async ({ port }) => {
			await assert.rejects(
				transcribeCloud({
					service: CLOUD_SERVICES.openai,
					model: CLOUD_SERVICES.openai.models[0],
					key,
					audio,
					language: "auto",
					audioSeconds: 1,
					options: options(`http://127.0.0.1:${port}/v1`),
					signal: new AbortController().signal
				}),
				(error) => {
					assert.equal(error.name, item.name, `status ${item.status}`);
					assert.ok(error.message.includes(item.contains), `status ${item.status}: ${error.message}`);
					assert.ok(!error.message.includes(key), "key must not leak");
					if (item.code) {
						assert.ok(error instanceof SpeechTranscriptionError);
						assert.equal(error.code, item.code);
					}
					return true;
				}
			);
		});
	}
});

test("transport failures: timeout, network, and oversized response", async () => {
	await withMock((request, res) => setTimeout(() => respond(res, 200, { text: "late" }), 200), async ({ port }) => {
		await assert.rejects(
			transcribeCloud({
				service: CLOUD_SERVICES.openai,
				model: CLOUD_SERVICES.openai.models[0],
				key: "sk-test",
				audio,
				language: "auto",
				audioSeconds: 1,
				options: options(`http://127.0.0.1:${port}/v1`, { timeoutMs: 40 }),
				signal: new AbortController().signal
			}),
			(error) => error instanceof SpeechTranscriptionError && error.code === "timeout"
		);
	});
	// A closed loopback port produces a network failure.
	const closed = createServer();
	await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
	const closedPort = closed.address().port;
	await new Promise((resolve) => closed.close(resolve));
	await assert.rejects(
		transcribeCloud({
			service: CLOUD_SERVICES.openai,
			model: CLOUD_SERVICES.openai.models[0],
			key: "sk-test",
			audio,
			language: "auto",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${closedPort}/v1`),
			signal: new AbortController().signal
		}),
		(error) => error instanceof SpeechTranscriptionError && error.code === "service-unavailable"
	);
	await withMock((request, res) => respond(res, 200, { text: "a".repeat(2000) }), async ({ port }) => {
		await assert.rejects(
			transcribeCloud({
				service: CLOUD_SERVICES.openai,
				model: CLOUD_SERVICES.openai.models[0],
				key: "sk-test",
				audio,
				language: "auto",
				audioSeconds: 1,
				options: options(`http://127.0.0.1:${port}/v1`, { maxResponseBytes: 100 }),
				signal: new AbortController().signal
			}),
			(error) => error instanceof SpeechTranscriptionError && error.code === "service-error"
		);
	});
});

test("caller cancellation propagates as an abort instead of a recognition failure", async () => {
	await withMock((request, res) => setTimeout(() => respond(res, 200, { text: "late" }), 500), async ({ port }) => {
		const controller = new AbortController();
		const pending = transcribeCloud({
			service: CLOUD_SERVICES.openai,
			model: CLOUD_SERVICES.openai.models[0],
			key: "sk-test",
			audio,
			language: "auto",
			audioSeconds: 1,
			options: options(`http://127.0.0.1:${port}/v1`),
			signal: controller.signal
		});
		setTimeout(() => controller.abort(new Error("cancelled")), 20);
		await assert.rejects(pending, (error) => !(error instanceof SpeechTranscriptionError) || error.code === undefined);
	});
});

function fakeContext(keys) {
	const credentials = keys === undefined ? undefined : {
		async resolve(ref) {
			return Object.hasOwn(keys, ref) ? { value: keys[ref], source: "stored" } : undefined;
		}
	};
	const registered = new Map();
	const ctx = {
		logger: { error() {}, warn() {} },
		get(name) {
			return name === "credentials" ? credentials : undefined;
		},
		speechToText: {
			register(provider) {
				registered.set(provider.info.id, provider);
				return async () => {
					registered.delete(provider.info.id);
				};
			}
		}
	};
	return { ctx, registered, credentials, setKeys(next) { for (const key of Object.keys(keys ?? {})) delete keys[key]; Object.assign(keys ?? {}, next); } };
}

function cloudConfig(openaiBaseURL, overrides = {}) {
	const cloudProviders = Object.fromEntries(Object.keys(CLOUD_SERVICES).map((id) => [id, {
		enabled: id === "openai",
		defaultModel: CLOUD_SERVICES[id].defaultModel
	}]));
	return {
		cloudProviderPrefix: "cloud",
		cloudProviders,
		cloudBaseURLs: { openai: openaiBaseURL },
		cloudTimeoutMs: 5000,
		cloudMaxAudioBytes: 1024 * 1024,
		cloudMaxResponseBytes: 64 * 1024,
		customWords: ["DeepSeek"],
		translateToEnglish: false,
		removeFillerWords: false,
		replacements: {},
		customWordThreshold: 0.25,
		...overrides
	};
}

test("CloudProviderSet registers, reports readiness, transcribes, reconfigures, and disposes", async () => {
	await withMock((request, res) => respond(res, 200, { text: "bonjour le monde" }), async ({ port, requests }) => {
		const keys = { OPENAI_API_KEY: "sk-test" };
		const { ctx, registered } = fakeContext(keys);
		const config = cloudConfig(`http://127.0.0.1:${port}/v1`);
		config.cloudProviders.openai.defaultModel = "gpt-4o-mini-transcribe";
		const set = new CloudProviderSet(ctx, config);
		set.sync();
		assert.deepEqual([...registered.keys()], ["cloud-openai"]);
		const provider = registered.get("cloud-openai");
		assert.equal(provider.info.name, "OpenAI GPT-4o mini Transcribe");
		assert.equal(provider.info.location, "cloud");
		assert.ok(provider.info.languages.includes("auto"));
		await new Promise((resolve) => setTimeout(resolve, 5));
		assert.equal(provider.preparation.snapshot().phase, "ready");

		const result = await provider.transcribe({ audio, language: "fr" }, new AbortController().signal);
		assert.equal(result.text, "bonjour le monde");
		assert.equal(requests[0].headers.authorization, "Bearer sk-test");

		// Switch the selected model: the same provider id is replaced by a new registration.
		config.cloudProviders.openai.defaultModel = "gpt-transcribe";
		set.sync();
		assert.deepEqual([...registered.keys()], ["cloud-openai"]);
		assert.equal(registered.get("cloud-openai").info.name, "OpenAI GPT-Transcribe");
		await new Promise((resolve) => setTimeout(resolve, 5));
		await registered.get("cloud-openai").transcribe({ audio, language: "fr" }, new AbortController().signal);
		assert.match(requests[1].body.toString("utf8"), /name="languages\[\]"\r\n\r\nfr/);

		// Disabling the service unregisters it; re-enabling registers a fresh provider.
		config.cloudProviders.openai.enabled = false;
		set.sync();
		assert.equal(registered.size, 0);
		config.cloudProviders.openai.enabled = true;
		set.sync();
		assert.equal(registered.size, 1);

		// Credential changes re-inspect readiness.
		keys.OPENAI_API_KEY = "";
		set.refreshAll();
		await new Promise((resolve) => setTimeout(resolve, 5));
		assert.equal(registered.get("cloud-openai").preparation.snapshot().phase, "failed");
		keys.OPENAI_API_KEY = "sk-rotated";
		set.refreshAll();
		await new Promise((resolve) => setTimeout(resolve, 5));
		await registered.get("cloud-openai").transcribe({ audio, language: "fr" }, new AbortController().signal);
		assert.equal(requests[2].headers.authorization, "Bearer sk-rotated");

		await set.dispose();
		assert.equal(registered.size, 0);
	});
});

test("CloudProviderSet reports missing keys and rejects invalid audio", async () => {
	await withMock((request, res) => respond(res, 200, { text: "ok" }), async ({ port }) => {
		const { ctx, registered } = fakeContext({});
		const config = cloudConfig(`http://127.0.0.1:${port}/v1`);
		const set = new CloudProviderSet(ctx, config);
		set.sync();
		const provider = registered.get("cloud-openai");
		await new Promise((resolve) => setTimeout(resolve, 5));
		const state = provider.preparation.snapshot();
		assert.equal(state.phase, "failed");
		assert.match(state.message, /API key is not configured/);
		await assert.rejects(provider.transcribe({ audio, language: "fr" }, new AbortController().signal), /API key is not configured/);
		await set.dispose();

		const keyed = fakeContext({ OPENAI_API_KEY: "sk-test" });
		const keyedConfig = cloudConfig(`http://127.0.0.1:${port}/v1`);
		const keyedSet = new CloudProviderSet(keyed.ctx, keyedConfig);
		keyedSet.sync();
		await assert.rejects(
			keyed.registered.get("cloud-openai").transcribe({ audio: new Uint8Array(10), language: "fr" }, new AbortController().signal),
			(error) => error instanceof SpeechTranscriptionError && error.code === "invalid-audio"
		);
		await keyedSet.dispose();
	});
});

test("resolveCloudKey prefers stored credentials, then environment, and rejects unsafe values", async () => {
	const original = process.env.OPENAI_API_KEY;
	try {
		process.env.OPENAI_API_KEY = "env-key";
		const withoutService = { get() { return undefined; } };
		const fromEnv = await resolveCloudKey(withoutService, CLOUD_SERVICES.openai);
		assert.deepEqual(fromEnv, { value: "env-key", ref: "OPENAI_API_KEY", source: "environment" });
		const withStore = { get: () => ({ async resolve(ref) { return ref === "OPENAI_API_KEY" ? { value: "stored-key", source: "store" } : undefined; } }) };
		assert.equal((await resolveCloudKey(withStore, CLOUD_SERVICES.openai)).value, "stored-key");
		const invalid = { get: () => ({ async resolve() { return { value: "bad\nkey", source: "store" }; } }) };
		await assert.rejects(resolveCloudKey(invalid, CLOUD_SERVICES.openai), /cannot be sent in an HTTP request header/);
		const google = { get: () => ({ async resolve(ref) { return ref === "GOOGLE_API_KEY" ? { value: "google-key", source: "env" } : undefined; } }) };
		assert.equal((await resolveCloudKey(google, CLOUD_SERVICES.google)).ref, "GOOGLE_API_KEY");
	} finally {
		if (original === undefined) delete process.env.OPENAI_API_KEY;
		else process.env.OPENAI_API_KEY = original;
	}
});
