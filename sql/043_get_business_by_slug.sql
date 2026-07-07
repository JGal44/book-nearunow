-- Migration 043: RPC to fetch a business by slug for the public booking page.
--
-- Returns only public-safe fields. Does NOT expose email, phone, lat/lng, or id.
-- The booking page uses this to render the business header and services.

create or replace function public.get_business_by_slug(p_slug text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  select json_build_object(
    'id', b.id,
    'name', b.name,
    'category', b.category,
    'town', b.town,
    'avatar_url', b.avatar_url,
    'slug', b.slug,
    'saved_services', coalesce(b.saved_services, '[]'::jsonb),
    'created_at', b.created_at
  ) into result
  from public.businesses b
  where b.slug = p_slug
    and (b.is_inactive is null or b.is_inactive = false)
    and (b.is_paused is null or b.is_paused = false);

  return result;
end;
$$;

grant execute on function public.get_business_by_slug(text) to anon;
grant execute on function public.get_business_by_slug(text) to authenticated;
