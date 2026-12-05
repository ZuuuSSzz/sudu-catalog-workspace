"""Local sentence-transformer embeddings, cached on disk."""

from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Sequence, Tuple

import numpy as np

from app.config import settings


@lru_cache(maxsize=2)
def _load_model(model_name: str):
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(model_name)


def _product_text(product: Dict[str, Any]) -> str:
    parts = [
        str(product.get("name") or ""),
        str(product.get("code") or ""),
        str(product.get("category") or ""),
        str(product.get("description") or "")[:1200],
        f"unit {product.get('uom') or ''}",
    ]
    return " | ".join(part for part in parts if part)


class EmbeddingIndex:
    def __init__(self, products: Sequence[Dict[str, Any]], model_name: str | None = None):
        self.products = list(products)
        self.model_name = model_name or settings.embedding_model
        self.texts = [_product_text(p) for p in self.products]
        self.matrix = self._load_or_build()

    def _cache_path(self) -> Path:
        digest = hashlib.sha256(
            json.dumps(self.texts, ensure_ascii=False).encode("utf-8")
        ).hexdigest()[:16]
        safe_model = self.model_name.replace("/", "__")
        return settings.embedding_cache_dir / f"{safe_model}-{digest}.npz"

    def _load_or_build(self) -> np.ndarray:
        cache = self._cache_path()
        if cache.exists():
            try:
                return np.load(cache)["embeddings"]
            except Exception:
                pass

        model = _load_model(self.model_name)
        matrix = model.encode(
            self.texts,
            batch_size=32,
            show_progress_bar=False,
            convert_to_numpy=True,
            normalize_embeddings=True,
        ).astype(np.float32)
        cache.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(cache, embeddings=matrix)
        return matrix

    def similarities(self, query: str) -> np.ndarray:
        model = _load_model(self.model_name)
        vector = model.encode(
            [query],
            show_progress_bar=False,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )[0].astype(np.float32)
        return self.matrix @ vector

    def top_k(self, query: str, k: int = 10) -> List[Tuple[Dict[str, Any], float]]:
        scores = self.similarities(query)
        order = np.argsort(-scores)[:k]
        return [(self.products[i], float(scores[i])) for i in order]


__all__ = ["EmbeddingIndex", "_product_text"]
