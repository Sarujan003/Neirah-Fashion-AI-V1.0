-- Per-render text and overlay panel customization.
alter table public.video_projects
  add column render_text_color text not null default '#ffffff'
    check (render_text_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column render_panel_color text not null default '#111820'
    check (render_panel_color ~ '^#[0-9A-Fa-f]{6}$'),
  add column render_panel_enabled boolean not null default true,
  add column render_panel_opacity integer not null default 58
    check (render_panel_opacity between 10 and 90);
