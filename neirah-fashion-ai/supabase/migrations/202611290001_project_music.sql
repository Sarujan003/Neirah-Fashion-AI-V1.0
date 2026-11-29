-- Optional business-owned soundtrack selected for each render.
alter table public.video_projects
  add column render_music_public_id text,
  add column render_music_format text check (render_music_format is null or render_music_format in ('mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac')),
  add column render_music_bytes bigint check (render_music_bytes is null or render_music_bytes between 1 and 20971520),
  add column render_music_name text check (render_music_name is null or char_length(render_music_name) between 1 and 160),
  add column render_music_volume integer not null default 70 check (render_music_volume between 0 and 100),
  add constraint video_projects_music_metadata_complete check (
    (render_music_public_id is null and render_music_format is null and render_music_bytes is null and render_music_name is null)
    or (render_music_public_id is not null and render_music_format is not null and render_music_bytes is not null and render_music_name is not null)
  );

comment on column public.video_projects.render_music_public_id is 'Private Cloudinary audio asset selected for this video render.';
