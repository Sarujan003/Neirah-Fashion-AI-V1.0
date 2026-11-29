# Project map and implementation status

## Current source tree

```text
app/
  api/cloudinary/signature/route.ts  Authenticated, scoped upload signatures
  api/videos/projects/route.ts       Verify Cloudinary response and save draft project
  api/videos/projects/[id]/route.ts  Delete a project and its private media
  api/videos/projects/[id]/cancel/route.ts  Stop a queued or processing render
  api/videos/render/route.ts         Authorize, persist render style, and queue FFmpeg
  api/videos/delivery/route.ts       Issue short-lived private MP4 URL
  api/ai/generate-caption/route.ts    Generate/save bilingual Gemini captions
  dashboard/page.tsx                 Workspace welcome and navigation
  components/studio-navbar.tsx       Shared signed-in navigation
  dashboard/products/page.tsx        Business profile/contact and product CRUD
  dashboard/upload/page.tsx          Product-linked upload and project creation
  dashboard/projects/page.tsx        Style/color picker, statuses, private preview
  login/page.tsx                      Supabase email/password sign-in
  globals.css                         Tailwind theme and global styles
  layout.tsx                          Root layout and metadata
  page.tsx                            Public marketing page and studio preview
components/ui/                        Small Base UI / shadcn-compatible primitives
docs/                                 Setup, design, and project map
docs/requirements-status.md           JSD assignment completion and pending acceptance checklist
lib/supabase.ts                       Browser Supabase client
lib/caption-templates.ts              Reusable social-caption presets
lib/x-web-intent.ts                  Build X share links with caption, hashtags, and website
supabase/migrations/                  PostgreSQL schema and RLS migration
worker/index.mjs                      Isolated Postgres queue poller and FFmpeg renderer
worker/Dockerfile                     FFmpeg worker image
docker-compose.worker.yml             Separate render worker service
public/                               Static assets
```

## Implemented in the prototype

- Responsive public landing page and workspace UI.
- Supabase password sign-in.
- Business profile create/update and product create/read/update/delete through authenticated Supabase queries and RLS.
- Server-generated Cloudinary signed uploads in a user-specific authenticated folder.
- Cloudinary upload-response signature verification followed by a product-linked draft row in PostgreSQL.
- Initial database schema and tenant isolation policies in the migration file.
- Optional private business logo upload.
- Postgres-backed render queue claim function and job retry/status handling.
- Three selectable FFmpeg layouts (elegant, luxury, modern) with per-render preset/custom accent color.
- Per-render text color, panel color, panel opacity, and panel on/off controls with live mock previews.
- Business name, product name, price, business telephone, website, and optional logo overlays, placed by the selected template.
- Four-second black end card appended after the source scene. It centers the optional business logo, business name, product, price, phone, and website using the selected text color. Source updated; latest Docker render still needs demonstration.
- Shared navbar on Dashboard, Products, Projects, and Upload.
- Gemini caption route and Projects editor for English/Tamil captions, editable hashtags, product-description context, product name/price inclusion, and five reusable style presets. The project owner confirmed caption generation; migration 005 is required on a fresh database.
- X Web Intent links prefill the edited caption, hashtags, and optional website; users choose their account and attach the rendered MP4 manually.
- Real 1080 × 1920 private MP4 rendering has been demonstrated by the project owner.
- Project list, render enqueue action, and short-lived private output preview/download flow.
- Authenticated stop-render action for queued and processing projects. A queued job returns to draft immediately; a processing job sets `cancel_requested` so the worker kills FFmpeg and returns the project to draft. Migration 008 is required.
- Authenticated project deletion with Cloudinary cleanup for the source, rendered output, and selected music. Processing projects must be stopped before deletion.

## Not implemented

- Server-managed Supabase cookie sessions and protected-route middleware.
- Server-side inspection of the actual video bytes.
- Recovery/cleanup if Cloudinary upload succeeds but project persistence fails.
- Applying migrations 003 and 004 is required to persist business phone, accent/text/panel colors, and panel settings in Supabase; confirm application on the live project.
- Licensed background music, logo/end-card overlay verification with the actual business asset, and automated output media validation.
- Acceptance QA of saved descriptions, Tamil copy/hashtags, and caption editing across presets.
- Demonstrate X Web Intent sharing for English/Tamil captions and manual MP4 attachment.
- Approval/request-changes history UI and full project event-history screen.
- Validation of templates and closing card against real media and migrations 003/004/005 against the live database.
- Deployment to the Neirah VPS and production monitoring.

## Suggested dependency order

1. Apply migration 008, then confirm migrations 003 and 004 and validate the template/color/contact, stop-render, and delete flows against the user's Supabase project.
2. Rebuild the worker; render and inspect a real video for each layout and the closing card, including logo placement and download.
3. Finish captions acceptance checks; implement approval/history and licensed music.
4. Demonstrate X Web Intent sharing with edited captions and manual video attachment.
5. Harden auth/session management and server-side media validation.
6. Deploy to the Neirah VPS and record the demo.
