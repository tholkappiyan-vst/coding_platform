-- Phase 8: Course-Problem linking
-- Admin assigns practice problems to courses with language restrictions

CREATE TABLE IF NOT EXISTS course_problems (
  id SERIAL PRIMARY KEY,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  allowed_languages TEXT[] DEFAULT '{}',
  ordering INTEGER DEFAULT 0,
  UNIQUE(course_id, problem_id)
);

CREATE INDEX IF NOT EXISTS idx_course_problems_course ON course_problems(course_id);

ALTER TABLE course_problems ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_read ON course_problems FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY cp_admin ON course_problems FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
