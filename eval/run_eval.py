#!/usr/bin/env python3
"""Run the 20-query eval for the catalog search formula.

Usage (through the `terminal` tool):
    python eval/run_eval.py

Writes a timestamped JSON + markdown report under eval/results/ and prints a
per-query table plus the before/after comparison required by the brief.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from services.catalog import CatalogRepository  # noqa: E402
from services.hybrid_search import HybridSearchEngine, ScoringConfig  # noqa: E402


def service_baseline(repo: CatalogRepository, queries: list[dict]) -> list[dict]:
    rows = []
    for item in queries:
        hits = repo.keyword_candidates(item["query"], limit=10)
        top = hits[0] if hits else None
        rows.append(
            {
                "query": item["query"],
                "expected_id": item["expected_id"],
                "top1_id": top["id"] if top else None,
                "top1_name": top["name"] if top else None,
                "passed": bool(top and top["id"] == item["expected_id"]),
                "score": None,
                "semantic": None,
                "keyword": None,
            }
        )
    return rows


def engine_run(engine: HybridSearchEngine, queries: list[dict], config: ScoringConfig) -> list[dict]:
    rows = []
    for item in queries:
        hits = engine.search(item["query"], top_k=5, config=config)
        top = hits[0] if hits else None
        rows.append(
            {
                "query": item["query"],
                "expected_id": item["expected_id"],
                "top1_id": top.product["id"] if top else None,
                "top1_name": top.product["name"] if top else None,
                "passed": bool(top and top.product["id"] == item["expected_id"]),
                "score": top.score if top else None,
                "semantic": top.semantic if top else None,
                "keyword": top.keyword if top else None,
            }
        )
    return rows


def summarize(rows: list[dict]) -> dict:
    passed = sum(row["passed"] for row in rows)
    return {
        "accuracy": passed,
        "total": len(rows),
        "failing_queries": [row["query"] for row in rows if not row["passed"]],
    }


def md_table(rows: list[dict], by_id: dict) -> str:
    lines = [
        "| # | Query | Expected | Top-1 | Score | Result |",
        "|---:|---|---|---|---:|---|",
    ]
    for index, row in enumerate(rows, start=1):
        expected = by_id[row["expected_id"]]["name"]
        top = row["top1_name"] or "—"
        score = "—" if row["score"] is None else f"{row['score']:.4f}"
        lines.append(
            f"| {index} | `{row['query']}` | {expected} ({row['expected_id']}) | "
            f"{top} ({row['top1_id']}) | {score} | {'PASS' if row['passed'] else 'FAIL'} |"
        )
    return "\n".join(lines)


def main() -> int:
    repo = CatalogRepository()
    queries = json.loads((ROOT / "eval" / "queries.json").read_text(encoding="utf-8"))
    by_id = {row["id"]: row for row in repo.all()}
    engine = HybridSearchEngine(repo.all())

    configs = {
        "v1_initial": ScoringConfig(),
        "v2_aliases_before": ScoringConfig(use_aliases=True),
        "v3_tuned_after": ScoringConfig(use_aliases=True, both_semantic_floor=0.25),
    }
    runs = {
        "service_keyword": service_baseline(repo, queries),
        **{name: engine_run(engine, queries, cfg) for name, cfg in configs.items()},
    }
    summaries = {name: summarize(rows) for name, rows in runs.items()}

    print("Service keyword baseline:", f"{summaries['service_keyword']['accuracy']}/20")
    for name in configs:
        s = summaries[name]
        print(f"{name}: {s['accuracy']}/20; failing: {s['failing_queries']}")

    print("\nTuned run (v3) per query:")
    print(md_table(runs["v3_tuned_after"], by_id))

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_dir = ROOT / "eval" / "results"
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = {
        "timestamp": timestamp,
        "before": "v2_aliases_before",
        "after": "v3_tuned_after",
        "change": "lower the both-strategy semantic floor from 0.30 to 0.25",
        "summaries": summaries,
        "runs": runs,
    }
    json_path = out_dir / f"eval-{timestamp}.json"
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    report = [
        "# Eval report",
        "",
        f"Generated: {timestamp}",
        "",
        "## Summary",
        "",
        "| Run | Top-1 accuracy | Failing queries |",
        "|---|---:|---|",
    ]
    for name in ("service_keyword", "v1_initial", "v2_aliases_before", "v3_tuned_after"):
        s = summaries[name]
        report.append(
            f"| {name} | {s['accuracy']}/{s['total']} | {', '.join(f'`{q}`' for q in s['failing_queries']) or '—'} |"
        )
    report += [
        "",
        "The one tuning change compared here is **v2 → v3**: the both-strategy",
        "semantic floor moves from 0.30 to 0.25. v1 → v2 adds domain alias expansion",
        "to the query normaliser (part of the formula design, not the tuning step).",
        "",
        "## v3 tuned run",
        "",
        md_table(runs["v3_tuned_after"], by_id),
        "",
        "## v2 before run (same formula, floor 0.30)",
        "",
        md_table(runs["v2_aliases_before"], by_id),
        "",
        "## v1 initial run (no alias expansion)",
        "",
        md_table(runs["v1_initial"], by_id),
        "",
    ]
    md_path = out_dir / "latest.md"
    md_path.write_text("\n".join(report), encoding="utf-8")
    (out_dir / "latest.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"\nSaved: {json_path}")
    print(f"Saved: {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
