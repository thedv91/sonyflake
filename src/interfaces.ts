export type Snowflake = string;

export interface SonyflakeOptions {
  /**
   * Bit length of the sequence number, 0 to 30. Defaults to 8.
   */
  bitsSequence?: number;

  /**
   * Bit length of the machine id, 0 to 30. Defaults to 16.
   */
  bitsMachineId?: number;

  /**
   * Time unit in milliseconds, 1 or more. Defaults to 10.
   */
  timeUnit?: number;

  /**
   * Unix time in milliseconds since which the elapsed time is counted.
   * Defaults to `Epoch.SONYFLAKE` (2025-01-01 UTC).
   */
  startTime?: number;

  /**
   * Unique id of this Sonyflake instance, 0 to 2^bitsMachineId - 1.
   */
  machineId: number;

  /**
   * Validates the uniqueness of the machine id. When it returns false the
   * instance is not created.
   */
  checkMachineId?: (machineId: number) => boolean;
}

export interface SonyflakeComposeOptions {
  /**
   * Unix time in milliseconds at which the id is to be generated.
   */
  time: number;

  sequence: number;

  machineId: number;
}

export interface DecomposedSonyflake {
  id: Snowflake;

  /**
   * Elapsed time since `startTime`, counted in `timeUnit`s. Use `toTime` to
   * turn an id back into a Unix time in milliseconds.
   */
  time: number;

  sequence: number;

  machineId: number;
}
