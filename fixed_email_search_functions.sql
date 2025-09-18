-- Fixed database functions for email search functionality
-- Run these in your Supabase SQL editor to replace the previous functions

-- Drop existing functions if they exist
DROP FUNCTION IF EXISTS search_users_by_email(TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_user_by_email(TEXT);

-- Function to search users by email (simplified version)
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

-- Function to get user by exact email (simplified version)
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION search_users_by_email(TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_by_email(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION search_users_by_email(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION get_user_by_email(TEXT) TO service_role;
