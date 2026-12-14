-- The app writes both columns, but the live food_library table was created without them.
ALTER TABLE food_library
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS serving_description text;
