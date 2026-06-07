
-- Link orders to profiles to allow standard PostgREST usage
ALTER TABLE public.orders
ADD CONSTRAINT orders_user_id_profiles_fkey
FOREIGN KEY (user_id)
REFERENCES public.profiles(id);
