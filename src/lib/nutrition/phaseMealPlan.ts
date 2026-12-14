import { computeCycleDay, computePhase, type CyclePhase } from "@/lib/cycle/phaseCalculator";

// Personal meal rotation and 14-day pre-period prep, adapted from The Period Lab masterclass.
// Single-user for now: move the rotation into user settings before anyone else uses the app.

export const PREP_WINDOW_DAYS = 14;

type Meal = { text: string; buy: string[] };

export type PlanDay = {
  date: string;
  cycleDay: number;
  phase: CyclePhase;
  inPrep: boolean;
  breakfast: Meal;
  lunch: Meal;
  dinner: Meal;
  note: string | null;
};

// Two proteins per week keeps the Sunday cook manageable.
const PREP_PAIRS = [
  ["Lemongrass chicken", "Miso glazed chicken"],
  ["Greek chicken", "Thai chili pepper chicken"],
] as const;

// Used until there are saved recipes to plan from.
export const DEFAULT_PROTEINS: string[] = PREP_PAIRS.flat();

export type Servings = Record<string, number>;

// Hands out the protein with the most servings left, avoiding a repeat of the last one where possible.
const takeServing = (left: Servings, avoid: string | null): string | null => {
  const options = Object.keys(left)
    .filter((p) => left[p] > 0)
    .sort((a, b) => Number(a === avoid) - Number(b === avoid) || left[b] - left[a]);
  if (options.length === 0) return null;
  left[options[0]] -= 1;
  return options[0];
};

const BREAKFAST_ADDS = [
  { add: "chia and a kiwi", buy: ["Chia seeds", "Kiwi"] },
  { add: "ground flax and berries", buy: ["Ground flax", "Berries"] },
  { add: "pumpkin seeds and a pear", buy: ["Pumpkin seeds", "Pears"] },
];

const LUNCH_SIDES = [
  { side: "Chinese broccoli with garlic", buy: ["Chinese broccoli", "Garlic"] },
  { side: "broccoli with garlic and edamame", buy: ["Broccoli", "Garlic", "Edamame"] },
  { side: "broccoli and a cabbage slaw", buy: ["Broccoli", "Cabbage"] },
];

// Indexed by weekday, Monday first. Fish lands on Tuesday, Thursday and Saturday.
const FISH_DINNERS: Record<number, Meal> = {
  1: { text: "Soba with miso salmon, bok choy and mushrooms", buy: ["Salmon", "Soba noodles", "Bok choy", "Mushrooms"] },
  3: { text: "Rice noodles with trout, cabbage and herbs", buy: ["Trout", "Rice noodles", "Cabbage", "Fresh herbs"] },
  5: { text: "Garlic noodles with sardines and arugula", buy: ["Sardines", "Noodles", "Arugula"] },
};

const NOODLE_VEG = ["bok choy", "spinach", "snap peas", "napa cabbage"];

const weekdayIndex = (date: string): number => (new Date(`${date}T12:00:00`).getDay() + 6) % 7;

export const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
};

export const startOfWeek = (date: string): string => addDays(date, -weekdayIndex(date));

// Days past the predicted start roll into the next estimated cycle.
const cycleDayFor = (date: string, periodStart: string, cycleLength: number): number => {
  const day = computeCycleDay(periodStart, date);
  return (((day - 1) % cycleLength) + cycleLength) % cycleLength + 1;
};

const noteFor = (cycleDay: number, inPrep: boolean): string | null => {
  if (cycleDay <= 2) return "Keep it warm: ginger tea, a heat patch, layers if you feel chilly, and gentle movement.";
  if (inPrep) return "Fibre at every meal, water through the day, and a walk. Don't skip meals.";
  return null;
};

export const buildWeek = (
  weekStart: string,
  periodStart: string,
  cycleLength: number,
  servings: Servings = {},
  proteins: string[] = DEFAULT_PROTEINS
): PlanDay[] => {
  const counted = Object.values(servings).some((n) => n > 0);
  const left = { ...servings };
  let last: string | null = null;
  const weekNumber = Math.floor(Date.parse(`${weekStart}T12:00:00Z`) / (7 * 86400000));
  // Two proteins a week, rotating through the list.
  const first = (weekNumber * 2) % proteins.length;
  const pair = [proteins[first], proteins[(first + 1) % proteins.length]];

  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const cycleDay = cycleDayFor(date, periodStart, cycleLength);
    const inPrep = cycleDay > cycleLength - PREP_WINDOW_DAYS;
    const breakfast = BREAKFAST_ADDS[i % BREAKFAST_ADDS.length];
    const lunch = LUNCH_SIDES[i % LUNCH_SIDES.length];
    const veg = NOODLE_VEG[i % NOODLE_VEG.length];
    // Three fish dinners in the prep window, two otherwise.
    const fish = inPrep || i !== 5 ? FISH_DINNERS[i] : undefined;
    // With a serving count, lunch and dinner draw it down; without one, use this week's pair.
    const lunchProtein: string | null = counted ? takeServing(left, last) : pair[i % 2];
    last = lunchProtein ?? last;
    const dinnerProtein: string | null = fish ? null : counted ? takeServing(left, last) : pair[(i + 1) % 2];
    last = dinnerProtein ?? last;

    return {
      date,
      cycleDay,
      phase: computePhase(cycleDay, cycleLength),
      inPrep,
      breakfast: {
        text: `Sourdough with cottage cheese, 2 egg bites, ${breakfast.add}`,
        buy: ["Sourdough", "Cottage cheese", "Egg bites", ...breakfast.buy],
      },
      lunch: {
        text: `${lunchProtein ?? "Eggs or tofu (meal prep used up)"}, brown rice with Korean grains, ${lunch.side}`,
        buy: [
          ...(counted ? (lunchProtein ? [] : ["Eggs or tofu"]) : [pair[i % 2]]),
          "Brown rice and Korean grains",
          ...lunch.buy,
        ],
      },
      dinner: fish ?? {
        text: `Noodle bowl with ${dinnerProtein ?? "eggs or tofu (meal prep used up)"}, ${veg}, then fruit`,
        buy: [
          "Noodles",
          ...(counted ? (dinnerProtein ? [] : ["Eggs or tofu"]) : [pair[(i + 1) % 2]]),
          veg.charAt(0).toUpperCase() + veg.slice(1),
          "Fruit",
        ],
      },
      note: noteFor(cycleDay, inPrep),
    };
  });
};

export const groceryList = (days: PlanDay[]): string[] =>
  [...new Set(days.flatMap((d) => [...d.breakfast.buy, ...d.lunch.buy, ...d.dinner.buy]))].sort();
