# Write-up

## 1. How the scoring formula works

`search_products` scores every product with a hybrid formula:

```
score = 0.55 * semantic + 0.45 * keyword
        + 0.25 if the whole query exactly matches the name or code
        + 0.15 if semantic and keyword both find the product
```

**Semantic** is cosine similarity from `all-MiniLM-L6-v2` over `name | code | category | description | uom`; embeddings are cached under `.cache/embeddings/`. Negative cosine is clamped to zero.

**Keyword** is literal. An exact name/code match is 1.0; a whole-query substring in name/code is 0.90; otherwise it combines token coverage (45%), name coverage (35%) and code coverage (20%). Stopwords are removed, a light stemmer makes `vents`/`vented` meet, and numeric spellings are normalised (`6.0mm → 6mm`, `WD-40 → wd40` for code matching). That is what fixes the supplied service's `6mm ≠ 6.0mm` and `WD40 ≠ WD-40` misses.

The exact-match bonus is paid only against the user's original query, never against an alias expansion. A one-word exact name (the legacy `TORQMAX` brand row P-0042) does not earn it; a one-word name is more often a brand listing than a product. The both-strategy bonus fires when semantic ≥ 0.25 and keyword ≥ 0.30.

**Thresholds:** auto-select only when the top score is at least **0.72** and leads the runner-up by **0.08**; otherwise return the top five with `needs_clarification` if the top score is at least **0.34**; below that, return a friendly `no_results` message. The margin matters more than the absolute score: two high-scoring Cable Gland PG16 rows are still ambiguous.

**Trade-off.** The formula favours semantic recall but keeps keyword strong enough for exact SKUs and sizes. It is also sensitive to a hand-curated trade-language alias map (`elcb → rccb`, `dynabolt → anchor bolt`, `spike arrestor → surge protection device`, and a few others). That vocabulary is legitimate domain knowledge, but several eval queries use exactly those phrases, so 20/20 is an in-sample number. Without aliases the same formula scores 17/20. A held-out query set would be the honest test.

**When auto-select would go wrong.** A broad phrase can match one product strongly while the user means a variant whose distinguishing adjective is absent from the catalog text. The margin check catches many near-ties, not a confident wrong match. A reranker or a threshold calibrated on labelled decisions is the real fix.

**Tool budget.** Search results drop descriptions and keep `id`, `code`, `name`, `category`, `price`, `currency`, `uom`, `stock` — enough to choose. Details add a 700-character description. P-0061 is 3,808 bytes on its own, so this is necessary.

## 2. What I verified about CatalogService

I treated `catalog/service.py` as a third-party API: read it, wrote probes and an audit script, and measured its baseline before building on it.

- **`search(category=...)` is a no-op.** `search("cable", category="Fasteners")` returns cable glands and a cable tie, all from `Cables & Wiring`: the filter reassigns a local `rows`, but `_index.lookup()` searches every row and `_paginate()` slices the unfiltered hits. The project never trusts `category=`.
- **`page_mode="legacy"` is not offset paging.** With limit 3, offset 1 repeats page 0; offset 99 clamps to the last page and never empties. I avoided offset paging.
- **The tokenizer cannot match the data as written.** `[a-z0-9.]+` splits hyphens: `WD40 ≠ WD-40`, `6mm ≠ 6.0mm`, `18 ≠ 18W`. Stopwords are kept, so `hard hat with vents` matches a coaxial cable through `with`. Ties go to the lower id, which is why `TORQMAX` prefers the P-0042 brand row over the P-0043 torque wrench.
- **`get_product()` returns the live internal dict.** I mutated a returned row and the change persisted in memory; `services/catalog.py` deep-copies everything.
- **`search_async` only awaits `asyncio.sleep(0)`** and then runs the synchronous search; it does not offload work.
- **Data quirks:** two rows are named `Cable Gland PG16` (P-0017 nylon, P-0018 brass); `SW-2G-13A` and `sw-2g-13a` are case-duplicates; P-0024 uses en dashes; P-0011 has a trailing space in its code; P-0055 has name/code swapped; `0090012`/`0090013` break the `P-*` pattern; P-0053 and 0090012 have null prices; P-0008 has null stock; P-0028 has zero stock; P-0061 is the 3,808-byte row.
- **The claimed baseline is real:** the service's own ranking scores exactly 10/20 on the supplied queries.

