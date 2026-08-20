import { Epoch, Sonyflake, SonyflakeError, SonyflakeErrorCode } from '../src';

describe('Sonyflake', (): void => {
  const START_TIME = Date.UTC(2020, 4, 18, 0, 0, 0);
  const MACHINE_ID = 2;

  const expectCode = (fn: () => unknown, code: SonyflakeErrorCode): void => {
    let thrown: unknown;

    try {
      fn();
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(SonyflakeError);
    expect((thrown as SonyflakeError).code).toBe(code);
  };

  describe('#constructor', (): void => {
    it('should apply the upstream defaults', (): void => {
      const sonyflake = new Sonyflake({ machineId: MACHINE_ID });

      expect(sonyflake.bitsSequence).toBe(8);
      expect(sonyflake.bitsMachineId).toBe(16);
      expect(sonyflake.bitsTime).toBe(39);
      expect(sonyflake.timeUnit).toBe(10);
      expect(sonyflake.startTime).toBe(Epoch.SONYFLAKE);
      expect(sonyflake.machineId).toBe(MACHINE_ID);
    });

    it('should derive the time bits from the configured parts', (): void => {
      const sonyflake = new Sonyflake({
        bitsSequence: 12,
        bitsMachineId: 8,
        machineId: MACHINE_ID,
      });

      expect(sonyflake.bitsTime).toBe(43);
    });

    it('should reject an out of range sequence bit length', (): void => {
      expectCode(
        () => new Sonyflake({ bitsSequence: 31, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_BITS_SEQUENCE,
      );
      expectCode(
        () => new Sonyflake({ bitsSequence: -1, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_BITS_SEQUENCE,
      );
      expectCode(
        () => new Sonyflake({ bitsSequence: 8.5, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_BITS_SEQUENCE,
      );
    });

    it('should reject an out of range machine id bit length', (): void => {
      expectCode(
        () => new Sonyflake({ bitsMachineId: 31, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_BITS_MACHINE_ID,
      );
    });

    it('should reject a bit assignment leaving fewer than 32 time bits', (): void => {
      expectCode(
        () =>
          new Sonyflake({
            bitsSequence: 30,
            bitsMachineId: 30,
            machineId: 0,
          }),
        SonyflakeErrorCode.INVALID_BITS_TIME,
      );
    });

    it('should reject a time unit shorter than a millisecond', (): void => {
      expectCode(
        () => new Sonyflake({ timeUnit: 0, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_TIME_UNIT,
      );
      expectCode(
        () => new Sonyflake({ timeUnit: 0.5, machineId: MACHINE_ID }),
        SonyflakeErrorCode.INVALID_TIME_UNIT,
      );
    });

    it('should reject a start time ahead of now', (): void => {
      expectCode(
        () =>
          new Sonyflake({
            startTime: Date.now() + 60000,
            machineId: MACHINE_ID,
          }),
        SonyflakeErrorCode.START_TIME_AHEAD,
      );
    });

    it('should reject a machine id that does not fit its bit length', (): void => {
      expectCode(
        () => new Sonyflake({ bitsMachineId: 8, machineId: 256 }),
        SonyflakeErrorCode.INVALID_MACHINE_ID,
      );
      expectCode(
        () => new Sonyflake({ machineId: -1 }),
        SonyflakeErrorCode.INVALID_MACHINE_ID,
      );
    });

    it('should reject a machine id refused by checkMachineId', (): void => {
      expectCode(
        () =>
          new Sonyflake({
            machineId: MACHINE_ID,
            checkMachineId: (): boolean => false,
          }),
        SonyflakeErrorCode.INVALID_MACHINE_ID,
      );
    });
  });

  describe('#nextId', (): void => {
    it('should embed the machine id and the current time', (): void => {
      const sonyflake = new Sonyflake({
        startTime: START_TIME,
        machineId: MACHINE_ID,
      });

      const before = Date.now();
      const snowflake = sonyflake.nextId();
      const result = sonyflake.decompose(snowflake);

      expect(result.id).toBe(snowflake);
      expect(result.machineId).toBe(MACHINE_ID);
      expect(result.sequence).toBe(0);
      expect(sonyflake.toTime(snowflake)).toBeGreaterThanOrEqual(
        before - sonyflake.timeUnit,
      );
      expect(sonyflake.toTime(snowflake)).toBeLessThanOrEqual(Date.now());
    });

    it('should stay unique and monotonic past a sequence overflow', (): void => {
      // 2 sequence bits means only 4 ids fit in a time unit, so 1000 ids force
      // the overflow branch roughly 250 times.
      const sonyflake = new Sonyflake({
        bitsSequence: 2,
        startTime: START_TIME,
        machineId: MACHINE_ID,
      });

      const snowflakes = Array.from({ length: 1000 }, (): string =>
        sonyflake.nextId(),
      );

      expect(new Set(snowflakes).size).toBe(snowflakes.length);

      for (let index = 1; index < snowflakes.length; index += 1) {
        expect(BigInt(snowflakes[index])).toBeGreaterThan(
          BigInt(snowflakes[index - 1]),
        );
      }
    });
  });

  describe('#compose', (): void => {
    const sonyflake = new Sonyflake({
      startTime: START_TIME,
      machineId: MACHINE_ID,
    });

    it('should round-trip through decompose', (): void => {
      // 1 year
      const time = START_TIME + 31536000000;

      const snowflake = sonyflake.compose({
        time,
        sequence: 25,
        machineId: MACHINE_ID,
      });

      expect(sonyflake.decompose(snowflake)).toEqual({
        id: snowflake,
        time: 31536000000 / sonyflake.timeUnit,
        sequence: 25,
        machineId: MACHINE_ID,
      });
      expect(sonyflake.toTime(snowflake)).toBe(time);
    });

    it('should reject a time before the start time', (): void => {
      expectCode(
        () =>
          sonyflake.compose({
            time: START_TIME - sonyflake.timeUnit,
            sequence: 0,
            machineId: MACHINE_ID,
          }),
        SonyflakeErrorCode.START_TIME_AHEAD,
      );
    });

    it('should reject a time past the limit', (): void => {
      expectCode(
        () =>
          sonyflake.compose({
            time: START_TIME + 2 ** sonyflake.bitsTime * sonyflake.timeUnit,
            sequence: 0,
            machineId: MACHINE_ID,
          }),
        SonyflakeErrorCode.OVER_TIME_LIMIT,
      );
    });

    it('should reject an out of range sequence', (): void => {
      expectCode(
        () =>
          sonyflake.compose({
            time: START_TIME,
            sequence: 256,
            machineId: MACHINE_ID,
          }),
        SonyflakeErrorCode.INVALID_SEQUENCE,
      );
    });

    it('should reject an out of range machine id', (): void => {
      expectCode(
        () =>
          sonyflake.compose({
            time: START_TIME,
            sequence: 0,
            machineId: 65536,
          }),
        SonyflakeErrorCode.INVALID_MACHINE_ID,
      );
    });
  });

  describe('custom time unit', (): void => {
    it('should count elapsed time in the configured unit', (): void => {
      const sonyflake = new Sonyflake({
        timeUnit: 1,
        startTime: START_TIME,
        machineId: MACHINE_ID,
      });

      const time = START_TIME + 12345;

      const snowflake = sonyflake.compose({
        time,
        sequence: 0,
        machineId: MACHINE_ID,
      });

      expect(sonyflake.decompose(snowflake).time).toBe(12345);
      expect(sonyflake.toTime(snowflake)).toBe(time);
    });
  });
});
