import { computeCycleDay, computePhase, type CyclePhase } from "@/lib/cycle/phaseCalculator";

// Wellness framing only. The bowel and cramp-comfort tips are personal and single-user for now.
const PREP_WINDOW_DAYS = 14;
const MIN_ENTRIES = 3; // fewer than this is too little to call a pattern

export type Entry = { entry_date: string; energy_level: number | null; sleep_hours: number | null };
export type LoggedSymptom = { symptom: string; date: string };
export type PeriodLog = { period_start: string; notes: string | null };

const SLEEP_TIP = "Get to bed earlier.";
const TRAINING_TIP = "Swap some hard sessions for walks or mobility.";

const BASE_TIPS: Record<CyclePhase, string[]> = {
  menstrual: [
    "Keep meals warm and regular. Ginger tea and a heat patch can be comforting.",
    "Walks, stretching or child's pose are plenty today.",
    "Have layers handy in case you feel chilly or very warm.",
    "Include iron-rich foods like beef, tofu or spinach, with fruit for vitamin C.",
    "Don't skip meals, even if your appetite is off.",
  ],
  follicular: [
    "A good stretch for building strength, if your energy is there.",
    "Keep fibre at every meal so your digestion stays on a steady rhythm.",
    "Plan your meal prep and try something new.",
    "A good time to progress weights or try a harder class.",
    "Include fish twice this week.",
  ],
  ovulation: [
    "If you feel good, this can suit a harder session. Warm up well.",
    "Keep water and fibre up.",
    "Eat enough, with carbs, around training.",
    "Add broccoli, cabbage or arugula daily.",
    "Protect your sleep after late plans.",
  ],
  luteal: [
    SLEEP_TIP,
    TRAINING_TIP,
    "Fibre at every meal, water through the day, and don't skip meals.",
    "Have fish two or three times a week.",
    "Add broccoli, cabbage or Chinese broccoli daily.",
    "Keep strength work, with less max effort.",
  ],
};

const SYMPTOM_TIPS: Record<string, string> = {
  fatigue: "leave room for a lighter day and an earlier night",
  cramps: "have heat and ginger tea ready",
  bloating: "take a walk after meals and keep water up",
  headache: "stay on top of water, meals and sleep",
  "joint pain": "favour low-impact movement",
};

const phaseOn = (date: string, periodStarts: string[], cycleLength: number): CyclePhase | null => {
  const start = periodStarts.filter((s) => s <= date).sort().at(-1);
  if (!start) return null;
  const day = computeCycleDay(start, date);
  return day > cycleLength + 7 ? null : computePhase(day, cycleLength); // skip unlogged cycles
};

const average = (values: number[]): number | null =>
  values.length < MIN_ENTRIES ? null : values.reduce((sum, v) => sum + v, 0) / values.length;

// Symptoms from daily journal entries and from period-day notes, counted for one phase.
const symptomCounts = (
  phase: CyclePhase,
  periods: PeriodLog[],
  symptoms: LoggedSymptom[],
  cycleLength: number
): [string, number][] => {
  const counts = new Map<string, number>();
  const add = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);
  const starts = periods.map((p) => p.period_start);

  symptoms.filter((s) => phaseOn(s.date, starts, cycleLength) === phase).forEach((s) => add(s.symptom.toLowerCase()));

  periods.forEach(({ notes }) => {
    try {
      const days = JSON.parse(notes ?? "[]") as { day: number; symptoms?: string[] }[];
      days.forEach((d) => {
        const notePhase = d.day === 0 ? "luteal" : computePhase(d.day, cycleLength);
        if (notePhase === phase) (d.symptoms ?? []).forEach(add);
      });
    } catch {
      // older free-text notes carry no structured symptoms
    }
  });

  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

export const getPersonalTips = (
  phase: CyclePhase,
  periods: PeriodLog[],
  entries: Entry[],
  symptoms: LoggedSymptom[],
  cycleLength: number
): string[] => {
  const tips: string[] = [];
  const starts = periods.map((p) => p.period_start);
  const inPhase = entries.filter((e) => phaseOn(e.entry_date, starts, cycleLength) === phase);

  const [top] = symptomCounts(phase, periods, symptoms, cycleLength);
  if (top) {
    const [name, count] = top;
    const advice = SYMPTOM_TIPS[name] ?? "keep an eye on it and plan around it";
    tips.push(`You've logged ${name} ${count === 1 ? "once" : `${count} times`} in this phase, so ${advice}.`);
  }

  const sleep = average(inPhase.flatMap((e) => (e.sleep_hours ? [e.sleep_hours] : [])));
  if (sleep !== null) {
    tips.push(`Your sleep averages ${sleep.toFixed(1)} h in this phase${sleep < 7 ? ". Try an earlier night." : "."}`);
  }

  const energy = average(inPhase.flatMap((e) => (e.energy_level ? [e.energy_level] : [])));
  if (energy !== null) tips.push(`Your energy averages ${energy.toFixed(1)} out of 5 in this phase.`);

  return tips;
};

const GLANCE_TIPS: Record<CyclePhase, string[]> = {
  menstrual: ["Warm meals and heat", "Gentle movement", "Iron-rich foods"],
  follicular: ["Build strength", "Fibre at every meal", "Plan your meal prep"],
  ovulation: ["Train hard if you feel good", "Water and fibre", "Eat enough carbs"],
  luteal: ["Earlier nights", "Lighter training", "Fibre at every meal"],
};

// Three short points at most. In the prep window the pre-period ones take over.
export const getGlanceTips = (phase: CyclePhase, today: string, nextPeriod: string | null): string[] => {
  if (phase === "menstrual" || !nextPeriod || getPrepTips(today, nextPeriod).length === 0) return GLANCE_TIPS[phase];
  const daysToPeriod = computeCycleDay(today, nextPeriod) - 1;
  const [y, m, d] = nextPeriod.split("-").map(Number);
  const from = new Date(y, m - 1, d - 7).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  return [
    daysToPeriod > 7 ? `No alcohol from ${from}` : "No alcohol this week",
    "Earlier nights, lighter training",
    "Chia, flax or kiwi daily",
  ];
};

export const getBaseTips = (phase: CyclePhase): string[] => BASE_TIPS[phase];

// Time-sensitive reminders for the two weeks before the estimated period.
export const getPrepTips = (today: string, nextPeriod: string): string[] => {
  const daysToPeriod = computeCycleDay(today, nextPeriod) - 1;
  if (daysToPeriod < 1 || daysToPeriod > PREP_WINDOW_DAYS) return [];

  const [y, m, d] = nextPeriod.split("-").map(Number);
  const alcoholFrom = new Date(y, m - 1, d - 7).toLocaleDateString("en-CA", { month: "short", day: "numeric" });

  return [
    daysToPeriod > 7 ? `Skip alcohol from ${alcoholFrom}, the week before.` : "Skip alcohol this week.",
    SLEEP_TIP,
    TRAINING_TIP,
    "You tend to get constipated before your period: add chia, flax or kiwi daily and take a walk.",
  ];
};
