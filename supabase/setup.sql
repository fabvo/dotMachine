-- ════════════════════════════════════════════════════════════════
-- ZEICHENMASCHINE — Supabase Setup SQL
-- Ausführen in: Supabase Dashboard → SQL Editor → New Query
-- ════════════════════════════════════════════════════════════════


-- ── 1. DOTS Tabelle ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dots (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  x           FLOAT       NOT NULL,
  y           FLOAT       NOT NULL,
  color       TEXT        NOT NULL,
  size        INT         NOT NULL CHECK (size BETWEEN 1 AND 60),
  user_id     TEXT        NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Index für Echtzeit-Performance und chronologisches Laden
CREATE INDEX IF NOT EXISTS dots_created_at_idx ON public.dots (created_at ASC);
CREATE INDEX IF NOT EXISTS dots_user_id_idx   ON public.dots (user_id);

-- Row Level Security aktivieren
ALTER TABLE public.dots ENABLE ROW LEVEL SECURITY;

-- Jeder darf lesen
CREATE POLICY "public_read_dots"
  ON public.dots FOR SELECT
  USING (true);

-- Jeder darf Punkte einfügen (anonym)
CREATE POLICY "public_insert_dots"
  ON public.dots FOR INSERT
  WITH CHECK (true);

-- Niemand kann fremde Punkte löschen (nur via Service-Key / Admin)
-- (Canvas-Reset wird serverseitig getriggert)


-- ── 2. SNAPSHOTS Tabelle ──────────────────────────────────────────────────
-- Speichert Base64-PNGs der Leinwand zu bestimmten Zeitpunkten.
-- Für >50 Snapshots: Wechsel zu Supabase Storage empfohlen (s. Kommentar unten).
CREATE TABLE IF NOT EXISTS public.snapshots (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  image_data_url  TEXT,          -- Base64 PNG (für kleine Projekte)
  storage_path    TEXT,          -- Alternativ: Pfad in Supabase Storage Bucket
  dot_count       INT         NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS snapshots_created_at_idx ON public.snapshots (created_at DESC);

ALTER TABLE public.snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_snapshots"
  ON public.snapshots FOR SELECT
  USING (true);

CREATE POLICY "public_insert_snapshots"
  ON public.snapshots FOR INSERT
  WITH CHECK (true);


-- ── 3. Realtime aktivieren ────────────────────────────────────────────────
-- Tabellen für Supabase Realtime freischalten
ALTER PUBLICATION supabase_realtime ADD TABLE public.dots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.snapshots;


-- ── 4. Rate-Limit Funktion (optional aber empfohlen) ──────────────────────
-- Verhindert Spam: Max. 1 Punkt pro user_id pro 2 Sekunden auf DB-Ebene.
-- Wird als Postgres-Trigger eingebunden.

CREATE OR REPLACE FUNCTION public.check_dot_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  recent_count INT;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM public.dots
  WHERE user_id = NEW.user_id
    AND created_at > now() - INTERVAL '2 seconds';

  IF recent_count >= 1 THEN
    RAISE EXCEPTION 'rate_limit: zu viele Punkte in kurzer Zeit';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER dots_rate_limit_trigger
  BEFORE INSERT ON public.dots
  FOR EACH ROW EXECUTE FUNCTION public.check_dot_rate_limit();


-- ── 5. Canvas-Reset Funktion ──────────────────────────────────────────────
-- Kann manuell im SQL Editor aufgerufen werden um die Leinwand zu leeren.
-- ACHTUNG: Löscht alle Punkte unwiderruflich!

CREATE OR REPLACE FUNCTION public.reset_canvas()
RETURNS void AS $$
BEGIN
  DELETE FROM public.dots;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Aufruf: SELECT reset_canvas();


-- ── 6. Stats View (nützlich zum Monitoring) ───────────────────────────────
CREATE OR REPLACE VIEW public.canvas_stats AS
SELECT
  COUNT(*)                                          AS total_dots,
  COUNT(DISTINCT user_id)                           AS unique_users,
  MIN(created_at)                                   AS first_dot_at,
  MAX(created_at)                                   AS last_dot_at,
  COUNT(*) FILTER (WHERE created_at > now() - INTERVAL '1 hour') AS dots_last_hour,
  COUNT(*) FILTER (WHERE created_at > now() - INTERVAL '10 minutes') AS dots_last_10min
FROM public.dots;


-- ════════════════════════════════════════════════════════════════
-- FERTIG. Überprüfe im Table Editor ob alle Tabellen angelegt wurden.
-- ════════════════════════════════════════════════════════════════
