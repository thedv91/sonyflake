/**
 * CommonJS half of the runtime smoke test — it only checks that the `require`
 * condition of the `exports` map resolves to a working build. The behavioural
 * assertions live in smoke.mjs; duplicating them here would buy nothing since
 * both entry points are bundled from the same source.
 *
 * Deno is not covered: it resolves npm packages through the ESM entry.
 */
const { Sonyflake, SonyflakeError, Epoch } = require('sonyflake');

const id = new Sonyflake({ machineId: 7 }).nextId();

if (typeof id !== 'string' || !/^\d+$/.test(id)) {
  throw new Error(`smoke: nextId must return decimal digits, got ${id}`);
}

if (typeof SonyflakeError !== 'function' || typeof Epoch !== 'object') {
  throw new Error('smoke: named exports missing from the CommonJS build');
}

console.log(`smoke: ok (cjs) — sample ${id}`);
