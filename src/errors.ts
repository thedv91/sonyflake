export const SonyflakeErrorCode = {
  INVALID_BITS_TIME: 'INVALID_BITS_TIME',
  INVALID_BITS_SEQUENCE: 'INVALID_BITS_SEQUENCE',
  INVALID_BITS_MACHINE_ID: 'INVALID_BITS_MACHINE_ID',
  INVALID_TIME_UNIT: 'INVALID_TIME_UNIT',
  INVALID_SEQUENCE: 'INVALID_SEQUENCE',
  INVALID_MACHINE_ID: 'INVALID_MACHINE_ID',
  START_TIME_AHEAD: 'START_TIME_AHEAD',
  OVER_TIME_LIMIT: 'OVER_TIME_LIMIT',
} as const;

export type SonyflakeErrorCode =
  (typeof SonyflakeErrorCode)[keyof typeof SonyflakeErrorCode];

/**
 * Messages are copied verbatim from the error values exported by
 * github.com/sony/sonyflake/v2 so that both implementations report the same
 * text. Keep them in sync when upstream changes.
 */
const ERROR_MESSAGES: Record<SonyflakeErrorCode, string> = {
  INVALID_BITS_TIME: 'bit length for time must be 32 or more',
  INVALID_BITS_SEQUENCE: 'invalid bit length for sequence number',
  INVALID_BITS_MACHINE_ID: 'invalid bit length for machine id',
  INVALID_TIME_UNIT: 'invalid time unit',
  INVALID_SEQUENCE: 'invalid sequence number',
  INVALID_MACHINE_ID: 'invalid machine id',
  START_TIME_AHEAD: 'start time is ahead',
  OVER_TIME_LIMIT: 'over the time limit',
};

export class SonyflakeError extends Error {
  public readonly code: SonyflakeErrorCode;

  public constructor(code: SonyflakeErrorCode) {
    super(ERROR_MESSAGES[code]);

    this.name = 'SonyflakeError';
    this.code = code;
  }
}
