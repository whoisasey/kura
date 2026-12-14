"use client";

import { Box, Chip, CircularProgress, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import {
  addDays,
  buildWeek,
  groceryList,
  DEFAULT_PROTEINS,
  startOfWeek,
  type Servings,
} from "@/lib/nutrition/phaseMealPlan";
import { getRecipeIdeas, getWeekPhases, NEED_LABELS } from "@/lib/nutrition/recipeIdeas";
import { computeAvgCycleInterval, computePredictedNextPeriod } from "@/lib/cycle/phaseCalculator";
import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { getLast6Cycles } from "@/lib/supabase/queries/cycles";
import { getMealPrepServings, saveMealPrepServings } from "@/lib/supabase/queries/mealPrepServings";
import { getFoodLibrary } from "@/lib/supabase/queries/nutrition";

const shortDate = (date: string): string =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });

const MealPlanView = ({ userId }: { userId: string }) => {
  const [starts, setStarts] = useState<string[] | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [recipes, setRecipes] = useState<string[]>([]);
  const [byWeek, setByWeek] = useState<Record<string, Servings>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const thisWeek = startOfWeek(new Date().toLocaleDateString("en-CA"));
      try {
        setByWeek(await getMealPrepServings(supabase, userId, [thisWeek, addDays(thisWeek, 7)]));
      } catch {
        setError("Couldn't load your saved counts.");
      }
      const library = await getFoodLibrary(userId);
      // Only recipes tagged Protein feed the serving counts and the plan.
      setRecipes(library.filter((i) => i.is_meal_prep && i.category === "Protein").map((i) => i.name));
      const cycles = await getLast6Cycles(supabase, userId);
      setStarts(cycles.map((c) => c.period_start));
    };
    load();
  }, [userId]);

  if (!starts) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", pt: 4 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (starts.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
        Log a period on Cycle to see a plan.
      </Typography>
    );
  }

  const today = new Date().toLocaleDateString("en-CA");
  const nextPeriod = computePredictedNextPeriod(starts);
  const weekStart = addDays(startOfWeek(today), weekOffset * 7);
  const proteins = recipes.length > 0 ? recipes : DEFAULT_PROTEINS;
  // Ignore counts left over from recipes that have since been deleted.
  const servings = Object.fromEntries(Object.entries(byWeek[weekStart] ?? {}).filter(([p]) => proteins.includes(p)));
  const days = buildWeek(weekStart, starts[0], computeAvgCycleInterval(starts), servings, proteins);

  const setServing = (protein: string, value: string) => {
    const next = { ...servings, [protein]: Math.min(Math.max(parseInt(value, 10) || 0, 0), 30) };
    setByWeek((prev) => ({ ...prev, [weekStart]: next }));
  };

  // Saved when a field loses focus, so typing doesn't fire a write per keystroke.
  const save = async () => {
    try {
      await saveMealPrepServings(createClient(), userId, weekStart, servings);
      setError(null);
    } catch {
      setError("Couldn't save your counts. Check your connection and try again.");
    }
  };

  const counted = Object.values(servings).reduce((sum, n) => sum + n, 0);
  // Every lunch, plus every dinner that isn't fish, needs a meal-prep serving.
  const needed = days.reduce((sum, d) => sum + (d.dinner.text.startsWith("Noodle bowl") ? 2 : 1), 0);
  const prepDays = days.filter((d) => d.inPrep).length;

  return (
    <Box sx={{ px: 2, pt: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={weekOffset}
        onChange={(_, v: number | null) => v !== null && setWeekOffset(v)}
      >
        <ToggleButton value={0}>This week</ToggleButton>
        <ToggleButton value={1}>Look ahead</ToggleButton>
      </ToggleButtonGroup>

      <Typography variant="body2" color="text.secondary">
        {nextPeriod && `Next period estimated ${shortDate(nextPeriod)}. `}
        {prepDays > 0 && `${prepDays} of these 7 days fall in your 14-day pre-period prep.`}
      </Typography>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Servings you have this week
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
          {proteins.map((protein) => (
            <TextField
              key={protein}
              label={protein}
              type="number"
              size="small"
              value={servings[protein] || ""}
              onChange={(e) => setServing(protein, e.target.value)}
              onBlur={save}
              slotProps={{ htmlInput: { min: 0, max: 30, inputMode: "numeric" } }}
            />
          ))}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          {counted === 0
            ? `This week needs ${needed} servings. Enter what you have, or leave blank for a suggested pair.`
            : counted < needed
              ? `${counted} of ${needed} servings: ${needed - counted} meals short.`
              : `${needed} servings planned, ${counted - needed} spare.`}
        </Typography>
        {error && (
          <Typography variant="caption" color="error" sx={{ display: "block" }}>
            {error}
          </Typography>
        )}
      </Paper>

      {days.map((day) => (
        <Paper
          key={day.date}
          variant="outlined"
          sx={{ p: 1.5, borderColor: day.date === today ? "primary.main" : "divider" }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
            <Typography variant="subtitle2">{shortDate(day.date)}</Typography>
            <Chip
              size="small"
              variant={day.inPrep ? "filled" : "outlined"}
              label={`${day.phase} · day ${day.cycleDay}`}
            />
          </Box>
          {(["breakfast", "lunch", "dinner"] as const).map((meal) => (
            <Typography key={meal} variant="body2" sx={{ mt: 0.5 }}>
              <Box component="span" sx={{ color: "text.secondary", textTransform: "capitalize" }}>
                {meal}:{" "}
              </Box>
              {day[meal].text}
            </Typography>
          ))}
          {day.note && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
              {day.note}
            </Typography>
          )}
        </Paper>
      ))}

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Typography variant="subtitle2">Shop and prep list</Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1 }}>
          {groceryList(days).map((item) => (
            <Chip key={item} size="small" variant="outlined" label={item} />
          ))}
        </Box>
      </Paper>

      {prepDays > 0 && (
        <Typography variant="caption" color="text.secondary">
          Also for these two weeks: skip alcohol the week before, get to bed earlier, and swap some hard sessions for
          walks or mobility.
        </Typography>
      )}

      {weekOffset === 1 && (
        <Paper variant="outlined" sx={{ p: 1.5 }}>
          <Typography variant="subtitle2">New recipes to try</Typography>
          <Typography variant="caption" color="text.secondary">
            For next week:{" "}
            {getWeekPhases(days)
              .map((p) => `${p.label} (${p.days} ${p.days === 1 ? "day" : "days"})`)
              .join(", ")}
          </Typography>
          {getRecipeIdeas(days, recipes).map((idea) => (
            <Box key={idea.name} sx={{ mt: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {idea.name}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                Serves 4: {idea.ingredients}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.25 }}>
                {idea.steps}
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.75 }}>
                {idea.covers.map((n) => (
                  <Chip key={n} size="small" variant="outlined" label={NEED_LABELS[n]} />
                ))}
              </Box>
            </Box>
          ))}
        </Paper>
      )}
    </Box>
  );
};

export default MealPlanView;
