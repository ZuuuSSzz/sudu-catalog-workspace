#!/usr/bin/env python3
"""Evaluate the current (v3) search on the frozen held-out query set.

This set is deliberately separate from eval/queries.json. It is not used to
tune weights, aliases, or thresholds. If a query fails, report it; do not
change the query to make it pass.

Usage:
    python eval/run_heldout.py
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from services.catalog import CatalogRepository  # noqa: E402
from services.hybrid_search import HybridSearchEngine, ScoringConfig  # noqa: E402

CONFIG = ScoringConfig(use_aliases=True, both_semantic_floor=0.25)


def rank_of(ids: list[str], expected_id: str) -> int | None:
    try:
        return ids.index(expected_id) + 1
    except ValueError:
        return None


def service_rows(repo: CatalogRepository, queries: list[dict]) -> list[dict]:
    rows = []
    for item in queries:
        hits = repo.keyword_candidates(item["query"], limit=10)
        ids = [str(hit.get("id")) for hit in hits]
        rank = rank_of(ids, item["expected_id"])
        rows.append(
            {
                "query": item["query"],
                "expected_id": item["expected_id"],
                "rank": rank,
                "top1_id": ids[0] if ids else None,
                "top1_name": hits[0].get("name") if hits else None,
                "score": None,
            }
        )
    return rows


def engine_rows(engine: HybridSearchEngine, queries: list[dict]) -> list[dict]:
    rows = []
    for item in queries:
        hits = engine.search(item["query"], top_k=10, config=CONFIG)
        ids = [str(hit.product["id"]) for hit in hits]
        rank = rank_of(ids, item["expected_id"])
        top = hits[0] if hits else None
        rows.append(
            {
                "query": item["query"],
                "expected_id": item["expected_id"],
                "rank": rank,
                "top1_id": top.product["id"] if top else None,
                "top1_name": top.product["name"] if top else None,
                "score": top.score if top else None,
                "semantic": top.semantic if top else None,
                "keyword": top.keyword if top else None,
            }
        )
    return rows


def summarize(rows: list[dict]) -> dict:
    top1 = sum(1 for row in rows if row["rank"] == 1)
    top3 = sum(1 for row in rows if row["rank"] is not None and row["rank"] <= 3)
    top5 = sum(1 for row in rows if row["rank"] is not None and row["rank"] <= 5)
    reciprocal = sum(1.0 / row["rank"] for row in rows if row["rank"] is not None)
    return {
        "top1": top1,
        "top3": top3,
        "top5": top5,
        "total": len(rows),
        "mrr": round(reciprocal / len(rows), 4) if rows else 0.0,
        "failing_queries": [row["query"] for row in rows if row["rank"] != 1],
    }


def table(rows: list[dict], by_id: dict) -> str:
    lines = [
        "| # | Query | Expected | Rank | Top-1 | Score | Result |",
        "|---:|---|---|---:|---|---:|---|",
    ]
    for index, row in enumerate(rows, start=1):
        expected = by_id[row["expected_id"]]["name"]
        top = row["top1_name"] or "—"
        score = "—" if row["score"] is None else f"{row['score']:.4f}"
        rank = "—" if row["rank"] is None else str(row["rank"])
        result = "PASS" if row["rank"] == 1 else "MISS"
        lines.append(
            f"| {index} | `{row['query']}` | {expected} ({row['expected_id']}) | "
            f"{rank} | {top} ({row['top1_id']}) | {score} | {result} |"
        )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queries", default="eval/heldout_queries.json")
    parser.add_argument("--label", default="heldout")
    args = parser.parse_args()

    query_path = Path(args.queries)
    if not query_path.is_absolute():
        query_path = ROOT / query_path
    repo = CatalogRepository()
    queries = json.loads(query_path.read_text(encoding="utf-8"))
    by_id = {row["id"]: row for row in repo.all()}
    engine = HybridSearchEngine(repo.all())

    service = service_rows(repo, queries)
    current = engine_rows(engine, queries)
    summaries = {
        "service_keyword": summarize(service),
        "v3_current": summarize(current),
    }

    print(f"Frozen held-out queries ({args.label}): {len(queries)}")
    for name, summary in summaries.items():
        print(
            f"{name}: top-1 {summary['top1']}/{summary['total']}, "
            f"top-3 {summary['top3']}/{summary['total']}, "
            f"top-5 {summary['top5']}/{summary['total']}, MRR {summary['mrr']}"
        )
    print("\nCurrent v3 per query:")
    print(table(current, by_id))

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_dir = ROOT / "eval" / "results"
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        query_label = str(query_path.relative_to(ROOT))
    except ValueError:
        query_label = str(query_path)
    payload = {
        "timestamp": timestamp,
        "label": args.label,
        "query_file": query_label,
        "locked": True,
        "config": {
            "use_aliases": CONFIG.use_aliases,
            "both_semantic_floor": CONFIG.both_semantic_floor,
            "weight_semantic": CONFIG.weight_semantic,
            "weight_keyword": CONFIG.weight_keyword,
        },
        "summaries": summaries,
        "runs": {"service_keyword": service, "v3_current": current},
    }
    json_path = out_dir / f"{args.label}-{timestamp}.json"
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    report = [
        f"# Held-out eval report — {args.label}",
        "",
        f"Generated: {timestamp}",
        "",
        f"Queries: `{query_label}`",
        "",
        "This is a **frozen held-out set**: it is not used for tuning weights, aliases, or thresholds.",
        "",
        "## Summary",
        "",
        "| Run | Top-1 | Top-3 | Top-5 | MRR |",
        "|---|---:|---:|---:|---:|",
    ]
    for name, summary in summaries.items():
        report.append(
            f"| {name} | {summary['top1']}/{summary['total']} | "
            f"{summary['top3']}/{summary['total']} | {summary['top5']}/{summary['total']} | {summary['mrr']:.4f} |"
        )
    report += [
        "",
        "`service_keyword` is the supplied CatalogService keyword ranking.",
        "`v3_current` is the submitted hybrid search with aliases and the 0.25 both-strategy floor.",
        "",
        "## v3 current run",
        "",
        table(current, by_id),
        "",
        "## Service keyword baseline",
        "",
        table(service, by_id),
        "",
    ]
    md_path = out_dir / f"{args.label}-latest.md"
    md_path.write_text("\n".join(report), encoding="utf-8")
    (out_dir / f"{args.label}-latest.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"\nSaved: {json_path}")
    print(f"Saved: {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
