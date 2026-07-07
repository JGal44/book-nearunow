-- Migration 041: Add URL-safe slug column to businesses
--
-- Enables public booking pages at book.nearunow.ie/[slug].
-- Slugs are auto-generated from business name on insert/update.

-- Add the column
alter table public.businesses
  add column if not exists slug text unique;

-- Function to generate a URL-safe slug from a business name.
-- Lowercases, replaces non-alphanumeric with hyphens, trims hyphens,
-- and appends a short random suffix to avoid collisions.
create or replace function public.generate_slug(name text)
returns text
language plpgsql
as $$
declare
  base_slug text;
  final_slug text;
  suffix text;
begin
  -- Lowercase, replace non-alphanumeric with hyphens, collapse multiple hyphens, trim
  base_slug := trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'));

  -- Try the base slug first
  if not exists (select 1 from public.businesses where slug = base_slug) then
    return base_slug;
  end if;

  -- If taken, append a 4-char random suffix
  loop
    suffix := substr(md5(random()::text), 1, 4);
    final_slug := base_slug || '-' || suffix;
    exit when not exists (select 1 from public.businesses where slug = final_slug);
  end loop;

  return final_slug;
end;
$$;

-- Trigger: auto-set slug on insert (if not already set) or when name changes.
create or replace function public.set_business_slug()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.slug is null or (tg_op = 'UPDATE' and old.name is distinct from new.name and new.slug = old.slug) then
    new.slug := generate_slug(new.name);
  end if;
  return new;
end;
$$;

drop trigger if exists set_slug_on_business on public.businesses;
create trigger set_slug_on_business
  before insert or update on public.businesses
  for each row
  execute function public.set_business_slug();

-- Backfill slugs for existing businesses that don't have one.
do $$
declare
  r record;
begin
  for r in select id, name from public.businesses where slug is null loop
    update public.businesses
    set slug = generate_slug(r.name)
    where id = r.id;
  end loop;
end;
$$;
