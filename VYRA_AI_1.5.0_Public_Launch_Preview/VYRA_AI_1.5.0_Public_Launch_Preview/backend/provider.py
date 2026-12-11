"""Provider boundary for future real AI video API integration.

Do not put provider secrets in frontend JavaScript. Real API calls belong here,
on the server. The MVP intentionally uses demo jobs until a provider is chosen.
"""

class VideoProviderNotConfigured(Exception):
    pass

async def create_video_job(*, prompt: str, mode: str, style: str,
                           aspect_ratio: str, duration: int,
                           image_filename: str | None = None) -> dict:
    """Placeholder for a real provider integration.

    Next milestone: implement provider-specific authentication, submission,
    polling/webhooks, error handling, and secure output URL handling.
    """
    raise VideoProviderNotConfigured(
        "No real video provider is connected yet. Switch to demo mode or configure a provider."
    )
