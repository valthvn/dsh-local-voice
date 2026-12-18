/**
 * Protocol adapters for the cloud speech services. Each adapter builds one request from a complete
 * canonical WAV recording and extracts the transcript; transport and HTTP failures are mapped by the
 * shared helpers. Audio is sent unchanged except for Gemini's inline base64 JSON envelope.
 */
import { SpeechTranscriptionError } from "../errors.js";
import { GEMINI_LANGUAGES, XAI_LANGUAGE_CODES } from "./catalog.js";
import { httpFailure, transportFailure } from "./failures.js";
import { CloudTransportError, joinURL, postJson, postMultipart, providerMessage } from "./http.js";

const AUDIO_FILENAME = "recording.wav";
const AUDIO_TYPE = "audio/wav";
const MAX_CUSTOM_WORDS = 100;
const MAX_CUSTOM_WORD_LENGTH = 50;

/** Clean, bound, and deduplicate user-provided vocabulary terms for provider-specific hints. */
function terms(values, limit = Infinity, maxLength = Infinity) {
	const out = [];
	const seen = new Set();
	for (const value of values ?? []) {
		const term = String(value).replace(/[\r\n]+/g, " ").trim();
		if (!term || term.length > maxLength) continue;
		const key = term.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(term);
		if (out.length >= limit) break;
	}
	return out;
}

/** Expected transcript text, or a localized service error naming the malformed response. */
function requireText(service, json, field = "text") {
	const text = json !== null && typeof json === "object" ? /** @type {Record<string, unknown>} */ (json)[field] : undefined;
	if (typeof text !== "string") {
		throw new SpeechTranscriptionError("service-error", `${service.name}: provider response did not contain text${json === undefined ? " (not JSON)" : ""}`);
	}
	return text;
}

/** Map a DSH language hint to the wire value; `undefined` means automatic detection. */
function wireLanguage(language, map) {
	if (!language || language === "auto") return undefined;
	if (typeof map === "function") return map(language);
	if (map && typeof map === "object") return map[language] ?? language;
	return language;
}

// ---------------------------------------------------------------------------------------------
// OpenAI-compatible multipart transcription (OpenAI, Groq)
// ---------------------------------------------------------------------------------------------

/**
 * Send a transcription request to an OpenAI-compatible `/audio/transcriptions` endpoint.
 * @returns {Promise<{text: string}>}
 */
async function openAICompatible({ service, model, key, audio, language, options, signal, translation, customWords, useLanguagesArray }) {
	const fields = [["model", model.id]];
	const vocabulary = terms(customWords);
	if (translation) {
		// Legacy translation endpoint: whisper-1 (OpenAI) or whisper-large-v3 (Groq); no language hint.
		if (vocabulary.length) fields.push(["prompt", vocabulary.join(", ").slice(0, 800)]);
	} else {
		const hint = wireLanguage(language);
		if (useLanguagesArray) {
			// gpt-transcribe replaces the singular `language` field with an array; do not send both.
			if (hint) fields.push(["languages[]", hint]);
			for (const term of vocabulary) fields.push(["keywords[]", term]);
		} else {
			if (hint) fields.push(["language", hint]);
			if (vocabulary.length) fields.push(["prompt", vocabulary.join(", ").slice(0, 800)]);
		}
	}
	const path = translation ? "/audio/translations" : "/audio/transcriptions";
	const response = await postMultipart({
		url: joinURL(options.baseURL, path),
		headers: { authorization: `Bearer ${key}` },
		fields,
		file: { field: "file", filename: AUDIO_FILENAME, contentType: AUDIO_TYPE, data: audio },
		timeoutMs: options.timeoutMs,
		signal,
		maxResponseBytes: options.maxResponseBytes
	});
	if (!response.ok) throw httpFailure(service, response);
	return { text: requireText(service, response.json) };
}

/**
 * OpenAI: `/audio/transcriptions` for current and legacy models; `/audio/translations` for whisper-1.
 * @returns {Promise<{text: string}>}
 */
async function openAITranscribe({ service, model, key, audio, language, options, signal }) {
	const translation = Boolean(options.translateToEnglish && model.translate);
	return await openAICompatible({
		service, model, key, audio, language, options, signal, translation,
		customWords: options.customWords,
		useLanguagesArray: model.id === "gpt-transcribe"
	});
}

