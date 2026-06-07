-- Create delivery_locations table
create table if not exists delivery_locations (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references orders(id) not null,
  delivery_boy_id uuid references auth.users(id) default auth.uid(),
  latitude float8 not null,
  longitude float8 not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(order_id) -- One location entry per order (latest)
);

-- Enable RLS
alter table delivery_locations enable row level security;

-- Policies

-- 1. Delivery Boy can insert/update their own location
create policy "Delivery Boy can insert/update location"
on delivery_locations
for all
using (
  auth.uid() = delivery_boy_id or exists (
      select 1 from public.profiles where id = auth.uid() and role = 'delivery_boy'
  )
)
with check (
  auth.uid() = delivery_boy_id or exists (
      select 1 from public.profiles where id = auth.uid() and role = 'delivery_boy'
  )
);

-- 2. Admin can view all locations
create policy "Admin can view all locations"
on delivery_locations
for select
using (
  exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  )
);

-- 3. Customer can view location for their orders
create policy "Customer can view order location"
on delivery_locations
for select
using (
  exists (
    select 1 from public.orders
    where orders.id = delivery_locations.order_id
    and orders.user_id = auth.uid()
  )
);

-- Enable Realtime
alter publication supabase_realtime add table delivery_locations;
