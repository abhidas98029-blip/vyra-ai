# VYRA AI 1.5.0 — Public Preview and Creative Workspace

VYRA AI is a locally hosted creative workspace with a browser-based video editor, local project recovery, and an optional real text-to-video provider connection. It is designed to run on a normal Windows laptop without a dedicated GPU.

## What is implemented

- **Home and navigation:** separate Home, AI Studio, Editor and My Creations pages.
- **AI Studio:** text-to-video creative briefs, image uploads for the demo workflow, and an optional real Agnes Video 2.5 Flash text-to-video adapter.
- **Multi-clip editor foundation:** import multiple video clips, select clips, reorder them, split at the playhead, remove clips, trim each clip, and preview the sequence.
- **Audio workspace foundation:** import multiple audio tracks, preview them together, adjust individual track volume, and set fade-in/fade-out durations.
- **Effects and animation preview:** brightness, contrast, saturation, color presets, rotation, mirroring, framing, title design and timing, animated title previews, keyframes for brightness/contrast/saturation/rotation, and fade-through-black clip transitions.
- **Project management:** browser IndexedDB autosaves project metadata and imported media; named project snapshots can be saved, loaded and deleted from the local project library. Use **Restore autosave** after reopening VYRA. Projects are tied to the browser profile on that computer.
- **Export:** browser-based WebM sequence rendering. The renderer plays timeline clips in order, applies clip trims/speed, color adjustments, keyframed values, title overlays and fade-through-black transitions, and mixes imported audio lanes with volume and fade envelopes.
- **My Creations:** view saved creative briefs, uploaded images and exported videos.
- **Backend:** FastAPI routes, SQLite records, local media storage, health checks and provider metadata.

## Important editor limitations

The WebM renderer exports the sequential video edit and mixes imported audio lanes. This is a sequence editor, not yet a full nonlinear compositor: video clips do not overlap on independently composited video layers, audio waveforms/ducking are not available, and transitions are fade-through-black rather than cross-dissolves. The renderer depends on browser codec support and available memory; long or high-resolution exports may fail on modest laptops. Test a short project first.

## Real AI generation: Agnes Video 2.5 Flash

VYRA includes a real **text-to-video** adapter for Agnes AI's `agnes-video-2.5-flash` model. Its current documentation describes 720p clips, 4–12 second durations, asynchronous task polling and a limited-time free offer. A user-owned API key is required. Free availability can change and the shared provider queue may be busy. This is not an unlimited free guarantee.

To use it, open **AI Studio**, enter an eligible Agnes API key, and choose **Save key on this device**. The key is stored in that browser's local storage and sent to the local VYRA backend when a generation is requested; the backend forwards it to Agnes and does not save it in VYRA's database or project files. Use **Clear key** to remove it from the browser. Follow Agnes's current account eligibility, age requirements, terms and commercial-use rules; do not bypass identity or age checks.

The current adapter supports text-to-video only. Image-to-video is not yet connected to Agnes. Completed videos are shown as provider-hosted links; automatic import into My Creations is not yet implemented.

