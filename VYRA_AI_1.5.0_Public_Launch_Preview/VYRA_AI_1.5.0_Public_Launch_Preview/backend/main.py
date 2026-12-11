from datetime import datetime, timezone
import asyncio
from pathlib import Path
from uuid import uuid4
import json
import os
import hashlib
import time
import urllib.error
import urllib.parse
import urllib.request

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Header, Request
from fastapi.responses import FileResponse, PlainTextResponse, Response, RedirectResponse, JSONResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import database
from .providers.manager import list_providers, get_active_provider

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
UPLOAD_DIR = BASE_DIR / "data" / "uploads"
PROJECT_DIR = BASE_DIR / "data" / "projects"
MAX_VIDEO_BYTES = 250 * 1024 * 1024
VIDEO_TYPES = {"video/webm": ".webm", "video/mp4": ".mp4", "video/quicktime": ".mov"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024

# Verify the actual file signature rather than trusting the browser's MIME header.
IMAGE_SIGNATURES = {
    "image/jpeg": lambda b: b.startswith(b"\xff\xd8\xff"),
    "image/png": lambda b: b.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/webp": lambda b: len(b) >= 12 and b[:4] == b"RIFF" and b[8:12] == b"WEBP",
}

app = FastAPI(
    title="VYRA AI",
    version="1.5.0",
    description="VYRA AI creative workspace with focused desktop-style browser editor, local project recovery and an optional Agnes text-to-video adapter",
)


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=1200)
    mode: str = "text"
    style: str = "Cinematic"
    aspect_ratio: str = "16:9"
    duration: int = Field(default=5, ge=4, le=12)


class AgnesGenerateRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=1200)
    style: str = Field(default="Cinematic", max_length=40)
    duration: int = Field(default=5, ge=4, le=12)
    aspect_ratio: str = "16:9"


def agnes_request(path: str, api_key: str, method: str = "GET", payload: dict | None = None) -> dict:
    """Call the Agnes public API without persisting the user's API key."""
    url = "https://apihub.agnes-ai.com" + path
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    request = urllib.request.Request(url, data=body, method=method, headers={
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    })
    try:
        with urllib.request.urlopen(request, timeout=45 if method == "POST" else 25) as response:
            raw = response.read(2 * 1024 * 1024)
            return json.loads(raw.decode("utf-8"))
    except urllib.error.HTTPError as exc:
        try:
            detail = json.loads(exc.read(64 * 1024).decode("utf-8"))
            message = detail.get("message") or detail.get("error") or detail.get("detail") or "Provider rejected the request."
            code = detail.get("code") or "provider_error"
        except Exception:
            message, code = "Provider request failed.", "provider_error"
        raise HTTPException(exc.code if 400 <= exc.code < 500 else 502, {"code": code, "message": str(message)[:300]})
    except (urllib.error.URLError, TimeoutError) as exc:
        raise HTTPException(502, "Could not reach the video provider. Check your connection and try again.") from exc
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise HTTPException(502, "The video provider returned an unreadable response.") from exc



@app.middleware("http")
async def public_launch_safety(request: Request, call_next):
    """Keep single-user server storage and provider proxy private in public-only deployments."""
    path = request.url.path
    if os.getenv("VYRA_PUBLIC_MODE", "0").lower() in {"1", "true", "yes"}:
        if path in {"/creations", "/creations.html"}:
            return RedirectResponse(url="/tools", status_code=307)
        if path == "/studio.html":
            return RedirectResponse(url="/studio", status_code=301)
        public_agnes_route = (path == "/api/agnes/generate" and request.method == "POST") or (path.startswith("/api/agnes/jobs/") and request.method == "GET")
        if path.startswith("/api/") and path not in {"/api/health", "/api/providers", "/api/public-config"} and not public_agnes_route:
            # Public visitors see empty per-device library placeholders, never another visitor's server records.
            if request.method == "GET" and path in {"/api/jobs", "/api/uploads", "/api/projects"}:
                return JSONResponse([])
            return Response("This endpoint is disabled in public-only mode.", status_code=404)
    if path in {"/index.html", "/tools.html", "/about.html", "/faq.html", "/privacy.html", "/terms.html"}:
        return RedirectResponse(url=path[:-5] if path != "/index.html" else "/", status_code=301)
    return await call_next(request)


@app.on_event("startup")
async def startup_event():
    database.initialize_database()
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    PROJECT_DIR.mkdir(parents=True, exist_ok=True)


