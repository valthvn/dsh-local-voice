/**
 * Speech errors that the official Voice input UI localizes.
 *
 * DSH's `SpeechController` only forwards `code` to the browser when the provider throws the
 * installation's own `SpeechTranscriptionError`, resolved from the profile's runtime module
 * resolution. Importing it dynamically keeps the runtime identity when the package resolves from
 * the DSH installation, while a local fallback keeps unit tests and standalone runs working.
 *
 * Note: the official UI's `sign-in-required`, `api-key-invalid`, and `quota-exceeded` copy names
 * DeepSeek specifically. Third-party cloud providers therefore use `service-unavailable`,
 * `rate-limited`, `timeout`, `invalid-audio`, and `service-error` for localized failures, and a
 * plain `Error` with the provider's own actionable message for key and billing problems.
 */

/** Local stand-in used only when the DSH speech package is unavailable (tests, standalone runs). */
class FallbackSpeechTranscriptionError extends Error {
	/**
	 * @param {string} code - failure class.
	 * @param {string} message - Host diagnostic without credentials or audio.
	 * @param {ErrorOptions} [options] - optional underlying cause.
	 */
	constructor(code, message, options) {
		super(message, options);
		this.name = "SpeechTranscriptionError";
		this.code = code;
	}
}

let ResolvedSpeechTranscriptionError = FallbackSpeechTranscriptionError;
try {
	const module = await import("@deepseek-ai/dsh-experimental-speech-to-text");
	if (typeof module.SpeechTranscriptionError === "function") ResolvedSpeechTranscriptionError = module.SpeechTranscriptionError;
} catch {
	// Outside DSH (or when the voice bundle is not installed), classify with the local fallback.
}

export const SpeechTranscriptionError = ResolvedSpeechTranscriptionError;

/**
 * Build a localized speech failure.
 * @param {import("@deepseek-ai/dsh-experimental-speech-to-text").SpeechFailureCode} code - failure class.
 * @param {string} message - Host diagnostic without credentials or audio.
 * @param {ErrorOptions} [options] - optional underlying cause.
 * @returns {SpeechTranscriptionError}
 */
export function speechFailure(code, message, options) {
	return new SpeechTranscriptionError(code, message, options);
}

/** Codes whose official UI copy is provider-neutral and therefore safe for third-party providers. */
export const NEUTRAL_FAILURE_CODES = new Set([
	"service-unavailable",
	"rate-limited",
	"timeout",
	"invalid-audio",
	"service-error"
]);
