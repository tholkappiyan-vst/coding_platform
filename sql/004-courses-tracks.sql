-- Phase 4: Courses & Tracks system
-- Run in Supabase SQL Editor

-- 1. Tracks (learning paths)
CREATE TABLE IF NOT EXISTS tracks (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  icon VARCHAR(10) DEFAULT '📚',
  color VARCHAR(20) DEFAULT '#FF671F',
  difficulty VARCHAR(20) DEFAULT 'beginner',
  status VARCHAR(20) DEFAULT 'published',
  ordering INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Courses (belong to a track)
CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  track_id INTEGER REFERENCES tracks(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  content TEXT,
  duration_minutes INTEGER DEFAULT 30,
  ordering INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'published',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_track ON courses(track_id);

-- 3. Course progress (per user)
CREATE TABLE IF NOT EXISTS course_progress (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  completed BOOLEAN DEFAULT false,
  progress_pct INTEGER DEFAULT 0,
  time_spent_sec INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_course_progress_user ON course_progress(user_id);

-- 4. RLS
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_progress ENABLE ROW LEVEL SECURITY;

-- Tracks & courses: anyone authenticated can read published
CREATE POLICY tracks_read ON tracks FOR SELECT USING (
  status = 'published' AND auth.uid() IS NOT NULL
);
CREATE POLICY tracks_admin ON tracks FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY courses_read ON courses FOR SELECT USING (
  status = 'published' AND auth.uid() IS NOT NULL
);
CREATE POLICY courses_admin ON courses FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Progress: users own their rows
CREATE POLICY progress_own ON course_progress FOR SELECT USING (user_id = auth.uid());
CREATE POLICY progress_insert ON course_progress FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY progress_update ON course_progress FOR UPDATE USING (user_id = auth.uid());

-- No seed data — admin creates tracks & courses via the UI
