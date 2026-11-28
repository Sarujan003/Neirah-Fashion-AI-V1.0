-- Per-render template palette plus business contact details for campaign overlays.
alter table public.businesses add column contact_phone text;
alter table public.businesses
  add constraint businesses_contact_phone_length
  check (contact_phone is null or char_length(trim(contact_phone)) between 3 and 32);

alter table public.video_projects
  add column render_color text not null default '#7654d6'
    check (render_color ~ '^#[0-9A-Fa-f]{6}$');

-- Migration 002 grants profile updates by column; add this new editable field explicitly.
grant insert (owner_user_id, name, website_url, brand_color, contact_phone) on public.businesses to authenticated;
grant update (name, website_url, brand_color, contact_phone) on public.businesses to authenticated;
