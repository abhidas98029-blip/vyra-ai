"""Shared contract for video-generation providers."""
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

class VideoProvider(ABC):
    provider_id: str
    display_name: str
    description: str
    is_real: bool = False

    @abstractmethod
    async def submit(
        self, *, prompt: str, mode: str, style: str, aspect_ratio: str,
        duration: int, image_path: Path | None = None,
    ) -> dict[str, Any]:
        """Submit a generation request and return normalized job metadata."""
        raise NotImplementedError

    async def get_status(self, provider_job_id: str) -> dict[str, Any]:
        """Return normalized provider status for a submitted job."""
        raise NotImplementedError
