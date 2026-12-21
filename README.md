# mash

A touch-friendly 2D falling-sand physics & element alchemy sandbox. Draw with your finger or mouse, mix 20+ elements, and discover chemical reactions.

**Live:** https://petelarper.github.io/Mash/

## Features

- **Fast cellular-automata engine** — typed-array grid (`Uint8Array` cells, `Float32Array` temperature, `Uint32Array` pixel buffer blitted via `ImageData`), deterministic seeded PRNG, 60 FPS on phones.
- **Elements**
  - Solids: Sand, Stone, Wood, Glass, Ice, Gunpowder, Seed/Plant, C4, Uranium
  - Liquids: Water, Oil, Lava, Acid, Liquid Nitrogen
  - Gases: Fire, Smoke, Steam, Methane, Plasma
  - Chaos tools: Faucet, Torch, Black Hole, Wall, Eraser
- **Physics** — gravity (down / up / zero-G), wind, liquid dispersion, density sinking/floating, heat transfer, state changes, pressure explosions.
- **Alchemy** — reactions such as Lava + Water → Stone + Steam, Fire + Sand → Glass, Water + Seed → branching plants, Acid dissolving Stone/Wood, Uranium radiation igniting Methane, Liquid Nitrogen freezing Water. A discovery tracker toasts every reaction you trigger for the first time.
- **Studio UI** — full-viewport canvas with gap-free brush interpolation, categorized element dock with reaction hints, brush size, pause / play / step, gravity toggle, wind slider, clear.
- **Scenes** — Volcano Island, Acid Lab, Underground Bunker, Zero-G Plasma.
- **Sharing** — one-click PNG screenshot and 4 compressed local-storage save slots.

Desktop shortcuts: `Space` play/pause, `.` step, `[` / `]` brush size, `C` clear.

## Development

```bash
npm install
npm run dev        # http://localhost:5173/mash/
npm test           # Vitest physics tests
npm run build      # type-check + production build to dist/
npm run test:e2e   # headless Chromium check (mobile + desktop): FPS + zero console errors; run after build
```

## Deployment

`.github/workflows/deploy.yml` runs the tests, builds, and deploys `dist/` to GitHub Pages on every push to `main`.
One-time setup: in the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.

The Vite `base` defaults to `/mash/`; the workflow sets `VITE_BASE` to `/<repository name>/` so asset paths match the Pages URL exactly (Pages paths are case-sensitive).
