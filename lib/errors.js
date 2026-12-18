/**
 * Speech errors that the official Voice input UI localizes.
 *
 * DSH's `SpeechController` only forwards `code` to the browser when the provider throws the
 * installation's own `SpeechTranscriptionError`, resolved from the profile's runtime module
 * resolution; outside DSH (unit tests) the same public package is installed as a dev dependency.
 *
 * Note: the official UI's `sign-in-required`, `api-key-invalid`, and `quota-exceeded` copy names
 * DeepSeek specifically. Third-party cloud providers therefore use `service-unavailable`,
 * `rate-limited`, `timeout`, `invalid-audio`, and `service-error` for localized failures, and a
 * plain `Error` with the provider's own actionable message for key and billing problems.
 */
import { SpeechTranscriptionError } from "@deepseek-ai/dsh-experimental-speech-to-text";

export { SpeechTranscriptionError };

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
