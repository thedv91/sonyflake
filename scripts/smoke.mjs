/**
 * Runtime smoke test for the built package.
 *
 * Run it on every runtime the README claims support for — `node`, `bun` and
 * `deno run --allow-read` all execute this file as-is. It imports through the
 * package name rather than `../lib/index.js` so that the `exports` map is
 * exercised too, and it deliberately uses no host API beyond `console`, so a
 * failure here means the package broke, not the harness.
 *
 * Requires `pnpm build` first.
 */
import Sonyflake, {
  Epoch,
  SonyflakeError,
  SonyflakeErrorCode,
} from 'sonyflake';

const assert = (condition, message) => {
  if (!condition) throw new Error(`smoke: ${message}`);
};

const machineId = 42;
const sonyflake = new Sonyflake({ machineId });

const id = sonyflake.nextId();
assert(typeof id === 'string', 'nextId must return a string');
assert(/^\d+$/.test(id), `nextId must return decimal digits, got ${id}`);

const parts = sonyflake.decompose(id);
assert(parts.machineId === machineId, 'decompose must recover the machine id');
assert(
  sonyflake.compose({
    time: sonyflake.toTime(id),
    sequence: parts.sequence,
    machineId: parts.machineId,
  }) === id,
  'compose must be the inverse of decompose',
);

const drift = Math.abs(sonyflake.toTime(id) - Date.now());
assert(drift < 60_000, `toTime drifted ${drift}ms from the wall clock`);

// A burst larger than 2^bitsSequence forces the overflow branch, which is the
// one place where uniqueness could regress.
const ids = [];
for (let index = 0; index < 1000; index += 1) ids.push(sonyflake.nextId());

assert(new Set(ids).size === ids.length, 'ids must be unique under a burst');
assert(
  ids.every(
    (value, index) => index === 0 || BigInt(value) > BigInt(ids[index - 1]),
  ),
  'ids must increase monotonically',
);

let thrown;
try {
  new Sonyflake({ machineId: 2 ** 16 });
} catch (error) {
  thrown = error;
}

assert(
  thrown instanceof SonyflakeError,
  'an out-of-range machine id must throw',
);
assert(
  thrown.code === SonyflakeErrorCode.INVALID_MACHINE_ID,
  `unexpected error code ${thrown.code}`,
);

assert(Epoch.SONYFLAKE === 1735689600000, 'Epoch.SONYFLAKE must be 2025-01-01');

console.log(`smoke: ok (esm) — ${ids.length + 1} ids, sample ${id}`);
