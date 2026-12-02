-- Phase 6: Modules & Lessons (adds to existing 004 tables)
-- Run in Supabase SQL Editor AFTER 004

-- 1. Modules (belong to a course)
CREATE TABLE IF NOT EXISTS modules (
  id SERIAL PRIMARY KEY,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  ordering INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_modules_course ON modules(course_id);

-- 2. Lessons (belong to a module)
CREATE TABLE IF NOT EXISTS lessons (
  id SERIAL PRIMARY KEY,
  module_id INTEGER REFERENCES modules(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  lesson_type VARCHAR(20) DEFAULT 'text',
  content TEXT,
  video_url TEXT,
  video_platform VARCHAR(30),
  pdf_url TEXT,
  duration_minutes INTEGER DEFAULT 10,
  ordering INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);

-- 3. Lesson progress (per user per lesson)
CREATE TABLE IF NOT EXISTS lesson_progress (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
  completed BOOLEAN DEFAULT false,
  time_spent_sec INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lesson_progress_user ON lesson_progress(user_id);

-- 4. RLS (only for new tables)
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY modules_read ON modules FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY modules_admin ON modules FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY lessons_read ON lessons FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY lessons_admin ON lessons FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY lp_own ON lesson_progress FOR SELECT USING (user_id = auth.uid());
CREATE POLICY lp_insert ON lesson_progress FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY lp_update ON lesson_progress FOR UPDATE USING (user_id = auth.uid());
