export interface FixedTimestepState {
  accumulatorSec: number;
  tickCount: number;
  simTimeSec: number;
}

export interface FixedTimestepStepResult {
  ticksExecuted: number;
  alpha: number;
  simTimeSec: number;
  tickCount: number;
}

/**
 * Pure fixed-timestep accumulator advance function (headless & unit-testable).
 * Clamps incoming frame delta so background tab switches cannot cause spiral-of-death ticks.
 */
export function advanceFixedAccumulator(
  state: FixedTimestepState,
  rawDeltaSec: number,
  fixedDtSec: number,
  maxDeltaSec: number,
  maxStepsPerFrame: number,
  onFixedStep: (fixedDtSec: number, tickIndex: number, simTimeSec: number) => void
): FixedTimestepStepResult {
  const clampedDt = Math.max(0, Math.min(rawDeltaSec, maxDeltaSec));
  state.accumulatorSec += clampedDt;

  let ticksExecuted = 0;
  while (state.accumulatorSec >= fixedDtSec && ticksExecuted < maxStepsPerFrame) {
    state.accumulatorSec -= fixedDtSec;
    state.tickCount += 1;
    state.simTimeSec += fixedDtSec;
    ticksExecuted += 1;
    onFixedStep(fixedDtSec, state.tickCount, state.simTimeSec);
  }

  // Drop excess remainder if hit maxStepsPerFrame guard
  if (ticksExecuted >= maxStepsPerFrame && state.accumulatorSec > fixedDtSec) {
    state.accumulatorSec = fixedDtSec * 0.5;
  }

  return {
    ticksExecuted,
    alpha: Math.max(0, Math.min(1, state.accumulatorSec / fixedDtSec)),
    simTimeSec: state.simTimeSec,
    tickCount: state.tickCount,
  };
}

/**
 * Framework-agnostic fixed-timestep game loop controller.
 */
export class FixedTimestepLoop {
  public readonly fixedDtSec: number;
  private readonly maxDeltaSec: number;
  private readonly maxStepsPerFrame: number;
  private readonly state: FixedTimestepState = {
    accumulatorSec: 0,
    tickCount: 0,
    simTimeSec: 0,
  };

  constructor(
    tickRateHz: number = 30,
    maxDeltaSec: number = 0.1,
    maxStepsPerFrame: number = 5
  ) {
    this.fixedDtSec = 1 / Math.max(1, tickRateHz);
    this.maxDeltaSec = maxDeltaSec;
    this.maxStepsPerFrame = maxStepsPerFrame;
  }

  public step(
    rawDeltaSec: number,
    onFixedStep: (fixedDtSec: number, tickIndex: number, simTimeSec: number) => void
  ): FixedTimestepStepResult {
    return advanceFixedAccumulator(
      this.state,
      rawDeltaSec,
      this.fixedDtSec,
      this.maxDeltaSec,
      this.maxStepsPerFrame,
      onFixedStep
    );
  }

  public getSnapshot(): Readonly<FixedTimestepState> {
    return { ...this.state };
  }

  public reset(): void {
    this.state.accumulatorSec = 0;
    this.state.tickCount = 0;
    this.state.simTimeSec = 0;
  }
}