References: [Agnes API reference](https://github.com/lcy362/agnes-video-generator/wiki/API-Docs) · [Agnes free model details](https://video.lichuanyang.top/en/models/agnes-video-2-5-flash).

## Requirements

- Windows 10/11, macOS or Linux
- Python 3.10 or newer
- Latest Chrome or Edge recommended
- Internet connection for Python dependencies and optional AI generation

Your Intel integrated graphics laptop can run the editor and use cloud AI inference. Large browser exports still use CPU and memory, so start with short clips and moderate resolutions.

## Windows setup

1. Extract the ZIP into a new folder.
2. Open the extracted folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

```powershell
py -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload
```

5. Open these pages:
   - Home: `http://127.0.0.1:8000/`
   - AI Studio: `http://127.0.0.1:8000/studio`
   - Editor: `http://127.0.0.1:8000/editor`
   - My Creations: `http://127.0.0.1:8000/creations`

Keep the terminal open while using VYRA. Press `Ctrl+C` to stop the server. You can also launch `START_VYRA.bat` on Windows.

## Editor workflow

1. Add one or more video clips.
2. Select clips in the timeline; use Move left/right, Split at playhead and Remove selected.
3. Adjust each clip's trim range and playback speed.
4. Add audio files, adjust each track's volume and fade durations, and use Play/Pause to preview.
5. Add keyframes at the playhead to animate brightness, contrast, saturation and rotation. Choose a fade-through-black preview transition between clips.
6. Style titles and choose export settings.
7. Use **Export video** to render the full sequential timeline, including imported audio tracks, then **Save to My Creations**. Keep the browser tab open until rendering finishes.
8. Projects autosave in the browser. Use **Save project** to create a named local snapshot, select it in **Saved projects** and use **Load** or **Delete** to manage it. Use **Restore autosave** to recover the latest unsaved state. These projects are stored in the current browser profile, not uploaded to a cloud account.

## Local data and privacy

- Uploaded images: `data/uploads`
- Exported videos: `data/projects`
- SQLite database: `data/vyra_ai.db`
- Project autosaves, named project snapshots and imported editor media: browser IndexedDB
- Provider key: browser local storage; forwarded to Agnes only when requested

Do not share your API key, `.env` file, local database or private media. Clearing browser site data can remove local editor autosaves.

## Troubleshooting

- If `py` is not recognized, install Python and enable **Add Python to PATH**.
- If port 8000 is occupied, run `python -m uvicorn backend.main:app --reload --port 8001` and use port 8001 in the browser.
- If the Agnes queue is full or unavailable, wait and try again later. A provider error does not mean VYRA's local editor is broken.
- If WebM export is unavailable, update Chrome/Edge and try a supported source format.
- If IndexedDB storage is blocked or full, browser autosave/recovery may not work.

## Key API routes

- `GET /api/health` and `GET /api/providers`
- `POST /api/generate` and `POST /api/generate-image` (demo brief workflow)
- `POST /api/agnes/generate` and `GET /api/agnes/jobs/{job_id}` (real Agnes text-to-video)
- `GET /api/jobs`, `GET /api/uploads`, `GET /api/projects`
- `POST /api/projects` and `DELETE /api/projects/{project_id}`

### Provider availability note

The integrated Agnes `agnes-video-2.5-flash` API is a real asynchronous cloud video-generation service, not a local demo renderer. Current public references list a limited-time $0/second Flash promotion at 720p, but the provider can change pricing, eligibility, quotas or queue availability without notice. A provider API key is still required. Check the current provider console before each use; VYRA does not guarantee unlimited free generation. The standard Agnes Video 2.5 model is paid, so do not switch to it for a zero-budget setup. See the [Agnes Video API reference](https://github.com/lcy362/agnes-video-generator/wiki/API-Docs) and [current model reference](https://github.com/AgnesAI-Labs/skills/blob/main/agnes-ai-models/references/model_catalog.md).


## Version 1.4.0 — Editor workspace redesign

- Replaced the long editor landing-page layout with a fixed-height desktop editing workspace.
- Kept the project toolbar, preview, transport, timeline and export actions in the main viewport on desktop.
- Added focused inspector tabs: Clip, Color, Frame, Motion, Titles and Export. This reduces the need to scroll through one long settings column.
- Added a compact timeline area and contained scrolling for timeline overflow and smaller screens.
- Preserved the existing editor element IDs and editing/export logic; this release is an interface and navigation redesign, not a new rendering engine.
- On smaller screens, the workspace becomes a vertically flowing layout for usability.

## Version 1.4.0 — Workspace usability patch

- Reworked the inspector into a true top-tabbed panel with keyboard-accessible tab navigation; only the selected tool category is shown at a time.
- Refined the editor's contrast, panel hierarchy, spacing, timeline lanes and controls for a more coherent desktop creative-app feel.
- Added a fullscreen preview control and a Space shortcut for Play/Pause (when focus is not inside a form control).
- Added Ctrl+Shift+F as a fullscreen preview shortcut.
- Kept the existing editing/export engine and control IDs; this is a workspace/UI usability update, not a claim of new compositing capabilities.


## Version 1.4.0 — Creative Workbench and Editor Rebuild

- Replaced the three homepage “Coming Soon” cards with working local browser tools at `/tools`: Story Maker, Ad Creator, and Prompt Assistant.
- Story Maker converts a premise into an editable scene list with shot suggestions.
- Ad Creator creates a campaign angle, hook, voiceover draft, shot plan and CTA from user-supplied product details.
- Prompt Assistant structures an idea with camera, lighting, movement and style choices.
- Each tool supports copying its output or handing the text to AI Studio. These tools use local templates and are not represented as generative AI models.
- Rebuilt the editor into a desktop-style three-column workspace: media library rail, central preview/timeline, and inspector. The library rail lists imported video/audio assets and offers a unified import control.
- Responsive layout collapses the asset rail and stacks the editor on smaller screens.

### Version 1.4.0 limitations
- The Story Maker, Ad Creator and Prompt Assistant use deterministic local templates; they do not call an LLM.
- The editor media rail lists video/audio assets. Image assets are not composited into the video export.
- This build passed static checks and API route checks; a real visual browser QA pass is still required on the user's Windows browser.

## Version 1.5.0 — Public preview and SEO readiness

- Added public About, FAQ, Privacy and Terms information pages.
- Added page descriptions, Open Graph metadata, WebApplication and FAQ structured data, and a site favicon.
- Added a sitemap endpoint generated from `VYRA_PUBLIC_URL` / `RENDER_EXTERNAL_URL` and a robots endpoint that avoids advertising a sitemap before the public URL is configured.
- Added Docker and Render blueprint files plus `PUBLIC_LAUNCH_GUIDE.md` for deployment and Google Search Console submission.
- Added `VYRA_PUBLIC_MODE=1` safety mode. It disables shared server-side data APIs, redirects the server-backed creations page to local Creative Tools, and allows AI Studio submissions only with each visitor’s own eligible Agnes key (five submissions/hour per client/key). The browser-local editor and planning tools remain usable.

### Public launch limitation

VYRA is not yet a multi-user SaaS. The server-side jobs, uploads and project library are not isolated by visitor account. Do not expose those APIs publicly. A public preview must run with `VYRA_PUBLIC_MODE=1`. Shared visitor libraries and server-side uploads require authentication, per-user ownership, persistent storage, abuse controls and additional security testing first. Public AI generation relies on each visitor’s own provider key and the provider’s eligibility, terms, quotas and pricing. See `PUBLIC_LAUNCH_GUIDE.md`.
