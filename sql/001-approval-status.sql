-- Phase 1: Add approval_status to profiles + admin management RPCs
-- Run in Supabase SQL Editor

-- 1. Add approval columns to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES auth.users(id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Set existing users to approved (so current accounts aren't locked out)
UPDATE profiles SET approval_status = 'approved' WHERE approval_status = 'pending';

-- 3. Update create_profile to set pending status on new signups
CREATE OR REPLACE FUNCTION create_profile(user_id UUID, user_name TEXT, user_email TEXT)
RETURNS VOID AS $$
BEGIN
  INSERT INTO profiles (id, username, email, approval_status)
  VALUES (user_id, user_name, user_email, 'pending')
  ON CONFLICT (id) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Admin: approve a student
CREATE OR REPLACE FUNCTION approve_student(student_id UUID, admin_id UUID)
RETURNS VOID AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE profiles
  SET approval_status = 'approved', approved_by = admin_id, approved_at = NOW(), updated_at = NOW()
  WHERE id = student_id AND approval_status = 'pending';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Admin: reject a student
CREATE OR REPLACE FUNCTION reject_student(student_id UUID, admin_id UUID)
RETURNS VOID AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE profiles
  SET approval_status = 'rejected', approved_by = admin_id, approved_at = NOW(), updated_at = NOW()
  WHERE id = student_id AND approval_status = 'pending';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Admin: suspend an approved student
CREATE OR REPLACE FUNCTION suspend_student(student_id UUID, admin_id UUID)
RETURNS VOID AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE profiles
  SET approval_status = 'suspended', updated_at = NOW()
  WHERE id = student_id AND approval_status = 'approved';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Admin: list students by status (callable by admin only via RLS + service key)
CREATE OR REPLACE FUNCTION list_students(filter_status TEXT)
RETURNS TABLE(id UUID, username VARCHAR, email VARCHAR, role VARCHAR, approval_status VARCHAR, created_at TIMESTAMPTZ, approved_at TIMESTAMPTZ) AS $$
BEGIN
  RETURN QUERY
  SELECT p.id, p.username, p.email, p.role, p.approval_status, p.created_at, p.approved_at
  FROM profiles p
  WHERE (filter_status IS NULL OR p.approval_status = filter_status)
  ORDER BY p.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
