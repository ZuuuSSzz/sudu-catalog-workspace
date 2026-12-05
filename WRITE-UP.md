# Write-up

## 1. How the scoring formula works

`search_products` scores all 63 products and merges two signals into one number:

```
score = 0.55 * semantic + 0.45 * keyword
        + 0.25 if the whole query exactly matches the name or code
        + 0.15 if semantic and keyword both find the same product
```

**Semantic** is cosine similarity from `all-MiniLM-L6-v2` sentence embeddings. Each product is embedded as `name | code | category | description | uom`; the embedding matrix is cached under `.cache/embeddings/`. Cosine is clamped at zero because a negative similarity is not evidence.

**Keyword** is a separate, deliberately literal score. An exact name/code match is 1.0. A whole-query substring in name or code is 0.90. Otherwise the score is a weighted token coverage: 45% coverage anywhere, 35% coverage in the name, 20% in the code. I remove stopwords (`with`, `for`, `can`, …), apply a light stemmer (`vents`/`vented` → `vent`), and normalise numeric spellings (`6.0mm` → `6mm`, `WD-40` → `wd40` for code comparison). That normalisation is what fixes the supplied service's `6mm ≠ 6.0mm` and `WD40 ≠ WD-40` misses.

**Exact-match bonus.** A whole-query exact match is high-precision, so it earns 0.25. I award it only against the user's original query, never against an alias expansion. One exception: if the exact match is a one-word product name (e.g. the legacy `TORQMAX` brand row P-0042), it does not earn the bonus — a one-word name is more often a brand listing than a product. That is a judgment call and a place where the formula encodes domain knowledge.

**Both-strategy bonus.** If semantic ≥ 0.30 and keyword ≥ 0.30 the product earns 0.15. This is the “both strategies agree” signal. The tuned run lowers the semantic floor to 0.25, which is the single change measured in section 3.

**Thresholds.** Auto-select only when the top score is at least **0.72** and leads the runner-up by **0.08**. Otherwise, if the top score is at least **0.34**, return the top five with `needs_clarification`. Below 0.34, return a friendly `no_results` message with broader-term suggestions. The margin condition matters more than the absolute score: a high-scoring pair like the two Cable Gland PG16 rows is still ambiguous.

**Trade-off.** The weights favour semantic recall but keep keyword strong enough that exact SKUs and size strings are not lost. The cost is that the formula is sensitive to a hand-curated trade-language alias map (`elcb → rccb`, `dynabolt → anchor bolt`, `spike arrestor → surge protection device`, `rust loosener → penetrating lubricant`, and a few others). Those aliases are legitimate domain vocabulary, but several eval queries use exactly that vocabulary, so the 20/20 is an in-sample result, not a claim that the formula generalises to unseen phrasing. Without aliases the same formula scores 17/20. A held-out query set would be the honest next test.

**When auto-select would go wrong.** A user may use a broad phrase that happens to match one product strongly — for example “cable” could land on a particular cable — or may mean a variant whose distinguishing adjective is absent from the catalog text. The margin check catches many near-ties, but not a confident wrong match. The fix is a reranker or a learned threshold calibrated on real queries, not a lower threshold.

**Tool output budget.** Search results drop `description` and keep `id`, `code`, `name`, `category`, `price`, `currency`, `uom`, `stock`. That is what the model needs to choose; the long prose is not. `get_product_details` adds a 700-character description. P-0061 alone is 3,808 bytes, so without this the first tool call would violate the 2,000-character rule.

## 2. What I verified about CatalogService

I treated `catalog/service.py` as a third-party API: read the module, then wrote probes and an audit script before building on it.

