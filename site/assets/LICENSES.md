# 3D candy assets: sources and licenses

Every file in this folder is under **CC0 1.0 (public domain)**, so it is free for any use,
including commercial use, with no attribution required. Credits are listed here anyway.

| file | source | author | license |
|---|---|---|---|
| `hdri/spiaggia_di_mondello_1k.hdr` | [Poly Haven: Spiaggia di Mondello](https://polyhaven.com/a/spiaggia_di_mondello) | Andreas Mischok | CC0 ([polyhaven.com/license](https://polyhaven.com/license)) |
| `hdri/umhlanga_sunrise_1k.hdr` | [Poly Haven: Umhlanga Sunrise](https://polyhaven.com/a/umhlanga_sunrise) | Greg Zaal | CC0 |
| `tex/paper_color.webp`, `paper_normal.webp`, `paper_rough.webp` | [ambientCG: Paper 001](https://ambientcg.com/a/Paper001) | ambientCG (Lennart Demes) | CC0 ([ambientcg.com/license](https://docs.ambientcg.com/license/)) |
| `tex/sugar_normal.webp`, `sugar_rough.webp`, `sugar_height.webp` | [ambientCG: Candy 003](https://ambientcg.com/a/Candy003) (sugar coating maps only) | ambientCG | CC0 |
| `tex/smudge_streaks.webp` | [ambientCG: Surface Imperfections 003](https://ambientcg.com/a/SurfaceImperfections003) | ambientCG | CC0 |
| `tex/smudge_spots.webp`, `smudge_spots_normal.webp` | [ambientCG: Surface Imperfections 001](https://ambientcg.com/a/SurfaceImperfections001) | ambientCG | CC0 |

## Processing

- The HDRIs are the original 1K (1024×512) Radiance `.hdr` files. Load them with `hdr-loader.js`
  (`GloHDR.load`), which also estimates the sun direction.
- The textures were downscaled from the 1K JPG sets to WebP: paper at 512px, everything else at
  1024px.

## How they load

Assets load over http(s). Opened straight from disk (`file://`), browsers block them in WebGL,
so the 3D library falls back to its procedural environment and textures.


## The client's campaign photographs

Sent by the client on 2026-12-19 as phone screenshots (kept in `_qa/client-2026-12-19/`, not published). They are the brand's own pictures, so no licence is needed; the screenshots are small, so full-size originals should replace them before launch.

| File | Picture | Used |
|---|---|---|
| `site/assets/club/robe.webp` | A model in a pink satin robe holding the pop | No longer on the page (the closing band until 2026-12-29) |
| `site/assets/day/midday.webp` | Two models with the newspaper | No longer on the page (the 13:00 postcard until 2026-12-29) |

`site/assets/club/beach.webp`, the woman with the pink pool float on the larger postcard behind the club's own, is the site's earlier picture `images/model_pink.webp`, here since its first version (May 2026).

## The pack (site/assets/pack)

`collagen-pouch.webp`, beside the menu card until 2026-12-30 (the same pouch now stands on the towel, `site/assets/pieces/towel-*`), is the pink pouch of ten: a computer picture made for this site on 2026-12-29 after the client's own artwork for its front, with the net weight of the new recipe.

`collagen-boost.webp` is the client's own picture of the single wrapper beside an unwrapped pop (sent on 2026-12-19). No longer on the page: it shows the earlier recipe.

## The one-off pieces (site/assets/pieces)

Made for this site between 2026-12-26 and 30; nothing in them comes from anyone else, so no licence or credit is needed. The sunglasses (`shades-*`; the water and the sky in their lenses are our own renders), the little tooth in its swim ring (`tooth*`; the sky in its sunglasses is our own render too), the water in the three ingredient cards (`cards-water*`, our own render as well), the beach behind the three cabanas (`shore-*`: the sand, the lagoon and the clouds, all our own renders), the parasol over its towel with the pink pouch (`towel-*`), the deck chair (`chair-*`) and the packed beach bag with its swim ring (`bag-*`) are renders of our own 3D scenes: simulated canvas, beech wood, rope, daylight, the packs' heart stitched on. The `.mp4` files are the same scenes in a light breeze (`parasol-*.mp4` belongs to `towel-*`). Files ending in `-green` and `-mango` are the same pictures in the colours of the other two pops; the pouch in them is always the real pink one. Each has its own cut for the phone. Where they stand: `site/pieces.css`.

No longer on the page: the sun hat (`hat-*`), the cabana curtain (`curtain-*`), the drawn pool behind it (`pool-*`) and the parasol on its own (`parasol-*.webp`).

## The beach and the recordings (site/assets/beach, site/assets/film)

Also made for this site, in December 2026: the crab, the shells and the pebbles at the pool's far end are renders of our own 3D scenes, and the films and stills in `film/` are recordings of the page's own pool and lollipops, for computers without a graphics card. No licence or credit is needed.

## Photographs on the day postcards (site/assets/day)

The postcards came off the page on 2026-12-29; the pictures are still in the folder.

The 08:00, 19:00 and 22:00 pictures were found through Openverse (api.openverse.org), filtered to CC0 and public-domain-mark works, on 2026-11-21. CC0 needs no credit; the sources are listed so the choice can be checked. Each page was read on 2026-11-21 and states "free for both personal and commercial use. CC0 license. No attribution required." If a picture is kept, a larger original can be downloaded from its page.

| File | Picture | Source | Licence | Page | What was done |
|---|---|---|---|---|---|
| `site/assets/day/morning.webp` | Woman Paddleboard, by YesManPro | StockSnap | CC0 1.0 (public domain dedication) | https://stocksnap.io/photo/woman-paddleboard-LD6NNOJJKT | 960 px wide preview from the StockSnap CDN, cropped and re-encoded as WebP |
| `site/assets/day/midday.webp` | Two models with the "New: Model Pops lollipops" newspaper | The client (their campaign picture, sent 2026-12-19) | The client's own picture | (none: sent in chat) | Cropped from a phone screenshot and re-encoded as WebP; a full-size original is wanted |
| `site/assets/day/golden.webp` | Tropical Beach, by Joe deSousa | StockSnap | CC0 1.0 (public domain dedication) | https://stocksnap.io/photo/tropical-beach-807SY1FTFT | 960 px wide preview from the StockSnap CDN, cropped and re-encoded as WebP |
| `site/assets/day/night.webp` | Moon Ocean, by JJ Skys the Limit | StockSnap | CC0 1.0 (public domain dedication) | https://stocksnap.io/photo/moon-ocean-JLUHRYXJE1 | 960 px wide preview from the StockSnap CDN, cropped and re-encoded as WebP |
