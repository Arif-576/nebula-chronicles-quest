CREATE TABLE public.global_scores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  wave INTEGER NOT NULL DEFAULT 1,
  ship TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.global_scores TO authenticated;
GRANT SELECT ON public.global_scores TO anon;
GRANT ALL ON public.global_scores TO service_role;
ALTER TABLE public.global_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view scores" ON public.global_scores FOR SELECT USING (true);
CREATE POLICY "Users can insert their own scores" ON public.global_scores FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE INDEX global_scores_score_idx ON public.global_scores (score DESC);