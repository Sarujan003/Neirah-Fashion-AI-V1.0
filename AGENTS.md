# Neirah Fashion AI V1.0 — Project Instructions

## Project Goal
Build a multi-tenant AI-powered social media video marketing platform for fashion businesses.

The application allows a business to:
1. Upload a raw promotional video.
2. Select a product.
3. Generate Tamil and English marketing content using Gemini.
4. Render a branded vertical promotional video using FFmpeg.
5. Preview and edit the caption.
6. Approve or request changes.
7. Download the final MP4.

## Mandatory Technology Stack
- Frontend: Next.js App Router, React, TypeScript
- Styling: Tailwind CSS
- Backend: Node.js
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- Video processing: FFmpeg
- AI captions: Gemini API
- Storage: Cloudflare R2 or approved storage
- Deployment: Neirah VPS

Do not change this stack without approval.

## Critical Requirement
FFmpeg must render real videos. Do not create fake render buttons or mock video outputs.

The raw video must be converted into a branded MP4 by Day 3.

## Video Output
- Target aspect ratio: 9:16
- Target resolution: 1080x1920
- Format: MP4
- Branding: Business logo, product name, price, website URL
- Audio: Licensed background music
- Templates: At least three working templates

## Architecture Rules
- Never run FFmpeg in a long-running HTTP request.
- Use background jobs.
- Validate all uploaded files.
- Check user ownership for every protected resource.
- Keep API routes thin.
- Put business logic in services.
- Keep FFmpeg rendering isolated in worker modules.
- Never expose API keys to the frontend.
- Do not trust AI-generated content without validation.
- Use structured logs and job statuses.
- Implement retry and failure handling.

## Coding Rules
- TypeScript strict mode.
- Reusable components.
- No unnecessary dependencies.
- Avoid `any`.
- Handle loading, empty, success, and error states.
- Write tests for important functionality.
- Use environment variables for secrets.
- Never commit `.env` files.
- Do not claim a feature is complete until it has been demonstrated.

## Scope Restrictions
Do not implement:
- Virtual saree try-on.
- Virtual jewellery try-on.
- Advanced AI scene generation.
- Automatic publishing to every social media platform.
- Mobile applications.
- Advanced marketing analytics.

## Development Priority
1. Authentication and database.
2. Business profile and products.
3. Raw video upload.
4. FFmpeg rendering.
5. Branded overlays and music.
6. Gemini captions.
7. Preview and approval.
8. Download.
9. Testing and deployment.

## Definition of Done
A feature is done only when:
- Implemented.
- Tested.
- Working in the application.
- Errors handled.
- Demonstrated.
- Documented where appropriate.