-- Secure, user-authorized X publishing. OAuth tokens are encrypted by server code;
-- these tables are accessible only through trusted server routes using service_role.
create table public.x_connections (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  x_user_id text not null,
  x_username text not null,
  access_token_ciphertext text not null,
  refresh_token_ciphertext text,
  token_expires_at timestamptz not null,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.x_posts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  project_id uuid not null references public.video_projects(id) on delete cascade,
  language text not null check (language in ('en', 'ta')),
  x_username text not null,
  x_post_id text not null,
  post_text text not null,
  created_at timestamptz not null default now()
);

create index x_posts_business_created_idx on public.x_posts(business_id, created_at desc);
create index x_posts_project_created_idx on public.x_posts(project_id, created_at desc);

alter table public.x_connections enable row level security;
alter table public.x_posts enable row level security;
revoke all on public.x_connections, public.x_posts from anon, authenticated;
grant select, insert, update, delete on public.x_connections, public.x_posts to service_role;

create trigger x_connections_set_updated_at before update on public.x_connections
for each row execute function public.set_updated_at();

alter table public.project_events
  drop constraint project_events_event_type_check;

alter table public.project_events
  add constraint project_events_event_type_check
  check (event_type in ('created', 'uploaded', 'render_queued', 'rendered', 'render_failed', 'caption_generated', 'caption_edited', 'approved', 'changes_requested', 'x_connected', 'x_posted', 'x_post_failed'));