def store_image(image: UploadFile) -> dict:
    content_type = image.content_type or ""
    if content_type not in IMAGE_SIGNATURES:
        raise HTTPException(400, "Unsupported image. Please use JPG, PNG, or WEBP.")
    content = image.file.read(MAX_IMAGE_BYTES + 1)
    if not content:
        raise HTTPException(400, "The selected image is empty.")
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Image is too large. Maximum allowed size is 10 MB.")
    if not IMAGE_SIGNATURES[content_type](content):
        raise HTTPException(400, "The file contents do not match a supported image format.")

    upload_id = str(uuid4())
    extension = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[content_type]
    stored_name = upload_id + extension
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    destination = UPLOAD_DIR / stored_name
    destination.write_bytes(content)

    record = {
        "id": upload_id,
        "original_filename": Path(image.filename or "image").name[:255],
        "stored_filename": stored_name,
        "content_type": content_type,
        "size_bytes": len(content),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        database.save_upload(record)
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    return record


def create_job(prompt: str, mode: str, style: str, aspect_ratio: str,
               duration: int, upload: dict | None = None) -> dict:
    job = {
        "id": str(uuid4()),
        "prompt": prompt.strip(),
        "mode": mode,
        "style": style,
        "aspect_ratio": aspect_ratio,
        "duration": duration,
        "status": "demo_ready",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "demo": True,
        "uploaded_filename": upload["original_filename"] if upload else None,
        "uploaded_image_id": upload["id"] if upload else None,
        "uploaded_image_url": f"/api/uploads/{upload['id']}/file" if upload else None,
        "message": "Demo job saved. Connect a real video model to render an actual video.",
    }
    database.save_job(job)
    return job


@app.get("/api/public-config")
async def public_config():
    return {"public_mode": os.getenv("VYRA_PUBLIC_MODE", "0").lower() in {"1", "true", "yes"}}


@app.get("/api/health")
async def health():
    provider = get_active_provider()
    return {
        "status": "ok",
        "app": "VYRA AI",
        "mode": "demo",
        "database": "sqlite",
        "active_provider": provider.provider_id,
        "real_video_generation": bool(provider.is_real),
    }


@app.get("/api/providers")
async def providers():
    """List configured providers and clearly identify demo vs real generation."""
    return {"active_provider": get_active_provider().provider_id, "providers": list_providers() + [{"id": "agnes", "name": "Agnes Video 2.5 Flash", "description": "Real cloud text-to-video generation. Requires the user to supply an API key; free availability is time-limited and queue-dependent.", "available": True, "is_real": True, "active": False, "requires_api_key": True}]}


@app.post("/api/generate")
async def generate(req: GenerateRequest):
    if req.mode != "text":
        raise HTTPException(400, "Use the image-to-video endpoint for image mode.")
    return create_job(req.prompt, "text", req.style, req.aspect_ratio, req.duration)


@app.post("/api/uploads")
async def upload_image(image: UploadFile = File(...)):
    record = store_image(image)
    return {
        "id": record["id"],
        "filename": record["original_filename"],
        "content_type": record["content_type"],
        "size_bytes": record["size_bytes"],
        "created_at": record["created_at"],
        "url": f"/api/uploads/{record['id']}/file",
    }


@app.get("/api/uploads")
async def list_uploads():
    return [
        {
            "id": item["id"],
            "filename": item["original_filename"],
            "content_type": item["content_type"],
            "size_bytes": item["size_bytes"],
            "created_at": item["created_at"],
            "url": f"/api/uploads/{item['id']}/file",
        }
        for item in database.get_uploads()
    ]


@app.get("/api/uploads/{upload_id}/file")
async def get_upload_file(upload_id: str):
    item = database.get_upload(upload_id)
    if item is None:
        raise HTTPException(404, "Image not found.")
    path = UPLOAD_DIR / item["stored_filename"]
    if not path.is_file():
        raise HTTPException(404, "Image file is missing from local storage.")
    return FileResponse(path, media_type=item["content_type"], filename=item["original_filename"])


@app.post("/api/generate-image")
async def generate_image(
    prompt: str = Form(...),
    style: str = Form("Cinematic"),
    aspect_ratio: str = Form("16:9"),
    duration: int = Form(5),
    image: UploadFile = File(...),
):
    if len(prompt.strip()) < 3:
        raise HTTPException(400, "Please enter a longer prompt.")
    if duration not in (4, 5, 6, 8, 10, 12):
        raise HTTPException(400, "Choose a supported duration.")
    upload = store_image(image)
    return create_job(prompt, "image", style, aspect_ratio, duration, upload)


_public_generation_windows: dict[str, list[float]] = {}


def enforce_public_generation_limit(request: Request, api_key: str):
    # Small in-process abuse guard for the public preview; the provider still enforces account quotas.
    client_ip = request.client.host if request.client else "unknown"
    key_fingerprint = hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:16]
    bucket = f"{client_ip}:{key_fingerprint}"
    now = time.monotonic()
    recent = [stamp for stamp in _public_generation_windows.get(bucket, []) if now - stamp < 3600]
    if len(recent) >= 5:
        raise HTTPException(429, "Public preview limit reached: up to 5 generation submissions per hour from this connection.")
    recent.append(now)
    _public_generation_windows[bucket] = recent


