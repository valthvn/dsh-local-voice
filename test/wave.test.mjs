import { test } from "node:test";
import assert from "node:assert/strict";
import { waveSeconds } from "../lib/wave.js";

/** Build a canonical 16 kHz mono PCM16 WAV of `seconds` seconds. */
function wave(seconds, options = {}) {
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
	return new Uint8Array(Buffer.concat([header, Buffer.alloc(samples * 2, options.fill ?? 0)]));
}

test("reads the duration of a canonical recording", () => {
	assert.equal(waveSeconds(wave(1.5)), 1.5);
});

test("enforces duration and size limits", () => {
	assert.throws(() => waveSeconds(wave(2), { maxDurationSeconds: 1 }), /exceeds 1 seconds/);
	assert.throws(() => waveSeconds(wave(1), { maxBytes: 100 }), /limit is 100/);
	assert.doesNotThrow(() => waveSeconds(wave(1), { maxBytes: 32046, maxDurationSeconds: 1 }));
});

test("rejects non-canonical input", () => {
	assert.throws(() => waveSeconds(new Uint8Array(0)), /too short/);
	assert.throws(() => waveSeconds(new Uint8Array(100)), /Invalid speech WAV header/);
	assert.throws(() => waveSeconds("not bytes"), /Uint8Array/);
	const wrongRate = wave(0.1);
	wrongRate[24] = 0x40;
	wrongRate[25] = 0x1f;
	assert.throws(() => waveSeconds(wrongRate), /16 kHz mono PCM16/);
	const truncated = wave(0.1).subarray(0, 200);
	assert.throws(() => waveSeconds(truncated), /Invalid speech WAV header|Inconsistent/);
	const empty = wave(0);
	assert.throws(() => waveSeconds(empty), /too short/);
});
