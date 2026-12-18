/**
 * Validation shared by the local worker and the cloud providers: every recognizer receives the
 * canonical 16 kHz mono PCM16 WAV the microphone UI produces.
 *
 * Derived from `@deepseek-ai/dsh-experimental-speech-to-text` (MIT, © 2026 DeepSeek).
 */

/**
 * Read the duration of a canonical recording, rejecting malformed headers and inconsistent lengths.
 * @param {Uint8Array} audio - complete WAV bytes.
 * @param {{maxBytes?: number, maxDurationSeconds?: number}} [limits] - optional size and duration bounds.
 * @returns {number} recording duration in seconds.
 * @throws {Error} when the recording is not canonical or exceeds a bound; the message names the constraint.
 */
export function waveSeconds(audio, limits = {}) {
	if (!(audio instanceof Uint8Array)) throw new Error("Speech audio must be a Uint8Array");
	if (limits.maxBytes !== undefined && audio.byteLength > limits.maxBytes) {
		throw new Error(`Recording is ${audio.byteLength} bytes; the limit is ${limits.maxBytes}`);
	}
	if (audio.byteLength < 46) throw new Error("Invalid speech WAV: too short");
	const bytes = Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength);
	const tag = (offset) => bytes.toString("ascii", offset, offset + 4);
	if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || tag(12) !== "fmt " || tag(36) !== "data") {
		throw new Error("Invalid speech WAV header");
	}
	if (bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.readUInt32LE(16) !== 16) {
		throw new Error("Invalid speech WAV header");
	}
	const format = bytes.readUInt16LE(20);
	const channels = bytes.readUInt16LE(22);
	const rate = bytes.readUInt32LE(24);
	const byteRate = bytes.readUInt32LE(28);
	const blockAlign = bytes.readUInt16LE(32);
	const bits = bytes.readUInt16LE(34);
	const dataBytes = bytes.readUInt32LE(40);
	if (format !== 1 || channels !== 1 || rate !== 16000 || byteRate !== 32000 || blockAlign !== 2 || bits !== 16) {
		throw new Error("Speech WAV must be 16 kHz mono PCM16");
	}
	if (dataBytes === 0 || dataBytes !== bytes.length - 44 || dataBytes % 2 !== 0) {
		throw new Error("Inconsistent speech WAV length");
	}
	const seconds = dataBytes / 32000;
	if (limits.maxDurationSeconds !== undefined && seconds > limits.maxDurationSeconds) {
		throw new Error(`Audio exceeds ${limits.maxDurationSeconds} seconds`);
	}
	return seconds;
}
