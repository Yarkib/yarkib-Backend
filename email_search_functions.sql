-- Database functions for email search functionality
-- Run these in your Supabase SQL editor

-- Function to search users by email
CREATE OR REPLACE FUNCTION search_users_by_email(
  email_search TEXT,
  page_offset INTEGER DEFAULT 0,
  page_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  email TEXT,
  created_at TIMESTAMPTZ,
  full_name TEXT,
  username VARCHAR,
  avatar_url TEXT,
  date_of_birth DATE,
  fuel_capacity INTEGER
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    au.id,
    au.email,
    au.created_at,
    p.full_name,
    p.username,
    p.avatar_url,
    p.date_of_birth,
    p.fuel_capacity
  FROM auth.users au
  INNER JOIN public.profiles p ON au.id = p.id
  WHERE au.email ILIKE email_search
  ORDER BY au.created_at DESC
  LIMIT page_limit
  OFFSET page_offset;
END;
$$;

-- Function to get user by exact email
CREATE OR REPLACE FUNCTION get_user_by_email(
  user_email TEXT
)
RETURNS TABLE (
  id UUID,
  email TEXT,
  created_at TIMESTAMPTZ,
  full_name TEXT,
  username VARCHAR,
  avatar_url TEXT,
  date_of_birth DATE,
  fuel_capacity INTEGER
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    au.id,
    au.email,
    au.created_at,
    p.full_name,
    p.username,
    p.avatar_url,
    p.date_of_birth,
    p.fuel_capacity
  FROM auth.users au
  INNER JOIN public.profiles p ON au.id = p.id
  WHERE au.email = user_email
  LIMIT 1;
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION search_users_by_email(TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_by_email(TEXT) TO authenticated;

-- Grant execute permissions to service role (for backend)
GRANT EXECUTE ON FUNCTION search_users_by_email(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION get_user_by_email(TEXT) TO service_role;
