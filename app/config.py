"""Runtime configuration for the catalog agent."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    project_root: Path = ROOT
    data_path: Path = ROOT / "data" / "products.json"
    queries_path: Path = ROOT / "eval" / "queries.json"
    results_dir: Path = ROOT / "eval" / "results"

    deepseek_api_key: str = field(default_factory=lambda: os.getenv("DEEPSEEK_API_KEY", ""))
    deepseek_model: str = field(default_factory=lambda: os.getenv("DEEPSEEK_MODEL", "deepseek-chat"))

    embedding_model: str = field(default_factory=lambda: os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2"))
    embedding_cache_dir: Path = field(default_factory=lambda: ROOT / ".cache" / "embeddings")

    # Scoring defaults; eval can override them.
    weight_semantic: float = field(default_factory=lambda: _env_float("WEIGHT_SEMANTIC", 0.55))
    weight_keyword: float = field(default_factory=lambda: _env_float("WEIGHT_KEYWORD", 0.45))
    exact_bonus: float = field(default_factory=lambda: _env_float("EXACT_BONUS", 0.25))
    both_bonus: float = field(default_factory=lambda: _env_float("BOTH_BONUS", 0.15))
    auto_threshold: float = field(default_factory=lambda: _env_float("AUTO_THRESHOLD", 0.72))
    clarify_threshold: float = field(default_factory=lambda: _env_float("CLARIFY_THRESHOLD", 0.34))
    auto_margin: float = field(default_factory=lambda: _env_float("AUTO_MARGIN", 0.08))

    tool_char_limit: int = field(default_factory=lambda: _env_int("TOOL_CHAR_LIMIT", 2000))
    max_shortlist_items: int = field(default_factory=lambda: _env_int("MAX_SHORTLIST_ITEMS", 20))


settings = Settings()
