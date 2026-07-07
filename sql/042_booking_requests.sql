-- Migration 042: Booking requests table
--
-- Stores appointment requests from the public booking page.
-- Customers fill a simple form (name, phone, service, preferred day/time).
-- Business confirms by calling the customer directly.

create table if not exists public.booking_requests (
  id              uuid        primary key default gen_random_uuid(),
  business_id     uuid        not null references public.businesses(id),
  customer_name   text        not null,
  customer_phone  text        not null,
  service_name    text        not null,
  service_price   text,
  preferred_day   text        not null,  -- e.g. "Today", "Tomorrow", "Wed 9 Jul"
  preferred_time  text        not null,  -- e.g. "14:00", "14:30"
  note            text,                  -- optional free-text from customer
  status          text        not null default 'pending'
                              check (status in ('pending', 'confirmed', 'cancelled')),
  created_at      timestamptz not null default now()
);

-- Index for business lookups
create index if not exists idx_booking_requests_business
  on public.booking_requests(business_id, created_at desc);

-- RLS: anyone can insert (anon key — no login required for customers).
-- Only the business owner can read/update their own requests.
alter table public.booking_requests enable row level security;

-- Public insert — customers submit without logging in.
create policy "booking_requests: public insert"
  on public.booking_requests for insert
  with check (true);

-- Business owner can read their requests (matched via businesses.email → JWT email).
create policy "booking_requests: owner read"
  on public.booking_requests for select
  using (
    business_id in (
      select id from public.businesses
      where email = auth.jwt() ->> 'email'
    )
  );

-- Business owner can update status (confirm/cancel).
create policy "booking_requests: owner update"
  on public.booking_requests for update
  using (
    business_id in (
      select id from public.businesses
      where email = auth.jwt() ->> 'email'
    )
  );
