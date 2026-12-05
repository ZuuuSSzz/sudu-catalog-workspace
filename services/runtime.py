"""Process-wide singletons for the catalog and hybrid search engine."""

from __future__ import annotations

from functools import lru_cache

from app.config import settings
from services.catalog import CatalogRepository
from services.hybrid_search import HybridSearchEngine, ScoringConfig


@lru_cache(maxsize=1)
def get_repository() -> CatalogRepository:
    return CatalogRepository(settings.data_path)


@lru_cache(maxsize=1)
def get_engine() -> HybridSearchEngine:
    return HybridSearchEngine(get_repository().all(), settings.embedding_model)


def default_config() -> ScoringConfig:
    """The tuned formula used by the live agent."""
    return ScoringConfig(
        weight_semantic=settings.weight_semantic,
        weight_keyword=settings.weight_keyword,
        exact_bonus=settings.exact_bonus,
        both_bonus=settings.both_bonus,
        auto_threshold=settings.auto_threshold,
        clarify_threshold=settings.clarify_threshold,
        auto_margin=settings.auto_margin,
        both_semantic_floor=0.25,
        use_aliases=True,
    )


__all__ = ["get_repository", "get_engine", "default_config"]
