# One Image: The Fridge at 3 A.M.

![make.fun](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d.svg)
![rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/lulutjati/fridge-at-3am-one-image/rank.svg)
![reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/lulutjati/fridge-at-3am-one-image/reward.svg)

Entry for the make.fun bounty [One Image: The Fridge at 3 A.M.](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d).

## The joke

You open the fridge at 3 a.m. and catch the food mid-poker-game. A pizza
slice, the milk carton (dealing), a cheese wedge, an egg in a green
gambler's visor and a carrot all freeze around the green felt table —
cards in hand, chip stacks up, pretzels in the middle — and stare
straight at you, sweating. The jars on the top shelf are still asleep,
and the little clock says exactly 3:00. No text: the food tells it.

## How it works

`main.ts` is a dependency-free Node 22 program. It draws the scene with
its own tiny rasteriser (rectangles, ellipses, polygons, thick lines) at
2x supersampling, box-downscales to 1024x1024 for smooth edges, and
encodes the PNG by hand (CRC32 chunks + zlib deflate from `node:zlib`).
No external assets, no network, fully deterministic.

## Run

```sh
node main.ts
```

Writes `/output/entry.png` (1024x1024 PNG, well under the 1 MiB gate).
Set `OUTPUT_PNG=/some/path.png` to write elsewhere; if `/output` is not
writable it falls back to `out/entry.png`.

## License

MIT — see [LICENSE](LICENSE).
