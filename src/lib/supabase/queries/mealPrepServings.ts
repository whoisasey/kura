import type { SupabaseClient } from "@supabase/supabase-js";
import type { Servings } from "@/lib/nutrition/phaseMealPlan";

export const getMealPrepServings = async (
  supabase: SupabaseClient,
  userId: string,
  weekStarts: string[]
): Promise<Record<string, Servings>> => {
  const { data, error } = await supabase
    .from("meal_prep_servings")
    .select("week_start, servings")
    .eq("user_id", userId)
    .in("week_start", weekStarts);
  if (error) throw new Error(error.message);
  return Object.fromEntries(
    (data as { week_start: string; servings: Servings }[]).map((r) => [r.week_start, r.servings])
  );
};

export const saveMealPrepServings = async (
  supabase: SupabaseClient,
  userId: string,
  weekStart: string,
  servings: Servings
): Promise<void> => {
  const { error } = await supabase
    .from("meal_prep_servings")
    .upsert({ user_id: userId, week_start: weekStart, servings, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
};
