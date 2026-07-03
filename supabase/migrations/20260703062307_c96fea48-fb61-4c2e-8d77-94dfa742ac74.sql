
CREATE TABLE public.visitor_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id text NOT NULL,
  session_id text NOT NULL UNIQUE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL DEFAULT 0,
  device_type text,
  browser text,
  os text,
  country text,
  city text,
  referrer text,
  landing_page text,
  page_views integer NOT NULL DEFAULT 1,
  is_bounce boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_visitor_sessions_visitor_id ON public.visitor_sessions(visitor_id);
CREATE INDEX idx_visitor_sessions_started_at ON public.visitor_sessions(started_at DESC);
CREATE INDEX idx_visitor_sessions_last_seen_at ON public.visitor_sessions(last_seen_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.visitor_sessions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visitor_sessions TO authenticated;
GRANT ALL ON public.visitor_sessions TO service_role;

ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert sessions" ON public.visitor_sessions
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone can update own session by session_id" ON public.visitor_sessions
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admin can view sessions" ON public.visitor_sessions
  FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can delete sessions" ON public.visitor_sessions
  FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE public.visitor_pageviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  visitor_id text NOT NULL,
  page_url text,
  page_path text,
  referrer text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_visitor_pageviews_session_id ON public.visitor_pageviews(session_id);
CREATE INDEX idx_visitor_pageviews_visitor_id ON public.visitor_pageviews(visitor_id);
CREATE INDEX idx_visitor_pageviews_created_at ON public.visitor_pageviews(created_at DESC);

GRANT SELECT, INSERT ON public.visitor_pageviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visitor_pageviews TO authenticated;
GRANT ALL ON public.visitor_pageviews TO service_role;

ALTER TABLE public.visitor_pageviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert pageviews" ON public.visitor_pageviews
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admin can view pageviews" ON public.visitor_pageviews
  FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admin can delete pageviews" ON public.visitor_pageviews
  FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
