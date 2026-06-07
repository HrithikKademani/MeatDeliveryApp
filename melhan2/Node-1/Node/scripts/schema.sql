-- Run this in Supabase SQL Editor to fix the database schema
-- This script is IDEMPOTENT (safe to run multiple times)

-- ==================== PROFILES ====================
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  email text,
  role text default 'customer',
  name text,
  phone text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

-- Drop existing policies to avoid conflicts
drop policy if exists "Public profiles are viewable by everyone." on profiles;
drop policy if exists "Users can insert their own profile." on profiles;
drop policy if exists "Users can update their own profile." on profiles;

create policy "Public profiles are viewable by everyone."
  on profiles for select
  using ( true );

create policy "Users can insert their own profile."
  on profiles for insert
  with check ( auth.uid() = id );

create policy "Users can update their own profile."
  on profiles for update
  using ( auth.uid() = id );

-- Triggers for new user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, name, role)
  values (new.id, new.email, new.raw_user_meta_data->>'name', 'customer');
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger first to handle replacement logic if needed (postgres doesn't have 'create or replace trigger')
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- ==================== PRODUCTS & VARIATIONS ====================
create table if not exists public.products (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  price numeric,
  category text,
  image_url text,
  is_available boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.product_variations (
  id uuid default uuid_generate_v4() primary key,
  product_id uuid references public.products on delete cascade not null,
  weight text,
  price numeric,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.products enable row level security;
alter table public.product_variations enable row level security;

drop policy if exists "Public products are viewable by everyone." on products;
drop policy if exists "Enable insert for seeding products" on products;
drop policy if exists "Public variations are viewable by everyone." on product_variations;
drop policy if exists "Enable insert for seeding variations" on product_variations;

-- Allow everyone to read products (Anon & Authenticated)
create policy "Public products are viewable by everyone."
  on products for select
  using ( true );

create policy "Public variations are viewable by everyone."
  on product_variations for select
  using ( true );

-- Allow Anon/Service to insert products (For Seeding)
create policy "Enable insert for seeding products"
  on products for insert
  with check ( true );

create policy "Enable insert for seeding variations"
  on product_variations for insert
  with check ( true );


-- ==================== ADDRESSES ====================
create table if not exists public.addresses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  full_address text not null,
  landmark text,
  pincode text not null,
  city text default 'Ambur',
  is_default boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.addresses enable row level security;

drop policy if exists "Users can view their own addresses." on addresses;
drop policy if exists "Users can insert their own addresses." on addresses;
drop policy if exists "Users can update their own addresses." on addresses;
drop policy if exists "Users can delete their own addresses." on addresses;

create policy "Users can view their own addresses."
  on addresses for select
  using ( auth.uid() = user_id );

create policy "Users can insert their own addresses."
  on addresses for insert
  with check ( auth.uid() = user_id );

create policy "Users can update their own addresses."
  on addresses for update
  using ( auth.uid() = user_id );

create policy "Users can delete their own addresses."
  on addresses for delete
  using ( auth.uid() = user_id );


-- ==================== CART ====================
create table if not exists public.cart (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  variation_id text not null, -- Stored as text (from legacy/mock), could be UUID if strictly constrained
  quantity int default 1,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.cart enable row level security;

drop policy if exists "Users can view their own cart." on cart;
drop policy if exists "Users can insert into their own cart." on cart;
drop policy if exists "Users can update their own cart." on cart;
drop policy if exists "Users can delete from their own cart." on cart;

create policy "Users can view their own cart."
  on cart for select
  using ( auth.uid() = user_id );

create policy "Users can insert into their own cart."
  on cart for insert
  with check ( auth.uid() = user_id );

create policy "Users can update their own cart."
  on cart for update
  using ( auth.uid() = user_id );

create policy "Users can delete from their own cart."
  on cart for delete
  using ( auth.uid() = user_id );


-- ==================== ORDERS ====================
create table if not exists public.orders (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users not null,
  address_id uuid references public.addresses,
  order_number text,
  final_amount numeric,
  payment_status text default 'pending',
  order_status text default 'placed',
  placed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  delivery_boy_id uuid references auth.users,
  razorpay_payment_id text,
  razorpay_order_id text,
  razorpay_signature text
);

alter table public.orders enable row level security;

drop policy if exists "Users can view their own orders." on orders;
drop policy if exists "Users can insert their own orders." on orders;

create policy "Users can view their own orders."
  on orders for select
  using ( auth.uid() = user_id );

create policy "Users can insert their own orders."
  on orders for insert
  with check ( auth.uid() = user_id );

-- ==================== COUPONS (Optional) ====================
create table if not exists public.coupons (
  id uuid default uuid_generate_v4() primary key,
  code text unique not null,
  discount_amount numeric,
  discount_percentage numeric,
  min_order_amount numeric default 0,
  max_discount_amount numeric,
  valid_from timestamp with time zone,
  valid_until timestamp with time zone,
  usage_limit int default 100,
  times_used int default 0,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.coupons enable row level security;
drop policy if exists "Public view coupons" on coupons;
create policy "Public view coupons" on coupons for select using (true);
