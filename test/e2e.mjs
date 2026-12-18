/**
 * End-to-end smoke test outside DeepSeek Harness: fakes the `speechToText` registry and
 * `subprocess` services, prepares one local model (real download + SHA-256 check unless cached),
 * then transcribes a 16 kHz mono PCM16 WAV file.
 *
 *   node test/e2e.mjs <model-id> <file.wav> <language> <dataRoot> [translate]
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import * as plugin from "../lib/index.js";
import { CLOUD_SERVICES } from "../lib/cloud/catalog.js";

const [modelId = "whisper-tiny", wavPath, language = "auto", dataRoot, translateArg] = process.argv.slice(2);
if (!wavPath || !dataRoot) throw new Error("usage: node test/e2e.mjs <model-id> <file.wav> <language> <dataRoot> [translate]");

/** Re-pack any PCM16 mono 16 kHz WAV (possibly with extra chunks) into the canonical 44-byte header form. */
function canonicalWave(bytes) {
	let offset = 12, data;
	while (offset + 8 <= bytes.length) {
		const id = bytes.toString("ascii", offset, offset + 4), size = bytes.readUInt32LE(offset + 4);
		if (id === "data") data = bytes.subarray(offset + 8, offset + 8 + size);
		offset += 8 + size + (size % 2);
	}
	const header = Buffer.alloc(44);
	header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
	header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
	header.writeUInt32LE(16000, 24); header.writeUInt32LE(32000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
	header.write("data", 36); header.writeUInt32LE(data.length, 40);
	return Buffer.concat([header, data]);
}

const providers = [];
const effects = [];
const listeners = new Map();
const ctx = {
	logger: { warn: (...args) => console.warn("[warn]", ...args), error: (...args) => console.error("[error]", ...args) },
	get() { return undefined; },
	effect(fn) { const dispose = fn(); if (typeof dispose === "function") effects.push(dispose); },
	on(event, listener) {
		if (!listeners.has(event)) listeners.set(event, new Set());
		listeners.get(event).add(listener);
		return () => listeners.get(event)?.delete(listener);
	},
	inject(names, callback) {
		const available = new Set(["speechToText", "subprocess"]);
		if (names.every((name) => available.has(name))) callback(ctx);
	},
	speechToText: {
		register(provider) {
			providers.push(provider);
			return async () => {
				const index = providers.indexOf(provider);
				if (index >= 0) providers.splice(index, 1);
			};
		}
	},
	subprocess: {
		spawn({ argv, cwd, env, stdio }) {
			const child = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
			let stderr = "";
			child.stderr.on("data", (chunk) => { stderr += chunk; });
			const done = new Promise((resolve) => child.on("exit", resolve));
			return {
				stdout: child.stdout,
				done,
				collected: { stderr: { readFrom: () => ({ text: stderr }) } },
				terminate: () => child.kill(),
				waitForExit: () => done
			};
		}
	}
};

const disabledCloud = Object.fromEntries(Object.keys(CLOUD_SERVICES).map((id) => [id, { enabled: false, defaultModel: CLOUD_SERVICES[id].defaultModel }]));
plugin.apply(ctx, plugin.Config({
	dataRoot,
	models: [modelId],
	cloudProviders: disabledCloud,
	removeFillerWords: true,
	customWords: ["DeepSeek Harness"],
	translateToEnglish: translateArg === "translate"
}));

const provider = providers.find((candidate) => candidate.info.id === `local-${modelId}`);
if (!provider) throw new Error(`local-${modelId} was not registered; registered: ${providers.map((p) => p.info.id).join(", ")}`);
console.log("provider:", provider.info.id, "-", provider.info.name, `(${provider.info.languages.length} languages)`);

const settle = () => new Promise((resolve) => {
	const check = () => {
		const { phase } = provider.preparation.snapshot();
		if (["ready", "standby", "unprepared", "failed", "cancelled"].includes(phase)) return resolve(provider.preparation.snapshot());
		setTimeout(check, 100);
	};
	check();
});

let last = "";
provider.preparation.subscribe(() => {
	const state = provider.preparation.snapshot();
	const line = state.phase === "downloading" ? `downloading ${state.resource} ${Math.round(100 * state.completedBytes / state.totalBytes)}%` : state.phase;
	if (line !== last && (!line.startsWith("downloading") || line.endsWith("0%"))) console.log("  ", line);
	last = line;
});

console.log("after inspect:", (await settle()).phase);
await new Promise((resolve) => setTimeout(resolve, 100)); // let the inspection task release its slot
provider.preparation.prepare();
await new Promise((resolve) => setTimeout(resolve, 300));
const prepared = await settle();
console.log("after prepare:", prepared.phase, prepared.message ?? "");
if (prepared.phase === "failed") process.exitCode = 1;

const audio = canonicalWave(readFileSync(wavPath));
const result = await provider.transcribe({ audio, language }, new AbortController().signal);
console.log("RESULT:", JSON.stringify(result));
await Promise.all(effects.map((dispose) => dispose()));
