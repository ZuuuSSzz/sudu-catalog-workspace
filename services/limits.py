"""Helpers that keep every tool result inside the 2,000-character budget."""

from __future__ import annotations

import copy
import json
from typing import Any


def _dump(payload: Any) -> str:
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"), default=str)


def _walk(obj: Any, fn) -> None:
    if isinstance(obj, dict):
        for value in obj.values():
            fn(value)
            _walk(value, fn)
    elif isinstance(obj, list):
        for value in obj:
            fn(value)
            _walk(value, fn)


def _shorten_descriptions(payload: Any, limit: int) -> None:
    def shorten(value: Any) -> None:
        if isinstance(value, dict) and isinstance(value.get("description"), str):
            desc = value["description"]
            if len(desc) > limit:
                value["description"] = desc[: max(0, limit - 1)].rstrip() + "…"

    _walk(payload, shorten)


def _drop_descriptions(payload: Any) -> None:
    def drop(value: Any) -> None:
        if isinstance(value, dict):
            value.pop("description", None)

    _walk(payload, drop)


def fit_json(payload: Any, limit: int = 2000) -> str:
    """Return JSON text <= limit characters, degrading gracefully.

    Order: keep everything -> shorten descriptions -> drop descriptions ->
    reduce result lists -> hard-truncate. The hard truncation is a last resort.
    """
    text = _dump(payload)
    if len(text) <= limit:
        return text

    trimmed = copy.deepcopy(payload)
    _shorten_descriptions(trimmed, 140)
    text = _dump(trimmed)
    if len(text) <= limit:
        return text

    _drop_descriptions(trimmed)
    text = _dump(trimmed)
    if len(text) <= limit:
        return text

    if isinstance(trimmed, dict) and isinstance(trimmed.get("results"), list):
        for keep in (3, 1):
            candidate = copy.deepcopy(trimmed)
            candidate["results"] = candidate["results"][:keep]
            candidate["truncated"] = True
            text = _dump(candidate)
            if len(text) <= limit:
                return text

    if len(text) > limit:
        text = text[: max(0, limit - 1)] + "…"
    return text


def fit_text(text: str, limit: int = 2000) -> str:
    if len(text) <= limit:
        return text
    return text[: max(0, limit - 1)].rstrip() + "…"


__all__ = ["fit_json", "fit_text"]
