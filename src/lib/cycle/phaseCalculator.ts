export type CyclePhase = "menstrual" | "follicular" | "ovulation" | "luteal";

// Canonical phase day boundaries — the single source of truth for where one
// phase ends and the next begins. Anything that needs to reason about phase
// timing (training block, AI prompts, etc.) should import these rather than
// re-deriving its own thresholds, which is how training previously drifted
// out of sync with the cycle feature's own phase math.
export const MENSTRUAL_END_DAY = 5;
export const FOLLICULAR_END_DAY = 13;
export const OVULATION_END_DAY = 16;

export const computeCycleDay = (periodStart: string, localDate?: string): number => {
  const [sy, sm, sd] = periodStart.split("-").map(Number);
  const todayStr = localDate ?? new Date().toLocaleDateString("en-CA");
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const todayMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
};

// The luteal phase stays fairly stable between cycles, so length differences are
// absorbed before ovulation: boundaries are counted back from the next period.
// A 28-day cycle yields exactly the END_DAY constants above.
export const getPhaseBoundaries = (cycleLength: number = 28) => {
  const ovulationEnd = Math.max(MENSTRUAL_END_DAY + 4, cycleLength - (28 - OVULATION_END_DAY));
  return { follicularEnd: ovulationEnd - (OVULATION_END_DAY - FOLLICULAR_END_DAY), ovulationEnd };
};

export const computePhase = (cycleDay: number, cycleLength: number = 28): CyclePhase => {
  const { follicularEnd, ovulationEnd } = getPhaseBoundaries(cycleLength);
  if (cycleDay <= MENSTRUAL_END_DAY) return "menstrual";
  if (cycleDay <= follicularEnd) return "follicular";
  if (cycleDay <= ovulationEnd) return "ovulation";
  return "luteal";
};

export const daysUntilNextPhase = (cycleDay: number, cycleLength: number = 28): number => {
  const { follicularEnd, ovulationEnd } = getPhaseBoundaries(cycleLength);
  if (cycleDay <= MENSTRUAL_END_DAY) return MENSTRUAL_END_DAY - cycleDay + 1;
  if (cycleDay <= follicularEnd) return follicularEnd - cycleDay + 1;
  if (cycleDay <= ovulationEnd) return ovulationEnd - cycleDay + 1;
  return Math.max(1, cycleLength - cycleDay + 1);
};

export const getNextPhaseLabel = (cycleDay: number, cycleLength: number = 28): string => {
  const { follicularEnd, ovulationEnd } = getPhaseBoundaries(cycleLength);
  if (cycleDay <= MENSTRUAL_END_DAY) return "follicular build";
  if (cycleDay <= follicularEnd) return "peak week";
  if (cycleDay <= ovulationEnd) return "luteal wind-down";
  return "period start";
};

// Gaps outside this range are almost always a missed or overwritten log, not a real cycle.
const MIN_CYCLE_DAYS = 21;
const MAX_CYCLE_DAYS = 45;

// Median rather than mean, so one unusual gap can't drag the estimate.
export const computeAvgCycleInterval = (periodStarts: string[]): number => {
  const sorted = [...periodStarts].sort((a, b) => (a > b ? -1 : 1));
  const intervals: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const days = Math.round(
      (new Date(sorted[i]).getTime() - new Date(sorted[i + 1]).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (days >= MIN_CYCLE_DAYS && days <= MAX_CYCLE_DAYS) intervals.push(days);
  }
  if (intervals.length === 0) return 28;
  intervals.sort((a, b) => a - b);
  const mid = Math.floor(intervals.length / 2);
  return Math.round(intervals.length % 2 ? intervals[mid] : (intervals[mid - 1] + intervals[mid]) / 2);
};

export const computePredictedNextPeriod = (periodStarts: string[]): string | null => {
  if (periodStarts.length === 0) return null;
  const sorted = [...periodStarts].sort((a, b) => (a > b ? -1 : 1));
  const interval = computeAvgCycleInterval(sorted);
  const next = new Date(sorted[0]);
  next.setUTCDate(next.getUTCDate() + interval);
  return next.toISOString().split("T")[0];
};
