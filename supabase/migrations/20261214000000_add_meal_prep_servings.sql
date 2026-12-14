-- Servings of each meal-prep protein on hand, per week.
CREATE TABLE IF NOT EXISTS meal_prep_servings (
  user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  week_start date NOT NULL,
  servings   jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);

ALTER TABLE meal_prep_servings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users manage own meal_prep_servings" ON meal_prep_servings;
CREATE POLICY "users manage own meal_prep_servings" ON meal_prep_servings
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON meal_prep_servings TO authenticated;
