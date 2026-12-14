/*
# Create gram_post_likes table

1. New Tables
- gram_post_likes: like counts for each GRB Gram post.
  - post_id (text, primary key): identifier of the feed post
  - like_count (integer, default 0, never negative)

2. Seed Data
- Each feed post starts with the same like count the app shows before any taps.

3. Security
- Row level security enabled.
- The app has no sign-in, so anon and authenticated can read rows.
- Only like_count can be updated; rows cannot be inserted or deleted through the app.
*/

CREATE TABLE IF NOT EXISTS gram_post_likes (
  post_id text PRIMARY KEY,
  like_count integer NOT NULL DEFAULT 0 CHECK (like_count >= 0)
);

ALTER TABLE gram_post_likes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON gram_post_likes TO anon, authenticated;
GRANT UPDATE (like_count) ON gram_post_likes TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_gram_post_likes" ON gram_post_likes;
CREATE POLICY "anon_select_gram_post_likes" ON gram_post_likes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_update_gram_post_likes" ON gram_post_likes;
CREATE POLICY "anon_update_gram_post_likes" ON gram_post_likes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

INSERT INTO gram_post_likes (post_id, like_count) VALUES
  ('p1', 4820),
  ('p2', 8190),
  ('p3', 3150),
  ('p4', 2430),
  ('p5', 6040),
  ('p6', 1875)
ON CONFLICT (post_id) DO NOTHING;
