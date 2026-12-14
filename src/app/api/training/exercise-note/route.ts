import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { getFlexPlan } from "@/lib/training/flexScheduleService";
import { ACTIVITY_OPTIONS } from "@/types/training";
import type { CyclePhase } from "@/lib/cycle/phaseCalculator";

const anthropic = new Anthropic();

export const maxDuration = 30;

// The card renders plain text, so drop any bold title or markers the model adds.
const toPlainText = (note: string): string =>
  note.replace(/^\s*(\*\*[^*\n]+\*\*|#+[^\n]*)\s+/, "").replace(/\*\*/g, "").trim();

const SYSTEM_PROMPT = `You are a wellness-aware training coach embedded in Kura, a personal health app.
The user is a 34-year-old woman following a 4-week cycle-synced training block with physio-prescribed unilateral work for right glute activation and hip extension.

Write 2–3 sentences of specific, practical movement guidance for the activities she has added for today, based on her cycle phase.

Rules:
- Cover only the activities listed for today. Never mention a session, class or equipment that is not listed
- Mention the right glute physio cues only if a listed activity involves strength or pilates work
- Reference the relevant hormone(s) as what is typical for this phase. Her hormone levels are not measured, so never state them as fact or claim ovulation or a surge is happening
- Give one concrete, actionable cue (e.g. a pace strategy, load adjustment, or focus point)
- Plain text only: no title, heading or markdown
- Stay in wellness territory — no diagnostic language
- Do not be generically encouraging; be specific and useful`;

export const GET = async (request: Request): Promise<Response> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const phase = searchParams.get("phase") as CyclePhase | null;
  const cycleDay = searchParams.get("cycleDay");
  const blockWeekNum = parseInt(searchParams.get("blockWeek") ?? "1", 10);
  // The client's local date: the server runs in UTC, which is already "tomorrow" on Toronto evenings.
  const today = searchParams.get("date") ?? new Date().toLocaleDateString("en-CA");

  if (!phase) return Response.json({ error: "phase required" }, { status: 400 });

  // Only write a note for activities she has actually added, never for the default template.
  const plan = await getFlexPlan(supabase, user.id);
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const week = plan?.weeks.find(w => w.weekNumber === blockWeekNum);
  const activities = week?.days.find(d => d.dayOfWeek === dow)?.activities ?? [];

  if (activities.length === 0) return Response.json({ note: null });

  // Cache check — keyed on day, phase and activities, so a change to any of them gets a new note
  const cacheKey = `daily_exercise_note:${today}:${phase}:${[...activities].sort().join("+")}`;
  const { data: cached } = await supabase
    .from("workout_ai_suggestions")
    .select("suggestion_text")
    .eq("user_id", user.id)
    .eq("suggestion_type", cacheKey)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cached) return Response.json({ note: toPlainText(cached.suggestion_text) });

  // Cache miss — build context and call Claude
  const activityLabels = activities
    .map(a => ACTIVITY_OPTIONS.find(o => o.type === a)?.label ?? a)
    .join(" + ");

  // Fetch today's journal entry for energy/mood if it exists
  const { data: journal } = await supabase
    .from("journal_entries")
    .select("mood, energy_level, sleep_hours")
    .eq("user_id", user.id)
    .eq("entry_date", today)
    .maybeSingle();

  const moodStr = journal?.mood ? `mood ${journal.mood}/5` : null;
  const energyStr = journal?.energy_level ? `energy ${journal.energy_level}/5` : null;
  const sleepStr = journal?.sleep_hours ? `sleep ${journal.sleep_hours}h` : null;
  const journalContext = [moodStr, energyStr, sleepStr].filter(Boolean).join(", ");

  const userMessage = `Training block: 4-week cycle-synced, Week ${blockWeekNum} of 4${week?.phase ? ` (${week.phase})` : ""}
Today's activities: ${activityLabels}
Cycle phase: ${phase}, day ${cycleDay ?? "unknown"}${journalContext ? `\nToday's check-in: ${journalContext}` : ""}

Write a specific movement note for today's activities.`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 256,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
  });

  const note = message.content[0].type === "text" ? toPlainText(message.content[0].text) : null;
  if (!note) return Response.json({ note: null });

  // Persist to cache
  await supabase.from("workout_ai_suggestions").insert({
    user_id: user.id,
    session_id: null,
    cycle_phase: phase,
    cycle_day: cycleDay ? parseInt(cycleDay, 10) : null,
    mood_score: journal?.mood ? parseInt(journal.mood as string, 10) : null,
    energy_score: journal?.energy_level ?? null,
    suggestion_text: note,
    suggestion_type: cacheKey,
  });

  return Response.json({ note });
};
