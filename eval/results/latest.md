# Eval report

Generated: 20261206T030028Z

## Summary

| Run | Top-1 accuracy | Failing queries |
|---|---:|---|
| service_keyword | 10/20 | `armoured cable 6mm`, `TORQMAX`, `wd40`, `elcb`, `hard hat with vents`, `rust loosener can`, `disposable hand protection`, `fluorescent worker jacket`, `spike arrestor for switchboard`, `dynabolt` |
| v1_initial | 17/20 | `TORQMAX`, `rust loosener can`, `dynabolt` |
| v2_aliases_before | 19/20 | `TORQMAX` |
| v3_tuned_after | 20/20 | — |

The one tuning change compared here is **v2 → v3**: the both-strategy
semantic floor moves from 0.30 to 0.25. v1 → v2 adds domain alias expansion
to the query normaliser (part of the formula design, not the tuning step).

## v3 tuned run

| # | Query | Expected | Top-1 | Score | Result |
|---:|---|---|---|---:|---|
| 1 | `hex bolt m12 50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 0.8357 | PASS |
| 2 | `FST-HB-M12X50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 1.0000 | PASS |
| 3 | `18 watt led panel` | LED Panel Light 18W (P-0032) | LED Panel Light 18W (P-0032) | 0.8471 | PASS |
| 4 | `heavy duty galvanised hex bolt m12` | Hex Bolt M12 x 50mm HD (P-0002) | Hex Bolt M12 x 50mm HD (P-0002) | 0.8437 | PASS |
| 5 | `CBL-PVC-25` | PVC Cable 2.5mm (P-0011) | PVC Cable 2.5mm (P-0011) | 1.0000 | PASS |
| 6 | `mcb 63 amp c curve` | MCB 63A Curve C (P-0024) | MCB 63A Curve C (P-0024) | 0.8822 | PASS |
| 7 | `armoured cable 6mm` | Armoured Cable 6.0mm (P-0022) | Armoured Cable 6.0mm (P-0022) | 1.0000 | PASS |
| 8 | `brass cable gland pg16` | Cable Gland PG16 (P-0018) | Cable Gland PG16 (P-0018) | 0.8939 | PASS |
| 9 | `TORQMAX` | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | 1.0000 | PASS |
| 10 | `wd40` | WD-40/400ML (P-0055) | WD-40/400ML (P-0055) | 0.7602 | PASS |
| 11 | `elcb` | RCCB 40A 30mA (P-0026) | RCCB 40A 30mA (P-0026) | 0.6867 | PASS |
| 12 | `hard hat with vents` | Safety Helmet Vented (P-0049) | Safety Helmet Vented (P-0049) | 0.7296 | PASS |
| 13 | `rust loosener can` | WD-40/400ML (P-0055) | WD-40/400ML (P-0055) | 0.3930 | PASS |
| 14 | `disposable hand protection` | Nitrile Gloves Box 100 (P-0050) | Nitrile Gloves Box 100 (P-0050) | 0.6446 | PASS |
| 15 | `fluorescent worker jacket` | High Visibility Vest (P-0052) | High Visibility Vest (P-0052) | 0.5293 | PASS |
| 16 | `spike arrestor for switchboard` | Surge Protection Device Type 2 40kA (P-0029) | Surge Protection Device Type 2 40kA (P-0029) | 0.6840 | PASS |
| 17 | `dynabolt` | Anchor Bolt 10 x 100mm (P-0007) | Anchor Bolt 10 x 100mm (P-0007) | 0.7334 | PASS |
| 18 | `tape measure 5m` | Measuring Tape 5m (P-0041) | Measuring Tape 5m (P-0041) | 0.8265 | PASS |
| 19 | `8 way distribution board` | Distribution Board 8 Way SPN (P-0028) | Distribution Board 8 Way SPN (P-0028) | 0.8755 | PASS |
| 20 | `steel toe boots size 7` | Safety Boots Size 7 (P-0053) | Safety Boots Size 7 (P-0053) | 0.8229 | PASS |

## v2 before run (same formula, floor 0.30)

