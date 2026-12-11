# VYRA AI 1.1 — Motion Editor Upgrade

## Added
- Rotation: 0°, 90°, 180°, 270°.
- Horizontal and vertical mirroring.
- Output aspect ratios: source, 16:9, 9:16, 1:1, 4:5, 4:3.
- Title styling: font size, color, position and visible time range.
- Export resolution: source, 1080p, 720p, 480p.
- Export frame rate: 24, 25, 30, 60 FPS.
- Export bitrate: 2.5, 5, 8, 12 Mbps.
- Space play/pause and Ctrl+E export shortcuts.
- Preview transform support.

## Verified
- Python backend compiles.
- Shared JavaScript passes Node syntax validation.
- All four page routes return HTTP 200.
- Health, provider, jobs, uploads and projects endpoints return HTTP 200.
- Demo brief creation returns the explicitly labelled demo status.
- ZIP archive integrity verified.

## Still not implemented
- Genuine AI video generation.
- Multi-clip nonlinear editing and draggable clip assembly.
- Transitions, keyframes, motion tracking and animated subtitles.
- External audio import/mixing and advanced color grading.


## 1.2 — Multi-track editing foundation
- Added multiple video clip import and a selectable sequence timeline.
- Added split-at-playhead, clip reordering and removal.
- Added multiple audio track import, preview, per-track volume, fade-in and fade-out.
- Added sequential clip preview and animated title preview presets.
- Added IndexedDB autosave/recovery for original media and project settings.
- Clearly documented that the current WebM export is still single-source and does not yet mix imported audio tracks.

- Added a real Agnes Video 2.5 Flash text-to-video API adapter with asynchronous status polling.
- Added browser-only API key storage; the key is not persisted by VYRA's backend.
- Documented limited-time free availability, shared-queue constraints, text-only scope and commercial-use caveat.


## VYRA AI 1.2.1 — Full-sequence rendering patch

- Replaced selected-source export with sequential timeline rendering to WebM.
- Video trims and per-clip playback speed are applied during export.
- Imported audio lanes are mixed with the source clip audio using Web Audio; volume and fade envelopes are applied.
- Clip color/keyframe adjustments, title overlays and fade-through-black transitions are drawn into the exported frames.
- Updated README to distinguish supported sequence editing from still-missing nonlinear video compositing.
- Added a local named-project library with Save, Load and Delete controls; autosave/recovery remains separate.
- Improved global title timing across sequential clips and preserved fit settings during recovery.


## 1.3.0 — Interface redesign
- Desktop-first fixed workspace; removed the oversized editor hero and footer from the editing screen.
- Inspector settings grouped into six clickable tabs to reduce navigation friction.
- Compact toolbar, preview, timeline and export footer; responsive fallback for narrower screens.
- Existing editing functions and IDs retained.

## VYRA AI 1.4.0 — Workspace usability refresh

- Rebuilt the inspector navigation as keyboard-accessible Clip, Color, Frame, Motion, Titles and Export tabs.
- Refined desktop panel hierarchy, timeline lanes, contrast, spacing and control styling.
- Added fullscreen preview and keyboard shortcuts for playback and fullscreen.
- Preserved the existing editor engine and DOM control IDs; this release is a UI/usability update, not a new rendering engine.


## VYRA AI 1.4.0 — Creative Workbench rebuild
- Replaced Story Maker, Ad Creator and Prompt Assistant placeholders with working local tools.
- Added a dedicated `/tools` workbench with editable outputs, copy actions and handoff to AI Studio.
- Rebuilt the editor as a three-column desktop workspace with media library, preview/timeline and inspector.
- Added a unified media import control for video and audio.


## Version 1.5.0 — Public preview and SEO readiness

- Added About, FAQ, Privacy and Terms pages with accurate feature limitations.
- Added search descriptions, social preview metadata, structured data and favicon.
- Added configurable robots.txt and sitemap.xml endpoints.
- Added Docker and Render deployment definitions and a Search Console guide.
- Added public-only safety mode to prevent public access to single-user server-side records and provider proxy routes.
- Kept local planning tools and browser-based editor available in public preview; AI Studio and shared server libraries remain disabled pending multi-user security work.