- **`search(category=...)` is a no-op.** `search("cable", category="Fasteners")` returns Cable Gland PG16, Cable Gland PG16, and Cable Tie 200mm — all `Cables & Wiring`. The filter reassigns a local `rows`, but `_index.lookup()` searches every row and `_paginate()` slices the unfiltered hits. The project filters results itself and never trusts `category=`.
- **`page_mode="legacy"` is not offset paging.** With limit 3, offset 1 repeats page 0; offset 99 clamps to the last page and never returns empty. `strict` (the default) is a true slice. I avoided offset paging.
- **The tokenizer cannot match the data as written.** It uses `[a-z0-9.]+`, so `WD40` does not match `WD-40`, `6mm` does not match `6.0mm`, and `18` does not match `18W` by that token. It also keeps stopwords, so `hard hat with vents` matches a coaxial cable through `with` alone. Ties are broken by ascending id, which is why `TORQMAX` prefers the legacy brand row P-0042 over the actual torque wrench P-0043.
- **`get_product()` returns a live internal dict.** I mutated a returned row and the change persisted in the in-memory catalog. All wrappers in `services/catalog.py` deep-copy.
- **`search_async` is only nominally async.** It awaits `asyncio.sleep(0)` and then calls the synchronous search; it does not offload work.
- **Data issues:** two rows share the name `Cable Gland PG16` (P-0017 nylon, P-0018 brass); `SW-2G-13A` and `sw-2g-13a` are case-duplicates; P-0024's code uses en dashes; P-0011's code has a trailing space; P-0055 has name/code swapped; `0090012` and `0090013` break the `P-*` id pattern; P-0053 and 0090012 have null prices; P-0008 has null stock; P-0028 has zero stock; P-0061 is a 3,808-byte row.
- **The claimed baseline is real.** Running the service's own ranking over all 20 queries gives exactly 10/20, matching the brief.

I did not edit either supplied file; these are findings for this write-up, not patches.

## 3. Eval numbers

| Run | Top-1 | Failing queries |
|---|---:|---|
| Supplied keyword baseline | 10/20 | `armoured cable 6mm`, `TORQMAX`, `wd40`, `elcb`, `hard hat with vents`, `rust loosener can`, `disposable hand protection`, `fluorescent worker jacket`, `spike arrestor for switchboard`, `dynabolt` |
| Initial hybrid (v1) | 17/20 | `TORQMAX`, `rust loosener can`, `dynabolt` |
| Before tuning (v2, aliases) | 19/20 | `TORQMAX` |
| After one tuning change (v3) | **20/20** | none |

The tuning change is **v2 → v3: the both-strategy semantic floor moves from 0.30 to 0.25**. In v2, `TORQMAX` gives P-0043 semantic 0.2887 and keyword 1.0; the semantic just misses the 0.30 floor, so it loses the 0.15 both-bonus and scores 0.8588. P-0042 (semantic 0.6547, keyword 0.90, both bonus) scores 0.9151. At 0.25 the actual torque wrench earns the both-bonus and reaches 1.0, ahead of P-0042. That is a single threshold change, not a new model or a new query list.

The complete per-query report, including scores and expected ranks, is in `eval/results/latest.md`. Two caveats: 20/20 is in-sample, and the alias map overlaps the eval vocabulary; the honest claim is “beat the supplied 10/20 on these 20 queries,” not “solved search.”

## 4. What stops an invented `product_id`

Two layers:

1. **Existence check.** `add_to_shortlist` calls `CatalogRepository.get(product_id)`. A non-existent id is rejected before anything is written.
2. **Provenance check.** `search_products` writes the ids it actually returned to `last_search_ids`. `add_to_shortlist` rejects any id that is neither in that list nor the current `selected_product`. The model cannot add a real-but-unsearched product by guessing.

Quantities are checked separately: a non-positive or non-integer quantity rejects the whole batch with a readable error, and no partial shortlist write occurs.

The hole that remains: this is a **session provenance** check, not a cryptographic one. A model could reuse an id from an earlier search after the user has moved on, or a prompt injection could cause it to call `add_to_shortlist` with a valid id from `last_search_ids`. The id is still model-chosen. A stronger design would bind each tool call to a signed search token or have the server own the selection; that is more machinery than this task needs, but it is the real boundary.

## 5. One thing I would improve with more time

Replace the hand-curated alias map with a proper domain layer: a small product ontology or a fine-tuned embedding model, evaluated on a **held-out** query set. Then add a cross-encoder reranker over the top ten candidates and calibrate the auto-select threshold on labelled decisions rather than 20 rows. That would turn the current in-sample 20/20 into evidence about generalisation, which is the number that matters.
