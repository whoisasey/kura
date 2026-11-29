import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityType, FlexPlan } from "@/types/training";

const week = (
  weekNumber: 1 | 2 | 3 | 4,
  phase: string,
  intent: string,
  isDeload: boolean,
  days: Array<[number, ActivityType[]]>
) => ({
  weekNumber,
  phase,
  intent,
  isDeload,
  days: days.map(([dayOfWeek, activities]) => ({ dayOfWeek, activities })),
});

export const DEFAULT_FLEX_PLAN: FlexPlan = {
  scheduleType: "flex",
  weeks: [
    week(1, "Menstrual", "Recovery & gentle movement", true, [
      [0, ["heavy"]],
      [1, ["yoga"]],
      [2, ["morning_practice"]],
      [3, ["pilates"]],
      [4, ["yoga"]],
      [5, ["morning_practice"]],
      [6, []],
    ]),
    week(2, "Follicular", "Build & explore capacity", false, [
      [0, ["heavy"]],
      [1, ["run"]],
      [2, ["pilates"]],
      [3, ["morning_practice"]],
      [4, ["run"]],
      [5, ["pilates"]],
      [6, ["yoga"]],
    ]),
    week(3, "Ovulatory", "Peak performance window", false, [
      [0, ["heavy"]],
      [1, ["run", "pilates"]],
      [2, ["morning_practice"]],
      [3, ["run"]],
      [4, ["pilates"]],
      [5, ["run"]],
      [6, ["yoga"]],
    ]),
    week(4, "Luteal", "Wind down & restore", true, [
      [0, ["heavy"]],
      [1, ["yoga"]],
      [2, ["pilates"]],
      [3, ["morning_practice"]],
      [4, ["yoga"]],
      [5, ["morning_practice"]],
      [6, []],
    ]),
  ],
};

export const getFlexPlan = async (
  supabase: SupabaseClient,
  userId: string
): Promise<FlexPlan | null> => {
  const { data } = await supabase
    .from("training_plans")
    .select("plan_data")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;
  const planData = data.plan_data as Record<string, unknown>;
  if (planData?.scheduleType !== "flex") return null;
  // Old single-week format had `days` at top level — migrate to default
  if ("days" in planData && !("weeks" in planData)) return null;
  return planData as unknown as FlexPlan;
};

export const saveFlexPlan = async (
  supabase: SupabaseClient,
  userId: string,
  plan: FlexPlan
): Promise<void> => {
  const { data: existing } = await supabase
    .from("training_plans")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("training_plans")
      .update({
        plan_data: plan,
        name: "My Training",
        total_weeks: 4,
        current_week: 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await supabase.from("training_plans").insert({
      user_id: userId,
      name: "My Training",
      plan_data: plan,
      total_weeks: 4,
      current_week: 1,
      raw_source: "{}",
      source_format: "json",
    });
  }
};