/**
 * Groq: OpenAI-compatible endpoints; whisper-large-v3 supports `/audio/translations`.
 * @returns {Promise<{text: string}>}
 */
async function groqTranscribe({ service, model, key, audio, language, options, signal }) {
	const translation = Boolean(options.translateToEnglish && model.translate);
	return await openAICompatible({
		service, model, key, audio, language, options, signal, translation,
		customWords: options.customWords,
		useLanguagesArray: false
	});
}

// ---------------------------------------------------------------------------------------------
// Mistral (Voxtral)
// ---------------------------------------------------------------------------------------------

/**
 * Mistral `/v1/audio/transcriptions`: multipart with optional language and repeated context_bias.
 * @returns {Promise<{text: string, audioSeconds?: number}>}
 */
async function mistralTranscribe({ service, model, key, audio, language, options, signal }) {
	const fields = [["model", model.id]];
	const hint = wireLanguage(language);
	if (hint) fields.push(["language", hint]);
	for (const term of terms(options.customWords, Infinity, 2000)) fields.push(["context_bias", term]);
	const response = await postMultipart({
		url: joinURL(options.baseURL, "/audio/transcriptions"),
		headers: { authorization: `Bearer ${key}` },
		fields,
		file: { field: "file", filename: AUDIO_FILENAME, contentType: AUDIO_TYPE, data: audio },
		timeoutMs: options.timeoutMs,
		signal,
		maxResponseBytes: options.maxResponseBytes
	});
	if (!response.ok) throw httpFailure(service, response);
	const text = requireText(service, response.json);
	const usage = response.json !== null && typeof response.json === "object"
		? /** @type {{usage?: {prompt_audio_seconds?: unknown}}} */ (response.json).usage
		: undefined;
	const audioSeconds = typeof usage?.prompt_audio_seconds === "number" && usage.prompt_audio_seconds > 0
		? usage.prompt_audio_seconds
		: undefined;
	return { text, audioSeconds };
}

// ---------------------------------------------------------------------------------------------
// xAI (Grok Voice)
// ---------------------------------------------------------------------------------------------

/**
 * xAI `/v1/stt`: multipart; every field must precede `file`, which is appended last.
 * @returns {Promise<{text: string, audioSeconds?: number}>}
 */
async function xaiTranscribe({ service, model, key, audio, language, options, signal }) {
	const fields = [["model", model.id]];
	const hint = wireLanguage(language, XAI_LANGUAGE_CODES);
	if (hint) fields.push(["language", hint]);
	for (const term of terms(options.customWords, MAX_CUSTOM_WORDS, MAX_CUSTOM_WORD_LENGTH)) fields.push(["keyterm", term]);
	// xAI removes fillers by default; keep them unless the user asked for filler removal.
	fields.push(["filler_words", options.removeFillerWords ? "false" : "true"]);
	const response = await postMultipart({
		url: joinURL(options.baseURL, "/stt"),
		headers: { authorization: `Bearer ${key}` },
		fields,
		file: { field: "file", filename: AUDIO_FILENAME, contentType: AUDIO_TYPE, data: audio },
		timeoutMs: options.timeoutMs,
		signal,
		maxResponseBytes: options.maxResponseBytes
	});
	if (!response.ok) throw httpFailure(service, response);
	const text = requireText(service, response.json);
	const duration = response.json !== null && typeof response.json === "object"
		? /** @type {{duration?: unknown}} */ (response.json).duration
		: undefined;
	return { text, audioSeconds: typeof duration === "number" && duration > 0 ? duration : undefined };
}

// ---------------------------------------------------------------------------------------------
// Google Gemini (Interactions API)
// ---------------------------------------------------------------------------------------------

