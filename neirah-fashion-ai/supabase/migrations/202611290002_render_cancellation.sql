-- User-initiated render cancellation.
alter table public.video_projects
  add column cancel_requested boolean not null default false;

comment on column public.video_projects.cancel_requested is
  'Set by the authenticated server route when a user stops a processing render; the worker clears it after halting FFmpeg.';

-- Record cancellation in the project timeline.
alter table public.project_events
  drop constraint project_events_event_type_check;

alter table public.project_events
  add constraint project_events_event_type_check
  check (event_type in ('created', 'uploaded', 'render_queued', 'rendered', 'render_failed', 'render_cancelled', 'caption_generated', 'caption_edited', 'approved', 'changes_requested'));

-- Never claim a queued job that has already been marked for cancellation.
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
    where queued.status = 'queued' and queued.cancel_requested = false
    order by queued.created_at asc
    for update skip locked
    limit 1
  )
  returning project.*;
$$;

revoke all on function public.claim_next_render_job() from public, anon, authenticated;
grant execute on function public.claim_next_render_job() to service_role;
