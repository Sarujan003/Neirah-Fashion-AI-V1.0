-- Save the caption preset used for each bilingual caption and audit generation.
alter table public.project_captions
  add column caption_template text not null default 'product_spotlight'
    check (caption_template in ('product_spotlight', 'new_arrival', 'festive_collection', 'special_offer', 'minimal_elegant'));

alter table public.project_events
  drop constraint project_events_event_type_check;

alter table public.project_events
  add constraint project_events_event_type_check
  check (event_type in ('created', 'uploaded', 'render_queued', 'rendered', 'render_failed', 'caption_generated', 'caption_edited', 'approved', 'changes_requested'));
