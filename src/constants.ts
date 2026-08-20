export const Epoch = {
  UNIX: 0,
  TWITTER: 1288834974657,
  DISCORD: 1420070400000,
  /**
   * Default start time of Sonyflake v2: 2025-01-01 00:00:00 +0000 UTC.
   * Upstream v1 used 2014-09-01 (1409529600000).
   */
  SONYFLAKE: 1735689600000,
};

export const DEFAULT_BITS_SEQUENCE = 8;
export const DEFAULT_BITS_MACHINE_ID = 16;

/** Sonyflake counts elapsed time in units of 10 msec by default. */
export const DEFAULT_TIME_UNIT = 10;
export const MIN_TIME_UNIT = 1;

export const DEFAULT_START_TIME = Epoch.SONYFLAKE;

/**
 * A Sonyflake ID occupies 63 bits so that it always fits in a signed 64-bit
 * integer, which is what the Go implementation returns.
 */
export const TOTAL_BITS = 63;
export const MAX_BITS_PART = 30;
export const MIN_BITS_TIME = 32;
