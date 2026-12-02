-- Phase 5: Contests system
-- Run in Supabase SQL Editor

-- 1. Contests
CREATE TABLE IF NOT EXISTS contests (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  status VARCHAR(20) DEFAULT 'draft',
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Contest-problem mapping (which problems appear in a contest, in order)
CREATE TABLE IF NOT EXISTS contest_problems (
  id SERIAL PRIMARY KEY,
  contest_id INTEGER REFERENCES contests(id) ON DELETE CASCADE,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  ordering INTEGER DEFAULT 0,
  points INTEGER DEFAULT 100,
  UNIQUE(contest_id, problem_id)
);

CREATE INDEX IF NOT EXISTS idx_contest_problems_contest ON contest_problems(contest_id);

-- 3. Contest registrations
CREATE TABLE IF NOT EXISTS contest_registrations (
  id SERIAL PRIMARY KEY,
  contest_id INTEGER REFERENCES contests(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  registered_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(contest_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_contest_reg_contest ON contest_registrations(contest_id);

-- 4. Contest submissions (separate from normal submissions for scoring)
CREATE TABLE IF NOT EXISTS contest_submissions (
  id SERIAL PRIMARY KEY,
  contest_id INTEGER REFERENCES contests(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  language VARCHAR(20),
  code TEXT,
  status VARCHAR(30) DEFAULT 'pending',
  passed INTEGER DEFAULT 0,
  total INTEGER DEFAULT 0,
  runtime VARCHAR(20),
  memory VARCHAR(20),
  points_earned INTEGER DEFAULT 0,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contest_subs_contest ON contest_submissions(contest_id);
CREATE INDEX IF NOT EXISTS idx_contest_subs_user ON contest_submissions(user_id);

-- 5. RLS
ALTER TABLE contests ENABLE ROW LEVEL SECURITY;
ALTER TABLE contest_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE contest_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE contest_submissions ENABLE ROW LEVEL SECURITY;

-- Contests: anyone authed can read published/active/ended, admin full
CREATE POLICY contests_read ON contests FOR SELECT USING (
  status IN ('published', 'active', 'ended') AND auth.uid() IS NOT NULL
);
CREATE POLICY contests_admin ON contests FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Contest problems: readable if contest is visible
CREATE POLICY cp_read ON contest_problems FOR SELECT USING (
  auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM contests WHERE id = contest_id AND status IN ('published', 'active', 'ended')
  )
);
CREATE POLICY cp_admin ON contest_problems FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Registrations: users own their rows, admin can read all
CREATE POLICY reg_own ON contest_registrations FOR SELECT USING (user_id = auth.uid());
CREATE POLICY reg_insert ON contest_registrations FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY reg_delete ON contest_registrations FOR DELETE USING (user_id = auth.uid());
CREATE POLICY reg_admin ON contest_registrations FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Contest submissions: users see own, admin sees all
CREATE POLICY csub_own ON contest_submissions FOR SELECT USING (user_id = auth.uid());
CREATE POLICY csub_insert ON contest_submissions FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY csub_admin ON contest_submissions FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Leaderboard view: all authed users can read contest submissions for standings
CREATE POLICY csub_standings ON contest_submissions FOR SELECT USING (
  auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM contests WHERE id = contest_id AND status IN ('active', 'ended')
  )
);
