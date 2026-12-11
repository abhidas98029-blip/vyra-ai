"""Provider registry and selection. Real providers can be added without changing routes."""
import os
from .demo import DemoProvider

_DEMO = DemoProvider()
_PROVIDERS = {"demo": _DEMO}

def get_active_provider():
    requested = os.getenv("VYRA_VIDEO_PROVIDER", "demo").strip().lower() or "demo"
    provider = _PROVIDERS.get(requested)
    if provider is None:
        raise ValueError(
            f"Unknown video provider '{requested}'. Available providers: {', '.join(sorted(_PROVIDERS))}."
        )
    return provider

def get_provider(provider_id: str):
    provider = _PROVIDERS.get((provider_id or "").strip().lower())
    if provider is None:
        raise KeyError(f"Provider '{provider_id}' is not installed.")
    return provider

def list_providers():
    active = get_active_provider()
    return [
        {
            "id": provider.provider_id,
            "name": provider.display_name,
            "description": provider.description,
            "available": True,
            "is_real": provider.is_real,
            "active": provider.provider_id == active.provider_id,
        }
        for provider in _PROVIDERS.values()
    ]