@app.post("/api/agnes/generate")
async def agnes_generate(req: AgnesGenerateRequest, request: Request, x_agnes_api_key: str = Header(default="")):
    if not x_agnes_api_key.strip():
        raise HTTPException(401, "Add your Agnes API key in the AI Studio before generating.")
    if os.getenv("VYRA_PUBLIC_MODE", "0").lower() in {"1", "true", "yes"}:
        enforce_public_generation_limit(request, x_agnes_api_key.strip())
    if len(x_agnes_api_key) > 512:
        raise HTTPException(400, "The provider key is not valid.")
    if req.aspect_ratio not in {"21:9", "16:9", "4:3", "1:1", "3:4", "9:16"}:
        raise HTTPException(400, "Choose a supported aspect ratio.")
    payload = {
        "model": "agnes-video-2.5-flash",
        "prompt": f"Visual direction: {req.style.strip()}. {req.prompt.strip()}",
        "mode": "text",
        "seconds": str(req.duration),
        "size": "720P",
        "aspect_ratio": req.aspect_ratio,
    }
    result = await asyncio.to_thread(agnes_request, "/v1/videos", x_agnes_api_key.strip(), "POST", payload)
    job_id = result.get("video_id") or result.get("task_id") or result.get("id")
    if not job_id:
        raise HTTPException(502, "The provider accepted no recognizable task ID.")
    return {"provider": "agnes", "job_id": str(job_id), "model": payload["model"], "status": result.get("status", "queued"), "message": "Real video generation task submitted."}


@app.get("/api/agnes/jobs/{job_id}")
async def agnes_job_status(job_id: str, x_agnes_api_key: str = Header(default="")):
    if not x_agnes_api_key.strip():
        raise HTTPException(401, "Your Agnes API key is required to check this task.")
    if len(job_id) > 200 or not job_id.replace("-", "").replace("_", "").isalnum():
        raise HTTPException(400, "Invalid provider task ID.")
    query = urllib.parse.urlencode({"video_id": job_id, "model_name": "agnes-video-2.5-flash"})
    result = await asyncio.to_thread(agnes_request, f"/agnesapi?{query}", x_agnes_api_key.strip(), "GET", None)
    status = str(result.get("status", "processing")).lower()
    video_url = result.get("video_url") or result.get("url")
    if video_url and not (str(video_url).startswith("https://") and urllib.parse.urlparse(str(video_url)).hostname):
        video_url = None
    return {"job_id": job_id, "status": status, "progress": result.get("progress"), "video_url": video_url, "error": result.get("error") or result.get("message")}


@app.get("/api/jobs")
async def list_jobs():
    return database.get_jobs()


@app.get("/api/jobs/{job_id}")
async def get_job(job_id: str):
    job = database.get_job(job_id)
    if job is None:
        raise HTTPException(404, "Job not found.")
    return job


@app.delete("/api/jobs")
async def delete_jobs():
    database.clear_jobs()
    return {"status": "ok", "message": "All demo history has been cleared. Uploaded images are kept in My uploads."}


@app.delete("/api/uploads/{upload_id}")
async def delete_upload(upload_id: str):
    item = database.get_upload(upload_id)
    if item is None:
        raise HTTPException(404, "Image not found.")
    if database.upload_is_used(upload_id):
        raise HTTPException(409, "This image is linked to a creation. Clear its creation history first.")
    path = UPLOAD_DIR / item["stored_filename"]
    path.unlink(missing_ok=True)
    database.delete_upload(upload_id)
    return {"status": "ok", "message": "Image deleted."}


