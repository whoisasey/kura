import type { CyclePhase } from "@/lib/cycle/phaseCalculator";
import type { PlanDay } from "@/lib/nutrition/phaseMealPlan";

export type Need = "fish" | "fibre" | "iron" | "greens";

export type RecipeIdea = {
  name: string;
  phase: CyclePhase;
  covers: Need[];
  ingredients: string; // about 4 servings
  steps: string;
};

export const NEED_LABELS: Record<Need, string> = {
  fish: "Omega-3 fish",
  fibre: "Fibre",
  iron: "Iron",
  greens: "Cruciferous veg",
};

const IDEAS: RecipeIdea[] = [
  // Menstrual: warm, easy, iron-rich
  {
    name: "Ginger beef and bok choy broth",
    phase: "menstrual",
    covers: ["iron", "greens"],
    ingredients: "450 g thin-sliced beef, 4 bok choy, 1.5 L broth, ginger, 2 garlic cloves, soy sauce",
    steps: "Simmer broth with ginger and garlic for 15 minutes. Add bok choy, then beef for the last 2 minutes.",
  },
  {
    name: "Lemongrass lentil soup",
    phase: "menstrual",
    covers: ["fibre", "iron"],
    ingredients: "1.5 cups red lentils, 2 lemongrass stalks, ginger, 2 carrots, 1.5 L broth, spinach, lime",
    steps: "Simmer lentils, carrot, lemongrass and ginger for 25 minutes. Stir in spinach and finish with lime.",
  },
  {
    name: "Beef and kimchi soft tofu stew",
    phase: "menstrual",
    covers: ["iron", "greens"],
    ingredients: "250 g ground beef, 2 cups kimchi, 2 packs soft tofu, gochugaru, 1 L broth, green onion",
    steps: "Brown beef with kimchi and gochugaru, add broth and simmer 15 minutes, then spoon in tofu to warm.",
  },
  {
    name: "Ginger chicken and spinach congee",
    phase: "menstrual",
    covers: ["iron"],
    ingredients: "1 cup rice, 8 cups broth, 450 g chicken thighs, ginger, spinach, green onion",
    steps: "Simmer rice, chicken and ginger for 45 minutes. Shred the chicken and stir in spinach.",
  },
  // Follicular: fresh and lighter
  {
    name: "Cold soba with sesame chicken and cucumber",
    phase: "follicular",
    covers: ["fibre"],
    ingredients: "300 g soba, 450 g chicken breast, 2 cucumbers, carrot, sesame oil, rice vinegar, soy sauce",
    steps: "Poach and shred the chicken, cook and rinse the soba, then toss everything with the dressing.",
  },
  {
    name: "Shrimp and mango rice paper rolls",
    phase: "follicular",
    covers: ["fibre"],
    ingredients: "450 g shrimp, rice paper, 1 mango, lettuce, mint, purple cabbage, peanut sauce",
    steps: "Cook the shrimp, slice the fillings thin, then soften the paper and roll.",
  },
  {
    name: "Edamame and herb grain salad",
    phase: "follicular",
    covers: ["fibre", "iron"],
    ingredients: "1.5 cups Korean multigrain mix, 2 cups edamame, snap peas, herbs, lemon, olive oil",
    steps: "Cook and cool the grains, then toss with blanched veg, herbs, lemon and oil.",
  },
  {
    name: "Lime fish tacos with cabbage slaw",
    phase: "follicular",
    covers: ["fish", "greens", "fibre"],
    ingredients: "600 g cod or trout, corn tortillas, red cabbage, lime, yogurt, cilantro, chili",
    steps: "Season and sear the fish for 3 minutes a side. Toss cabbage with lime and yogurt, then fill.",
  },
  // Ovulation: crunchy, colourful, quick
  {
    name: "Thai basil chicken with snap peas",
    phase: "ovulation",
    covers: ["fibre"],
    ingredients: "600 g ground chicken, 2 cups snap peas, 1 pepper, Thai basil, garlic, chili, oyster sauce",
    steps: "Fry garlic and chili, brown the chicken, add veg and sauce, then fold in the basil.",
  },
  {
    name: "Sesame chicken with Brussels sprouts",
    phase: "ovulation",
    covers: ["greens", "fibre"],
    ingredients: "700 g chicken thighs, 500 g Brussels sprouts, sesame oil, soy sauce, rice vinegar",
    steps: "Roast chicken and halved sprouts at 220°C for 25 minutes, then toss with the vinegar and sesame.",
  },
  {
    name: "Gochujang trout with napa cabbage",
    phase: "ovulation",
    covers: ["fish", "greens"],
    ingredients: "600 g trout, gochujang, honey, 1 small napa cabbage, garlic, sesame seeds",
    steps: "Glaze the trout and roast at 220°C for 10 minutes. Sear the cabbage with garlic to serve under it.",
  },
  {
    name: "Beef and broccoli rice bowls",
    phase: "ovulation",
    covers: ["iron", "greens"],
    ingredients: "600 g flank steak, 2 heads broccoli, garlic, ginger, soy sauce, brown rice",
    steps: "Sear sliced steak in batches, steam-fry the broccoli, then combine with the sauce over rice.",
  },
  // Luteal: fibre, fish and cruciferous veg
  {
    name: "Miso salmon tray bake with broccoli",
    phase: "luteal",
    covers: ["fish", "greens"],
    ingredients: "600 g salmon, miso, mirin, 2 heads broccoli, 2 sweet potatoes",
    steps: "Roast sweet potato 15 minutes at 220°C, add broccoli and miso-brushed salmon, roast 12 more.",
  },
  {
    name: "Ginger sardine fried rice with gai lan",
    phase: "luteal",
    covers: ["fish", "iron", "greens", "fibre"],
    ingredients: "2 tins sardines, 4 cups day-old brown rice, 1 bunch gai lan, 3 eggs, ginger, garlic",
    steps: "Fry ginger and garlic, add gai lan and eggs, then rice, and fold in the sardines.",
  },
  {
    name: "Black bean and sweet potato chili",
    phase: "luteal",
    covers: ["fibre", "iron"],
    ingredients: "2 tins black beans, 2 sweet potatoes, 1 tin tomatoes, onion, cumin, chili powder",
    steps: "Soften onion with spices, add everything else and simmer 30 minutes.",
  },
  {
    name: "Tofu, edamame and spinach stir-fry",
    phase: "luteal",
    covers: ["fibre", "iron"],
    ingredients: "2 blocks firm tofu, 2 cups edamame, spinach, soy sauce, sesame, garlic",
    steps: "Brown the tofu, add garlic and edamame, then wilt in the spinach and season.",
  },
];

