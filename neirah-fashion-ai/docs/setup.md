# Local setup and service configuration

## 1. Local app

1. Install Node.js and npm.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env.local` and fill the required values below.
4. Run `npm run dev` and open `http://localhost:3000`.

Never commit `.env.local`. Only the Supabase project URL and anon/publishable key are public client values. Cloudinary API secrets and any database service-role key must remain server-side.

## 2. Supabase Auth and PostgreSQL

1. Use the dedicated Supabase project for Neirah. The initial migration creates `businesses`, `products`, `video_projects`, `project_captions`, indexes, updated-at triggers, and ownership-based RLS policies.
2. Review [`supabase/migrations/202611280001_initial_schema.sql`](../supabase/migrations/202611280001_initial_schema.sql). It assumes one business per authenticated user for V1.
3. The project owner reports that the migration ran successfully in Supabase SQL Editor. On a new project, run it once. It is not idempotent and should not be run twice on the same database.
4. Enable email/password Auth. Create a test account.
5. Verify the user can create/read only their business and cannot select or mutate another user's rows.

The initial migration stores Cloudinary public IDs and workflow metadata only; video bytes do not go into PostgreSQL. No Supabase Storage bucket is required for project media. Do not run an initial migration on a project with conflicting table names without reviewing it first.

The FFmpeg milestone adds [`202611280002_render_queue.sql`](../supabase/migrations/202611280002_render_queue.sql). Review and run that migration once after the initial schema. It adds logo/output metadata and the atomic render-job claim function. The worker cannot claim jobs until it is applied.

The template/contact feature adds [`202611280003_render_templates_contact.sql`](../supabase/migrations/202611280003_render_templates_contact.sql). Run it after migration 002. It adds the business telephone and per-project render accent color. The project render dialog lets each user choose Elegant, Luxury, or Modern placement and a preset/custom accent color before queueing. The selected values are persisted on the project for the worker.

The render color feature adds [`202611280004_render_colors_background.sql`](../supabase/migrations/202611280004_render_colors_background.sql). Run it after migration 003. It stores render text color, panel color, panel visibility, and panel opacity per project. Users can remove the panels entirely and preview their color choices before queueing.

The bilingual caption feature adds [`202611280005_caption_templates.sql`](../supabase/migrations/202611280005_caption_templates.sql). Run it after migration 004. It saves the selected caption preset and allows the caption-generated event in project history.

The optional soundtrack feature adds [`202611290001_project_music.sql`](../supabase/migrations/202611290001_project_music.sql). Apply it after migration 005 to store each project's private Cloudinary track metadata and mix level.

The stop/delete feature adds [`202611290002_render_cancellation.sql`](../supabase/migrations/202611290002_render_cancellation.sql). Apply it after the soundtrack migration. It adds `cancel_requested`, records `render_cancelled` events, and prevents the worker from claiming a cancelled queued job. Rebuild the worker after applying it.

The source-audio mute option adds [`202611290003_render_mute_source_audio.sql`](../supabase/migrations/202611290003_render_mute_source_audio.sql). Apply it after the stop/delete migration. It stores a per-project flag that lets the render dialog mute the source video's own audio; when music is selected, only the soundtrack is heard, and without music the output is silent.

The legacy migration `202611280006_x_publishing.sql` belongs to the previous direct API integration. Web Intent sharing does not use its tables; do not apply it for a fresh setup. Leave migration history intact if it was already applied.

## 3. Cloudinary media

