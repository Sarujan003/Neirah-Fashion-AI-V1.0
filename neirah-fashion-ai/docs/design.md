# Neirah Studio design guide

## Reference direction

Neirah Studio uses the broad visual direction of Canva's public homepage and creative workspace: approachable language, a bright neutral canvas, expressive violet accents, rounded controls, large visual previews, and cards that invite a next step. This is a design reference only. Do not copy Canva's logo, product names, illustrations, exact page layouts, or proprietary assets.

Reference reviewed: [Canva homepage](https://www.canva.com/) (reviewed 2026-11-28). The observed public page emphasizes a clear creation prompt, categories for social and video, and template/inspiration browsing. Neirah adapts those patterns to fashion video campaigns.

## Brand tokens

- Canvas: `#f7f7fb`
- Surface: `#ffffff`
- Main text: `#23243b`
- Secondary text: `#73748b`
- Primary violet: `#7654d6`
- Violet hover: `#6441c4`
- Accent gradient: violet through magenta and rose
- Borders: soft lavender gray (`#eeedf3`)
- Corners: `rounded-lg` for controls, `rounded-xl` for cards, `rounded-2xl` for feature panels
- Shadows: light at rest; soft colored shadow on primary actions and hover elevation on inspiration cards

Prefer Geist sans for interface text and use serif type only inside visual campaign mockups. Keep contrast readable and preserve visible keyboard focus. Build mobile-first; do not depend on hover to reveal essential content.

## Page patterns

### Signed-in navigation

- Reuse one shared navbar on Dashboard, Products, Projects, and Upload. Keep brand, Products, Projects, workspace link, and account mark in the same order and alignment.
- Mark the current destination clearly and preserve the same full-width header on desktop and mobile.

### Social captions

- Offer reusable copy styles (product spotlight, new arrival, festive collection, special offer, minimal/elegant).
- Generate English and Tamil captions plus separate hashtags. Use product description only when supplied, and include the catalog product name and saved price without making up discounts or product claims.
- Let the user edit and save generated copy before sharing. X Web Intent links prefill English or Tamil caption, hashtags, and optional business website. The user chooses an account and manually attaches the rendered video in X before publishing.

### Marketing home

- Compact brand header with sign-in and a clear start action.
- Centered creation message and one primary CTA.
- A large campaign preview matching the real output: vertical footage with business branding, selected product, price, phone, and website placement.
- A compact walkthrough of shipped upload, product pairing, three render layouts/color controls, optional user soundtrack, bilingual captions, and rendered MP4 review.
- Inspiration cards previewing the real Elegant, Luxury, and Modern layouts with sample details. Keep examples illustrative; do not imply freeform timeline editing.

### Workspace

- Compact brand header and avatar placeholder.
- Welcome banner with one primary create action.
- Small setup cards followed by visual inspiration/project content.
- Clearly mark placeholder metrics and features; never imply saved project data where none exists.

### Video upload

- Keep the upload drop zone prominent and easy to understand.
- State supported formats, size limit, and privacy expectations beside the input.
- Show the selected file, validation errors, upload status, and completion state.
- Be clear that storage upload is not the same as creating a project or rendering a video.

### Render styling

- Before queueing a render, let the user compare the Elegant, Luxury, and Modern composition cards. Show where the business name, product name, price, telephone, and website will appear.
- Offer a small curated palette and a native custom color picker. The chosen accent color must be visible on the template previews and saved with the project before the worker claims it.
- Keep business contact telephone in the business profile, alongside the website. Both are optional campaign overlays.
- Render previews in the chooser should show sample business/product/price/phone/website values and clearly label them as mock data. Make the three sample compositions visibly different; these illustrations are not claims of a generated video. Only the finished worker output is a real preview.
- Show a clear sample logo marker at each template's actual logo overlay location so users can see how their uploaded brand asset fits the composition.

### Optional soundtrack

- Offer a per-video private music upload in render setup, with supported formats and size limit beside the control.
- Show the selected track and a mix volume slider. FFmpeg mixes it below source audio and continues it over the closing card; without a selected file, retain source-audio behavior.
- Describe this as a soundtrack for the render, not a general purpose multi-track timeline editor.

### Video closing card

- Append a four-second, 9:16 solid black end card after the footage.
- Center the uploaded business logo when available, then the business name, selected product name, price, contact phone, and website in that order.
- Use the render's selected text color for all end-card copy. Keep the end card silent; source audio accompanies the original footage only.
- The chooser should preview this closing frame with clearly labeled mock data and update the text color live.

### Sign in

- Focused form with labels, inline authentication error, and submitting state.
- Do not use alert dialogs for routine form errors.
- Preserve mobile layout and provide a route back to the home page.

## Product language and behavior

- Use plain, encouraging language. Prefer “Create a video” and “Your projects” over technical terms in customer-facing surfaces.
- A visual card must navigate somewhere meaningful or be visibly non-interactive.
- Avoid claiming AI generation, video rendering, product catalog, approval, or download is available until the end-to-end feature exists.
- Provide empty, loading, error, and success states for data-backed features.
- Keep the Neirah fashion identity in the imagery and copy while using Canva-inspired layout rhythm and color energy.
