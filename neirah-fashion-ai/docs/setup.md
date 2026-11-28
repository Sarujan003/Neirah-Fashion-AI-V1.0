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

X account connection and manual publishing add [`202611280006_x_publishing.sql`](../supabase/migrations/202611280006_x_publishing.sql). Run it after migration 005. OAuth credentials are encrypted by the server; the connection and post-history tables have no browser RLS access and are used only by trusted server routes.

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
7. In Dashboard → Projects, select **Choose style & render**, pick a layout and colors, then queue the render. Refresh after the worker finishes. The selected layout renders business name, product, price, telephone, website, and optional logo over the source footage. It then appends a four-second black end card with those details centered in the selected text color; source audio ends with the original footage and the end card is silent. Output is H.264/AAC MP4 at 1080×1920. No licensed background track is currently added.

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
X_CLIENT_ID=replace-with-your-x-oauth-client-id
X_CLIENT_SECRET=replace-with-your-x-oauth-client-secret
X_OAUTH_REDIRECT_URI=http://localhost:3000/api/x/callback
X_OAUTH_STATE_SECRET=replace-with-a-random-secret-at-least-32-characters
X_TOKEN_ENCRYPTION_KEY=replace-with-base64-encoded-32-byte-key
```

Keep `GEMINI_API_KEY` server-only; never prefix it with `NEXT_PUBLIC_`. Replace the placeholder in `.env.local` with the key from Google AI Studio and restart `npm run dev` so Next.js loads it. `GEMINI_MODEL` can be changed if the key does not have access to the default model. The generation endpoint calls Gemini's `generateContent` REST API with structured JSON output and saves English/Tamil captions and hashtags to Supabase.

The database migration should be applied through the Supabase SQL Editor or CLI; the app does not need a direct PostgreSQL password for normal user-scoped operations. Add server-only credentials only when a worker or privileged service actually requires them.

## X account connection and publishing

Each business connects its own X account from **Products → Business profile → Social account**. The X client ID and secret in the server environment identify Neirah's OAuth application; they do not select a shared posting account. A business owner authorizes their own X account, and the resulting encrypted tokens are stored against that business. The Projects page only displays the connected account and offers manual **Post ... + video** actions for reviewed captions. Publishing attaches the completed MP4 and the caption/hashtags currently shown in the editor. It does not auto-publish or schedule posts.

1. In the X Developer Console, create a Project and App. Enable OAuth 2.0 Authorization Code with PKCE and configure a **Web App** (confidential client).
2. Add the callback URL exactly as `http://localhost:3000/api/x/callback` for local development. Add the exact deployed callback URL separately when deploying.
3. Enable these scopes: `tweet.read`, `tweet.write`, `users.read`, `media.write`, and `offline.access`.
4. Add the app's Client ID and Client Secret to `.env.local` as `X_CLIENT_ID` and `X_CLIENT_SECRET`. Set `X_OAUTH_REDIRECT_URI` to the exact callback URL.
5. Generate two independent secrets and keep them server-only. `X_OAUTH_STATE_SECRET` must be at least 32 characters. `X_TOKEN_ENCRYPTION_KEY` must be a base64-encoded 32-byte key. Generate them with Node's `crypto.randomBytes(32)` and encode the encryption key as base64; do not reuse the same secret for both settings.
6. Run migration 006, restart Next.js, open Products, and choose **Connect X account** in the business profile. Each business owner signs in to and approves their own X account.
7. Review the caption and hashtags in Projects, save any edits, and click **Post [language] + video** to send the displayed copy and rendered MP4. Check X's current [API pricing](https://developer.x.com/) before testing; X uses pay-per-use billing and rates can change.

The X access and refresh tokens are encrypted with AES-256-GCM before being saved. The app refreshes authorization server-side when possible and lets the owner disconnect the account. Video upload uses X's v2 chunked media workflow. The current app enforces a 256 MB cap to keep server memory use bounded. A real publish still requires valid X credentials, migration 006, account authorization, and available X API access/credits.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Remaining work

- The dashboard's inspiration content remains presentation content rather than saved project data.
- See [requirements-status.md](requirements-status.md) for completed and pending items from the JSD task PDF.
- Main remaining product work: licensed music; approve/request-changes workflow; server-side media/duration validation.
- Caption generation has five reusable styles, uses the saved product description when supplied, includes product name and price, returns English/Tamil captions with hashtags, and supports edits. The project owner reports a caption was generated successfully.
- X OAuth connection and video-posting code is implemented. Apply migration 006, configure the developer app values and encryption secrets, authorize the account, and verify a real post. Review current X API pricing before publishing.
- Rebuild and demonstrate the latest end card and all template variants, then complete acceptance QA, test report, demo recording, and VPS deployment.
