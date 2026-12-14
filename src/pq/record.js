// Post-quantum signed run records.
//
// OSHA 1910.178(l)(6) requires employers to certify each operator's training
// and evaluation, and those records outlive today's signature algorithms. Run
// records here are signed with ML-DSA-65 (NIST FIPS 204), a lattice signature
// that stays secure against quantum computers, via @noble/post-quantum.
//
// Two signatures can sit on one record:
//   device   - the player's browser key: "this device produced this run"
//   verifier - a server that replayed the inputs in the headless sim and got
//              the same outcome: "this score is real" (see mcp/server.mjs)
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export const ALG = 'ML-DSA-65';
const CONTEXT = utf8ToBytes('forklift-simulator/run-record/v1');

/** Deterministic JSON: sorted keys, no whitespace. */
export function canonical(value) {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object') {
		return `{${Object.keys(value)
			.filter((k) => value[k] !== undefined)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
			.join(',')}}`;
	}
	return JSON.stringify(value);
}

export function hashRecord(record) {
	return bytesToHex(sha256(utf8ToBytes(canonical(record))));
}

export function keypair(seedHex) {
	const seed = seedHex ? hexToBytes(seedHex) : randomBytes(32);
	const { publicKey, secretKey } = ml_dsa65.keygen(seed);
	return { seed: bytesToHex(seed), publicKey: bytesToHex(publicKey), secretKey };
}

const b64 = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8).toString('base64') : btoa(String.fromCharCode(...u8)));
const unb64 = (s) => (typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** Sign a record; returns a self-contained document. */
export function sign(record, kp, role = 'device', existing = null) {
	const hash = hashRecord(record);
	const sig = ml_dsa65.sign(hexToBytes(hash), kp.secretKey, { context: CONTEXT });
	const doc = existing ? { ...existing } : { alg: ALG, record, hash, signatures: [] };
	doc.signatures = [...(doc.signatures || []), { role, publicKey: kp.publicKey, signature: b64(sig), signedAt: new Date().toISOString() }];
	return doc;
}

/** Verify every signature on a document. Returns { ok, results }. */
export function verify(doc) {
	const hash = hashRecord(doc.record);
	if (hash !== doc.hash) return { ok: false, reason: 'hash mismatch', results: [] };
	const results = (doc.signatures || []).map((s) => {
		let ok;
		try {
			ok = ml_dsa65.verify(unb64(s.signature), hexToBytes(hash), hexToBytes(s.publicKey), { context: CONTEXT });
		} catch {
			ok = false;
		}
		return { role: s.role, publicKey: `${s.publicKey.slice(0, 16)}…`, ok };
	});
	return { ok: results.length > 0 && results.every((r) => r.ok), results };
}
