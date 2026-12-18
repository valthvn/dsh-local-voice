/**
 * Cloud speech providers: one provider per enabled service, keyed by the credential references listed
 * in the cloud catalog. API keys are resolved per operation through DSH's credential service (or the
 * environment when no service is mounted), never stored in plugin configuration or logged.
 */
import { CLOUD_SERVICES, CLOUD_SERVICE_IDS, resolveCloudModel } from "./cloud/catalog.js";
import { transcribeCloud } from "./cloud/adapters.js";
import { missingKeyError, missingKeyMessage } from "./cloud/failures.js";
import { readConfig } from "./config.js";
import { SpeechTranscriptionError } from "./errors.js";
import { postProcess } from "./postprocess.js";
import { waveSeconds } from "./wave.js";

/** Credential values must be usable as HTTP header values; store errors stay explicit. */
const HEADER_SAFE = /^[\x21-\x7E]+$/;

/**
 * Resolve the first configured credential for a service, in catalog order.
 * @param {object} ctx - plugin or test context exposing `get('credentials')`.
 * @param {import("./cloud/catalog.js").CloudService} service
 * @returns {Promise<{value: string, ref: string, source?: string}|undefined>}
 */
export async function resolveCloudKey(ctx, service) {
	const credentials = typeof ctx.get === "function" ? ctx.get("credentials") : undefined;
	for (const ref of service.envRefs) {
		let raw;
		let source;
		if (credentials !== undefined) {
			const hit = await credentials.resolve(ref);
			raw = hit?.value;
			source = hit?.source;
		} else {
			raw = process.env[ref];
			source = raw ? "environment" : undefined;
		}
		if (typeof raw !== "string" || raw.trim() === "") continue;
		const value = raw.trim();
		if (!HEADER_SAFE.test(value)) {
			throw new Error(`${service.name}: credential ${ref} contains characters that cannot be sent in an HTTP request header`);
		}
		return { value, ref, ...(source === undefined ? {} : { source }) };
	}
	return undefined;
}

/**
 * Validate and normalize the cloud configuration: enabled services, their models, and endpoint overrides.
 * @param {{cloudProviders?: unknown, cloudBaseURLs?: unknown}} config - plugin configuration or a test double.
 * @returns {{services: Map<string, {service: import("./cloud/catalog.js").CloudService, model: import("./cloud/catalog.js").CloudModel, enabled: boolean}>, baseURLs: Record<string, string>}}
 */
export function resolveCloudProviders(config) {
	const configured = readConfig(config.cloudProviders) ?? {};
	if (configured === null || typeof configured !== "object" || Array.isArray(configured)) {
		throw new Error("cloudProviders must be an object keyed by service id");
	}
	const services = new Map();
	for (const id of CLOUD_SERVICE_IDS) {
		const service = CLOUD_SERVICES[id];
		const entry = configured[id];
		if (entry !== undefined && (entry === null || typeof entry !== "object" || Array.isArray(entry))) {
			throw new Error(`cloudProviders.${id} must be an object`);
		}
		const enabled = entry?.enabled ?? true;
		if (typeof enabled !== "boolean") throw new Error(`cloudProviders.${id}.enabled must be a boolean`);
		const modelId = entry?.defaultModel ?? service.defaultModel;
		if (typeof modelId !== "string") throw new Error(`cloudProviders.${id}.defaultModel must be a model id`);
		const { model } = resolveCloudModel(id, modelId);
		services.set(id, { service, model, enabled });
	}
	const overrides = readConfig(config.cloudBaseURLs) ?? {};
	if (overrides === null || typeof overrides !== "object" || Array.isArray(overrides)) {
		throw new Error("cloudBaseURLs must be an object keyed by service id");
	}
	const baseURLs = {};
	for (const [id, raw] of Object.entries(overrides)) {
		if (!CLOUD_SERVICES[id]) throw new Error(`Unknown cloud voice service in cloudBaseURLs: ${id}`);
		if (typeof raw !== "string" || raw.trim() === "") throw new Error(`cloudBaseURLs.${id} must be an absolute http(s) URL`);
		let url;
		try {
			url = new URL(raw);
		} catch {
			throw new Error(`cloudBaseURLs.${id} must be an absolute http(s) URL`);
		}
		if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`cloudBaseURLs.${id} must use http or https`);
		if (url.username || url.password) throw new Error(`cloudBaseURLs.${id} must not contain credentials`);
		baseURLs[id] = raw.replace(/\/+$/, "");
	}
	return { services, baseURLs };
}

