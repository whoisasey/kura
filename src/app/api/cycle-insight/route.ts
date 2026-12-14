import { CYCLE_SYSTEM_PROMPT, buildCycleUserMessage } from "@/lib/claude/cyclePrompt";
import type { CycleInsight, JournalEntry } from "@/types/index";
import { computeAvgCycleInterval, computeCycleDay, computePhase, daysUntilNextPhase } from "@/lib/cycle/phaseCalculator";
import { getLast6Cycles, getLatestCycle } from "@/lib/supabase/queries/cycles";
import { getLatestCachedInsight, getTodayCycleInsight } from "@/lib/supabase/queries/predictions";

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";

const anthropic = new Anthropic();

const noCache = { headers: { "Cache-Control": "no-store" } };

// The model sometimes omits list fields, which crashes the cards that read them.
// Applied to cached rows too, since those were stored unchecked.
const withDefaults = (i: CycleInsight): CycleInsight => ({
  ...i,
  hormone_note: { ...i.hormone_note, what_to_expect: i.hormone_note?.what_to_expect ?? [] },
  transition_briefing: { ...i.transition_briefing, how_to_prepare: i.transition_briefing?.how_to_prepare ?? [] },
});

export const maxDuration = 60;

export const GET = async (request: Request): Promise<Response> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "unauthorized" }, { status: 401, ...noCache });
  }

  const { searchParams } = new URL(request.url);
  const today = searchParams.get("date") ?? new Date().toLocaleDateString("en-CA");

  // 1. Cache check — recompute positional fields so day/phase never drift
  const cached = await getTodayCycleInsight(supabase, user.id, today);
  if (cached) {
    const [cachedCycle, cachedHistory] = await Promise.all([
      getLatestCycle(supabase, user.id),
      getLast6Cycles(supabase, user.id),
    ]);
    if (cachedCycle) {
      const freshDay = computeCycleDay(cachedCycle.period_start, today);
      const avgLen = computeAvgCycleInterval(cachedHistory.map(c => c.period_start));
      const freshPhase = computePhase(freshDay, avgLen);

      // The cached insight's prose (hormone_note, what_to_expect, transition
      // briefing text, etc.) describes whatever phase/day was true when it was
      // generated. If the underlying cycle data has since changed (e.g. a new
      // period was logged later the same day) and that no longer matches, the
      // cached text is stale — patching just the numeric fields would show a
      // correct header over a wrong narrative. Treat it as a cache miss instead.
      if (freshPhase === cached.phase && freshDay === cached.cycle_day) {
        const freshDaysLeft = daysUntilNextPhase(freshDay, avgLen);
        const recomputedForecast = cached.symptom_forecast
          ? {
              upcoming: cached.symptom_forecast.upcoming
                .map(item => ({ ...item, days_away: item.likely_day - freshDay }))
                .filter(item => item.days_away >= 0 && item.days_away <= 14),
            }
          : null;
        return Response.json(withDefaults({
          ...cached,
          cycle_day: freshDay,
          phase: freshPhase,
          days_until_next_phase: freshDaysLeft,
          symptom_forecast: recomputedForecast?.upcoming.length ? recomputedForecast : null,
          transition_briefing: {
            ...cached.transition_briefing,
            arriving_in_days: freshDaysLeft,
          },
        }), noCache);
      }
      // Cached insight no longer matches the current cycle data — fall through to a fresh call
    }
    // Can't recompute without a cycle — fall through to fresh call
  }

  // 2. Cache miss — fetch data
  const localDateObj = new Date(today + "T00:00:00");
  const ninetyDaysAgo = new Date(today + "T00:00:00");
  ninetyDaysAgo.setDate(localDateObj.getDate() - 90);
  const ninetyDaysAgoStr = ninetyDaysAgo.toLocaleDateString("en-CA");
  const sevenDaysAgo = new Date(today + "T00:00:00");
  sevenDaysAgo.setDate(localDateObj.getDate() - 7);
  const sevenDaysAgoStr = sevenDaysAgo.toLocaleDateString("en-CA");

  const [latestCycle, cycles, journalRes, symptomRes] = await Promise.all([
    getLatestCycle(supabase, user.id),
    getLast6Cycles(supabase, user.id),
    supabase
      .from("journal_entries")
      .select(
        "id, user_id, entry_date, mood, energy_level, sleep_hours, stress_level, hydration_level, notes, updated_at"
      )
      .eq("user_id", user.id)
      .gte("entry_date", sevenDaysAgoStr)
      .order("entry_date", { ascending: false })
      .limit(7),
    supabase
      .from("journal_entries")
      .select("entry_date, symptoms(symptom, severity)")
      .eq("user_id", user.id)
      .gte("entry_date", ninetyDaysAgoStr)
      .order("entry_date", { ascending: false }),
  ]);

  // 3. No cycles logged yet
  if (!latestCycle) {
    return Response.json({ noData: true }, noCache);
  }

  const journalEntries: JournalEntry[] = (journalRes.data ?? []) as JournalEntry[];
  const journalWithSymptoms = (symptomRes.data ?? []) as Array<{
    entry_date: string;
    symptoms: Array<{ symptom: string; severity: number }>;
  }>;
  const cycleDay = computeCycleDay(latestCycle.period_start, today);
  const avgCycleLength = computeAvgCycleInterval(cycles.map(c => c.period_start));
  const phase = computePhase(cycleDay, avgCycleLength);
  const daysLeft = daysUntilNextPhase(cycleDay, avgCycleLength);
  const tomorrowCycleDay = cycleDay + 1;
  const tomorrowPhase = computePhase(tomorrowCycleDay, avgCycleLength);

  // 4. Build prompt and call Claude
  const userMessage = buildCycleUserMessage({
    today,
    cycleDay,
    phase,
    tomorrowCycleDay,
    tomorrowPhase,
    cycles,
    journalEntries,
    journalWithSymptoms,
  });

  let insight: CycleInsight;

  try {
    const message = await anthropic.messages.create(
      {
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1536,
        system: CYCLE_SYSTEM_PROMPT,
        messages: [
          { role: "user", content: userMessage },
          { role: "assistant", content: "{" },
        ],
      },
      process.env.NODE_ENV === "production" ? { timeout: 25000 } : undefined
    );

    const raw = message.content[0].type === "text" ? message.content[0].text : "";
    // Prepend the prefill character we injected, then strip any accidental markdown fences
    const text = ("{" + raw)
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const parsed = JSON.parse(text) as CycleInsight;

    // Recompute days_away from likely_day — never trust Claude's arithmetic
    const recomputedForecast = parsed.symptom_forecast
      ? {
          upcoming: parsed.symptom_forecast.upcoming
            .map(item => ({ ...item, days_away: item.likely_day - cycleDay }))
            .filter(item => item.days_away >= 0 && item.days_away <= 14),
        }
      : null;

    // Ensure computed fields match server-side values
    insight = withDefaults({
      ...parsed,
      cycle_day: cycleDay,
      phase,
      days_until_next_phase: daysLeft,
      symptom_forecast: recomputedForecast?.upcoming.length ? recomputedForecast : null,
      transition_briefing: {
        ...parsed.transition_briefing,
        arriving_in_days: daysLeft,
      },
    });
  } catch (err) {
    console.error("[cycle-insight] Claude call failed:", err);

    // Fallback: return last cached insight regardless of date, with recomputed positional fields
    const stale = await getLatestCachedInsight(supabase, user.id);
    if (stale) {
      const freshDay = computeCycleDay(latestCycle.period_start, today);
      const avgLen = computeAvgCycleInterval(cycles.map(c => c.period_start));
      const freshDaysLeft = daysUntilNextPhase(freshDay, avgLen);
      const recomputedForecast = stale.symptom_forecast
        ? {
            upcoming: stale.symptom_forecast.upcoming
              .map(item => ({ ...item, days_away: item.likely_day - freshDay }))
              .filter(item => item.days_away >= 0 && item.days_away <= 14),
          }
        : null;
      return Response.json(withDefaults({
        ...stale,
        cycle_day: freshDay,
        phase: computePhase(freshDay, avgLen),
        days_until_next_phase: freshDaysLeft,
        symptom_forecast: recomputedForecast?.upcoming.length ? recomputedForecast : null,
        transition_briefing: {
          ...stale.transition_briefing,
          arriving_in_days: freshDaysLeft,
        },
      }), noCache);
    }

    return Response.json({ error: "insight_failed" }, { status: 500, ...noCache });
  }

  // 5. Persist to predictions table — one row per user per day, overwritten if the
  // cache was invalidated above (stale cycle data) so later loads today pick up this insight.
  try {
    const { data: existing } = await supabase
      .from("predictions")
      .select("id")
      .eq("user_id", user.id)
      .eq("prediction_date", today)
      .eq("call_type", "cycle_insight")
      .maybeSingle();

    if (!existing) {
      const { error: insertError } = await supabase.from("predictions").insert({
        user_id: user.id,
        prediction_date: today,
        call_type: "cycle_insight",
        phase: insight.phase,
        hormone_note: JSON.stringify(insight),
      });
      if (insertError) console.error("[cycle-insight] insert error:", insertError);
    } else {
      const { error: updateError } = await supabase
        .from("predictions")
        .update({ phase: insight.phase, hormone_note: JSON.stringify(insight) })
        .eq("id", existing.id);
      if (updateError) console.error("[cycle-insight] update error:", updateError);
    }
  } catch (err) {
    console.error("[cycle-insight] persist failed:", err);
    // Non-fatal — still return the insight
  }

  return Response.json(insight, noCache);
};
