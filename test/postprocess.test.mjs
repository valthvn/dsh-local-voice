import { test } from "node:test";
import assert from "node:assert/strict";
import { postProcess } from "../lib/postprocess.js";

const options = (overrides = {}) => ({
	removeFillerWords: false,
	replacements: {},
	customWords: [],
	customWordThreshold: 0.25,
	...overrides
});

test("removes fillers in the hinted language and tidies punctuation", () => {
	assert.equal(postProcess("euh bonjour, hum, comment ça va ?", "fr", options({ removeFillerWords: true })),
		"Bonjour, comment ça va?");
	assert.equal(postProcess("Um, so this is, uh, a test.", "en", options({ removeFillerWords: true })),
		"So this is, a test.");
});

test("removes fillers from every language when the language is auto", () => {
	assert.equal(postProcess("euh hello hum world", "auto", options({ removeFillerWords: true })), "Hello world");
});

test("applies exact whole-word replacements case-insensitively", () => {
	assert.equal(postProcess("first new line second NEW LINE", "en", options({
		replacements: { "new line": "\n", "second": "2nd" }
	})), "first\n2nd");
});

test("keeps replacements from matching inside longer words", () => {
	assert.equal(postProcess("newlines and new line", "en", options({ replacements: { "new line": "\n" } })),
		"newlines and");
});

test("corrects split and merged custom words", () => {
	assert.equal(postProcess("deep seek harness is great", "en", options({ customWords: ["DeepSeek", "Harness"] })),
		"DeepSeek Harness is great");
	assert.equal(postProcess("kuber netes and docker", "en", options({ customWords: ["Kubernetes"] })),
		"Kubernetes and docker");
});

test("respects the fuzzy threshold and leaves unrelated words alone", () => {
	assert.equal(postProcess("banana", "en", options({ customWords: ["Bananes"], customWordThreshold: 0.25 })), "banana");
	assert.equal(postProcess("bananes", "en", options({ customWords: ["Bananes"], customWordThreshold: 0.25 })), "Bananes");
});

test("folds accents when matching custom words", () => {
	assert.equal(postProcess("resume", "fr", options({ customWords: ["Résumé"] })), "Résumé");
});

test("trims and normalizes line breaks", () => {
	assert.equal(postProcess("  hello   \n  world  ", "en", options({})), "hello\nworld");
});