/** Cloud readiness derived from the configured credentials; the latest inspection wins. */
class CloudReadiness {
	/**
	 * @param {string} serviceName
	 * @param {() => Promise<{phase: "ready"}|{phase: "failed", message: string}>} inspection
	 * @param {import("@deepseek-ai/dsh-experimental-speech-to-text").SpeechPreparationState} initial
	 */
	constructor(serviceName, inspection, initial) {
		this.serviceName = serviceName;
		this.inspection = inspection;
		this.state = initial;
		this.listeners = new Set();
		this.generation = 0;
		this.closed = false;
	}

	snapshot() {
		return this.state;
	}

	subscribe(listener) {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Cloud recognition has nothing to download; retrying re-inspects the credential. */
	prepare() {
		void this.refresh();
	}

	async cancel() {}

	/** Run one inspection; an older inspection that settles later is discarded. */
	async refresh() {
		const generation = ++this.generation;
		let next;
		try {
			next = await this.inspection();
		} catch (error) {
			next = { phase: "failed", message: error instanceof Error ? error.message : String(error) };
		}
		if (generation !== this.generation || this.closed) return;
		const changed = this.state.phase !== next.phase || (this.state.phase === "failed" && next.phase === "failed" && this.state.message !== next.message);
		if (!changed) return;
		this.state = next;
		for (const listener of this.listeners) listener();
	}

	dispose() {
		this.closed = true;
		this.listeners.clear();
	}
}

/** One registered cloud provider. */
class CloudProvider {
	constructor(ctx, config, service, model, baseURL) {
		this.ctx = ctx;
		this.config = config;
		this.service = service;
		this.model = model;
		this.baseURL = baseURL;
		this.readiness = new CloudReadiness(service.name, () => this.inspect(), this.initialState());
	}

	initialState() {
		const envPresent = this.service.envRefs.some((ref) => typeof process.env[ref] === "string" && process.env[ref].trim() !== "");
		return envPresent ? { phase: "ready" } : { phase: "failed", message: missingKeyMessage(this.service) };
	}

	async inspect() {
		const key = await resolveCloudKey(this.ctx, this.service);
		return key === undefined ? { phase: "failed", message: missingKeyMessage(this.service) } : { phase: "ready" };
	}

	/** Registration facts; the selected model is part of the display name. */
	info() {
		return {
			id: `${readConfig(this.config.cloudProviderPrefix) ?? "cloud"}-${this.service.id}`,
			name: `${this.service.name} ${this.model.name}`,
			location: "cloud",
			languages: this.service.languages
		};
	}

	refresh() {
		return this.readiness.refresh();
	}

	dispose() {
		this.readiness.dispose();
	}

