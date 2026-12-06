# Product Catalog Research Agent

A LangChain 1.0 agent that searches a 63-product electrical and construction-supplies catalog, resolves ambiguous matches with a clarification loop, and builds a quantity-merged shortlist. Built for the Sudu AI Engineer pretask.

The assignment brief is the source of truth: [`references/pretask.md`](references/pretask.md). The supplied `data/products.json` and `catalog/service.py` are treated as a third-party data layer and are **never edited**.

## Quick start

Requires Python 3.10+; this project was built and tested on Python 3.13.

```bash
cd suduAI-task
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# edit .env and set DEEPSEEK_API_KEY=...
```

Run the app (FastAPI serves the prebuilt React UI):

```bash
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Open http://localhost:8000.

If `frontend/dist` is missing, build it once:

```bash
cd frontend
npm install
npm run build
```

For frontend development with hot reload, run the API and Vite separately:

```bash
# terminal 1
uvicorn api.main:app --reload --reload-dir api --reload-dir agent --reload-dir tools --reload-dir services --port 8000

# terminal 2
cd frontend
npm install
npm run dev
# http://localhost:5173 (Vite proxies /api to :8000)
```

The older Streamlit UI is still available as a fallback:

```bash
streamlit run app/streamlit_app.py
```

Run the eval:

```bash
python eval/run_eval.py
python eval/run_heldout.py
```

`run_heldout.py` reads the frozen `eval/heldout_queries.json`; it is deliberately not used for tuning.

Run the tests:

```bash
python -m pytest -q
```

## Architecture

```
api/            FastAPI bridge: /api/chat, /api/health, serves frontend/dist
frontend/       React + Vite + Tailwind UI (shadcn-style components)
agent/          create_agent graph, system prompt, model middleware
state/          AgentState + add_shortlist_items reducer
tools/          search_products, get_product_details, add_to_shortlist, view_shortlist
services/       CatalogService wrapper, embeddings, hybrid scoring, output budget
app/            settings + Streamlit fallback UI
eval/           queries.json (supplied) + heldout_queries.json + run_eval.py/run_heldout.py + results
catalog/        supplied backend (read-only)
data/           supplied products.json (read-only)
```

Design choices required by the brief:

- `create_agent` from `langchain.agents` (not `create_react_agent`)
- `langchain==1.0.4`, `langgraph==1.0.3`; `langgraph-prebuilt==1.0.8` is pinned because 1.0.9+ exports an API that `langgraph==1.0.3` does not provide
- one custom reducer (`add_shortlist_items`), one model-call middleware (`ModelCallLogger`), one genuinely async tool (`search_products` uses `asyncio.to_thread` for the embedding search)
- every tool result is clamped to 2,000 characters

## UI: catalog first

The React UI opens on a browseable **Catalog** tab rather than a chat window. The assistant sits in a right-hand panel; when it returns matches, the Catalog tab switches to that focused result set and highlights the selected product. The **Shortlist** tab shows the reducer-merged quantities and total. The header has a light/dark theme toggle; the choice is stored locally.

Category navigation lives only in the **Browse by category** tiles. The old duplicate chip row was removed. An agent result set temporarily replaces the tiles and resets the category filter, so a stale category cannot hide the products the agent just found. Clarification is deliberately capped at five candidates; the suggested-results banner adds **All <Category> (N)** links so a five-item choice list is not mistaken for the full category, plus a combined **Browse both (N)** link when the query spans more than one category.

The supplied dataset has no image URLs, so product cards use category illustrations and colour coding rather than pretending to show real product photos. The UI says this explicitly. Clicking a card opens the side inspector; choosing a clarification option opens it automatically, and it follows `selected_product` live with a quantity stepper and Add button.

The **Shortlist** tab has `−` / `+` quantity controls. They call a small UI-only endpoint that writes the computed list back through the same shortlist reducer; at quantity zero the line is removed and the total recalculates.

When an add succeeds, the UI shows a toast such as “Added to shortlist — 5 × Cable Gland PG16 added” with a **View shortlist** action, and the header cart badge shows the number of lines. The badge is restored from `/api/state` on reload.

Catalog cards also have a direct **Add** button for one unit. It uses the same reducer-backed shortlist state and shows the same toast, so the user does not have to type a chat command just to start a shortlist.

Related products are only numbered when they clear a relative relevance floor, so the clarification list is not padded with an unrelated fifth item.

## Tools

| Tool | Purpose | State |
|---|---|---|
| `search_products(query)` | Async hybrid search. Returns `selected`, `needs_clarification`, or `no_results` | writes `last_search_ids`, and `selected_product` on a confident match |
| `get_product_details(product_id)` | Fetch one product by an id returned by search | writes `selected_product` |
| `add_to_shortlist(items, replace=False)` | Add one or many items; `replace=True` clears/resets | writes `shortlist` through the reducer |
| `view_shortlist()` | Show merged quantities and price total | read-only |

`add_to_shortlist` validates that each id exists in the catalog **and** came from the latest search (or is the selected product). An id the model invented is rejected with a friendly error.

## Search formula

For each product:

```
score = 0.55 * semantic + 0.45 * keyword
        + 0.25 if the user's exact name/code matched
        + 0.15 if semantic and keyword both agree
