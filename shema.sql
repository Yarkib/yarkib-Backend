-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.admins (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  name character varying NOT NULL,
  email character varying NOT NULL UNIQUE,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT admins_pkey PRIMARY KEY (id)
);
CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name character varying NOT NULL UNIQUE,
  description text,
  icon character varying,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT categories_pkey PRIMARY KEY (id)
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text,
  avatar_url text,
  date_of_birth date,
  fuel_capacity integer,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.routes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name character varying NOT NULL,
  description text,
  distance numeric NOT NULL,
  duration integer NOT NULL,
  difficulty character varying CHECK (difficulty::text = ANY (ARRAY['easy'::character varying, 'intermediate'::character varying, 'hard'::character varying]::text[])),
  elevation_gain integer,
  start_location jsonb,
  end_location jsonb,
  route_points jsonb,
  category_id uuid,
  images ARRAY,
  rating numeric DEFAULT 0,
  review_count integer DEFAULT 0,
  tags ARRAY,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  gpx_file_url text,
  google_maps_url text,
  start_point_name text,
  end_point_name text,
  elevation_profile jsonb,
  max_elevation integer,
  CONSTRAINT routes_pkey PRIMARY KEY (id),
  CONSTRAINT routes_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);
CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  email text NOT NULL UNIQUE,
  provider text NOT NULL CHECK (provider = ANY (ARRAY['google'::text, 'apple'::text])),
  provider_id text NOT NULL UNIQUE,
  name text,
  date_of_birth date,
  fuel_capacity_km numeric CHECK (fuel_capacity_km >= 50::numeric AND fuel_capacity_km <= 500::numeric),
  last_login timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);

-- User Routes table for tracking saved and completed routes
CREATE TABLE public.user_routes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  route_id uuid NOT NULL,
  action character varying NOT NULL CHECK (action = ANY (ARRAY['saved'::character varying, 'completed'::character varying])),
  completion_date timestamp with time zone,
  notes text,
  rating numeric CHECK (rating >= 0 AND rating <= 5),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_routes_pkey PRIMARY KEY (id),
  CONSTRAINT user_routes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT user_routes_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id) ON DELETE CASCADE,
  CONSTRAINT user_routes_unique_user_route_action UNIQUE (user_id, route_id, action)
);

-- Group Rides Tables for Collaborative Riding
-- Add username to profiles table for user identification
ALTER TABLE public.profiles
ADD COLUMN username varchar UNIQUE;

-- Group Rides Table (parent entity)
CREATE TABLE public.group_rides (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL,
  created_by uuid NOT NULL,
  status varchar NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT group_rides_pkey PRIMARY KEY (id),
  CONSTRAINT group_rides_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id),
  CONSTRAINT group_rides_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);

-- Group Ride Members Table (tracks accepted participants)
CREATE TABLE public.group_ride_members (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  group_ride_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role varchar CHECK (role IN ('leader', 'member')) DEFAULT 'member',
  joined_at timestamp with time zone DEFAULT now(),
  CONSTRAINT group_ride_members_pkey PRIMARY KEY (id),
  CONSTRAINT group_ride_members_group_ride_id_fkey FOREIGN KEY (group_ride_id) REFERENCES public.group_rides(id) ON DELETE CASCADE,
  CONSTRAINT group_ride_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT group_ride_members_unique_user_group UNIQUE (group_ride_id, user_id)
);

-- Group Ride Invitations Table (handles invite/accept/reject process)
CREATE TABLE public.group_ride_invitations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  group_ride_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  receiver_id uuid NOT NULL,
  status varchar NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT group_ride_invitations_pkey PRIMARY KEY (id),
  CONSTRAINT group_ride_invitations_group_ride_id_fkey FOREIGN KEY (group_ride_id) REFERENCES public.group_rides(id) ON DELETE CASCADE,
  CONSTRAINT group_ride_invitations_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT group_ride_invitations_receiver_id_fkey FOREIGN KEY (receiver_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT group_ride_invitations_unique_group_receiver UNIQUE (group_ride_id, receiver_id)
);

-- Notifications Table (for user notifications)
CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type varchar NOT NULL,
  message text,
  related_id uuid,
  is_read boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);