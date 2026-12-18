/**
 * Minimal HTTP helpers for cloud recognizers: bounded responses, explicit timeouts, manual multipart
 * encoding (avoiding undici's FormData abort pitfall), redirect refusal, and provider-message
 * extraction that never includes credentials or audio.
 */
import { randomUUID } from "node:crypto";

/** A transport failure classified before the provider-specific error mapping. */
export class CloudTransportError extends Error {
	/**
	 * @param {"timeout"|"network"|"response-too-large"} kind
	 * @param {string} message
	 * @param {ErrorOptions} [options]
	 */
	constructor(kind, message, options) {
		super(message, options);
		this.name = "CloudTransportError";
		this.kind = kind;
	}
}

/** Join a base URL and an endpoint path without doubling or dropping slashes. */
export function joinURL(base, path) {
	return `${String(base).replace(/\/+$/, "")}/${String(path).replace(/^\/+/, "")}`;
}

/** Describe a thrown fetch failure with its underlying cause, which fetch wraps as `fetch failed`. */
export function describeTransport(error) {
	if (!(error instanceof Error)) return String(error);
	const cause = error.cause instanceof Error ? error.cause.message : undefined;
	return cause === undefined ? error.message : `${error.message} (${cause})`;
}

/** Keep a provider diagnostic on one bounded line. */
export function oneLine(value, limit = 300) {
	return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

/**
 * Extract the human-readable provider error without ever echoing request content.
 * @param {unknown} json - parsed response body, when it is JSON.
 * @param {string} text - raw response body, used only as a last resort for a short plain-text answer.
 * @returns {string} bounded message, possibly empty.
 */
export function providerMessage(json, text) {
	if (typeof json === "string") return oneLine(json);
	if (Array.isArray(json)) {
		for (const item of json) {
			const message = providerMessage(item, "");
			if (message) return message;
		}
		return "";
	}
	if (json !== null && typeof json === "object") {
		const error = /** @type {Record<string, unknown>} */ (json).error;
		if (typeof error === "string") return oneLine(error);
		if (error !== null && typeof error === "object") {
			const record = /** @type {Record<string, unknown>} */ (error);
			const message = record.message ?? record.detail ?? record.code ?? record.type;
			if (typeof message === "string" && message.trim()) return oneLine(message);
		}
		const direct = /** @type {Record<string, unknown>} */ (json).message ?? /** @type {Record<string, unknown>} */ (json).detail;
		if (typeof direct === "string" && direct.trim()) return oneLine(direct);
	}
	const trimmed = text.trim();
	if (trimmed && !trimmed.startsWith("<") && trimmed.length <= 300) return oneLine(trimmed);
	return "";
}

/**
 * Encode one `multipart/form-data` body. Field order is preserved and the file is appended last,
 * which xAI requires and other providers accept.
 * @param {Array<[string, string|number|boolean]>} fields - repeated fields before the file.
 * @param {{field: string, filename: string, contentType: string, data: Uint8Array}} file - audio part.
 * @returns {{body: Buffer, contentType: string}}
 */
export function multipartBody(fields, file) {
	const boundary = `dsh-voice-${randomUUID()}`;
	const parts = [];
	for (const [name, value] of fields) {
		const clean = name.replace(/[\r\n"]/g, "");
		// Form values must stay on one line: keywords/prompts are user-controlled but never meant to carry line breaks.
		const text = String(value).replace(/[\r\n]+/g, " ").slice(0, 10_000);
		parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${clean}"\r\n\r\n${text}\r\n`, "utf8"));
	}
	const filename = file.filename.replace(/[\r\n"]/g, "");
	parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${file.field}"; filename="${filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`, "utf8"));
	parts.push(Buffer.from(file.data));
	parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"));
	return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
}

/** Read at most `limit` bytes of a response body as UTF-8, cancelling the body on overflow. */
async function readBounded(response, limit) {
	const chunks = [];
	let length = 0;
	if (response.body) {
		for await (const chunk of response.body) {
			length += chunk.byteLength;
			if (length > limit) throw new CloudTransportError("response-too-large", `provider response exceeds ${limit} bytes`);
			chunks.push(Buffer.from(chunk));
		}
	}
	return Buffer.concat(chunks).toString("utf8");
}

/**
 * Send a request and return its bounded, parsed response; transport failures are classified.
 * @param {object} options
 * @param {string} options.url
 * @param {Record<string, string>} options.headers
 * @param {Uint8Array} [options.body]
 * @param {number} options.timeoutMs
 * @param {AbortSignal} options.signal - caller cancellation.
 * @param {number} options.maxResponseBytes
 * @returns {Promise<{status: number, ok: boolean, text: string, json: unknown}>}
 */
export async function send({ url, headers, body, timeoutMs, signal, maxResponseBytes }) {
	const timeout = AbortSignal.timeout(timeoutMs);
	const combined = AbortSignal.any([signal, timeout]);
	let response;
	try {
		response = await fetch(url, { method: "POST", headers, body, signal: combined, redirect: "error" });
	} catch (error) {
		if (signal.aborted) throw error;
		if (timeout.aborted) throw new CloudTransportError("timeout", `no response within ${timeoutMs} ms`, { cause: error });
		throw new CloudTransportError("network", describeTransport(error), { cause: error });
	}
	let text;
	try {
		text = await readBounded(response, maxResponseBytes);
	} catch (error) {
		if (signal.aborted) throw error;
		if (timeout.aborted) throw new CloudTransportError("timeout", `response body timed out after ${timeoutMs} ms`, { cause: error });
		if (error instanceof CloudTransportError) throw error;
		throw new CloudTransportError("network", describeTransport(error), { cause: error });
	}
	let json;
	try {
		json = text.length ? JSON.parse(text) : undefined;
	} catch {
		json = undefined;
	}
	return { status: response.status, ok: response.ok, text, json };
}

/** POST one multipart request. */
export async function postMultipart({ url, headers, fields, file, timeoutMs, signal, maxResponseBytes }) {
	const { body, contentType } = multipartBody(fields, file);
	return await send({
		url,
		headers: { ...headers, "content-type": contentType, "content-length": String(body.byteLength) },
		body,
		timeoutMs,
		signal,
		maxResponseBytes
	});
}

/** POST one JSON request. */
export async function postJson({ url, headers, payload, timeoutMs, signal, maxResponseBytes }) {
	const body = Buffer.from(JSON.stringify(payload), "utf8");
	return await send({
		url,
		headers: { ...headers, "content-type": "application/json", "content-length": String(body.byteLength) },
		body,
		timeoutMs,
		signal,
		maxResponseBytes
	});
}
