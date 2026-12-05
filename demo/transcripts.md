# Demo transcripts

## 1. Ambiguous search → clarification → selection

**User:** cable gland pg16

**Assistant:** I found several possible matches for "cable gland PG16". Which one do you mean?

1. Cable Gland PG16 (P-0017, CBL-GLD-PG16) — MYR 1.3 per PCS
2. Cable Gland PG16 (P-0018, CBL-GLD-PG16-BR) — MYR 1.55 per PCS
3. Cable Trunking 25 x 16mm (P-0020, CBL-TRK-25X16) — MYR 4.5 per MTR
4. Armoured Cable 4.0mm (P-0013, CBL-ARM-40) — MYR 6.8 per MTR
5. Armoured Cable 6.0mm (P-0022, CBL-ARM-60) — MYR 9.4 per MTR

Reply with the number or the product name.

**User:** 2

**Assistant:** Got it — **Cable Gland PG16 (CBL-GLD-PG16-BR)**, brass, nickel plated, IP68, MYR 1.55 per PCS, 350 in stock.

How many would you like?

## 2. State across turns and merged quantities (batch bonus)

**User:** cable gland pg16

**Assistant:** I found several possible matches for "cable gland PG16". Which one do you mean?

1. Cable Gland PG16 (P-0017, CBL-GLD-PG16) — MYR 1.3 per PCS
2. Cable Gland PG16 (P-0018, CBL-GLD-PG16-BR) — MYR 1.55 per PCS
3. Cable Trunking 25 x 16mm (P-0020, CBL-TRK-25X16) — MYR 4.5 per MTR
4. Armoured Cable 4.0mm (P-0013, CBL-ARM-40) — MYR 6.8 per MTR
5. Armoured Cable 6.0mm (P-0022, CBL-ARM-60) — MYR 9.4 per MTR

Reply with the number or the product name.

**User:** 1

**Assistant:** Cable Gland PG16 (CBL-GLD-PG16) — MYR 1.30 per PCS, 700 in stock. Nylon, PG16 thread, IP68 when correctly torqued.

How many would you like?

**User:** add 5

**Assistant:** Added to your shortlist:

- Cable Gland PG16 (CBL-GLD-PG16) — 5 PCS × MYR 1.30 = MYR 6.50

Anything else to add?

**User:** add 3 of the brass one and 2 more of the nylon one

**Assistant:** Done. Your shortlist now:

- Cable Gland PG16, nylon (CBL-GLD-PG16) — 7 PCS × MYR 1.30 = MYR 9.10
- Cable Gland PG16, brass (CBL-GLD-PG16-BR) — 3 PCS × MYR 1.55 = MYR 4.65

Total: 10 units, MYR 13.75

**User:** show my shortlist

**Assistant:** Your shortlist:

- Cable Gland PG16, nylon (CBL-GLD-PG16) — 7 PCS × MYR 1.30 = MYR 9.10
- Cable Gland PG16, brass (CBL-GLD-PG16-BR) — 3 PCS × MYR 1.55 = MYR 4.65

Total: 10 units, MYR 13.75

**Shortlist state:**

```json
[
  {
    "id": "P-0017",
    "quantity": 7,
    "code": "CBL-GLD-PG16",
    "name": "Cable Gland PG16",
    "category": "Cables & Wiring",
    "price": 1.3,
    "currency": "MYR",
    "uom": "PCS"
  },
  {
    "id": "P-0018",
    "quantity": 3,
    "code": "CBL-GLD-PG16-BR",
    "name": "Cable Gland PG16",
    "category": "Cables & Wiring",
    "price": 1.55,
    "currency": "MYR",
    "uom": "PCS"
  }
]
```

## 3. Error handled gracefully

**User:** add 5 of P-9999

**Assistant:** I can't add that — P-9999 isn't a product ID from our catalog, and I can only add items that come back from a product search.

Tell me what you're looking for (name, brand, or category) and I'll find the right item for you.
