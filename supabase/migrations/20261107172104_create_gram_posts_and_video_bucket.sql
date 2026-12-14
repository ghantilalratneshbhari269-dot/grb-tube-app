/*
# Create user-uploaded GRB Gram posts and video bucket

1. New Tables
- gram_posts: posts created by visitors from the GRB Gram upload form.
  - id (uuid, primary key)
  - caption (text, 1 to 280 characters)
  - video_path (text, path of the clip inside the gram-videos bucket)
  - created_at (timestamp)

2. New Storage
- gram-videos bucket: public read, 50 MB per file, MP4, WebM, or QuickTime only.

3. Triggers
- Every new gram_posts row gets a matching like counter in gram_post_likes starting at 0, so the existing like button works on new posts.

4. Security
- Row level security enabled on gram_posts. The app has no sign-in, so anon and authenticated can read and create posts.
- No update or delete access is granted to the app.
- Storage: anon and authenticated can upload objects only into gram-videos. Public read comes from the bucket setting.
- The trigger function is not callable by app roles.
*/

CREATE TABLE IF NOT EXISTS gram_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caption text NOT NULL CHECK (char_length(caption) BETWEEN 1 AND 280),
  video_path text NOT NULL CHECK (char_length(video_path) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS gram_posts_created_at_idx ON gram_posts (created_at DESC);

ALTER TABLE gram_posts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON gram_posts TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_gram_posts" ON gram_posts;
CREATE POLICY "anon_select_gram_posts" ON gram_posts FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_gram_posts" ON gram_posts;
CREATE POLICY "anon_insert_gram_posts" ON gram_posts FOR INSERT
  TO anon, authenticated WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.gram_post_init_likes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.gram_post_likes (post_id, like_count)
  VALUES (NEW.id::text, 0)
  ON CONFLICT (post_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.gram_post_init_likes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS gram_posts_init_likes ON gram_posts;
CREATE TRIGGER gram_posts_init_likes
  AFTER INSERT ON gram_posts
  FOR EACH ROW EXECUTE FUNCTION public.gram_post_init_likes();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gram-videos',
  'gram-videos',
  true,
  52428800,
  ARRAY['video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "anon_insert_gram_videos" ON storage.objects;
CREATE POLICY "anon_insert_gram_videos" ON storage.objects FOR INSERT
  TO anon, authenticated WITH CHECK (bucket_id = 'gram-videos');
