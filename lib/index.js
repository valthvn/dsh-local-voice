/**
 * dsh-local-voice: local and cloud voice-input providers for DeepSeek Harness.
 *
 * Local models run in a private sherpa-onnx worker (Whisper, Parakeet, Canary, Moonshine,
 * Omnilingual); cloud providers send the complete recording to the selected vendor using an API key
 * resolved from DSH's credential service. The plugin adds providers to the official Voice input
 * bundle's registry; it does not replace that bundle's microphone UI or provider picker.
 */
import { isAbsolute } from "node:path";
import Schema from "@deepseek-ai/schemastery";
import { CATALOG } from "./catalog.js";
import { CLOUD_SERVICES, CLOUD_SERVICE_IDS } from "./cloud/catalog.js";
import { CloudProviderSet, resolveCloudProviders } from "./cloud.js";
import { LocalProviderSet, resolveLocalModels } from "./local.js";

export const name = "dsh-local-voice";

const MAX_TIMER = 2 ** 31 - 1;
const ORIGIN = /^https?:\/\/[^/\s?#@]+\/?$/;
const DEFAULT_LOCAL_MODELS = ["parakeet-v3", "parakeet-ultra", "whisper-small", "whisper-turbo"];
const LOCAL_FAMILIES = ["whisper", "nemo-transducer", "moonshine", "moonshine-v2", "canary", "omnilingual"];

// ---------------------------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------------------------

const CustomModel = Schema.object({
	id: Schema.string().pattern(/^[a-z0-9][a-z0-9-]*$/).required().description("Unique id (lowercase letters, digits, dashes)."),
	name: Schema.string().required().description("Name shown in the model picker."),
	family: Schema.union(LOCAL_FAMILIES).required().description("sherpa-onnx model family."),
	directory: Schema.string().required().description("Absolute directory containing the ONNX files."),
	files: Schema.dict(String).required().description("Role → file name (encoder, decoder, joiner, tokens, preprocessor, uncachedDecoder, cachedDecoder, model, mergedDecoder)."),
	languages: Schema.array(String).default(["auto"]).description("Accepted language hints; put 'auto' first."),
	translate: Schema.boolean().default(false).description("The model can translate speech into English (Whisper, Canary).")
});

const defaultCloudProviders = Object.fromEntries(CLOUD_SERVICE_IDS.map((id) => {
	const service = CLOUD_SERVICES[id];
	return [id, { enabled: true, defaultModel: service.defaultModel }];
}));

const cloudProviderSchema = (id) => {
	const service = CLOUD_SERVICES[id];
	return Schema.object({
		enabled: Schema.boolean().default(true).description(`Offer ${service.name} in the voice-input provider picker.`),
		defaultModel: Schema.union(service.models.map((model) => model.id)).default(service.defaultModel)
			.description(`Model used for ${service.name}: ${service.models.map((model) => `${model.id} (${model.name})`).join(", ")}.`)
	});
};

export const Config = Schema.object({
	providerPrefix: Schema.string().pattern(/^[a-z0-9-]+$/).default("local").description("Prefix of the registered local provider ids (e.g. local-whisper-small)."),
	dataRoot: Schema.string().required().description("Absolute directory where local models are stored."),
	models: Schema.array(Schema.union(Object.keys(CATALOG))).role("checkbox")
		.default(DEFAULT_LOCAL_MODELS)
		.volatile()
		.description("Local models offered in the voice-input provider picker. Nothing is downloaded until a model is prepared."),
	customModels: Schema.array(CustomModel).default([]).description("sherpa-onnx models already on disk."),
	translateToEnglish: Schema.boolean().default(false).description("Translate speech into English instead of transcribing it. Applies to Whisper, Canary, and the cloud models that support translation."),
	removeFillerWords: Schema.boolean().default(false).description("Remove filler words (um, uh, euh, hum…)."),
	customWords: Schema.array(String).default([]).description("Custom words (names, jargon): close matches in the transcript are corrected to them; cloud providers also pass them as vocabulary hints."),
	customWordThreshold: Schema.number().min(0).max(0.5).default(0.25).description("Fuzzy-match tolerance (share of differing letters)."),
	replacements: Schema.dict(String).default({}).description("Exact whole-word, case-insensitive replacements (e.g. 'new line' → a line break)."),
	modelOrigins: Schema.array(Schema.string().pattern(ORIGIN)).default(["https://huggingface.co", "https://hf-mirror.com"])
		.description("Hugging Face-compatible origins; the fastest responder is tried first, the others as fallback."),
	modelProbeTimeoutMs: Schema.natural().min(1).max(MAX_TIMER).default(3000),
	threads: Schema.natural().min(1).default(4).description("CPU threads per local model."),
	segmentSeconds: Schema.number().min(1).max(30).default(28).description("Maximum speech segment length (Whisper: ≤ 30 s)."),
	vadThreshold: Schema.number().min(0).max(1).default(0.5),
	minSpeechSeconds: Schema.number().min(0).default(0.25),
	minSilenceSeconds: Schema.number().min(0.01).default(0.5),
	vadOnsetPaddingSeconds: Schema.number().min(0).max(1).default(0.3),
	maxAudioBytes: Schema.natural().min(46).default(16 * 1024 * 1024).description("Maximum local recording size (16 MB ≈ 8 min). The official speech controller may cap it lower."),
	prepareTimeoutMs: Schema.natural().min(1).max(MAX_TIMER).default(2 * 3600e3),
	inferenceTimeoutMs: Schema.natural().min(1).max(MAX_TIMER).default(300e3),
	idleTimeoutMs: Schema.natural().max(MAX_TIMER).default(300e3).description("Unload a local model after this much inactivity (0 = never)."),
	maxPending: Schema.natural().min(1).default(4),
	graceMs: Schema.natural().min(1).max(MAX_TIMER).default(1000),
	maxLogBytes: Schema.natural().min(1).default(64 * 1024),
	maxResponseBytes: Schema.natural().min(1).default(512 * 1024),
	progressIntervalMs: Schema.natural().min(1).max(MAX_TIMER).default(100),

	cloudProviderPrefix: Schema.string().pattern(/^[a-z0-9-]+$/).default("cloud").description("Prefix of the registered cloud provider ids (e.g. cloud-openai)."),
	cloudProviders: Schema.object(Object.fromEntries(CLOUD_SERVICE_IDS.map((id) => [id, cloudProviderSchema(id)])))
		.default(defaultCloudProviders)
		.volatile()
		.description("Cloud services offered in the voice-input provider picker, with the model each service uses."),
	cloudBaseURLs: Schema.dict(Schema.string()).default({})
		.description("Optional endpoint overrides per cloud service (e.g. an OpenAI-compatible proxy), keyed by service id: openai, google, xai, groq, mistral."),
	cloudTimeoutMs: Schema.natural().min(1000).max(MAX_TIMER).default(60_000).description("Deadline for one cloud recognition request, including its response body."),
	cloudMaxAudioBytes: Schema.natural().min(46).default(16 * 1024 * 1024).description("Maximum recording size sent to a cloud provider; each service's own limit also applies."),
	cloudMaxResponseBytes: Schema.natural().min(1024).default(512 * 1024).description("Maximum response body bytes read from a cloud provider.")
});

// ---------------------------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------------------------

export function apply(ctx, config) {
	if (!isAbsolute(config.dataRoot)) throw new Error(`dataRoot must be absolute: ${config.dataRoot}`);
	for (const origin of config.modelOrigins) new URL(origin);
	// Validate fallible configuration at activation, before any optional service arrives.
	resolveLocalModels(config);
	resolveCloudProviders(config);

	let localSet;
	let cloudSet;

	// speechToText is optional so this row stays active (and its settings remain editable) while the
	// official Voice input bundle is off; providers register as soon as the service appears.
	ctx.inject(["speechToText", "subprocess"], (scope) => {
		scope.effect(() => {
			const set = new LocalProviderSet(scope, config);
			localSet = set;
			set.sync();
			return async () => {
				if (localSet === set) localSet = undefined;
				await set.dispose();
			};
		}, "dsh-local-voice: local providers");
	});
	ctx.inject(["speechToText"], (scope) => {
		scope.effect(() => {
			const set = new CloudProviderSet(scope, config);
			cloudSet = set;
			set.sync();
			return async () => {
				if (cloudSet === set) cloudSet = undefined;
				await set.dispose();
			};
		}, "dsh-local-voice: cloud providers");
	});

	// Settings writes commit volatile refs first, then emit this event on the owning fiber.
	ctx.on("loader/volatile-update", () => {
		localSet?.sync();
		cloudSet?.sync();
	});
	// API keys live in the credential service; re-inspect readiness whenever one changes or the
	// credential service itself mounts/unmounts.
	ctx.on("credentials/reference-updated", () => cloudSet?.refreshAll());
	ctx.on("credentials/record-updated", () => cloudSet?.refreshAll());
	ctx.on("internal/service", (service) => {
		if (service === "credentials") cloudSet?.refreshAll();
	});

	// This plugin owns its configuration page (Plugins → Local and cloud voice input); suppress a redundant form.
	ctx.inject(["settings"], (scope) => {
		scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber), "dsh-local-voice: settings presentation");
	});
}
