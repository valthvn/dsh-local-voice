/**
 * Map cloud transport and HTTP failures onto DSH speech failures.
 *
 * The official Voice input UI localizes `rate-limited`, `timeout`, `service-unavailable`,
 * `invalid-audio`, and `service-error` with provider-neutral copy. Its `sign-in-required`,
 * `api-key-invalid`, and `quota-exceeded` messages name DeepSeek, so third-party cloud providers
 * report key and billing problems as a plain Error with an actionable message instead.
 */
import { SpeechTranscriptionError } from "../errors.js";
import { CloudTransportError, providerMessage } from "./http.js";

/**
 * Message shown for a cloud service with no credential configured.
 * @param {import("./catalog.js").CloudService} service
 * @returns {string}
 */
export function missingKeyMessage(service) {
	return `${service.name}: API key is not configured. Add ${service.envRefs[0]} in the plugin settings (Plugins → Local and cloud voice input), or export it in the environment.`;
}

/**
 * @param {import("./catalog.js").CloudService} service
 * @returns {Error}
 */
export function missingKeyError(service) {
	return new Error(missingKeyMessage(service));
}

/**
 * Convert one transport failure.
 * @param {import("./catalog.js").CloudService} service
 * @param {unknown} error
 * @returns {Error}
 */
export function transportFailure(service, error) {
	if (error instanceof CloudTransportError) {
		if (error.kind === "timeout") return new SpeechTranscriptionError("timeout", `${service.name}: ${error.message}`, { cause: error });
		if (error.kind === "response-too-large") return new SpeechTranscriptionError("service-error", `${service.name}: provider response exceeds the configured limit`, { cause: error });
		return new SpeechTranscriptionError("service-unavailable", `${service.name}: ${error.message}`, { cause: error });
	}
	return new SpeechTranscriptionError("service-unavailable", `${service.name}: request failed${error instanceof Error ? `: ${error.message}` : ""}`, { cause: error });
}

/**
 * Convert one non-2xx provider response.
 * @param {import("./catalog.js").CloudService} service
 * @param {{status: number, text: string, json: unknown}} response
 * @returns {Error}
 */
export function httpFailure(service, response) {
	const { status, json, text } = response;
	const detail = providerMessage(json, text);
	const suffix = detail ? `: ${detail}` : "";
	if (status === 401) {
		return new Error(`${service.name}: API key was rejected (HTTP 401). Check or replace ${service.envRefs[0]} in the plugin settings (Plugins → Local and cloud voice input).`);
	}
	if (status === 403) {
		return new Error(`${service.name}: API key was rejected or lacks permission (HTTP 403). Check ${service.envRefs[0]} and the service's API access in the plugin settings (Plugins → Local and cloud voice input).`);
	}
	if (status === 402) {
		return new Error(`${service.name}: billing or quota limit reached (HTTP 402)${suffix}. Check your ${service.name} account, or choose another voice provider.`);
	}
	if (status === 429) {
		const quota = /quota|billing|credit|balance|insufficient|spend|exhausted/i.test(detail);
		if (quota) return new Error(`${service.name}: quota or billing limit reached (HTTP 429)${suffix}. Check your ${service.name} account, or choose another voice provider.`);
		return new SpeechTranscriptionError("rate-limited", `${service.name}: rate limited${suffix}`);
	}
	if (status === 400 || status === 422) {
		// Some vendors (xAI, Gemini) report an invalid API key as HTTP 400 instead of 401.
		if (/api[\s_-]?key|incorrect api key|invalid api key|unauthenticated|authentication|unauthori[sz]ed|permission/i.test(detail)) {
			return new Error(`${service.name}: API key was rejected or invalid (HTTP ${status}). Check or replace ${service.envRefs[0]} in the plugin settings (Plugins → Local and cloud voice input).`);
		}
		// Usually a request, model, language, or audio problem: keep the provider's own wording actionable.
		return new Error(`${service.name}: request rejected (HTTP ${status})${suffix}`);
	}
	if (status === 404) return new Error(`${service.name}: endpoint or model was not found (HTTP 404)${suffix}`);
	if (status === 413) return new SpeechTranscriptionError("invalid-audio", `${service.name}: the recording is too large${suffix}`);
	if (status === 408 || status === 504) return new SpeechTranscriptionError("timeout", `${service.name}: recognition timed out${suffix}`);
	if (status === 503) return new SpeechTranscriptionError("service-unavailable", `${service.name}: service is temporarily unavailable${suffix}`);
	if (status >= 500) return new SpeechTranscriptionError("service-unavailable", `${service.name}: service error (HTTP ${status})${suffix}`);
	return new SpeechTranscriptionError("service-error", `${service.name}: recognition failed (HTTP ${status})${suffix}`);
}
