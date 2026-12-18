/**
 * Cloud transcription services offered by the plugin.
 *
 * Model ids, endpoints, limits, and environment variable names were checked against each vendor's
 * documentation on 2026-12-18 (sources in `docs` and in the README). The plugin never stores API keys
 * in configuration: it resolves the listed credential references through DSH's credential service,
 * which layers stored values, the launch environment, and `.env` files.
 */
import { WHISPER_LANGUAGES } from "../catalog.js";

/** Gemini Transcribe 1 base language codes mapped to the BCP-47 locales its API expects. */
export const GEMINI_LANGUAGES = {
	af: "af-ZA", am: "am-ET", ar: "ar-EG", as: "as-IN", az: "az-AZ", be: "be-BY", bg: "bg-BG", bn: "bn-IN",
	bs: "bs-BA", ca: "ca-ES", ceb: "ceb", cs: "cs-CZ", da: "da-DK", de: "de-DE", el: "el-GR", en: "en-US",
	es: "es-419", et: "et-EE", fa: "fa-IR", fi: "fi-FI", fr: "fr-FR", gl: "gl-ES", gu: "gu-IN", ha: "ha-NG",
	he: "he-IL", hi: "hi-IN", hr: "hr-HR", hu: "hu-HU", hy: "hy-AM", id: "id-ID", is: "is-IS", it: "it-IT",
	ja: "ja-JP", jw: "jv-ID", ka: "ka-GE", kea: "kea-CV", kk: "kk-KZ", km: "km-KH", kn: "kn-IN", ko: "ko-KR",
	ky: "ky-KG", ln: "ln-CD", lt: "lt-LT", lv: "lv-LV", mk: "mk-MK", ml: "ml-IN", mn: "mn-MN", mr: "mr-IN",
	ms: "ms-MY", mt: "mt-MT", my: "my-MM", ne: "ne-NP", nl: "nl-NL", no: "nb-NO", or: "or-IN", pa: "pa-IN",
	pl: "pl-PL", pt: "pt-BR", ro: "ro-RO", ru: "ru-RU", rup: "rup-BG", sd: "sd-Arab-IN", sk: "sk-SK",
	sl: "sl-SI", sr: "sr-RS", sv: "sv-SE", sw: "sw-KE", te: "te-IN", tg: "tg-TJ", th: "th-TH", tl: "fil-PH",
	tr: "tr-TR", uk: "uk-UA", uz: "uz-UZ", vi: "vi-VN", yue: "yue-Hant-HK", zh: "cmn-Hans-CN"
};

/** xAI speech-to-text accepts these 38+ languages; DSH codes `tl` and `no` map to `fil` and `nb` on the wire. */
export const XAI_LANGUAGES = [
	"ar", "bs", "bg", "yue", "ca", "zh", "hr", "cs", "da", "nl", "en", "tl", "fi", "fr", "de", "el", "hi", "hu",
	"id", "it", "ja", "ko", "mk", "ms", "no", "fa", "pl", "pt", "ro", "ru", "sk", "es", "sv", "th", "tr", "uk",
	"ur", "vi"
];
export const XAI_LANGUAGE_CODES = { tl: "fil", no: "nb" };

/** Mistral Voxtral 3 voice models accept these 53 languages as two-letter ISO 639-1 codes. */
export const MISTRAL_LANGUAGES = [
	"ar", "bn", "bg", "my", "ca", "zh", "cs", "da", "nl", "en", "et", "tl", "fi", "fr", "de", "el", "gu", "hi",
	"hu", "is", "id", "it", "ja", "kn", "km", "ko", "lv", "lt", "lb", "mk", "ms", "ml", "mt", "mr", "no", "or",
	"fa", "pl", "pt", "pa", "ro", "ru", "sr", "sk", "sl", "es", "sv", "ta", "te", "th", "tr", "uk", "vi"
];

/**
 * @typedef {object} CloudModel
 * @property {string} id - provider model id sent on the wire.
 * @property {string} name - short display name.
 * @property {string} note - localized-in-English one-line capability note.
 * @property {boolean} [translate] - whether this model can translate speech into English.
 * @property {boolean} [deprecated] - whether the provider announced its retirement.
 *
 * @typedef {object} CloudService
 * @property {string} id
 * @property {string} name - display name.
 * @property {string} summary
 * @property {string} docs - vendor documentation URL.
 * @property {string} keyUrl - where to create an API key.
 * @property {string[]} envRefs - credential references tried in order; the first one is canonical.
 * @property {string} baseURL - base URL before the adapter appends its endpoint path.
 * @property {"openai"|"gemini"|"xai"|"groq"|"mistral"} adapter
 * @property {string} defaultModel
 * @property {number} maxAudioBytes
 * @property {string[]} languages
 * @property {CloudModel[]} models
 */

