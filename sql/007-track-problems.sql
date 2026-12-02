-- Phase 7: Track-Problem linking
-- Admin assigns problems to tracks (e.g. "C" track only has C problems)

CREATE TABLE IF NOT EXISTS track_problems (
  id SERIAL PRIMARY KEY,
  track_id INTEGER REFERENCES tracks(id) ON DELETE CASCADE,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  ordering INTEGER DEFAULT 0,
  UNIQUE(track_id, problem_id)
);

CREATE INDEX IF NOT EXISTS idx_track_problems_track ON track_problems(track_id);

ALTER TABLE track_problems ENABLE ROW LEVEL SECURITY;

CREATE POLICY tp_read ON track_problems FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY tp_admin ON track_problems FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