```

- **Semantic**: cosine similarity from `all-MiniLM-L6-v2` sentence embeddings, cached under `.cache/embeddings/`.
- **Keyword**: exact code/name match, phrase substring, and token coverage weighted toward name and code; stopwords removed, light stemming, `6.0mm → 6mm` normalisation.
- **Clarification**: auto-select only if the top score is at least 0.72 **and** leads the runner-up by 0.08; otherwise return the top five with `needs_clarification`. Below 0.34 the tool returns `no_results`.
- A small trade-language alias map expands queries such as `elcb → rccb`, `dynabolt → anchor bolt`, and `spike arrestor → surge protection device`. It is deliberately disclosed in the write-up as an in-sample advantage.

## State

```python
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    selected_product: Optional[Dict[str, Any]]
    shortlist: Annotated[Optional[List[Dict]], add_shortlist_items]
    last_search_ids: Annotated[List[str], replace_list]  # provenance guard
```

`add_shortlist_items` appends new items, sums quantities for an existing id, and supports `{"action": "replace", "items": [...]}` (including an empty list to clear). `StateBootstrap` seeds the reducer channels on the first turn so the reducer runs for the first tool call too.

## Eval

Full per-query report: [`eval/results/latest.md`](eval/results/latest.md).

| Run | Top-1 | Failing queries |
|---|---:|---|
| Supplied keyword baseline | 10/20 | ten queries |
| Initial hybrid | 17/20 | `TORQMAX`, `rust loosener can`, `dynabolt` |
| Before tuning (aliases) | 19/20 | `TORQMAX` |
| After one tuning change | **20/20** | none |

The tuning change is the both-strategy semantic floor moving from 0.30 to 0.25. The write-up also records why 20/20 should be read as an in-sample number, not a claim of general superiority.

### Held-out check

`eval/run_heldout.py` runs a frozen 16-query paraphrase set that is not used for tuning. The supplied keyword service scores **12/16** top-1; the submitted hybrid scores **15/16** top-1, **15/16** top-3 and **16/16** top-5. The one miss is `25 mm conduit bend` (expected PVC Elbow 25mm, P-0059, ranked 5), a real vocabulary gap between “conduit bend” and “elbow”.

An earlier exact-name smoke set scored 14/14 for both systems, so it was discarded as non-discriminating; only the paraphrase set is reported as held-out evidence. Full report: [`eval/results/heldout-latest.md`](eval/results/heldout-latest.md).

## Demo

See [`DEMO.md`](DEMO.md) for the three recordings required by the brief:

1. ambiguous search → clarification → selection
2. shortlist across turns, with quantities merged
3. one error case handled gracefully

Live transcripts from the DeepSeek run are in [`demo/transcripts.md`](demo/transcripts.md); regenerate them with `python scripts/demo_transcripts.py`.

## Output budget

Search results omit descriptions and keep only `id`, `code`, `name`, `category`, `price`, `currency`, `uom`, `stock` — enough to choose a product. Product details include a truncated description (700 chars). The worst catalog row, P-0061, is 3,808 bytes on its own, so this is necessary rather than cosmetic.

## Known limits

- `CatalogService.search(category=...)` ignores its category argument; this project filters results itself and documents the bug in `WRITE-UP.md`.
- The supplied service's tokenizer splits on hyphens and en dashes, so `WD40 ≠ WD-40` and `6mm ≠ 6.0mm`; the hybrid layer normalises these but the service does not.
- `agent.invoke` is not usable because `search_products` is async-only; use `ainvoke` (the Streamlit app does).
- Streamlit keeps conversation state in an `InMemorySaver`; restarting the server clears threads. The FastAPI dev server has the same limitation, so do not run `uvicorn --reload` while recording the demo or editing files between chat turns; a reload intentionally resets in-memory state.
