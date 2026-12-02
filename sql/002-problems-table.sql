-- Phase 3-4: Problems table + test case infrastructure
-- Run in Supabase SQL Editor

-- 1. Problems table
CREATE TABLE IF NOT EXISTS problems (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  company VARCHAR(100),
  difficulty VARCHAR(20) NOT NULL DEFAULT 'easy',
  constraints TEXT,
  input_format TEXT,
  output_format TEXT,
  reference_solution TEXT,
  reference_language VARCHAR(20),
  parameter_schema JSONB DEFAULT '[]'::jsonb,
  generation_config JSONB DEFAULT '{}'::jsonb,
  serialization_mode VARCHAR(20) NOT NULL DEFAULT 'stdin',
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  starter_code JSONB DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_problems_status ON problems(status);
CREATE INDEX IF NOT EXISTS idx_problems_difficulty ON problems(difficulty);

-- 2. Test generation jobs
CREATE TABLE IF NOT EXISTS test_gen_jobs (
  id SERIAL PRIMARY KEY,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  requested_count INTEGER NOT NULL,
  generated_count INTEGER DEFAULT 0,
  successful_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  job_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  progress REAL DEFAULT 0,
  created_by UUID REFERENCES profiles(id),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  error_summary TEXT
);

-- 3. Test cases (generated or manual)
CREATE TABLE IF NOT EXISTS test_cases (
  id SERIAL PRIMARY KEY,
  problem_id INTEGER REFERENCES problems(id) ON DELETE CASCADE,
  generation_job_id INTEGER REFERENCES test_gen_jobs(id) ON DELETE SET NULL,
  sequence_number INTEGER NOT NULL DEFAULT 0,
  input_data TEXT NOT NULL,
  expected_output TEXT,
  execution_status VARCHAR(20) DEFAULT 'pending',
  is_sample BOOLEAN DEFAULT false,
  generation_seed BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_test_cases_problem ON test_cases(problem_id);
CREATE INDEX IF NOT EXISTS idx_test_cases_job ON test_cases(generation_job_id);

-- 4. RLS
ALTER TABLE problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_gen_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_cases ENABLE ROW LEVEL SECURITY;

-- Problems: admins full access, approved students read published only
DROP POLICY IF EXISTS problems_admin ON problems;
DROP POLICY IF EXISTS problems_student_read ON problems;
DROP POLICY IF EXISTS problems_admin_insert ON problems;
DROP POLICY IF EXISTS problems_admin_update ON problems;
DROP POLICY IF EXISTS problems_admin_delete ON problems;

CREATE POLICY problems_admin ON problems FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY problems_student_read ON problems FOR SELECT USING (
  status = 'published' AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND approval_status = 'approved')
);
CREATE POLICY problems_admin_insert ON problems FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY problems_admin_update ON problems FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY problems_admin_delete ON problems FOR DELETE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Test gen jobs: admin only
DROP POLICY IF EXISTS jobs_admin ON test_gen_jobs;
DROP POLICY IF EXISTS jobs_admin_insert ON test_gen_jobs;
DROP POLICY IF EXISTS jobs_admin_update ON test_gen_jobs;

CREATE POLICY jobs_admin ON test_gen_jobs FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY jobs_admin_insert ON test_gen_jobs FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY jobs_admin_update ON test_gen_jobs FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Test cases: admin full, students see sample only (no expected_output for hidden)
DROP POLICY IF EXISTS tc_admin ON test_cases;
DROP POLICY IF EXISTS tc_admin_insert ON test_cases;
DROP POLICY IF EXISTS tc_admin_delete ON test_cases;
DROP POLICY IF EXISTS tc_student_sample ON test_cases;

CREATE POLICY tc_admin ON test_cases FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY tc_admin_insert ON test_cases FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY tc_admin_delete ON test_cases FOR DELETE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY tc_student_sample ON test_cases FOR SELECT USING (
  is_sample = true AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND approval_status = 'approved')
);

-- 5. RPC: fetch test cases for student (hides expected_output on non-sample)
CREATE OR REPLACE FUNCTION get_student_test_cases(p_problem_id INTEGER)
RETURNS TABLE(id INTEGER, problem_id INTEGER, sequence_number INTEGER, input_data TEXT, expected_output TEXT, is_sample BOOLEAN) AS $$
BEGIN
  RETURN QUERY
  SELECT tc.id, tc.problem_id, tc.sequence_number, tc.input_data,
    CASE WHEN tc.is_sample THEN tc.expected_output ELSE NULL END AS expected_output,
    tc.is_sample
  FROM test_cases tc
  WHERE tc.problem_id = p_problem_id AND tc.execution_status = 'success'
  ORDER BY tc.sequence_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
