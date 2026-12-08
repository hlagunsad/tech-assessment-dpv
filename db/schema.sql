-- Transportation Operations Dashboard: database schema.
-- Safe to run again: every statement creates only what is missing and never deletes data.
-- These rules back up the API's own input checks; the API is the first line of defence.

create sequence if not exists trip_code_seq;

-- Readable trip id for people: TRP-0001, TRP-0002, ...
-- Takes one number from the sequence; the width grows past 9999 so codes never repeat.
create or replace function next_trip_code() returns text
  language sql volatile
  set search_path = public, pg_temp
as $$
  select 'TRP-' || lpad(n::text, greatest(4, length(n::text)), '0')
  from (select nextval('trip_code_seq') as n) as next
$$;

create table if not exists routes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now(),
  constraint routes_name_key unique (name),
  constraint routes_name_not_blank check (length(trim(name)) > 0)
);

create table if not exists trips (
  id              uuid primary key default gen_random_uuid(),
  trip_code       text not null default next_trip_code(),
  trip_date       date not null,
  route_id        uuid not null,
  driver_name     text not null,
  passengers      integer not null,
  revenue         numeric(10, 2) not null,
  operating_cost  numeric(10, 2) not null,
  status          text not null default 'Scheduled',
  created_at      timestamptz not null default now(),
  constraint trips_trip_code_key unique (trip_code),
  constraint trips_route_id_fkey foreign key (route_id) references routes (id),
  constraint trips_driver_name_length check (length(trim(driver_name)) between 1 and 100),
  constraint trips_passengers_range check (passengers between 0 and 100),
  constraint trips_revenue_not_negative check (revenue >= 0),
  constraint trips_operating_cost_not_negative check (operating_cost >= 0),
  constraint trips_status_allowed check (status in ('Scheduled', 'Completed', 'Cancelled'))
);

-- The list filters by status and sorts by date; the dashboard groups by route.
create index if not exists trips_status_idx on trips (status);
create index if not exists trips_trip_date_idx on trips (trip_date);
create index if not exists trips_route_id_idx on trips (route_id);

-- Row-level security on with no policies: the anon and authenticated roles see nothing.
-- Only the API's own database connection (the table owner) can read or write.
-- The Supabase Data API is also switched off for this project.
alter table routes enable row level security;
alter table trips enable row level security;
