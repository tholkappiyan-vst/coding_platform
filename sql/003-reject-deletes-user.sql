-- Replace reject_student to fully delete the user and all their data
-- Run in Supabase SQL Editor

CREATE OR REPLACE FUNCTION reject_student(student_id UUID, admin_id UUID)
RETURNS VOID AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = student_id) THEN
    RAISE EXCEPTION 'Student not found';
  END IF;

  -- Delete submissions
  DELETE FROM submissions WHERE user_id = student_id;

  -- Delete profile
  DELETE FROM profiles WHERE id = student_id;

  -- Delete auth user
  DELETE FROM auth.users WHERE id = student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
