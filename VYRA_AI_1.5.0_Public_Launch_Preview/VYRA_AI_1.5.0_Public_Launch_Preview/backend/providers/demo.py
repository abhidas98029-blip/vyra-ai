"""Explicitly non-generative provider used to test VYRA's workflow."""
from pathlib import Path
from typing import Any
from uuid import uuid4
from .base import VideoProvider

class DemoProvider(VideoProvider):
    provider_id = "demo"
    display_name = "VYRA Demo Provider"
    description = "Tests request handling and job tracking; it does not render a video."
    is_real = False

    async def submit(
        self, *, prompt: str, mode: str, style: str, aspect_ratio: str,
        duration: int, image_path: Path | None = None,
    ) -> dict[str, Any]:
        return {
            "provider_id": self.provider_id,
            "provider_job_id": f"demo_{uuid4().hex}",
            "status": "demo_ready",
            "demo": True,
            "output_url": None,
            "message": (
                "Demo request accepted and saved. No AI model was called and no video was rendered. "
                "Connect a real provider to generate an actual video."
            ),
        }

    async def get_status(self, provider_job_id: str) -> dict[str, Any]:
        return {
            "provider_id": self.provider_id,
            "provider_job_id": provider_job_id,
            "status": "demo_ready",
            "demo": True,
            "output_url": None,
            "message": "This is a demo workflow record, not a rendered video.",
        }
