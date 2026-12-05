#!/usr/bin/env python3
"""Run the three demo scenarios against the live model and write transcripts.

Usage:
    python scripts/demo_transcripts.py

Requires DEEPSEEK_API_KEY in .env. Writes demo/transcripts.md.
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from agent import build_agent  # noqa: E402

SCENARIOS = [
    {
        "title": "1. Ambiguous search → clarification → selection",
        "thread": "demo-ambiguous",
        "turns": ["cable gland pg16", "2"],
    },
    {
        "title": "2. State across turns and merged quantities (batch bonus)",
        "thread": "demo-shortlist",
        "turns": [
            "cable gland pg16",
            "1",
            "add 5",
            "add 3 of the brass one and 2 more of the nylon one",
            "show my shortlist",
        ],
    },
    {
        "title": "3. Error handled gracefully",
        "thread": "demo-error",
        "turns": ["add 5 of P-9999"],
    },
]


def final_text(messages) -> str:
    for message in reversed(messages):
        if getattr(message, "type", "") == "ai":
            content = getattr(message, "content", None)
            if content:
                return str(content)
    return "(no assistant text)"


async def main() -> int:
    agent = build_agent()
    lines = ["# Demo transcripts", ""]
    for scenario in SCENARIOS:
        config = {"configurable": {"thread_id": scenario["thread"]}}
        lines += [f"## {scenario['title']}", ""]
        print(f"\n## {scenario['title']}")
        for turn in scenario["turns"]:
            result = await agent.ainvoke(
                {"messages": [{"role": "user", "content": turn}]},
                config=config,
            )
            answer = final_text(result.get("messages", []))
            lines += [f"**User:** {turn}", "", f"**Assistant:** {answer}", ""]
            print(f"USER: {turn}\nASSISTANT: {answer}\n")
        state = agent.get_state(config).values
        shortlist = state.get("shortlist") or []
        if isinstance(shortlist, dict):
            shortlist = shortlist.get("items") or []
        if shortlist:
            lines += [
                "**Shortlist state:**",
                "",
                "```json",
                json.dumps(shortlist, indent=2),
                "```",
                "",
            ]
            print("SHORTLIST:", shortlist, "\n")

    out = ROOT / "demo" / "transcripts.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
