/*
# Create studio_songs table

1. New Tables
- studio_songs: songs created in GRB AI Studio.
  - id (uuid, primary key)
  - title (text, required)
  - style (text): the style description used to create the song
  - lyrics (text): lyrics entered by the user (empty when instrumental)
  - instrumental (boolean): whether the song is instrumental
  - model (text): model label chosen in the studio
  - tempo (integer): beats per minute used for the preview
  - cover_hue (integer): hue used to draw the square cover art
  - shared (boolean): whether the song has been shared to GRB Gram
  - created_at (timestamptz)

2. Security
- Row level security enabled.
- The app has no sign-in, so anon and authenticated can read and insert rows.
- Updates are limited to the shared column only.
- Deletes are not permitted through the app.
*/

CREATE TABLE IF NOT EXISTS studio_songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  style text NOT NULL DEFAULT '',
  lyrics text NOT NULL DEFAULT '',
  instrumental boolean NOT NULL DEFAULT false,
  model text NOT NULL DEFAULT 'v6-mini',
  tempo integer NOT NULL,
  cover_hue integer NOT NULL DEFAULT 40,
  shared boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE studio_songs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON studio_songs TO anon, authenticated;
GRANT UPDATE (shared) ON studio_songs TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_studio_songs" ON studio_songs;
CREATE POLICY "anon_select_studio_songs" ON studio_songs FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_studio_songs" ON studio_songs;
CREATE POLICY "anon_insert_studio_songs" ON studio_songs FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_studio_songs" ON studio_songs;
CREATE POLICY "anon_update_studio_songs" ON studio_songs FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
