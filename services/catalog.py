"""Safe, read-only access to the supplied CatalogService."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any, Dict, List, Optional

from catalog import CatalogService, ProductNotFound

from app.config import settings


class CatalogRepository:
    """A thin wrapper that never exposes the service's live row objects."""

    def __init__(self, data_path: Path | None = None):
        self.service = CatalogService(products_path=data_path or settings.data_path)
        self._rows: List[Dict[str, Any]] = copy.deepcopy(self.service.all_products())
        self._by_id = {row["id"]: row for row in self._rows}

    def all(self) -> List[Dict[str, Any]]:
        return [copy.deepcopy(row) for row in self._rows]

    def get(self, product_id: str) -> Dict[str, Any]:
        """Return a copy, or raise ProductNotFound."""
        return copy.deepcopy(self.service.get_product(product_id))

    def categories(self) -> List[str]:
        return self.service.list_categories()

    def keyword_candidates(self, query: str, limit: int = 20) -> List[Dict[str, Any]]:
        """Use the third-party ranking as one candidate source only."""
        try:
            rows = self.service.search(query, limit=limit)
        except Exception:
            return []
        return [copy.deepcopy(row) for row in rows]


def compact_product(
    row: Dict[str, Any],
    *,
    include_description: bool = False,
    max_description: int = 240,
) -> Dict[str, Any]:
    """A small product payload suitable for a 2,000-char tool result."""
    out: Dict[str, Any] = {
        "id": row.get("id"),
        "code": (row.get("code") or "").strip(),
        "name": row.get("name"),
        "category": row.get("category"),
        "price": row.get("price"),
        "currency": row.get("currency"),
        "uom": row.get("uom"),
        "stock": row.get("stock"),
    }
    if include_description and row.get("description"):
        desc = str(row["description"]).strip()
        if len(desc) > max_description:
            desc = desc[: max_description - 1].rstrip() + "…"
        out["description"] = desc
    return out


def price_label(row: Dict[str, Any]) -> str:
    if row.get("price") is None:
        return "price on request"
    currency = row.get("currency") or "MYR"
    price = row["price"]
    if isinstance(price, float) and price.is_integer():
        price = int(price)
    return f"{currency} {price:.2f}" if isinstance(price, float) else f"{currency} {price}"


__all__ = ["CatalogRepository", "ProductNotFound", "compact_product", "price_label"]
