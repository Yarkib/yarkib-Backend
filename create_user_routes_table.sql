-- Create user_routes table with correct foreign key reference to profiles
CREATE TABLE IF NOT EXISTS public.user_routes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  route_id uuid NOT NULL,
  action character varying NOT NULL CHECK (action = ANY (ARRAY['saved'::character varying, 'completed'::character varying])),
  completion_date timestamp with time zone,
  notes text,
  rating numeric CHECK (rating >= 0 AND rating <= 5),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_routes_pkey PRIMARY KEY (id),
  CONSTRAINT user_routes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT user_routes_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.routes(id) ON DELETE CASCADE,
  CONSTRAINT user_routes_unique_user_route_action UNIQUE (user_id, route_id, action)
);
