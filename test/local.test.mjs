import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Config } from "../lib/index.js";
import { CLOUD_SERVICES } from "../lib/cloud/catalog.js";
import { LocalProviderSet } from "../lib/local.js";

const disabledCloud = Object.fromEntries(Object.keys(CLOUD_SERVICES).map((id) => [id, { enabled: false, defaultModel: CLOUD_SERVICES[id].defaultModel }]));

function fakeContext() {
	const providers = new Map();
	return {
		providers,
		logger: { warn() {}, error() {} },
		speechToText: {
			register(provider) {
				assert.ok(!providers.has(provider.info.id), `duplicate provider ${provider.info.id}`);
				providers.set(provider.info.id, provider);
				return async () => { providers.delete(provider.info.id); };
			}
		}
	};
}

test("LocalProviderSet registers, reconciles volatile model changes, and disposes", async () => {
	const dataRoot = await mkdtemp(join(tmpdir(), "dsh-local-voice-"));
	try {
		const config = Config({ dataRoot, models: ["parakeet-v3"], cloudProviders: disabledCloud });
		const ctx = fakeContext();
		const set = new LocalProviderSet(ctx, config);
		try {
			set.validate();
			set.sync();
		assert.deepEqual([...ctx.providers.keys()], ["local-parakeet-v3"]);
		const provider = ctx.providers.get("local-parakeet-v3");
		assert.equal(provider.info.location, "host-local");
		assert.ok(provider.info.languages.includes("auto"));
		assert.ok(provider.info.downloadSources.includes("https://huggingface.co"));
		assert.ok(provider.info.setupEstimate.recommendedDiskBytes > 0);
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(provider.preparation.snapshot().phase, "unprepared");

			// Adding a model registers it; removing one disposes its registration without a restart.
			// Volatile refs return immutable snapshots; write through the Cordis symbol used by the Loader.
			const write = Object.getOwnPropertySymbols(config.models).find((key) => String(key).includes("volatile.write"));
			config.models[write](["parakeet-v3", "canary-180m-flash"]);
			set.sync();
			assert.deepEqual([...ctx.providers.keys()].sort(), ["local-canary-180m-flash", "local-parakeet-v3"]);
			config.models[write](["canary-180m-flash"]);
			set.sync();
			assert.deepEqual([...ctx.providers.keys()], ["local-canary-180m-flash"]);
		} finally {
			await set.dispose();
		}
		assert.equal(ctx.providers.size, 0);
	} finally {
		await rm(dataRoot, { recursive: true, force: true });
	}
});

test("LocalProviderSet logs invalid volatile configurations without dropping working providers", async () => {
	const dataRoot = await mkdtemp(join(tmpdir(), "dsh-local-voice-"));
	try {
		const config = Config({ dataRoot, models: ["parakeet-v3"], cloudProviders: disabledCloud });
		const errors = [];
		const ctx = fakeContext();
		ctx.logger.error = (...args) => errors.push(args);
		const set = new LocalProviderSet(ctx, config);
		try {
			set.sync();
			assert.deepEqual([...ctx.providers.keys()], ["local-parakeet-v3"]);
			const write = Object.getOwnPropertySymbols(config.models).find((key) => String(key).includes("volatile.write"));
			config.models[write](["does-not-exist"]);
			set.sync();
			assert.deepEqual([...ctx.providers.keys()], ["local-parakeet-v3"]);
			assert.equal(errors.length, 1);
		} finally {
			await set.dispose();
		}
	} finally {
		await rm(dataRoot, { recursive: true, force: true });
	}
});
