alter table public.video_projects
  add column if not exists render_mute_source_audio boolean not null default false;
