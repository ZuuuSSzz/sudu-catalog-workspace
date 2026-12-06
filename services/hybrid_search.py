"""Hybrid semantic + keyword search with an explicit, tunable score."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, replace
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

from services.embeddings import EmbeddingIndex

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "for", "from",
    "i", "in", "is", "it", "me", "need", "of", "on", "or", "please", "some",
    "that", "the", "this", "to", "want", "with", "you",
}

_WORD = re.compile(r"[a-z0-9]+(?:\.[0-9]+)?")
_SPACE = re.compile(r"\s+")
_NUMERIC_ZERO = re.compile(r"(?<=\d)\.0+(?=\D|$)")

# Hand-curated trade-language aliases. Kept separate from the score so the
# baseline and the tuned run can be compared honestly.
QUERY_ALIASES: Tuple[Tuple[str, str], ...] = (
    ("elcb", "rccb residual current circuit breaker"),
    ("dynabolt", "anchor bolt expansion anchor"),
    ("wd40", "wd-40 penetrating lubricant water displacer"),
    ("wd 40", "wd-40 penetrating lubricant"),
    ("hard hat", "safety helmet"),
    ("hi vis", "high visibility vest"),
    ("fluorescent", "high visibility"),
    ("spike arrestor", "surge protection device surge arrester"),
    ("rust loosener", "penetrating lubricant"),
    ("disposable hand protection", "nitrile gloves"),
    ("steel toe", "safety boots steel toe cap"),
    ("cable gland", "cable gland"),
)


def normalize(text: str) -> str:
    text = text.lower().replace("\u2013", "-").replace("\u2014", "-")
    text = _NUMERIC_ZERO.sub("", text)  # 6.0mm -> 6mm; 2.5 stays 2.5
    return _SPACE.sub(" ", text).strip()


def canon(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", normalize(text))


def _stem(token: str) -> str:
    """Very small stemmer so 'vents' and 'vented' meet in the middle."""
    if len(token) <= 4:
        return token
    for suffix in ("ing", "ed", "es", "s"):
        if token.endswith(suffix) and len(token) - len(suffix) >= 3:
            return token[: -len(suffix)]
    return token


def tokens(text: str) -> set[str]:
    return {
        _stem(t)
        for t in _WORD.findall(normalize(text))
        if t not in STOPWORDS
    }


def query_variants(query: str, use_aliases: bool) -> List[str]:
    variants = [query]
    if use_aliases:
        q = normalize(query)
        for phrase, expansion in QUERY_ALIASES:
            if phrase in q and expansion != query:
                variants.append(expansion)
    # de-duplicate while preserving order
    seen = set()
    out = []
    for variant in variants:
        key = variant.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append(variant)
    return out


@dataclass(frozen=True)
class ScoringConfig:
    weight_semantic: float = 0.55
    weight_keyword: float = 0.45
    exact_bonus: float = 0.25
    both_bonus: float = 0.15
    auto_threshold: float = 0.72
    clarify_threshold: float = 0.34
    auto_margin: float = 0.08
    both_semantic_floor: float = 0.30
    use_aliases: bool = False

    def tuned(self, **changes: Any) -> "ScoringConfig":
        return replace(self, **changes)


@dataclass
class SearchHit:
    product: Dict[str, Any]
    semantic: float
    keyword: float
    score: float
    exact: bool
    both: bool


@dataclass
class SearchDecision:
    status: str  # "selected" | "needs_clarification" | "no_results"
    query: str
    hits: List[SearchHit]
    message: str
    confidence: float = 0.0
    margin: float = 0.0


def _keyword_score(
    product: Dict[str, Any],
    query: str,
    exact_query: str | None = None,
) -> Tuple[float, bool]:
    qn = normalize(query)
    if not qn:
        return 0.0, False
    qc = canon(qn)
    name = normalize(str(product.get("name") or ""))
    code = normalize(str(product.get("code") or ""))
    desc = normalize(str(product.get("description") or ""))
    name_c = canon(name)
    code_c = canon(code)

    # Exact-match bonuses are awarded only against the user's original query,
    # never against an alias expansion. A single-token name that exactly
    # matches the query is usually a brand row, so it does not earn the bonus.
    exact_ref = canon(normalize(exact_query or query))
    exact = bool(exact_ref) and exact_ref in {name_c, code_c}
    if exact and exact_ref == name_c and len(tokens(name)) < 2:
        exact = False
    if exact:
        return 1.0, True

    score = 0.0
    if len(qn) >= 3 and (qn in name or qn in code):
        score = max(score, 0.90)
    elif len(qc) >= 4 and (qc in name_c or qc in code_c):
        score = max(score, 0.84)

    q_tokens = tokens(qn)
    if q_tokens:
        n_tokens = tokens(name)
        c_tokens = tokens(code)
        d_tokens = tokens(desc)
        all_tokens = n_tokens | c_tokens | d_tokens
        coverage = len(q_tokens & all_tokens) / len(q_tokens)
        name_coverage = len(q_tokens & n_tokens) / len(q_tokens)
        code_coverage = len(q_tokens & c_tokens) / len(q_tokens)
        token_score = 0.45 * coverage + 0.35 * name_coverage + 0.20 * code_coverage
        score = max(score, token_score)

    return min(1.0, score), False


class HybridSearchEngine:
    def __init__(self, products: Sequence[Dict[str, Any]], embedding_model: str | None = None):
        self.products = list(products)
        self.embeddings = EmbeddingIndex(self.products, model_name=embedding_model)

    def score(self, query: str, config: ScoringConfig | None = None) -> List[SearchHit]:
        cfg = config or ScoringConfig()
        variants = query_variants(query, cfg.use_aliases)

        semantic_scores = [0.0] * len(self.products)
        for variant in variants:
            sims = self.embeddings.similarities(variant)
            semantic_scores = [max(a, max(0.0, float(b))) for a, b in zip(semantic_scores, sims)]

        keyword_query = " ".join(variants)
        hits: List[SearchHit] = []
        for product, sem in zip(self.products, semantic_scores):
            kw, exact = _keyword_score(product, keyword_query, exact_query=query)
            both = sem >= cfg.both_semantic_floor and kw >= 0.30
            score = cfg.weight_semantic * sem + cfg.weight_keyword * kw
            if exact:
                score += cfg.exact_bonus
            if both:
                score += cfg.both_bonus
            hits.append(
                SearchHit(
                    product=product,
                    semantic=round(sem, 4),
                    keyword=round(kw, 4),
                    score=round(min(1.0, score), 4),
                    exact=exact,
                    both=both,
                )
            )
        hits.sort(key=lambda h: (-h.score, str(h.product.get("id"))))
        return hits

    def search(
        self,
        query: str,
        *,
        top_k: int = 5,
        config: ScoringConfig | None = None,
    ) -> List[SearchHit]:
        return self.score(query, config)[: max(0, top_k)]

    def decide(self, query: str, config: ScoringConfig | None = None) -> SearchDecision:
        cfg = config or ScoringConfig()
        hits = self.score(query, cfg)
        if not hits or not query.strip():
            return SearchDecision(
                status="no_results",
                query=query,
                hits=[],
                message="I couldn't find anything for that. Try a product name, a code, or a category.",
            )

        top = hits[0]
        second = hits[1].score if len(hits) > 1 else 0.0
        margin = top.score - second

        if top.score < cfg.clarify_threshold:
            return SearchDecision(
                status="no_results",
                query=query,
                hits=hits[:5],
                message=(
                    "I couldn't find a confident match for that. "
                    "Try a broader term such as 'cable', 'bolt', 'safety', or 'plumbing'."
                ),
                confidence=top.score,
                margin=margin,
            )

        if top.score >= cfg.auto_threshold and margin >= cfg.auto_margin:
            return SearchDecision(
                status="selected",
                query=query,
                hits=hits[:5],
                message=(
                    f"I found a strong match: {top.product.get('name')} "
                    f"({top.product.get('id')})."
                ),
                confidence=top.score,
                margin=margin,
            )

        # Keep the list short and relevant: never pad the fifth slot with a
        # product that is far below the best match. The relative floor still
        # allows up to five useful alternatives when they genuinely exist.
        visible_floor = max(0.15, top.score * 0.20)
        visible = [hit for hit in hits if hit.score >= visible_floor][:5]
        return SearchDecision(
            status="needs_clarification",
            query=query,
            hits=visible,
            message=self._clarification_question(query, visible),
            confidence=top.score,
            margin=margin,
        )

    @staticmethod
    def _clarification_question(query: str, hits: Sequence[SearchHit]) -> str:
        if not hits:
            return "I couldn't find a match. Could you describe the product differently?"
        lines = [f"I found several possible matches for '{query}'. Which one do you mean?"]
        for index, hit in enumerate(hits, start=1):
            product = hit.product
            price = product.get("price")
            price_text = "price on request" if price is None else f"{product.get('currency', 'MYR')} {price:g}"
            lines.append(
                f"{index}. {product.get('name')} ({product.get('id')}, {product.get('code')}) "
                f"— {price_text} per {product.get('uom')}"
            )
        lines.append("Reply with the number or the product name.")
        return "\n".join(lines)


__all__ = [
    "HybridSearchEngine",
    "ScoringConfig",
    "SearchDecision",
    "SearchHit",
    "normalize",
    "canon",
    "tokens",
    "query_variants",
]
