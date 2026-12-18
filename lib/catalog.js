/**
 * Built-in local model catalog. Every file is pinned to a Hugging Face commit with its exact size and
 * SHA-256, so a download from any mirror is verified before use.
 *
 * Pins are intentionally stable: changing an existing pin would force every user to download the
 * model again. New models use the latest verified revision at the time they were added.
 */

const asset = (repo, revision, name, bytes, sha256) => ({
	name,
	url: `https://huggingface.co/${repo}/resolve/${revision}/${name}`,
	bytes,
	sha256
});

/** Languages Whisper was trained on (ISO 639-1 where available). */
export const WHISPER_LANGUAGES = [
	"en", "zh", "de", "es", "ru", "ko", "fr", "ja", "pt", "tr", "pl", "ca", "nl", "ar", "sv", "it", "id", "hi",
	"fi", "vi", "he", "uk", "el", "ms", "cs", "ro", "da", "hu", "ta", "no", "th", "ur", "hr", "bg", "lt", "la",
	"mi", "ml", "cy", "sk", "te", "fa", "lv", "bn", "sr", "az", "sl", "kn", "et", "mk", "br", "eu", "is", "hy",
	"ne", "mn", "bs", "kk", "sq", "sw", "gl", "mr", "pa", "si", "km", "sn", "yo", "so", "af", "oc", "ka", "be",
	"tg", "sd", "gu", "am", "yi", "lo", "uz", "fo", "ht", "ps", "tk", "nn", "mt", "sa", "lb", "my", "bo", "tl",
	"mg", "as", "tt", "haw", "ln", "ha", "ba", "jw", "su", "yue"
];

/** Parakeet TDT v3 / Ultra detect these 25 European languages automatically. */
export const PARAKEET_V3_LANGUAGES = [
	"bg", "hr", "cs", "da", "nl", "en", "et", "fi", "fr", "de", "el", "hu", "it", "lv", "lt", "mt", "pl", "pt",
	"ro", "sk", "sl", "es", "sv", "ru", "uk"
];

const PARAKEET_TDT_V3 = ["csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8", "ed5d745623472f97cfc2e6c2916ee248798fc5a8"];
const PARAKEET_TDT_ULTRA = ["csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-ultra-int8", "402e1190ce85b9793118ee223db21fb0d12f52db"];
const PARAKEET_TDT_V2 = ["csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8", "84b478d541cdbf0c296a7ab5f1e20a6f8f998114"];
const CANARY_180M_FLASH = ["csukuangfj/sherpa-onnx-nemo-canary-180m-flash-en-es-de-fr-int8", "9077164e0d3dd1d5353743e89ceaa1d3a770838c"];
const MOONSHINE_V2_TINY = ["csukuangfj2/sherpa-onnx-moonshine-tiny-en-quantized-2026-02-27", "d1e6c30921780b8508d04b492dfb3ce8a51605d4"];
const MOONSHINE_V2_BASE = ["csukuangfj2/sherpa-onnx-moonshine-base-en-quantized-2026-02-27", "8f4d6c58c03d40bcea40043bb7120a878f2bbef6"];
const OMNILINGUAL_300M = ["csukuangfj/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12", "6abf1ece20cd2308bdb7d13cd78ec1c44fa4c094"];

const WHISPER_TOKENS_SHA = "b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126";

const whisper = (size, revision, encoder, decoder, extra = {}) => {
	const repo = `csukuangfj/sherpa-onnx-whisper-${size}`;
	return {
		family: "whisper",
		languages: ["auto", ...WHISPER_LANGUAGES],
		files: {
			encoder: asset(repo, revision, `${size}-encoder.int8.onnx`, ...encoder),
			decoder: asset(repo, revision, `${size}-decoder.int8.onnx`, ...decoder),
			tokens: asset(repo, revision, `${size}-tokens.txt`, 816730, WHISPER_TOKENS_SHA)
		},
		...extra
	};
};