I did not edit either supplied file; the audit script and the findings are the output.

## 3. Eval numbers

| Run | Top-1 | Failing queries |
|---|---:|---|
| Supplied keyword baseline | 10/20 | `armoured cable 6mm`, `TORQMAX`, `wd40`, `elcb`, `hard hat with vents`, `rust loosener can`, `disposable hand protection`, `fluorescent worker jacket`, `spike arrestor for switchboard`, `dynabolt` |
| Initial hybrid (v1) | 17/20 | `TORQMAX`, `rust loosener can`, `dynabolt` |
| Before tuning (v2, aliases) | 19/20 | `TORQMAX` |
| After one tuning change (v3) | **20/20** | none |

The tuning change is **v2 → v3: the both-strategy semantic floor moves from 0.30 to 0.25**. In v2, P-0043 (the real torque wrench) has semantic 0.2887 and keyword 1.0; it just misses the 0.30 floor, loses the 0.15 both-bonus, and scores 0.8588. P-0042 (semantic 0.6547, keyword 0.90, both bonus) scores 0.9151. At 0.25 the real product earns the bonus and reaches 1.0, ahead of the brand row. That is one threshold change, not a new model or query list.

The complete per-query report is in `eval/results/latest.md`. Two caveats: 20/20 is in-sample, and the alias map overlaps the eval vocabulary; the honest claim is “beat the supplied 10/20 on these 20 queries,” not “solved search.”

### Held-out check

To test generalisation, I froze 16 paraphrase queries that are **not** in the supplied set and did not tune on them (`eval/heldout_queries.json`). The supplied keyword service scores **12/16** top-1; the submitted hybrid scores **15/16** top-1, **15/16** top-3, **16/16** top-5. The miss is `25 mm conduit bend`: the expected PVC Elbow 25mm (P-0059) appears at rank 5, behind Cable Lug 2.5mm, so this is a vocabulary gap between “conduit bend” and “elbow”, not a wholesale ranking failure. An earlier exact-name smoke set scored 14/14 for both systems and was discarded as non-discriminating; it is not counted as evidence.

Full report: `eval/results/heldout-latest.md`.

## 4. What stops an invented `product_id`

Two layers:

1. **Existence:** `add_to_shortlist` calls `CatalogRepository.get(product_id)`. A non-existent id is rejected before anything is written.
2. **Provenance:** `search_products` writes the ids it actually returned to the extra state field `last_search_ids`, using a replace reducer. `add_to_shortlist` rejects an id that is neither in that list nor the current `selected_product`.

Quantities are checked separately: a non-positive or non-integer quantity rejects the whole batch with a readable error, and no partial shortlist write occurs.

The remaining hole is **session provenance, not cryptographic provenance**. A model could reuse an id from an earlier search after the user has moved on, or a prompt injection could make it call the tool with a valid id from `last_search_ids`. The id is still model-chosen. A stronger design would bind each tool call to a signed search token or have the server own the selection; that is more machinery than this task needs, but it is the real boundary.

## 5. One thing I would improve with more time

Replace the hand-curated alias map with a proper domain layer: a small product ontology or a fine-tuned embedding model, now measured on the frozen held-out set rather than the 20 in-sample rows. Then add a cross-encoder reranker over the top ten candidates and calibrate the auto-select threshold on labelled decisions. The held-out miss points to vocabulary coverage first: an explicit `conduit bend → elbow` relation may be more effective than a reranker, so I would fix that before adding another model.

### Deliberately not included: long-term order memory

The shortlist is session state, not an order history: there is no checkout or timestamped purchase event, and `InMemorySaver` loses it on restart. A real extension would first add an append-only `order_events` table (timestamp, thread, product id, quantity, action); only then could a cited memory layer such as [gbrain](https://github.com/garrytan/gbrain) answer “what did I order before, and when?”. I left it out: it is a second feature, adds a service and dependency, and the brief asks for one bonus and a finished small thing. Event log first; brain later.
