# Demo script

Record three short sessions against the React/FastAPI app. Each session starts from **New conversation** so the shortlist and clarification state are clean.

Generated transcripts from the live model: [`demo/transcripts.md`](demo/transcripts.md) (rerun with `python scripts/demo_transcripts.py`).

```bash
source .venv/bin/activate
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Open http://localhost:8000. (The Streamlit fallback is `streamlit run app/streamlit_app.py`.)

The app opens on the **Catalog** tab; the assistant chat is the right-hand panel. Agent results switch the Catalog tab to the focused match set, and the Shortlist tab shows the reducer-merged lines. Category navigation is the **Browse by category** tiles only; an agent result set resets the category filter, so a stale category cannot hide a match.

## 1. Ambiguous search → clarification → selection

In the chat panel, type:

> cable gland pg16

Expected behaviour:

- `search_products` returns `needs_clarification`; the Catalog tab switches to the five matches and shows the "Agent view" banner.
- The assistant presents the tool's numbered choices in the chat, without inventing a different question.
- Click the **Cable Gland PG16 (P-0018, brass)** card in the catalog (or choose `2` in chat).
- The assistant calls `get_product_details` for P-0018 and confirms the brass gland, price MYR 1.55, unit PCS.
- Choosing the numbered option opens a **side inspector inside the Catalog tab** with the full description, stock, quantity stepper and Add button; the product grid stays visible. The catalog card also gets the selected ring.

## 2. State across turns + merged quantities + batch bonus

Continue from the same conversation or start a new one with:

> cable gland pg16

Then select the nylon row:

> 1

Then add 5 of the nylon one:

> add 5

Then add both in one batch turn, with 2 more of the existing nylon id:

> add 3 of the brass one and 2 more of the nylon one

Expected: one `add_to_shortlist` call carries both items (the batch bonus); the reducer merges the 2 extra nylon units with the existing 5, and adds the brass line. The **Shortlist** tab shows:

- Cable Gland PG16 (P-0017) — qty 7
- Cable Gland PG16 (P-0018) — qty 3

Then click the **Shortlist** tab.

Expected: two product lines, 10 units, and a computed MYR total (P-0017: 7 × 1.30; P-0018: 3 × 1.55 = MYR 13.75).

In the **Shortlist** tab, click `+` on the nylon line and confirm the quantity and total update. Click `−` until the brass line reaches zero; it should disappear and the total should drop.

After the add, a toast should appear: “Added to shortlist — 5 × Cable Gland PG16 added” with **View shortlist**. The cart badge in the header should show `1`.

You can also skip chat and click **Add** on any catalog card; it adds one unit, shows the same toast and updates the badge.

## 3. Error handled gracefully

Start a fresh conversation and type:

> add 5 of P-9999

Expected: `add_to_shortlist` rejects the id because it is not in the catalog / not from a search. The assistant explains that nothing was added and asks the user to search first. No stack trace, no partial shortlist.

Alternative error case:

> add minus two of the brass gland

Expected: the tool rejects the quantity as not a positive whole number.

## Optional extras

- Clear the shortlist: `clear the shortlist` → reducer `replace` signal with an empty list.
- No results: `I need a flux capacitor` → friendly `no_results` message with broader-term suggestions.

## Recording notes

- Keep each clip under 60 seconds.
- Show the sidebar after the add turns so the merged quantities are visible.
- The demo is about flow and judgment, not speed.