/** Extract transcript text from an Interactions API response: `steps[].content[].text`. */
function interactionText(service, json) {
	if (json !== null && typeof json === "object") {
		const record = /** @type {Record<string, unknown>} */ (json);
		const status = record.status;
		if (typeof status === "string" && status !== "completed") {
			const errors = Array.isArray(record.errors) ? record.errors : [];
			const detail = providerMessage({ errors }, "");
			throw new SpeechTranscriptionError("service-error", `${service.name}: interaction ended with status ${status}${detail ? ` (${detail})` : ""}`);
		}
		const steps = Array.isArray(record.steps) ? record.steps : [];
		const parts = [];
		for (const step of steps) {
			if (step === null || typeof step !== "object") continue;
			const stepRecord = /** @type {Record<string, unknown>} */ (step);
			if (typeof stepRecord.type === "string" && stepRecord.type !== "model_output") continue;
			const content = Array.isArray(stepRecord.content) ? stepRecord.content : [];
			for (const part of content) {
				if (part !== null && typeof part === "object" && /** @type {Record<string, unknown>} */ (part).type === "text") {
					const text = /** @type {Record<string, unknown>} */ (part).text;
					if (typeof text === "string") parts.push(text);
				}
			}
		}
		if (parts.length) return parts.join("\n");
	}
	if (typeof json === "string") return json;
	throw new SpeechTranscriptionError("service-error", `${service.name}: provider response did not contain transcription text`);
}

/**
 * Gemini Transcribe via `POST /v1beta/interactions` with inline base64 WAV audio.
 * @returns {Promise<{text: string}>}
 */
async function geminiTranscribe({ service, model, key, audio, language, options, signal }) {
	const transcriptionConfig = {};
	const mapped = wireLanguage(language, GEMINI_LANGUAGES);
	if (mapped) transcriptionConfig.language_codes = [mapped];
	const vocabulary = terms(options.customWords, 1000, 2000);
	if (vocabulary.length) transcriptionConfig.custom_vocabulary = vocabulary;
	const payload = {
		model: model.id,
		input: [{ type: "audio", data: Buffer.from(audio).toString("base64"), mime_type: AUDIO_TYPE }],
		...(Object.keys(transcriptionConfig).length ? { generation_config: { transcription_config: transcriptionConfig } } : {})
	};
	const response = await postJson({
		url: joinURL(options.baseURL, "/interactions"),
		headers: { "x-goog-api-key": key },
		payload,
		timeoutMs: options.timeoutMs,
		signal,
		maxResponseBytes: options.maxResponseBytes
	});
	if (!response.ok) throw httpFailure(service, response);
	return { text: interactionText(service, response.json) };
}

// ---------------------------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------------------------

/**
 * Run the configured adapter for one cloud provider.
 * @param {object} args
 * @param {import("./catalog.js").CloudService} args.service
 * @param {import("./catalog.js").CloudModel} args.model
 * @param {string} args.key - resolved API key (never logged).
 * @param {Uint8Array} args.audio - canonical 16 kHz mono PCM16 WAV.
 * @param {string} args.language - validated provider language hint or `auto`.
 * @param {number} args.audioSeconds - recording duration measured from the WAV.
 * @param {{baseURL: string, timeoutMs: number, maxResponseBytes: number, translateToEnglish: boolean, customWords: string[], removeFillerWords: boolean}} args.options
 * @param {AbortSignal} args.signal
 * @returns {Promise<{text: string, audioSeconds: number, inferenceSeconds: number}>}
 */
export async function transcribeCloud({ service, model, key, audio, language, audioSeconds, options, signal }) {
	const started = performance.now();
	let result;
	try {
		if (service.adapter === "openai") result = await openAITranscribe({ service, model, key, audio, language, options, signal });
		else if (service.adapter === "groq") result = await groqTranscribe({ service, model, key, audio, language, options, signal });
		else if (service.adapter === "mistral") result = await mistralTranscribe({ service, model, key, audio, language, options, signal });
		else if (service.adapter === "xai") result = await xaiTranscribe({ service, model, key, audio, language, options, signal });
		else if (service.adapter === "gemini") result = await geminiTranscribe({ service, model, key, audio, language, options, signal });
		else throw new SpeechTranscriptionError("service-error", `${service.name}: unsupported cloud adapter ${String(service.adapter)}`);
	} catch (error) {
		if (error instanceof CloudTransportError) throw transportFailure(service, error);
		throw error;
	}
	return {
		text: result.text,
		audioSeconds: result.audioSeconds ?? audioSeconds,
		inferenceSeconds: (performance.now() - started) / 1000
	};
}
