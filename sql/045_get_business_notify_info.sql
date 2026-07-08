-- Migration 045: RPC to fetch business contact info for notifications
--
-- Called server-side only (service role key) after a booking request is inserted.
-- Returns the business email, name, and notification preference.
-- NEVER called from the browser — the service role key stays on the server.

create or replace function public.get_business_notify_info(p_business_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  select json_build_object(
    'email', b.email,
    'name', b.name,
    'notify_preference', coalesce(b.notify_preference, 'email')
  ) into result
  from public.businesses b
  where b.id = p_business_id;

  return result;
end;
$$;

-- Only grant to service_role — this is called from Next.js API routes,
-- never from the browser. The anon key cannot call this function.
revoke execute on function public.get_business_notify_info(uuid) from anon;
revoke execute on function public.get_business_notify_info(uuid) from authenticated;
grant execute on function public.get_business_notify_info(uuid) to service_role;