1. Create/select the Cloudinary product environment and get its cloud name, API key, and API secret from the Cloudinary Console.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env.local`.
3. The app's `/api/cloudinary/signature` endpoint checks the Supabase bearer token and signs a unique public ID under `neirah/<auth-user-id>/raw` with authenticated delivery type. The API secret is never returned to the browser.
4. The browser uploads directly to Cloudinary with the short-lived signature and reports transfer progress. `/api/videos/projects` verifies Cloudinary's response signature and creates a product-linked draft row using the user's Supabase JWT so PostgreSQL RLS applies.
5. The initial UI caps regular uploads at 100 MB. Cloudinary's standard upload API documents this limit; larger media needs the chunked upload protocol and plan/account limit review before we raise the UI cap.

Set Cloudinary access controls deliberately. Authenticated assets are not public delivery URLs; a future preview/download endpoint must issue appropriately authorized or signed delivery URLs. Do not switch assets to public just to make the preview work.

## 4. FFmpeg render worker

The renderer runs as a separate Docker service. It polls the PostgreSQL queue, atomically claims one job, downloads authenticated Cloudinary assets using short-lived URLs, renders an MP4, uploads the output as an authenticated Cloudinary video, then saves status/output metadata. FFmpeg is not run inside an API request. It retries a failed render up to three attempts.

1. Install/start Docker Desktop so `docker info` reports a running engine.
2. Confirm `.env.local` contains Supabase URL, anon key, service-role key, and Cloudinary credentials. The service-role key is only loaded in the worker container and server routes; never expose it to client code.
3. Run the queue migration above.
4. From this directory, start the worker:

   ```bash
   docker compose -f docker-compose.worker.yml up --build -d
   ```

5. Check worker logs:

   ```bash
   docker compose -f docker-compose.worker.yml logs -f renderer
   ```

6. In Dashboard → Products, set your business name, optional telephone and website, and upload a logo if desired.
7. In Dashboard → Projects, select **Choose style & render**, pick a layout and colors, optionally upload a music file (MP3/WAV/M4A/AAC/OGG/FLAC, up to 20 MB), set its mix level, choose whether to mute the original video audio, then queue the render. Refresh after the worker finishes. Music is uploaded privately to the owner's Cloudinary folder, selected per project, mixed below source audio (or used alone when the original audio is muted), and continues through the four-second black end card. Without an uploaded track, source audio is preserved unless muted, in which case the output is silent. Output is H.264/AAC MP4 at 1080×1920. Use music you have permission to use. From the project list, **Stop render** cancels a queued or processing job; a processing job is returned to draft after the worker halts FFmpeg. **Delete** removes the project and its private source, output, and selected music from Cloudinary. Stop a processing render before deleting it.

Stop the worker with `docker compose -f docker-compose.worker.yml down`.

## Environment variables

Required for current sign-in and signed upload:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
GEMINI_API_KEY=replace-with-your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Keep `GEMINI_API_KEY` server-only; never prefix it with `NEXT_PUBLIC_`. Replace the placeholder in `.env.local` with the key from Google AI Studio and restart `npm run dev` so Next.js loads it. `GEMINI_MODEL` can be changed if the key does not have access to the default model. The generation endpoint calls Gemini's `generateContent` REST API with structured JSON output and saves English/Tamil captions and hashtags to Supabase.

The database migration should be applied through the Supabase SQL Editor or CLI; the app does not need a direct PostgreSQL password for normal user-scoped operations. Add server-only credentials only when a worker or privileged service actually requires them.

## Share a caption on X

Projects opens X's composer with the edited caption, hashtags, and saved business website prefilled. Choose the English or Tamil share link, select an X account in X, attach the rendered MP4 manually, review, and publish there. This does not upload videos, auto-publish, or require X developer credentials/API access. Migration 006 is historical and not required for this flow.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Remaining work

- The dashboard's inspiration content remains presentation content rather than saved project data.
- See [requirements-status.md](requirements-status.md) for completed and pending items from the JSD task PDF.
- Main remaining product work: approval/request-changes workflow and server-side media/duration validation. User-provided soundtrack upload and FFmpeg mixing are available after applying the soundtrack migration; stop-render and project deletion require the cancellation migration and a rebuilt worker. Source-audio muting requires the mute-source-audio migration.
- Caption generation has five reusable styles, uses the saved product description when supplied, includes product name and price, returns English/Tamil captions with hashtags, and supports edits. The project owner reports a caption was generated successfully.
- X Web Intent sharing is implemented; verify English/Tamil text, hashtags, website links, and manual video attachment during acceptance QA.
- Rebuild and demonstrate the latest end card and all template variants, then complete acceptance QA, test report, demo recording, and VPS deployment.
