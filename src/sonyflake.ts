import {
  DEFAULT_BITS_MACHINE_ID,
  DEFAULT_BITS_SEQUENCE,
  DEFAULT_START_TIME,
  DEFAULT_TIME_UNIT,
  MAX_BITS_PART,
  MIN_BITS_TIME,
  MIN_TIME_UNIT,
  TOTAL_BITS,
} from './constants';
import { SonyflakeError, SonyflakeErrorCode } from './errors';
import { now } from './helpers';
import type {
  DecomposedSonyflake,
  Snowflake,
  SonyflakeComposeOptions,
  SonyflakeOptions,
} from './interfaces';

/**
 * Go constrains the bit lengths and the sequence to integer types; TypeScript
 * only has `number`, so a fractional value would otherwise slip through and
 * silently corrupt every id this instance produces.
 */
const isInRange = (value: number, max: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= max;

export class Sonyflake {
  /**
   * Bit length of the time part, derived from the two configurable parts
   */
  public readonly bitsTime: number;

  /**
   * Bit length of the sequence number
   */
  public readonly bitsSequence: number;

  /**
   * Bit length of the machine id
   */
  public readonly bitsMachineId: number;

  /**
   * Time unit in milliseconds
   */
  public readonly timeUnit: number;

  /**
   * Unix time in milliseconds since which the elapsed time is counted
   */
  public readonly startTime: number;

  /**
   * Unique id of this instance
   */
  public readonly machineId: number;

  /**
   * `startTime` expressed in `timeUnit`s, which is what every elapsed-time
   * computation actually works with
   */
  private readonly startTimeUnits: number;

  private readonly maxSequence: number;

  private readonly maxMachineId: number;

  private readonly maxElapsedTime: number;

  private readonly timeShift: bigint;

  private readonly machineIdShift: bigint;

  private readonly sequenceMask: bigint;

  private readonly machineIdMask: bigint;

  /**
   * Elapsed time of the last generated id, counted in `timeUnit`s
   */
  private elapsedTime = 0;

  /**
   * Sequence within the current `elapsedTime`
   */
  private sequence: number;

  /**
   * Constructor
   */
  public constructor({
    bitsSequence = DEFAULT_BITS_SEQUENCE,
    bitsMachineId = DEFAULT_BITS_MACHINE_ID,
    timeUnit = DEFAULT_TIME_UNIT,
    startTime = DEFAULT_START_TIME,
    machineId,
    checkMachineId,
  }: SonyflakeOptions) {
    if (!isInRange(bitsSequence, MAX_BITS_PART)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_BITS_SEQUENCE);
    }

    if (!isInRange(bitsMachineId, MAX_BITS_PART)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_BITS_MACHINE_ID);
    }

    if (!Number.isInteger(timeUnit) || timeUnit < MIN_TIME_UNIT) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_TIME_UNIT);
    }

    // A fractional start time is harmless once floored into time units, but
    // NaN would silently poison every id, so only finiteness is required here.
    if (!Number.isFinite(startTime) || startTime > now()) {
      throw new SonyflakeError(SonyflakeErrorCode.START_TIME_AHEAD);
    }

    this.bitsSequence = bitsSequence;
    this.bitsMachineId = bitsMachineId;
    this.bitsTime = TOTAL_BITS - bitsSequence - bitsMachineId;

    if (this.bitsTime < MIN_BITS_TIME) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_BITS_TIME);
    }

    this.timeUnit = timeUnit;
    this.startTime = startTime;
    this.startTimeUnits = this.toInternalTime(startTime);

    // Every bound is a power of two, so `2 ** bits` stays exact as a double
    // even at the 63-bit end where a plain `1 << bits` would have overflowed.
    this.maxSequence = 2 ** bitsSequence - 1;
    this.maxMachineId = 2 ** bitsMachineId - 1;
    this.maxElapsedTime = 2 ** this.bitsTime;

    this.timeShift = BigInt(bitsSequence + bitsMachineId);
    this.machineIdShift = BigInt(bitsMachineId);
    this.sequenceMask = BigInt(this.maxSequence);
    this.machineIdMask = BigInt(this.maxMachineId);

    if (!isInRange(machineId, this.maxMachineId)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_MACHINE_ID);
    }

    if (checkMachineId && !checkMachineId(machineId)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_MACHINE_ID);
    }

    this.machineId = machineId;

    // Starting at the mask makes the very first nextId() roll over into a
    // fresh sequence, matching the Go implementation.
    this.sequence = this.maxSequence;
  }

  /**
   * Generate the next unique Sonyflake
   */
  public nextId(): Snowflake {
    const current = this.currentElapsedTime();

    if (this.elapsedTime < current) {
      this.elapsedTime = current;
      this.sequence = 0;
    } else {
      this.sequence = (this.sequence + 1) & this.maxSequence;

      if (this.sequence === 0) {
        // Upstream sleeps here until the wall clock catches up. A single JS
        // thread cannot block without stalling the event loop, so we borrow
        // from the future instead: ids stay unique and monotonic, only the
        // embedded time may run ahead of Date.now() while a burst exceeds
        // 2^bitsSequence ids per time unit.
        this.elapsedTime += 1;
      }
    }

    return this.toId();
  }

  /**
   * Create a Sonyflake from its parts
   */
  public compose({
    time,
    sequence,
    machineId,
  }: SonyflakeComposeOptions): Snowflake {
    const elapsedTime = this.toInternalTime(time) - this.startTimeUnits;

    if (elapsedTime < 0) {
      throw new SonyflakeError(SonyflakeErrorCode.START_TIME_AHEAD);
    }

    if (elapsedTime >= this.maxElapsedTime) {
      throw new SonyflakeError(SonyflakeErrorCode.OVER_TIME_LIMIT);
    }

    if (!isInRange(sequence, this.maxSequence)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_SEQUENCE);
    }

    if (!isInRange(machineId, this.maxMachineId)) {
      throw new SonyflakeError(SonyflakeErrorCode.INVALID_MACHINE_ID);
    }

    return this.encode(elapsedTime, sequence, machineId);
  }

  /**
   * Decompose a Sonyflake into its parts
   */
  public decompose(snowflake: Snowflake): DecomposedSonyflake {
    const id = BigInt(snowflake);

    return {
      id: snowflake,
      time: Number(id >> this.timeShift),
      sequence: Number((id >> this.machineIdShift) & this.sequenceMask),
      machineId: Number(id & this.machineIdMask),
    };
  }

  /**
   * Unix time in milliseconds at which the given Sonyflake was generated
   */
  public toTime(snowflake: Snowflake): number {
    const elapsedTime = Number(BigInt(snowflake) >> this.timeShift);

    return (this.startTimeUnits + elapsedTime) * this.timeUnit;
  }

  private toInternalTime(time: number): number {
    return Math.floor(time / this.timeUnit);
  }

  private currentElapsedTime(): number {
    return this.toInternalTime(now()) - this.startTimeUnits;
  }

  private toId(): Snowflake {
    if (this.elapsedTime >= this.maxElapsedTime) {
      throw new SonyflakeError(SonyflakeErrorCode.OVER_TIME_LIMIT);
    }

    return this.encode(this.elapsedTime, this.sequence, this.machineId);
  }

  private encode(
    elapsedTime: number,
    sequence: number,
    machineId: number,
  ): Snowflake {
    return (
      (BigInt(elapsedTime) << this.timeShift) |
      (BigInt(sequence) << this.machineIdShift) |
      BigInt(machineId)
    ).toString();
  }
}