@app.post("/api/projects")
async def save_video_project(video: UploadFile = File(...), name: str = Form(""), duration: float | None = Form(None)):
    content_type = (video.content_type or "").lower().split(";", 1)[0].strip()
    if content_type not in VIDEO_TYPES:
        raise HTTPException(400, "Please export a supported video file (WEBM or MP4).")
    content = await video.read(MAX_VIDEO_BYTES + 1)
    if not content:
        raise HTTPException(400, "The video file is empty.")
    if len(content) > MAX_VIDEO_BYTES:
        raise HTTPException(413, "Video is larger than the 250 MB local project limit.")
    # Basic container signature validation prevents arbitrary files being saved as videos.
    valid = (content_type == "video/webm" and content[:4] == b"\x1aE\xdf\xa3") or (content_type in {"video/mp4", "video/quicktime"} and len(content) > 12 and content[4:8] == b"ftyp")
    if not valid:
        raise HTTPException(400, "The file contents do not look like a supported video.")
    project_id = str(uuid4())
    stored = project_id + VIDEO_TYPES[content_type]
    PROJECT_DIR.mkdir(parents=True, exist_ok=True)
    (PROJECT_DIR / stored).write_bytes(content)
    record = {"id": project_id, "name": (name.strip() or Path(video.filename or "Edited video").stem)[:120],
              "filename": Path(video.filename or stored).name[:255], "stored_filename": stored,
              "content_type": content_type, "size_bytes": len(content), "duration": duration,
              "created_at": datetime.now(timezone.utc).isoformat()}
    try:
        database.save_project(record)
    except Exception:
        (PROJECT_DIR / stored).unlink(missing_ok=True)
        raise
    return {**record, "url": f"/api/projects/{project_id}/file"}

@app.get("/api/projects")
async def list_projects():
    return [{**item, "url": f"/api/projects/{item['id']}/file"} for item in database.get_projects()]

@app.get("/api/projects/{project_id}/file")
async def get_project_file(project_id: str):
    item = database.get_project(project_id)
    if item is None:
        raise HTTPException(404, "Project not found.")
    path = PROJECT_DIR / item["stored_filename"]
    if not path.is_file():
        raise HTTPException(404, "The saved video file is missing.")
    return FileResponse(path, media_type=item["content_type"], filename=item["filename"] )

@app.delete("/api/projects/{project_id}")
async def remove_project(project_id: str):
    item = database.get_project(project_id)
    if item is None:
        raise HTTPException(404, "Project not found.")
    (PROJECT_DIR / item["stored_filename"]).unlink(missing_ok=True)
    database.delete_project(project_id)
    return {"status": "ok", "message": "Saved video deleted."}

def public_html_page(filename: str, canonical_path: str, request: Request) -> HTMLResponse:
    html = (FRONTEND_DIR / filename).read_text(encoding="utf-8")
    origin = (os.getenv("VYRA_PUBLIC_URL") or os.getenv("RENDER_EXTERNAL_URL") or str(request.base_url)).strip().rstrip("/")
    canonical = f'<link rel="canonical" href="{origin}{canonical_path}">'
    og_url = f'<meta property="og:url" content="{origin}{canonical_path}">'
    html = html.replace("</head>", canonical + og_url + "</head>", 1)
    return HTMLResponse(html)


@app.get("/")
async def home(request: Request):
    return public_html_page("index.html", "/", request)

@app.get("/studio")
async def studio():
    return FileResponse(FRONTEND_DIR / "studio.html")

@app.get("/editor")
async def editor():
    return FileResponse(FRONTEND_DIR / "editor.html")

@app.get("/creations")
async def creations():
    return FileResponse(FRONTEND_DIR / "creations.html")

@app.get("/tools")
async def tools(request: Request):
    return public_html_page("tools.html", "/tools", request)

@app.get("/robots.txt", response_class=PlainTextResponse)
async def robots_txt():
    public_url = (os.getenv("VYRA_PUBLIC_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
    if not public_url.startswith(("https://", "http://")):
        return "User-agent: *\nDisallow: /\n"
    return ("User-agent: *\nAllow: /\nDisallow: /editor\nDisallow: /creations\n"
            f"Sitemap: {public_url}/sitemap.xml\n")


@app.get("/sitemap.xml")
async def sitemap_xml():
    public_url = (os.getenv("VYRA_PUBLIC_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
    if not public_url.startswith(("https://", "http://")):
        return Response("Public URL is not configured.", status_code=503, media_type="text/plain")
    # Only public discovery pages are indexed. Personal editor/library pages are excluded.
    paths = ["/", "/tools", "/about", "/faq", "/privacy", "/terms"]
    urls = "".join(f"<url><loc>{public_url}{path}</loc></url>" for path in paths)
    xml = ('<?xml version="1.0" encoding="UTF-8"?>'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>')
    return Response(xml, media_type="application/xml")


@app.get("/about")
async def about_page(request: Request):
    return public_html_page("about.html", "/about", request)


@app.get("/faq")
async def faq_page(request: Request):
    return public_html_page("faq.html", "/faq", request)


@app.get("/privacy")
async def privacy_page(request: Request):
    return public_html_page("privacy.html", "/privacy", request)


@app.get("/terms")
async def terms_page(request: Request):
    return public_html_page("terms.html", "/terms", request)


app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
