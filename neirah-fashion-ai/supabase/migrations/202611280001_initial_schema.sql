-- Neirah Fashion AI V1 initial tenant schema.
-- Apply to a new/dedicated project after reviewing docs/setup.md.
-- One business per authenticated user for V1. Media bytes live in Cloudinary;
-- this database stores only Cloudinary identifiers and workflow metadata.

create extension if not exists pgcrypto;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  website_url text,
  logo_public_id text,
  brand_color text not null default '#7654d6' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text,
  price numeric(12,2) check (price is null or price >= 0),
  currency text not null default 'LKR' check (currency ~ '^[A-Z]{3}$'),
  image_public_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.video_projects (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid,
  title text not null default 'Untitled campaign' check (char_length(trim(title)) between 1 and 160),
  source_public_id text,
  source_resource_type text not null default 'video' check (source_resource_type = 'video'),
  source_format text,
  source_bytes bigint check (source_bytes is null or source_bytes > 0),
  output_public_id text,
  template_key text not null default 'elegant' check (template_key in ('elegant', 'luxury', 'modern')),
  status text not null default 'draft' check (status in ('draft', 'queued', 'processing', 'rendered', 'needs_changes', 'approved', 'failed')),
  render_attempts integer not null default 0 check (render_attempts >= 0),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint video_projects_product_business_fk
    foreign key (business_id, product_id)
    references public.products(business_id, id)
    on delete set null (product_id)
);

create table public.project_captions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.video_projects(id) on delete cascade,
  language text not null check (language in ('ta', 'en')),
  caption text not null default '',
  hashtags text[] not null default '{}',
  generated_by text not null default 'user' check (generated_by in ('user', 'gemini')),
  updated_at timestamptz not null default now(),
  unique (project_id, language)
);

create table public.project_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.video_projects(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('created', 'uploaded', 'render_queued', 'rendered', 'render_failed', 'caption_edited', 'approved', 'changes_requested')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index products_business_id_idx on public.products(business_id);
create index video_projects_business_created_idx on public.video_projects(business_id, created_at desc);
create index video_projects_status_idx on public.video_projects(status);
create index project_captions_project_id_idx on public.project_captions(project_id);
create index project_events_project_created_idx on public.project_events(project_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_set_updated_at before update on public.businesses
for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();
create trigger video_projects_set_updated_at before update on public.video_projects
for each row execute function public.set_updated_at();
create trigger project_captions_set_updated_at before update on public.project_captions
for each row execute function public.set_updated_at();

create or replace function public.current_user_owns_business(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.businesses b
    where b.id = target_business_id and b.owner_user_id = (select auth.uid())
  );
$$;

alter table public.businesses enable row level security;
alter table public.products enable row level security;
alter table public.video_projects enable row level security;
alter table public.project_captions enable row level security;
alter table public.project_events enable row level security;

create policy "business owners can read their business" on public.businesses
for select to authenticated using (owner_user_id = (select auth.uid()));
create policy "users can create their own business" on public.businesses
for insert to authenticated with check (owner_user_id = (select auth.uid()));
create policy "business owners can update their business" on public.businesses
for update to authenticated using (owner_user_id = (select auth.uid()))
with check (owner_user_id = (select auth.uid()));

create policy "business owners manage products" on public.products
for all to authenticated
using (public.current_user_owns_business(business_id))
with check (public.current_user_owns_business(business_id));

create policy "business owners read video projects" on public.video_projects
for select to authenticated
using (public.current_user_owns_business(business_id));
create policy "business owners create draft projects" on public.video_projects
for insert to authenticated
with check (
  public.current_user_owns_business(business_id)
  and status = 'draft'
  and output_public_id is null
  and (product_id is null or exists (
    select 1 from public.products p where p.id = product_id and p.business_id = business_id
  ))
);
create policy "business owners update editable projects" on public.video_projects
for update to authenticated
using (public.current_user_owns_business(business_id) and status in ('draft', 'needs_changes'))
with check (
  public.current_user_owns_business(business_id)
  and status in ('draft', 'needs_changes')
  and (product_id is null or exists (
    select 1 from public.products p where p.id = product_id and p.business_id = business_id
  ))
);
create policy "business owners delete drafts" on public.video_projects
for delete to authenticated
using (public.current_user_owns_business(business_id) and status = 'draft');

create policy "business owners manage project captions" on public.project_captions
for all to authenticated
using (exists (
  select 1 from public.video_projects vp
  where vp.id = project_id and public.current_user_owns_business(vp.business_id)
))
with check (exists (
  select 1 from public.video_projects vp
  where vp.id = project_id and public.current_user_owns_business(vp.business_id)
));

create policy "business owners read project events" on public.project_events
for select to authenticated
using (exists (
  select 1 from public.video_projects vp
  where vp.id = project_id and public.current_user_owns_business(vp.business_id)
));
-- Event history is append-only through trusted server/worker code (service role).

grant usage on schema public to authenticated;
grant select, insert, update on public.businesses to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.video_projects to authenticated;
grant select, insert, update, delete on public.project_captions to authenticated;
grant select on public.project_events to authenticated;

