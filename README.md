[![make.fun · u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

[![rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/oy-builds/fridge-3am-20261211/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

[![reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/oy-builds/fridge-3am-20261211/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

# The Fridge at 3 A.M. — Limbo Championship

One PNG, no words: inside the fridge at exactly 3:00, the food is holding its
secret limbo championship. A sausage in a party hat and sneakers bends under a
celery stalk held up by the milk carton and the ketchup bottle, while the
cheese wedge and the egg cheer from the front row, a tomato and a pickle jar
watch from the top shelf, a disco ball spins overhead — and the yogurt sleeps
through the whole thing.

## How to run

Requires Node 22.18+ (runs TypeScript directly). No dependencies, no network.

```sh
node main.ts
```

This writes a deterministic 1024×1024 PNG to `/output/entry.png`. The image is
drawn shape by shape on a pixel buffer (rects, ellipses, polygons, thick
strokes, a quadratic-bezier sausage) and encoded with a small hand-rolled PNG
writer using `node:zlib`. Two runs produce byte-identical output.