/** @type {Record<string, CloudService>} */
export const CLOUD_SERVICES = {
	openai: {
		id: "openai",
		name: "OpenAI",
		summary: "OpenAI audio transcription, with GPT-Transcribe and legacy Whisper models.",
		docs: "https://developers.openai.com/api/docs/guides/speech-to-text",
		keyUrl: "https://platform.openai.com/api-keys",
		envRefs: ["OPENAI_API_KEY"],
		baseURL: "https://api.openai.com/v1",
		adapter: "openai",
		defaultModel: "gpt-transcribe",
		maxAudioBytes: 25 * 1024 * 1024,
		languages: ["auto", ...WHISPER_LANGUAGES],
		models: [
			{ id: "gpt-transcribe", name: "GPT-Transcribe", note: "Recommended current model; supports keywords and language hints." },
			{ id: "gpt-4o-mini-transcribe", name: "GPT-4o mini Transcribe", note: "Legacy lower-cost model (deprecated; shuts down Feb 26, 2027).", deprecated: true },
			{ id: "gpt-4o-transcribe", name: "GPT-4o Transcribe", note: "Legacy model (deprecated; shuts down Feb 26, 2027).", deprecated: true },
			{ id: "whisper-1", name: "Whisper 1", note: "Legacy Whisper model (deprecated; shuts down Feb 26, 2027); the only OpenAI model that translates to English.", translate: true, deprecated: true }
		]
	},
	google: {
		id: "google",
		name: "Google",
		summary: "Gemini Transcribe models through the Gemini API (AI Studio key).",
		docs: "https://aistudio.google.com/docs/transcribe",
		keyUrl: "https://aistudio.google.com/apikey",
		envRefs: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
		baseURL: "https://generativelanguage.googleapis.com/v1beta",
		adapter: "gemini",
		defaultModel: "gemini-transcribe-1",
		maxAudioBytes: 100 * 1024 * 1024,
		languages: ["auto", ...Object.keys(GEMINI_LANGUAGES)],
		models: [
			{ id: "gemini-transcribe-1", name: "Gemini Transcribe 1", note: "Recommended; up to 8 hours, 93 languages, custom vocabulary." },
			{ id: "gemini-3.5-transcribe", name: "Gemini 3.5 Transcribe", note: "Older transcription model; up to 1 hour, 85+ languages." }
		]
	},
	xai: {
		id: "xai",
		name: "xAI",
		summary: "Grok Voice Transcribe through the xAI API.",
		docs: "https://docs.grok.com/developers/model-capabilities/audio/speech-to-text",
		keyUrl: "https://console.x.ai/team/default/api-keys",
		envRefs: ["XAI_API_KEY"],
		baseURL: "https://api.grok.com/v1",
		adapter: "xai",
		defaultModel: "grok-voice-transcribe-2.0",
		maxAudioBytes: 500 * 1024 * 1024,
		languages: ["auto", ...XAI_LANGUAGES],
		models: [
			{ id: "grok-voice-transcribe-2.0", name: "Grok Voice Transcribe 2.0", note: "38+ languages, automatic detection, keyterm prompting." }
		]
	},
	groq: {
		id: "groq",
		name: "Groq",
		summary: "Groq Cloud Whisper transcription, tuned for low latency.",
		docs: "https://console.groq.com/docs/speech-to-text",
		keyUrl: "https://console.groq.com/keys",
		envRefs: ["GROQ_API_KEY"],
		baseURL: "https://api.groq.com/openai/v1",
		adapter: "groq",
		defaultModel: "whisper-large-v3-turbo",
		maxAudioBytes: 25 * 1024 * 1024,
		languages: ["auto", ...WHISPER_LANGUAGES],
		models: [
			{ id: "whisper-large-v3-turbo", name: "Whisper Large v3 Turbo", note: "Fastest and cheapest; multilingual transcription." },
			{ id: "whisper-large-v3", name: "Whisper Large v3", note: "Most accurate; supports English translation.", translate: true }
		]
	},
	mistral: {
		id: "mistral",
		name: "Mistral",
		summary: "Voxtral 3 file transcription through the Mistral API.",
		docs: "https://docs.mistral.ai/studio/audio/speech-to-text/transcribe-files",
		keyUrl: "https://console.mistral.ai/api-keys",
		envRefs: ["MISTRAL_API_KEY"],
		baseURL: "https://api.mistral.ai/v1",
		adapter: "mistral",
		defaultModel: "voxtral-mini-transcribe-3",
		maxAudioBytes: 100 * 1024 * 1024,
		languages: ["auto", ...MISTRAL_LANGUAGES],
		models: [
			{ id: "voxtral-mini-transcribe-3", name: "Voxtral Mini Transcribe 3", note: "Fast; supports context bias." },
			{ id: "voxtral-small-transcribe-3", name: "Voxtral Small Transcribe 3", note: "Highest accuracy; supports context bias." }
		]
	}
};

/** Provider ids in display order. */
export const CLOUD_SERVICE_IDS = Object.keys(CLOUD_SERVICES);

/**
 * Resolve one configured cloud service and model.
 * @param {string} serviceId - service id from CLOUD_SERVICES.
 * @param {string|undefined} modelId - configured model override, or undefined for the service default.
 * @returns {{ service: CloudService, model: CloudModel }}
 * @throws {Error} when the service or model id is unknown.
 */
export function resolveCloudModel(serviceId, modelId) {
	const service = CLOUD_SERVICES[serviceId];
	if (!service) throw new Error(`Unknown cloud voice service: ${String(serviceId)}`);
	const model = service.models.find((candidate) => candidate.id === modelId);
	if (!model) throw new Error(`Unknown model for ${service.name}: ${String(modelId)}`);
	return { service, model };
}
