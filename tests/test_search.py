import json
from pathlib import Path

import pytest

from services.catalog import CatalogRepository
from services.hybrid_search import HybridSearchEngine, ScoringConfig, normalize
from services.runtime import default_config

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="module")
def repo():
    return CatalogRepository()


@pytest.fixture(scope="module")
def engine(repo):
    return HybridSearchEngine(repo.all())


def test_normalise_size_and_sku_punctuation():
    assert normalize("Armoured Cable 6.0mm") == "armoured cable 6mm"
    assert normalize("WD-40/400ML") == "wd-40/400ml"
    assert normalize("CBL-PVC-25 ") == "cbl-pvc-25"


def test_eval_is_twenty_of_twenty(engine):
    queries = json.loads((ROOT / "eval" / "queries.json").read_text())
    cfg = default_config()
    fails = []
    for item in queries:
        hits = engine.search(item["query"], top_k=1, config=cfg)
        if not hits or hits[0].product["id"] != item["expected_id"]:
            fails.append(item["query"])
    assert fails == []


def test_heldout_queries_are_unique_and_known(repo):
    queries = json.loads((ROOT / "eval" / "heldout_queries.json").read_text())
    known_ids = {row["id"] for row in repo.all()}
    query_texts = [item["query"] for item in queries]
    expected_ids = [item["expected_id"] for item in queries]

    assert len(queries) == 16
    assert len(query_texts) == len(set(query_texts))
    assert set(expected_ids) <= known_ids


def test_ambiguous_query_needs_clarification(engine):
    decision = engine.decide("cable gland pg16", default_config())
    assert decision.status == "needs_clarification"
    assert len(decision.hits) >= 2
    assert "Which one" in decision.message


def test_clarification_does_not_pad_an_unrelated_tail(engine):
    decision = engine.decide("helmet", default_config())
    assert decision.status == "needs_clarification"
    ids = [hit.product["id"] for hit in decision.hits]
    assert "P-0061" not in ids
    assert all(hit.score >= max(0.15, decision.hits[0].score * 0.20) for hit in decision.hits)


def test_exact_sku_auto_selects(engine):
    decision = engine.decide("CBL-PVC-25", default_config())
    assert decision.status == "selected"
    assert decision.hits[0].product["id"] == "P-0011"


def test_gibberish_has_no_results(engine):
    decision = engine.decide("qzxv blorp", default_config())
    assert decision.status == "no_results"


def test_torqmax_prefers_real_product(engine):
    decision = engine.decide("TORQMAX", default_config())
    assert decision.status == "selected"
    assert decision.hits[0].product["id"] == "P-0043"


def test_weights_change_the_score(engine):
    hits_a = engine.search("cable gland", top_k=5, config=ScoringConfig(weight_semantic=0.8, weight_keyword=0.2))
    hits_b = engine.search("cable gland", top_k=5, config=ScoringConfig(weight_semantic=0.2, weight_keyword=0.8))
    assert hits_a[0].score != hits_b[0].score
