# Held-out eval report — heldout

Generated: 20261206T103840Z

Queries: `eval/heldout_queries.json`

This is a **frozen held-out set**: it is not used for tuning weights, aliases, or thresholds.

## Summary

| Run | Top-1 | Top-3 | Top-5 | MRR |
|---|---:|---:|---:|---:|
| service_keyword | 12/16 | 13/16 | 13/16 | 0.8090 |
| v3_current | 15/16 | 15/16 | 16/16 | 0.9500 |

`service_keyword` is the supplied CatalogService keyword ranking.
`v3_current` is the submitted hybrid search with aliases and the 0.25 both-strategy floor.

## v3 current run

| # | Query | Expected | Rank | Top-1 | Score | Result |
|---:|---|---|---:|---|---:|---|
| 1 | `washer for 12mm bolt` | Flat Washer M12 (P-0005) | 1 | Flat Washer M12 (P-0005) | 0.4179 | PASS |
| 2 | `cap head screw m8` | Socket Screw M8 x 25mm (P-0006) | 1 | Socket Screw M8 x 25mm (P-0006) | 0.7605 | PASS |
| 3 | `ethernet cable drum` | Cat6 Network Cable 305m Box (P-0015) | 1 | Cat6 Network Cable 305m Box (P-0015) | 0.3410 | PASS |
| 4 | `wall duct 25x16` | Cable Trunking 25 x 16mm (P-0020) | 1 | Cable Trunking 25 x 16mm (P-0020) | 0.2834 | PASS |
| 5 | `wire terminal 2.5` | Cable Lug 2.5mm (P-0021) | 1 | Cable Lug 2.5mm (P-0021) | 0.6199 | PASS |
| 6 | `cartridge fuse 100a` | HRC Fuse 100A (P-0027) | 1 | HRC Fuse 100A (P-0027) | 0.8789 | PASS |
| 7 | `56in ceiling fan` | Ceiling Fan 56 inch (P-0034) | 1 | Ceiling Fan 56 inch (P-0034) | 0.8162 | PASS |
| 8 | `24h time switch` | Digital Timer 24 Hour (P-0036) | 1 | Digital Timer 24 Hour (P-0036) | 0.6643 | PASS |
| 9 | `8 inch combination pliers` | Combination Pliers 200mm (P-0039) | 1 | Combination Pliers 200mm (P-0039) | 0.6960 | PASS |
| 10 | `two pack epoxy` | Two Part Epoxy Adhesive (P-0056) | 1 | Two Part Epoxy Adhesive (P-0056) | 0.6931 | PASS |
| 11 | `25 mm conduit bend` | PVC Elbow 25mm (P-0059) | 5 | Cable Lug 2.5mm (P-0021) | 0.5167 | MISS |
| 12 | `garden tap half inch` | Bib Tap 1/2 inch (P-0060) | 1 | Bib Tap 1/2 inch (P-0060) | 0.6522 | PASS |
| 13 | `outdoor ip65 junction box` | Weatherproof Enclosure IP65 (0090013) | 1 | Weatherproof Enclosure IP65 (0090013) | 0.4497 | PASS |
| 14 | `anti fog safety eyewear` | Safety Goggles Clear (P-0051) | 1 | Safety Goggles Clear (P-0051) | 0.6613 | PASS |
| 15 | `wireless door chime` | Wireless Door Bell (P-0035) | 1 | Wireless Door Bell (P-0035) | 0.8886 | PASS |
| 16 | `earth bar 100 amp` | Copper Busbar 100A (0090012) | 1 | Copper Busbar 100A (0090012) | 0.4517 | PASS |

## Service keyword baseline

| # | Query | Expected | Rank | Top-1 | Score | Result |
|---:|---|---|---:|---|---:|---|
| 1 | `washer for 12mm bolt` | Flat Washer M12 (P-0005) | 6 | Hex Bolt M12 x 50mm HD (P-0002) | — | MISS |
| 2 | `cap head screw m8` | Socket Screw M8 x 25mm (P-0006) | 1 | Socket Screw M8 x 25mm (P-0006) | — | PASS |
| 3 | `ethernet cable drum` | Cat6 Network Cable 305m Box (P-0015) | 6 | PVC Cable 1.5mm (P-0010) | — | MISS |
| 4 | `wall duct 25x16` | Cable Trunking 25 x 16mm (P-0020) | 1 | Cable Trunking 25 x 16mm (P-0020) | — | PASS |
| 5 | `wire terminal 2.5` | Cable Lug 2.5mm (P-0021) | 1 | Cable Lug 2.5mm (P-0021) | — | PASS |
| 6 | `cartridge fuse 100a` | HRC Fuse 100A (P-0027) | 1 | HRC Fuse 100A (P-0027) | — | PASS |
| 7 | `56in ceiling fan` | Ceiling Fan 56 inch (P-0034) | 1 | Ceiling Fan 56 inch (P-0034) | — | PASS |
| 8 | `24h time switch` | Digital Timer 24 Hour (P-0036) | 1 | Digital Timer 24 Hour (P-0036) | — | PASS |
| 9 | `8 inch combination pliers` | Combination Pliers 200mm (P-0039) | 2 | Spanner Set 8-24mm (P-0038) | — | MISS |
| 10 | `two pack epoxy` | Two Part Epoxy Adhesive (P-0056) | 1 | Two Part Epoxy Adhesive (P-0056) | — | PASS |
| 11 | `25 mm conduit bend` | PVC Elbow 25mm (P-0059) | 9 | PVC Cable 2.5mm (P-0011) | — | MISS |
| 12 | `garden tap half inch` | Bib Tap 1/2 inch (P-0060) | 1 | Bib Tap 1/2 inch (P-0060) | — | PASS |
| 13 | `outdoor ip65 junction box` | Weatherproof Enclosure IP65 (0090013) | 1 | Weatherproof Enclosure IP65 (0090013) | — | PASS |
| 14 | `anti fog safety eyewear` | Safety Goggles Clear (P-0051) | 1 | Safety Goggles Clear (P-0051) | — | PASS |
| 15 | `wireless door chime` | Wireless Door Bell (P-0035) | 1 | Wireless Door Bell (P-0035) | — | PASS |
| 16 | `earth bar 100 amp` | Copper Busbar 100A (0090012) | 1 | Copper Busbar 100A (0090012) | — | PASS |