	async transcribe(input, signal) {
		signal.throwIfAborted();
		const key = await resolveCloudKey(this.ctx, this.service);
		signal.throwIfAborted();
		if (key === undefined) throw missingKeyError(this.service);
		const maxBytes = Math.min(
			Number(readConfig(this.config.cloudMaxAudioBytes) ?? 16 * 1024 * 1024),
			this.service.maxAudioBytes
		);
		let audioSeconds;
		try {
			audioSeconds = waveSeconds(input.audio, { maxBytes });
		} catch (error) {
			throw new SpeechTranscriptionError("invalid-audio", `${this.service.name}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
		}
		const customWords = readConfig(this.config.customWords);
		const options = {
			baseURL: this.baseURL,
			timeoutMs: Number(readConfig(this.config.cloudTimeoutMs) ?? 60_000),
			maxResponseBytes: Number(readConfig(this.config.cloudMaxResponseBytes) ?? 512 * 1024),
			translateToEnglish: Boolean(readConfig(this.config.translateToEnglish)),
			removeFillerWords: Boolean(readConfig(this.config.removeFillerWords)),
			customWords: Array.isArray(customWords) ? customWords.filter((word) => typeof word === "string") : []
		};
		const result = await transcribeCloud({
			service: this.service,
			model: this.model,
			key: key.value,
			audio: input.audio,
			language: input.language,
			audioSeconds,
			options,
			signal
		});
		const replacements = readConfig(this.config.replacements);
		const threshold = readConfig(this.config.customWordThreshold);
		const text = postProcess(result.text, input.language, {
			removeFillerWords: options.removeFillerWords,
			replacements: replacements !== null && typeof replacements === "object" ? replacements : {},
			customWords: options.customWords,
			customWordThreshold: typeof threshold === "number" ? threshold : 0.25
		});
		return { text, audioSeconds: result.audioSeconds, inferenceSeconds: result.inferenceSeconds };
	}
}

/**
 * Maintains the set of registered cloud providers. `sync()` reconciles with the volatile configuration;
 * `refreshAll()` re-inspects credentials after a credential change.
 */
export class CloudProviderSet {
	active = new Map();
	disposed = false;

	constructor(ctx, config) {
		this.ctx = ctx;
		this.config = config;
	}

	/** Throw on a configuration that cannot be registered; used at activation. */
	validate() {
		return resolveCloudProviders(this.config);
	}

	sync() {
		if (this.disposed) return;
		let desired;
		try {
			desired = resolveCloudProviders(this.config);
		} catch (error) {
			this.ctx.logger.error("Cloud voice configuration is invalid", error);
			return;
		}
		for (const [id, entry] of [...this.active]) {
			const wanted = desired.services.get(id);
			if (wanted && wanted.enabled && wanted.model.id === entry.model.id) continue;
			this.active.delete(id);
			this.remove(entry);
		}
		for (const [id, wanted] of desired.services) {
			if (!wanted.enabled || this.active.has(id)) continue;
			try {
				const baseURL = desired.baseURLs[id] ?? wanted.service.baseURL;
				this.active.set(id, this.register(wanted.service, wanted.model, baseURL));
			} catch (error) {
				this.ctx.logger.error(`Unable to register cloud voice provider ${id}`, error);
			}
		}
	}

	register(service, model, baseURL) {
		const provider = new CloudProvider(this.ctx, this.config, service, model, baseURL);
		let unregister;
		try {
			unregister = this.ctx.speechToText.register({
				info: provider.info(),
				preparation: provider.readiness,
				transcribe: async (input, signal) => await provider.transcribe(input, signal)
			});
		} catch (error) {
			provider.dispose();
			throw error;
		}
		void provider.refresh();
		return { service, model, provider, unregister };
	}

	remove(entry) {
		entry.provider.dispose();
		const removing = entry.unregister();
		void removing.catch((error) => this.ctx.logger.warn("Cloud voice provider cleanup failed", error));
	}

	refreshAll() {
		for (const entry of this.active.values()) {
			void entry.provider.refresh().catch((error) => this.ctx.logger.warn("Cloud voice credential inspection failed", error));
		}
	}

	async dispose() {
		this.disposed = true;
		const entries = [...this.active.values()];
		this.active.clear();
		await Promise.allSettled(entries.map(async (entry) => {
			entry.provider.dispose();
			try {
				await entry.unregister();
			} catch (error) {
				this.ctx.logger.warn("Cloud voice provider cleanup failed", error);
			}
		}));
	}
}
