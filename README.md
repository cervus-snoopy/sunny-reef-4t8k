# Sunspill Lagoon

[![make.fun competition](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/competitions/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/cervus-snoopy/sunny-reef-4t8k/rank.svg)](https://make.fun/competitions/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/cervus-snoopy/sunny-reef-4t8k/reward.svg)](https://make.fun/competitions/best-fishing-game-20261213-1200)

A bright midday fishing game. No lanterns, no dusk — Sunspill Lagoon is a
tropical lagoon at noon: turquoise cross-section water, slanted sun rays,
candy-coloured coral, a white wooden dock with a red-and-white umbrella,
and fish shadows you can actually read before you cast.

## How to play

The lagoon has **three depth layers**, and each one holds its own fish:

1. **Sunlit Shallows** — sprats, gobies, damsels, and a rare Golden Koi.
2. **Coral Shelf** — parrotfish, snappers, a reef shark pup, a Rainbow Runner.
3. **Blue Deep** — lantern cod, a violet eel, tuna, a Crystal Squid, and the
   legendary Sunspill Marlin.

- Pick a layer with **1 / 2 / 3** (or click the water band) and a bait with
  **Q / W / E**. Bread tempts the shallows, Pink Shrimp works the coral,
  Glow Squid calls the deep up — and rare fish notice better bait.
- **Hold SPACE** (or the mouse) to charge your cast and watch the dotted
  arc; release to throw. Wind pushes the cast sideways, so check the
  weather in the top bar.
- A shadow from your layer circles the bait. Nibbles tease you first —
  when the red **!** pops, press **SPACE** or click instantly to hook it.
- **Fight:** hold to reel, release to ease off. Keep the tension needle in
  the green zone to reel fast and drain the fish's stamina. Surges are
  telegraphed — ease off or the line snaps. Big fish leap clear of the
  water when they get close to the dock.
- Every catch is counted: species, weight in kg, size grade, combo
  multiplier, and coins earned. New species are stamped **NEW!** in your
  18-species journal (**J**).
- Spend coins at the **dock shop** (**B**): better rods widen the green
  zone and reel faster, better line holds more tension, and the bait
  bucket always needs refilling. The shop also shows today's catch log —
  exactly what the day has been worth so far.
- Each cast costs twelve minutes of daylight. Beat the day's coin quota
  before the 18:00 sunset for stars (quota, 1.3×, 1.8×); tomorrow's quota
  is bigger. Consecutive catches build a combo worth up to +96% coins.
- **M** mutes the synthesized waves, splashes, and catch fanfares.

## What's inside

- 18 original species across 3 layers, each painted by one parameterized
  Canvas fish painter (body/belly/fin colours + stripe, bands, spots,
  patch, eel, squid, and marlin shapes).
- Full loop: layer/bait choice → charged cast with wind drift → circling
  shadow → nibbles → bite timing → tension fight with surges, stamina,
  distance, and leaps → counted catch card → journal → shop → day quota,
  stars, and sunset summary → next day.
- Four weathers (Blazing Sun, Sea Breeze, Passing Cloud, Glitter Squall)
  that change wind drift, bite speed, and rare-fish odds; a sun that arcs
  across the sky as the clock runs 10:00 → 18:00.
- Everything is code: Canvas 2D art, WebAudio-synthesized sound, no
  images, no fonts, no library, and no network requests. The game is
  static files under `game/` and plays offline in desktop Chrome.
- Screenshot staging: `?shot=cover|fight|catch|shop&seed=1` builds a rich
  state through the real engine for the four shots in `screenshots/`.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
node main.ts         # hand the game in: copies game/ + screenshots/ to /output
                     # (MAKEFUN_OUTPUT_DIR stands in for /output locally)
```

Built for the make.fun fishing-game bounty:
https://make.fun/competitions/best-fishing-game-20261213-1200?ref=3bzndvs8
