# VYRA AI 1.5.0 — Public launch and Google Search Console

## What this release prepares

- Public information pages: Home, Creative Tools, About, FAQ, Privacy and Terms.
- Search metadata, Open Graph metadata, WebApplication structured data and FAQ structured data.
- `/robots.txt` and `/sitemap.xml` generated from `VYRA_PUBLIC_URL` (or Render's external URL).
- A Docker deployment definition and a Render blueprint for a zero-cost public preview.
- A public-only safety mode that disables shared server-side data APIs and server-side user libraries while permitting visitor-owned Agnes generation requests with a small rate limit.
- Browser-local Story Maker, Ad Creator, Prompt Assistant and video editing remain available.

## Important launch boundary

This codebase is currently a single-user/local workspace, not a multi-account SaaS. The SQLite jobs, uploads and saved video project endpoints do not yet have visitor authentication, per-user ownership or quotas. **Do not expose those endpoints to the public internet.** Set `VYRA_PUBLIC_MODE=1` for the public preview. In that mode `/creations` redirects to `/tools`, and shared server data APIs are disabled. AI Studio can submit real text-to-video jobs only when each visitor supplies their own eligible Agnes key; a limit of five generation submissions per hour per client/provider-key combination is applied. Story Maker, Ad Creator, Prompt Assistant and the browser-local editor can be used by visitors on their own devices.

Server-side uploads and shared visitor libraries must not be publicly enabled until account authentication, per-user data isolation, upload abuse protection, retention/deletion and secure provider-key handling are implemented and tested. Public AI Studio uses each visitor’s own provider key and is still subject to provider eligibility, pricing, quotas and terms. This is a real launch blocker, not a cosmetic setting.

## Deploy a public preview on Render (free tier)

1. Create a GitHub account if you do not already have one.
2. Create a new GitHub repository and upload the contents of this folder (do not upload `.env`, `.venv`, database files, uploads or private media).
3. In Render, choose **New → Blueprint**, connect the repository and let it read `render.yaml`.
4. Set `VYRA_PUBLIC_URL` to the public HTTPS URL Render assigns to the service, for example `https://your-service.onrender.com` (use your actual URL, not this example).
5. Deploy and wait for `/api/health` to return `status: ok`.
6. Check these public URLs in a private/incognito browser window:
   - `/`
   - `/tools`
   - `/about`
   - `/faq`
   - `/privacy`
   - `/terms`
   - `/robots.txt`
   - `/sitemap.xml`
7. Confirm `/creations` redirects to `/tools`, `POST /api/generate` and shared-library APIs are blocked in public mode, and AI Studio requires the visitor’s own Agnes key.

Render's free service may sleep when idle and may have cold starts. This public-only preview intentionally does not persist visitor media on the server. Do not turn public mode off on a public instance.

## Google Search Console

1. Open Google Search Console: https://search.google.com/search-console/about
2. Add a **URL-prefix property** using the exact deployed HTTPS URL.
3. Complete one of Google's offered ownership verification methods. HTML-file verification is possible if Google provides the file; place that exact file in `frontend/` and redeploy. DNS verification requires control of a domain's DNS records.
4. After verification, open **Sitemaps** and submit `https://YOUR-REAL-HOST/sitemap.xml`.
5. Use **URL Inspection** on the homepage and `/tools`, then request indexing.
6. Check **Pages / Indexing** over the following days for crawl errors, blocked URLs, canonical issues and indexing decisions.

Submitting a sitemap or requesting indexing does not guarantee indexing, ranking or visibility for particular searches. Google decides whether and when pages are indexed. A custom domain is optional for an initial preview but helps establish a stable brand address.

## Before enabling the full public AI workspace

The next required engineering milestone is a proper multi-user production layer:

- Authentication and verified account sessions.
- Per-user ownership checks for jobs, uploads and exported projects.
- Server-side storage isolation and deletion/export controls.
- Rate limits, request size limits, abuse controls and quotas.
- Provider-key handling that does not expose shared credentials or leak secrets in logs.
- Persistent database/object storage, backups and restore tests.
- Browser QA across Chrome, Edge, Firefox and mobile widths.
- Accessibility, security and upload validation tests.

Until those exist, the safe public deployment is a public-facing site plus client-side tools, not an open shared multi-user generation service.