const PHASE_LABELS: Record<CyclePhase, string> = {
  menstrual: "period",
  follicular: "follicular",
  ovulation: "ovulation",
  luteal: "luteal",
};

// The week's phases, the one covering the most days first.
export const getWeekPhases = (days: PlanDay[]): { phase: CyclePhase; label: string; days: number }[] => {
  const counts = new Map<CyclePhase, number>();
  days.forEach((d) => counts.set(d.phase, (counts.get(d.phase) ?? 0) + 1));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([phase, count]) => ({ phase, label: PHASE_LABELS[phase], days: count }));
};

// Takes turns between the week's phases, rotating through each list from week to week.
export const getRecipeIdeas = (days: PlanDay[], savedRecipes: string[], count = 4): RecipeIdea[] => {
  const saved = new Set(savedRecipes.map((r) => r.toLowerCase()));
  const week = Math.floor(Date.parse(`${days[0].date}T12:00:00Z`) / (7 * 86400000));

  const queues = getWeekPhases(days).map(({ phase }) => {
    const list = IDEAS.filter((i) => i.phase === phase && !saved.has(i.name.toLowerCase()));
    const offset = list.length ? (week * 2) % list.length : 0;
    return [...list.slice(offset), ...list.slice(0, offset)];
  });

  const picks: RecipeIdea[] = [];
  while (picks.length < count && queues.some((q) => q.length > 0)) {
    queues.forEach((q) => {
      const next = q.shift();
      if (next && picks.length < count) picks.push(next);
    });
  }
  return picks;
};
