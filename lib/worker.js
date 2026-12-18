/**
 * Private recognition process. The Host passes the configuration and resolved model paths as JSON in
 * argv[2] and a bearer secret in DSH_SPEECH_TOKEN. Once the model is loaded, the process listens on an
 * ephemeral loopback port and prints `{"port":N}` + newline as its only stdout output.
 */
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { postProcess } from "./postprocess.js";
import { waveSeconds } from "./wave.js";

class SpeechInputError extends Error {}

function createTranscriber(config) {
	const sherpa = createRequire(import.meta.url)("sherpa-onnx-node");
	const { family, files } = config.model;
	const modelConfig = { tokens: files.tokens, numThreads: config.threads, provider: "cpu", debug: 0 };
	if (family === "whisper") {
		modelConfig.whisper = { encoder: files.encoder, decoder: files.decoder, language: "", task: "transcribe", tailPaddings: -1 };
	} else if (family === "nemo-transducer") {
		modelConfig.transducer = { encoder: files.encoder, decoder: files.decoder, joiner: files.joiner };
		modelConfig.modelType = "nemo_transducer";
	} else if (family === "moonshine") {
		modelConfig.moonshine = {
			preprocessor: files.preprocessor,
			encoder: files.encoder,
			uncachedDecoder: files.uncachedDecoder,
			cachedDecoder: files.cachedDecoder
		};
	} else if (family === "moonshine-v2") {
		modelConfig.moonshine = { encoder: files.encoder, mergedDecoder: files.mergedDecoder };
	} else if (family === "canary") {
		// Canary requires explicit source/target languages; the plugin defaults auto to English (see README).
		modelConfig.canary = { encoder: files.encoder, decoder: files.decoder, srcLang: "en", tgtLang: "en", usePnc: 1 };
	} else if (family === "omnilingual") {
		modelConfig.omnilingual = { model: files.model };
	} else {
		throw new Error(`Unsupported model family: ${family}`);
	}
	const nativeConfig = { featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig, decodingMethod: "greedy_search" };
	const recognizer = new sherpa.OfflineRecognizer(nativeConfig);
	const detector = new sherpa.Vad({
		sileroVad: {
			model: config.vad,
			threshold: config.vadThreshold,
			minSilenceDuration: config.minSilenceSeconds,
			minSpeechDuration: config.minSpeechSeconds,
			maxSpeechDuration: config.segmentSeconds,
			windowSize: 512
		},
		sampleRate: 16000,
		numThreads: config.threads,
		provider: "cpu",
		debug: 0
	}, config.segmentSeconds + config.minSilenceSeconds + 1);

	let lastWhisperKey = "|transcribe";
	let lastCanaryKey = "en|en";
	return (audio, language) => {
		if (!config.model.languages.includes(language)) throw new SpeechInputError(`Unsupported language for this model: ${language}`);
		let audioSeconds;
		try {
			audioSeconds = waveSeconds(audio, { maxBytes: config.maxAudioBytes });
		} catch (error) {
			throw new SpeechInputError(error instanceof Error ? error.message : String(error));
		}
		const pcm = new DataView(audio.buffer, audio.byteOffset + 44, audio.byteLength - 44);
		const samples = Float32Array.from({ length: pcm.byteLength / 2 }, (_, i) => pcm.getInt16(i * 2, true) / 32768);

		if (family === "whisper") {
			const task = config.translateToEnglish && config.model.translate ? "translate" : "transcribe";
			const key = `${language === "auto" ? "" : language}|${task}`;
			if (key !== lastWhisperKey) {
				modelConfig.whisper.language = language === "auto" ? "" : language;
				modelConfig.whisper.task = task;
				recognizer.setConfig(nativeConfig);
				lastWhisperKey = key;
			}
		} else if (family === "canary") {
			// Canary has no automatic language detection: "auto" is treated as English.
			const source = language === "auto" ? "en" : language;
			const target = config.translateToEnglish && config.model.translate && source !== "en" ? "en" : source;
			const key = `${source}|${target}`;
			if (key !== lastCanaryKey) {
				modelConfig.canary.srcLang = source;
				modelConfig.canary.tgtLang = target;
				recognizer.setConfig(nativeConfig);
				lastCanaryKey = key;
			}
		}

		detector.reset();
		const started = performance.now(), texts = [];
		const onsetPadding = Math.round(config.vadOnsetPaddingSeconds * 16000);
		let isFirstSegment = true;
		const drain = () => {
			while (!detector.isEmpty()) {
				const segment = detector.front(false);
				let speech = segment.samples;
				if (isFirstSegment) {
					isFirstSegment = false;
					const from = Math.max(0, segment.start - onsetPadding);
					if (from < segment.start) {
						const restored = new Float32Array(segment.start - from + speech.length);
						restored.set(samples.subarray(from, segment.start));
						restored.set(speech, segment.start - from);
						speech = restored;
					}
				}
				const stream = recognizer.createStream();
				stream.acceptWaveform({ sampleRate: 16000, samples: speech });
				recognizer.decode(stream);
				texts.push(recognizer.getResult(stream).text.trim());
				detector.pop();
			}
		};
		for (let offset = 0; offset < samples.length; offset += 512) {
			detector.acceptWaveform(samples.subarray(offset, offset + 512));
			drain();
		}
		detector.flush();
		drain();
		const raw = texts.filter(Boolean).join(" ").trim();
		return {
			text: postProcess(raw, language, config),
			audioSeconds,
			inferenceSeconds: (performance.now() - started) / 1000
		};
	};
}

async function startServer(token, maxAudioBytes, transcribe) {
	const expected = Buffer.from(`Bearer ${token}`);
	const server = createServer((request, response) => {
		const reply = (status, value) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
		const authorization = Buffer.from(request.headers.authorization ?? "");
		if (authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
			request.resume();
			return reply(401, { error: "Unauthorized" });
		}
		const url = new URL(request.url, "http://localhost");
		if (request.method !== "POST" || url.pathname !== "/transcribe") {
			request.resume();
			return reply(404, { error: "Unknown endpoint" });
		}
		const length = Number(request.headers["content-length"]);
		if (!Number.isSafeInteger(length) || length < 46 || length > maxAudioBytes) {
			request.resume();
			return reply(413, { error: "Invalid speech audio size", code: "invalid-input" });
		}
		(async () => {
			try {
				const chunks = [];
				for await (const chunk of request) chunks.push(chunk);
				reply(200, transcribe(Buffer.concat(chunks), url.searchParams.get("language") ?? "auto"));
			} catch (error) {
				reply(error instanceof SpeechInputError ? 400 : 500, {
					error: error instanceof Error ? error.message : String(error),
					...(error instanceof SpeechInputError ? { code: "invalid-input" } : {})
				});
			}
		})();
	});
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			server.off("error", reject);
			resolve();
		});
	});
	return server.address().port;
}

async function main() {
	const config = JSON.parse(process.argv[2]);
	const token = process.env.DSH_SPEECH_TOKEN;
	if (!/^[a-f0-9]{64}$/.test(token ?? "")) throw new Error("Missing worker token");
	delete process.env.DSH_SPEECH_TOKEN;
	const port = await startServer(token, config.maxAudioBytes, createTranscriber(config));
	process.stdout.write(`${JSON.stringify({ port })}\n`);
}

main().catch((error) => {
	process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`, () => process.exit(1));
});