/**
 * @typedef {object} CatalogModel
 * @property {string} name - display name shown in the provider picker.
 * @property {"whisper"|"nemo-transducer"|"moonshine"|"moonshine-v2"|"canary"|"omnilingual"} family - sherpa-onnx recognizer family.
 * @property {string[]} languages - accepted language hints ("auto" first; every provider must list "auto").
 * @property {Record<string, {name:string,url:string,bytes:number,sha256:string}>} files - roles to pinned assets.
 * @property {boolean} [translate] - whether the model can translate speech into English.
 * @property {boolean} [detectsLanguage] - false when "auto" has no real language detection (Canary, Omnilingual).
 * @property {number} memoryBytes - rough resident memory estimate while loaded.
 */

/** @type {Record<string, CatalogModel>} */
export const CATALOG = {
	"parakeet-ultra": {
		name: "Parakeet TDT 0.6B Ultra (25 European languages, most accurate)",
		family: "nemo-transducer",
		languages: ["auto", ...PARAKEET_V3_LANGUAGES],
		memoryBytes: 1.5e9,
		files: {
			encoder: asset(...PARAKEET_TDT_ULTRA, "encoder.int8.onnx", 652282345, "b43072e1b721f18a3df03fcfeb763ff7c4debdf29843598a3aba2f703e2780a3"),
			decoder: asset(...PARAKEET_TDT_ULTRA, "decoder.int8.onnx", 11845274, "1fab98fe6c12aded87d2da66272cc9e148d0a0044ce3850a12fe56302ec4a922"),
			joiner: asset(...PARAKEET_TDT_ULTRA, "joiner.int8.onnx", 6355277, "8a71aaccfdba3d451775507a889afd2257d2e754463fd81095a8c8f290f924c2"),
			tokens: asset(...PARAKEET_TDT_ULTRA, "tokens.txt", 93939, "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d")
		}
	},
	"parakeet-v3": {
		name: "Parakeet TDT 0.6B v3 (25 European languages, fast)",
		family: "nemo-transducer",
		languages: ["auto", ...PARAKEET_V3_LANGUAGES],
		memoryBytes: 1.5e9,
		files: {
			encoder: asset(...PARAKEET_TDT_V3, "encoder.int8.onnx", 652282294, "1afbe69c1ffdabee94755f42e4daf1d93549131a3da11356bda84fcef0f2c479"),
			decoder: asset(...PARAKEET_TDT_V3, "decoder.int8.onnx", 11845274, "0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5"),
			joiner: asset(...PARAKEET_TDT_V3, "joiner.int8.onnx", 6355277, "cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98"),
			tokens: asset(...PARAKEET_TDT_V3, "tokens.txt", 93939, "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d")
		}
	},
	"canary-180m-flash": {
		name: "Canary 180M Flash (English, French, German, Spanish + translation)",
		family: "canary",
		// Canary has no language detection: "auto" is required by the speech service and falls back to English.
		languages: ["auto", "en", "fr", "de", "es"],
		detectsLanguage: false,
		translate: true,
		memoryBytes: 0.7e9,
		files: {
			encoder: asset(...CANARY_180M_FLASH, "encoder.int8.onnx", 132678643, "7a75b4e2a5857a6dcc0819503bbe3fad66943db4a3ccf21d3f27c633667d303f"),
			decoder: asset(...CANARY_180M_FLASH, "decoder.int8.onnx", 74437848, "e41a2ab9c0c2fe81a1e8ade5a45fb02a74bc4db7d1f91b89a54a25e2cf79cba2"),
			tokens: asset(...CANARY_180M_FLASH, "tokens.txt", 53555, "2dae6fc7815f9640645e0c765522b278ee0cef49b482d91f6913e334628d3e77")
		}
	},
	"whisper-tiny": {
		name: "Whisper Tiny (99 languages, smallest)",
		memoryBytes: 0.4e9,
		...whisper("tiny", "65176e2deb88badc814a94058666cadccc29b61c",
			[12937772, "d24fb083ae3b1041fc24e97971d60e280c9342201fbb67b0ab428a8b4a51a434"],
			[89855401, "d2fece8dd42771f1df975c6c0445770d0c292bf7547c2cae04a6c0cc57540925"], { translate: true })
	},
	"whisper-base": {
		name: "Whisper Base (99 languages, light)",
		memoryBytes: 0.6e9,
		...whisper("base", "bb53ee204431c90d314c1cc08d28d23e5b7927cc",
			[29120534, "0b8fb1304b6109976038efff5ace81720e00386f3ff6b54ee8c75291ca0a1e11"],
			[130672026, "9759d217388a01b3a4c7c15533201067b48ae819c4daafc8624e64b9409dc02d"], { translate: true })
	},
	"whisper-small": {
		name: "Whisper Small (99 languages, balanced)",
		memoryBytes: 1.2e9,
		...whisper("small", "8f3c18b358db4d1f2fc1eae49d75cd20989e4309",
			[112442483, "4cbe7b22fa9026b843b60a68640c747de05bafb1a11b57edc0e66c232d9f33a9"],
			[262226114, "acad50b5c782696e91b55914cc5ab4f756f1532f76e22aa6fc615f39fb69a8ee"], { translate: true })
	},
	"whisper-medium": {
		name: "Whisper Medium (99 languages, accurate)",
		memoryBytes: 2.5e9,
		...whisper("medium", "8c31d28503847560985df21f90e14f0c736e075e",
			[374196283, "1c54582b4d829de0089f6cb63bbbdb3bf7555398bacaf855fbecf1a84dfd193e"],
			[571059257, "595d00a338a365a7bfa0ca7f296cabc639583bef770ab6130df90f49a6412747"], { translate: true })
	},
	"whisper-turbo": {
		name: "Whisper Large v3 Turbo (99 languages, accurate and fast)",
		memoryBytes: 2.8e9,
		...whisper("turbo", "2ca6ff69fc878651b770880507669577ac41c2ff",
			[674716297, "b02dcdf54f348741e93fe732b67d933c8dcb6735655f710640143081db38878b"],
			[361080764, "20accd02388482eb3a46bd615631adfdc85e1eb2c7db9ea3f02a40ffe6b81547"])
	},
	"whisper-large-v3": {
		name: "Whisper Large v3 (99 languages, most accurate, slow)",
		memoryBytes: 4.5e9,
		...whisper("large-v3", "2a6507094dd6020d939d78e3f1834a1d06267fca",
			[766671985, "d531cf17248acc43e8c09b472a0877055e770877857a5332fc1304b36534ec85"],
			[1008265203, "ebc6bfd88e162a46cb3edee8a7e727e1dcbc65cabecb19e2573695e4d495e1af"], { translate: true })
	},
	"parakeet-v2": {
		name: "Parakeet TDT 0.6B v2 (English, fast and accurate)",
		family: "nemo-transducer",
		languages: ["auto", "en"],
		memoryBytes: 1.5e9,
		files: {
			encoder: asset(...PARAKEET_TDT_V2, "encoder.int8.onnx", 652282309, "92a10bd9c23936ea0566c29f963bc57c2a5df4261b6a8921c39abea66557ca8b"),
			decoder: asset(...PARAKEET_TDT_V2, "decoder.int8.onnx", 7257753, "4d097bae3bac5c96018d5293ba39f1b657296102b142affda40378f38b020f41"),
			joiner: asset(...PARAKEET_TDT_V2, "joiner.int8.onnx", 1739080, "77a29f3e5ac7d37074e0af465391b80f314015d5b97f0f90c6c7767f1d56f428"),
			tokens: asset(...PARAKEET_TDT_V2, "tokens.txt", 9384, "ec182b70dd42113aff6c5372c75cac58c952443eb22322f57bbd7f53977d497d")
		}
	},
	"moonshine-v2-base-en": {
		name: "Moonshine v2 Base (English only, very fast)",
		family: "moonshine-v2",
		languages: ["auto", "en"],
		memoryBytes: 0.45e9,
		files: {
			encoder: asset(...MOONSHINE_V2_BASE, "encoder_model.ort", 31326816, "7c66495948d0d08ec1af454cd4b5514862ae6511e94712a60e6d83eaec8dc8cf"),
			mergedDecoder: asset(...MOONSHINE_V2_BASE, "decoder_model_merged.ort", 109424400, "d9d7b333af34bc552580576ddcf248a1c6c839e0d3b43b09afb9376ed009899d"),
			tokens: asset(...MOONSHINE_V2_BASE, "tokens.txt", 549350, "2870d843e14c1e187bf1913a521562a63b53933814bd7f2145120468f494a049")
		}
	},
	"moonshine-v2-tiny-en": {
		name: "Moonshine v2 Tiny (English only, ultra-light)",
		family: "moonshine-v2",
		languages: ["auto", "en"],
		memoryBytes: 0.25e9,
		files: {
			encoder: asset(...MOONSHINE_V2_TINY, "encoder_model.ort", 13281600, "94e90a4654fc45cdfedb77c4c08e1739f48862998e58fada384b25118134f221"),
			mergedDecoder: asset(...MOONSHINE_V2_TINY, "decoder_model_merged.ort", 30412256, "cf524c4862d36e9e5ab032eddc73637efd822d70e868ac575cf1a46e1e4708a0"),
			tokens: asset(...MOONSHINE_V2_TINY, "tokens.txt", 549350, "2870d843e14c1e187bf1913a521562a63b53933814bd7f2145120468f494a049")
		}
	},
	"moonshine-base-en": {
		name: "Moonshine Base (English only, very fast)",
		family: "moonshine",
		languages: ["auto", "en"],
		memoryBytes: 0.6e9,
		files: (() => {
			const repo = ["csukuangfj/sherpa-onnx-moonshine-base-en-int8", "052b0798ad1bf046a140fdd4efcd9426530fa3f5"];
			return {
				preprocessor: asset(...repo, "preprocess.onnx", 14077290, "ffa630d395c5ccf76f5d4954be5b882df76aaf6491519ec01fd82ea7a3819fb2"),
				encoder: asset(...repo, "encode.int8.onnx", 50311494, "7e38770f776f2e5583a53b052936005df2ba5c833d7e09c2a5fd796b94bf73e2"),
				uncachedDecoder: asset(...repo, "uncached_decode.int8.onnx", 122120451, "c01f4b35093bcac20d352d23a75a539e772964579f9d024a90e5e6f09cae9987"),
				cachedDecoder: asset(...repo, "cached_decode.int8.onnx", 99983837, "2db74e51cedf64a8b1be3c8192e0bb5e4923af0e90bd9e87f8e8771873f8ea03"),
				tokens: asset(...repo, "tokens.txt", 436688, "1165c2aeb9f72f457a83be2d459a09054f27490acd9b41bd43794dfd25e296ea")
			};
		})()
	},
	"omnilingual-300m": {
		name: "Omnilingual ASR 300M (1,600+ languages, no punctuation)",
		family: "omnilingual",
		languages: ["auto"],
		detectsLanguage: false,
		memoryBytes: 1.2e9,
		files: {
			model: asset(...OMNILINGUAL_300M, "model.int8.onnx", 365352120, "e7c4e54ee4c4c47829cc6667d5d00ed8ea7bef1dcfeef0fce766f77752a2726c"),
			tokens: asset(...OMNILINGUAL_300M, "tokens.txt", 86423, "a7a044c52cb29cbe8b0dc1953e92cefd4ca16b0ed968177b6beab21f9a7d0b31")
		}
	}
};

/** Silero VAD, shared by every model. */
export const VAD = asset("csukuangfj/vad", "fba88cd2e921609e7675c3aaf51e0b9b295da4bc", "silero_vad.onnx", 1807522,
	"a35ebf52fd3ce5f1469b2a36158dba761bc47b973ea3382b3186ca15b1f5af28");

/** File roles each recognizer family needs. */
export const FAMILY_FILES = {
	"whisper": ["encoder", "decoder", "tokens"],
	"nemo-transducer": ["encoder", "decoder", "joiner", "tokens"],
	"moonshine": ["preprocessor", "encoder", "uncachedDecoder", "cachedDecoder", "tokens"],
	"moonshine-v2": ["encoder", "mergedDecoder", "tokens"],
	"canary": ["encoder", "decoder", "tokens"],
	"omnilingual": ["model", "tokens"]
};
