create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null check (role in ('student', 'seller')),
  created_at timestamp with time zone default now()
);

create table if not exists foods (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references profiles(id) on delete cascade,
  food_name text not null,
  description text not null,
  original_price numeric not null,
  discount_price numeric not null,
  quantity integer not null default 0,
  category text not null,
  cafeteria_name text not null,
  pickup_time text not null,
  image_url text,
  status text not null default 'available',
  created_at timestamp with time zone default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  total_amount numeric not null,
  payment_status text not null default 'mock_paid',
  order_status text not null default 'pending_pickup',
  created_at timestamp with time zone default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  food_id uuid not null references foods(id) on delete cascade,
  quantity integer not null,
  price numeric not null
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references profiles(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  food_id uuid not null references foods(id) on delete cascade,
  message text not null,
  is_read boolean not null default false,
  created_at timestamp with time zone default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'student')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table profiles enable row level security;
alter table foods enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table notifications enable row level security;

create policy "profiles select own" on profiles for select using (auth.uid() = id);
create policy "profiles insert own" on profiles for insert with check (auth.uid() = id);
create policy "profiles update own" on profiles for update using (auth.uid() = id);

create policy "foods select authenticated" on foods for select to authenticated using (true);
create policy "foods insert seller own" on foods for insert to authenticated
with check (
  auth.uid() = seller_id
  and exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'seller')
);
create policy "foods update seller own" on foods for update to authenticated
using (auth.uid() = seller_id)
with check (auth.uid() = seller_id);
create policy "foods update students checkout quantity" on foods for update to authenticated
using (exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'student'))
with check (true);
create policy "foods delete seller own" on foods for delete to authenticated
using (auth.uid() = seller_id);

create policy "orders select own" on orders for select to authenticated using (auth.uid() = student_id);
create policy "orders insert student own" on orders for insert to authenticated
with check (
  auth.uid() = student_id
  and exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'student')
);

create policy "order_items select student own" on order_items for select to authenticated
using (
  exists (select 1 from orders where orders.id = order_items.order_id and orders.student_id = auth.uid())
);
create policy "order_items insert student own" on order_items for insert to authenticated
with check (
  exists (select 1 from orders where orders.id = order_items.order_id and orders.student_id = auth.uid())
);

create policy "notifications select seller own" on notifications for select to authenticated
using (seller_id = auth.uid());

create policy "notifications insert authenticated" on notifications for insert to authenticated
with check (auth.uid() = student_id);

create policy "notifications update seller own" on notifications for update to authenticated
using (seller_id = auth.uid())
with check (seller_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('food-images', 'food-images', true)
on conflict (id) do update set public = true;

create policy "food images read public" on storage.objects for select using (bucket_id = 'food-images');
create policy "food images upload sellers" on storage.objects for insert to authenticated
with check (
  bucket_id = 'food-images'
  and exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'seller')
);
