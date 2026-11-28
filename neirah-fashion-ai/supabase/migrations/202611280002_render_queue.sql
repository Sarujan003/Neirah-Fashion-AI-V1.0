-- Postgres-backed render queue and output metadata for the FFmpeg worker.
alter table public.businesses add column logo_format text;

alter table public.video_projects
  add column output_format text,
  add column output_bytes bigint check (output_bytes is null or output_bytes > 0);

-- Keep privileged media IDs and render state changes inside verified server/worker code.
revoke insert, update on public.businesses from authenticated;
grant insert (owner_user_id, name, website_url, brand_color) on public.businesses to authenticated;
grant update (name, website_url, brand_color) on public.businesses to authenticated;
revoke update, delete on public.video_projects from authenticated;
grant select, insert on public.video_projects to authenticated;

create or replace function public.claim_next_render_job()
returns setof public.video_projects
language sql
security definer
set search_path = ''
as $$
  update public.video_projects as project
  set status = 'processing',
      render_attempts = project.render_attempts + 1,
      last_error = null,
      updated_at = now()
  where project.id = (
    select queued.id
    from public.video_projects as queued
    where queued.status = 'queued'
    order by queued.created_at asc
    for update skip locked
    limit 1
  )
  returning project.*;
$$;

revoke all on function public.claim_next_render_job() from public, anon, authenticated;
grant execute on function public.claim_next_render_job() to service_role;
