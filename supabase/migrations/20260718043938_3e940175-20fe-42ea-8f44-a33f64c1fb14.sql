
CREATE TABLE public.daily_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  score integer NOT NULL DEFAULT 0,
  wave integer NOT NULL DEFAULT 1,
  ship text,
  challenge_id text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day)
);

GRANT SELECT ON public.daily_scores TO anon;
GRANT SELECT, INSERT, UPDATE ON public.daily_scores TO authenticated;
GRANT ALL ON public.daily_scores TO service_role;

ALTER TABLE public.daily_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view daily scores" ON public.daily_scores
  FOR SELECT USING (true);
CREATE POLICY "Pilots insert own daily score" ON public.daily_scores
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Pilots update own daily score" ON public.daily_scores
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER daily_scores_touch_updated_at
  BEFORE UPDATE ON public.daily_scores
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