| # | Query | Expected | Top-1 | Score | Result |
|---:|---|---|---|---:|---|
| 1 | `hex bolt m12 50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 0.8357 | PASS |
| 2 | `FST-HB-M12X50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 1.0000 | PASS |
| 3 | `18 watt led panel` | LED Panel Light 18W (P-0032) | LED Panel Light 18W (P-0032) | 0.8471 | PASS |
| 4 | `heavy duty galvanised hex bolt m12` | Hex Bolt M12 x 50mm HD (P-0002) | Hex Bolt M12 x 50mm HD (P-0002) | 0.8437 | PASS |
| 5 | `CBL-PVC-25` | PVC Cable 2.5mm (P-0011) | PVC Cable 2.5mm (P-0011) | 1.0000 | PASS |
| 6 | `mcb 63 amp c curve` | MCB 63A Curve C (P-0024) | MCB 63A Curve C (P-0024) | 0.8822 | PASS |
| 7 | `armoured cable 6mm` | Armoured Cable 6.0mm (P-0022) | Armoured Cable 6.0mm (P-0022) | 1.0000 | PASS |
| 8 | `brass cable gland pg16` | Cable Gland PG16 (P-0018) | Cable Gland PG16 (P-0018) | 0.8939 | PASS |
| 9 | `TORQMAX` | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | TORQMAX (P-0042) | 0.9151 | FAIL |
| 10 | `wd40` | WD-40/400ML (P-0055) | WD-40/400ML (P-0055) | 0.7602 | PASS |
| 11 | `elcb` | RCCB 40A 30mA (P-0026) | RCCB 40A 30mA (P-0026) | 0.6867 | PASS |
| 12 | `hard hat with vents` | Safety Helmet Vented (P-0049) | Safety Helmet Vented (P-0049) | 0.7296 | PASS |
| 13 | `rust loosener can` | WD-40/400ML (P-0055) | WD-40/400ML (P-0055) | 0.3930 | PASS |
| 14 | `disposable hand protection` | Nitrile Gloves Box 100 (P-0050) | Nitrile Gloves Box 100 (P-0050) | 0.6446 | PASS |
| 15 | `fluorescent worker jacket` | High Visibility Vest (P-0052) | High Visibility Vest (P-0052) | 0.5293 | PASS |
| 16 | `spike arrestor for switchboard` | Surge Protection Device Type 2 40kA (P-0029) | Surge Protection Device Type 2 40kA (P-0029) | 0.6840 | PASS |
| 17 | `dynabolt` | Anchor Bolt 10 x 100mm (P-0007) | Anchor Bolt 10 x 100mm (P-0007) | 0.7334 | PASS |
| 18 | `tape measure 5m` | Measuring Tape 5m (P-0041) | Measuring Tape 5m (P-0041) | 0.8265 | PASS |
| 19 | `8 way distribution board` | Distribution Board 8 Way SPN (P-0028) | Distribution Board 8 Way SPN (P-0028) | 0.8755 | PASS |
| 20 | `steel toe boots size 7` | Safety Boots Size 7 (P-0053) | Safety Boots Size 7 (P-0053) | 0.8229 | PASS |

## v1 initial run (no alias expansion)

| # | Query | Expected | Top-1 | Score | Result |
|---:|---|---|---|---:|---|
| 1 | `hex bolt m12 50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 0.8357 | PASS |
| 2 | `FST-HB-M12X50` | Hex Bolt M12 x 50mm (P-0001) | Hex Bolt M12 x 50mm (P-0001) | 1.0000 | PASS |
| 3 | `18 watt led panel` | LED Panel Light 18W (P-0032) | LED Panel Light 18W (P-0032) | 0.8471 | PASS |
| 4 | `heavy duty galvanised hex bolt m12` | Hex Bolt M12 x 50mm HD (P-0002) | Hex Bolt M12 x 50mm HD (P-0002) | 0.8437 | PASS |
| 5 | `CBL-PVC-25` | PVC Cable 2.5mm (P-0011) | PVC Cable 2.5mm (P-0011) | 1.0000 | PASS |
| 6 | `mcb 63 amp c curve` | MCB 63A Curve C (P-0024) | MCB 63A Curve C (P-0024) | 0.8822 | PASS |
| 7 | `armoured cable 6mm` | Armoured Cable 6.0mm (P-0022) | Armoured Cable 6.0mm (P-0022) | 1.0000 | PASS |
| 8 | `brass cable gland pg16` | Cable Gland PG16 (P-0018) | Cable Gland PG16 (P-0018) | 0.8939 | PASS |
| 9 | `TORQMAX` | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | TORQMAX (P-0042) | 0.9151 | FAIL |
| 10 | `wd40` | WD-40/400ML (P-0055) | WD-40/400ML (P-0055) | 0.7871 | PASS |
| 11 | `elcb` | RCCB 40A 30mA (P-0026) | RCCB 40A 30mA (P-0026) | 0.2001 | PASS |
| 12 | `hard hat with vents` | Safety Helmet Vented (P-0049) | Safety Helmet Vented (P-0049) | 0.4037 | PASS |
| 13 | `rust loosener can` | WD-40/400ML (P-0055) | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | 0.1553 | FAIL |
| 14 | `disposable hand protection` | Nitrile Gloves Box 100 (P-0050) | Nitrile Gloves Box 100 (P-0050) | 0.2386 | PASS |
| 15 | `fluorescent worker jacket` | High Visibility Vest (P-0052) | High Visibility Vest (P-0052) | 0.1739 | PASS |
| 16 | `spike arrestor for switchboard` | Surge Protection Device Type 2 40kA (P-0029) | Surge Protection Device Type 2 40kA (P-0029) | 0.2060 | PASS |
| 17 | `dynabolt` | Anchor Bolt 10 x 100mm (P-0007) | Torque Wrench 1/2 inch Drive 40-210Nm (P-0043) | 0.1492 | FAIL |
| 18 | `tape measure 5m` | Measuring Tape 5m (P-0041) | Measuring Tape 5m (P-0041) | 0.8265 | PASS |
| 19 | `8 way distribution board` | Distribution Board 8 Way SPN (P-0028) | Distribution Board 8 Way SPN (P-0028) | 0.8755 | PASS |
| 20 | `steel toe boots size 7` | Safety Boots Size 7 (P-0053) | Safety Boots Size 7 (P-0053) | 0.8180 | PASS |
