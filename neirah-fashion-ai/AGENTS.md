# Neirah Fashion AI — Repository Instructions

## Product goal

Build a multi-tenant fashion marketing studio that accepts a raw product video, associates it with a business product, generates Tamil and English marketing content with Gemini, renders a branded vertical MP4 using FFmpeg, supports review/approval, and provides a final download.

## Required stack

- Next.js App Router, React, TypeScript (strict mode), Tailwind CSS
- Node.js services and APIs
- Supabase Auth and PostgreSQL
- FFmpeg rendering in isolated background workers
- Gemini API for validated caption generation
- Cloudinary for fashion-video and brand-asset uploads, transformations, and delivery (user-selected; approved storage option)
- Deployment target: Neirah VPS

Do not change the required stack without approval. Do not add unnecessary dependencies or use `any`.

## Current repository reality

The app includes marketing, workspace, login, business/product setup, signed Cloudinary upload, draft creation, and a demonstrated Docker FFmpeg render. Media storage is Cloudinary; never use Supabase Storage for project media. Signed uploads must be authorized by a server endpoint and the Cloudinary API secret must remain server-only. PostgreSQL schema/RLS migrations are the source of truth for tenant data. The renderer provides three selectable layouts (elegant, luxury, modern), per-render accent/text/panel colors, removable background panels, product/price/business phone/website overlays, a four-second black closing card, and private MP4 delivery. Apply migrations 001–006 before using all current features. Bilingual Gemini caption generation, five copy presets, hashtags, and caption editing have been demonstrated by the owner. X OAuth 2.0 PKCE, encrypted token storage, manual caption + rendered-video publishing, and post history are implemented in source; live X use requires developer app credentials, migration 006, account authorization, and a real-post demonstration. Approval and full workflow history remain future work. See `docs/requirements-status.md` for the JSD task feature and acceptance checklist.

Do not present placeholder cards/counters as live data. Do not report unfinished features as complete.

## Security and architecture

- Check authentication and tenant ownership on every protected operation, on the server.
- Validate file size, declared type, and actual media content; do not trust browser MIME data.
- Keep Cloudinary assets private/authenticated where possible and use server-generated upload signatures and short-lived delivery URLs when needed. Do not expose the Cloudinary API secret.
- Never expose service-role keys, Gemini keys, or storage secrets to the browser.
- Keep route handlers thin; put reusable business logic in services.
- Never run FFmpeg in an HTTP request. Queue rendering and isolate it in a worker.
- The render queue uses the Postgres `claim_next_render_job()` function with row locking. Do not move FFmpeg into a route handler or let browser clients write processing/rendered/approved states.
- Render configuration is persisted on each project (`template_key`, `render_color`, text/panel options) by the authenticated server route. Keep template IDs aligned across the project UI, render API, SQL constraint, and worker layout map. Business contact phone is profile data and must be added through a schema migration.
- Caption generation is server-only through `/api/ai/generate-caption`. Keep `GEMINI_API_KEY` out of client code and `NEXT_PUBLIC_*`; validate structured Gemini output, use product description only as factual context, include product name/price, and persist language-specific hashtags and selected preset through the authenticated user's RLS client.
- X publishing is per-business and requires explicit user authorization and a manual publish action. Keep X client secrets and bearer tokens server-only; encrypt access/refresh tokens with AES-256-GCM before persistence; validate project ownership and rendered MP4 status before upload; use X chunked media upload; record successful post IDs; support token refresh and disconnect. The X connection and post-history tables must not be readable by browser roles.
- The worker appends a four-second black end card after the source-based promotional segment. Keep logo (when configured), business name, product, price, phone, and website centered on that card in the selected text color; preserve source audio only over the source-based segment and leave the end card silent.
- Track job state, structured logs, retries, and failure details without leaking secrets.
- Validate and sanitize AI output before storing or rendering it.

## UI and accessibility

- Follow `docs/design.md`: Canva-inspired creation layout and visual energy, expressed through Neirah's own fashion identity and assets.
- Use responsive layouts, semantic elements, form labels, visible keyboard focus, and clear loading/empty/error/success states.
- Interactive cards must lead somewhere useful. Use Next.js `Link` for internal navigation.
- Avoid fake actions, fake render output, and success messages that imply downstream work occurred.

## Next.js version note

This repository uses Next.js 16. Before changing Next.js APIs or conventions, read the relevant guide under `node_modules/next/dist/docs/` from this app directory. Preserve the generated Next.js agent rules section if `next dev` maintains it in this file.

## Verification and completion

Run the relevant lint, type, build, or feature checks for changes. Do not add unrelated tests or claim a feature is done without working application evidence. Document required setup and remaining service dependencies in `README.md` or `docs/`.

## Scope exclusions

Do not implement virtual saree try-on, virtual jewellery try-on, advanced scene generation, automatic publishing to all social platforms, mobile apps, or advanced marketing analytics.
