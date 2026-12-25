# Hasifa – Magical Birthday Experience (Cross-Platform PWA)

One unified React + TypeScript + Vite + Three.js codebase designed to run smoothly on **Windows 10/11 (Chrome & Edge)** and **Android smartphones/tablets (Chrome, Edge & Installed PWA)** in both portrait and landscape orientations.

## Experience Flow

1. **Scene 1 — Magical Golden Envelope:** Crisp 3D luxury envelope with metallic gold edges, diagonal fold creases, embossed crimson wax seal with a sculpted gold heart, and subtle golden ASCII accents.
2. **Scene 2 — Birthday Letter:** Hinged 3D flap opens smoothly, revealing the exact birthday message with a character-by-character animation and high readability.
3. **Scene 3 — 3D Birthday Cake Table:** Dark gold-veined marble table, pedestal stand, flickering candles, ganache drips, berries, piped pearls, and a gleaming 3D cake knife.
4. **Scene 4 — Real Interactive Cake Cutting:** Unified **Pointer Events** system for mouse dragging (Windows) and finger dragging (Android) with `touch-action: none` to prevent accidental page scrolling, live crumb sparks, glowing cut-line ribbons, and real mating slice separation revealing layered sponge/cream/berry interiors.
5. **Scene 5 — Synchronized ASCII Fireworks:** Multi-wave fireworks (rising letter trails, peony rings with trailing glyph copies, cascading golden willows, crackle stars) synchronized with procedural Web Audio SFX.
6. **Scene 6 — Frameless Multilingual Typographic Portrait:** Full-screen, borderless portrait constructed **exclusively** from verified multilingual transliterations of Hasifa's name (`HASIFA`, `হাসিফা`, `हसीफा`, `حسيفة`, `حسیفہ`, `ハシファ`, `하시파`, `哈西法`, `ХАСИФА`, `ΧΑΣΙΦΑ`) with organic hair dissolution directly into midnight darkness.

---

## Controls & Accessibility

- **Windows Desktop / Laptop**
  - Mouse click & drag across the cake to slice.
  - Keyboard shortcuts: `Enter` / `Space` (advance scene), `M` (music on/off), `F` (fullscreen toggle), `R` (replay after portrait reveal).
- **Android Smartphones / Tablets**
  - Touch-friendly controls (`≥40–46px` hit targets) with safe-area notch padding.
  - Finger drag directly across the cake to slice (page scrolling locked).
  - Full dynamic viewport height (`100dvh`) and live aspect-ratio camera framing for portrait & landscape.

---

## Adaptive Rendering Tiers

Automatically detected via CPU cores, device memory, screen size, touch support, and WebGL GPU probe (and switchable manually on the intro screen):

| Tier | Target Device | DPR | Bloom & Shadows | Portrait Canvas |
| :--- | :--- | :--- | :--- | :--- |
| **High** | Windows desktop / laptop | `1–2` | Enabled | `2160px` |
| **Balanced** | Modern Android phones & tablets | `1–1.65` | Enabled | `1680px` |
| **Performance** | Lower-end Android / older GPUs | `1–1.25` | Optimized off | `1280px` |

---

## Local Development

```powershell
# Install dependencies
npm.cmd install

# Start development server (accessible on PC and same-Wi-Fi Android devices)
npm.cmd run dev

# Type-check and create production build
npm.cmd run build

# Preview production build (includes Service Worker & PWA install prompt)
npm.cmd run preview
```

*(On Windows PowerShell where `npm.ps1` may be blocked by execution policy, use `npm.cmd`.)*

---

## Installing as a PWA

> Note: Service Workers and PWA installation work over `https://` in production or `http://localhost` locally.

- **Android (Chrome / Edge):**
  1. Open the deployed HTTPS URL.
  2. Tap **Install** (top-right bar) or open browser menu **⋮ → Install app / Add to Home screen**.
  3. Launch **Hasifa Birthday** from your home screen in standalone fullscreen mode.
- **Windows 10/11 (Chrome / Edge):**
  1. Open the deployed HTTPS URL (or `http://localhost` preview).
  2. Click **Install** in the top-right bar or the browser address bar install icon.
  3. Launches in its own standalone desktop window.

---

## Offline Support

The Service Worker (`public/sw.js`) caches:
- App shell (`/`, `/index.html`, `/manifest.json`)
- Portrait asset (`/hasifa.jpg`) and all PWA icons (`/icons/*.png`)
- Built JS/CSS bundles and Google Fonts (`Noto Sans Bengali`, `Devanagari`, `Arabic`, `JP`, `KR`, `SC`, `Cinzel`, `Cormorant Garamond`, `JetBrains Mono`) so multilingual typography works offline after first load.

---

## Deployment

### Netlify
- Connect the GitHub repository: `https://github.com/mondalarpan0922-pixel/birthday`
- Build command: `npm run build`
- Publish directory: `dist`

### Vercel
- Import the GitHub repository
- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`

---

## Cross-Platform Verification Checklist

- [ ] Envelope opens cleanly with wax seal fade and flap hinge animation.
- [ ] Birthday letter text renders crisply with zero overlap and readable contrast.
- [ ] 3D cake renders with candles, berries, drips, stand, and knife.
- [ ] Mouse drag (Windows) and finger drag (Android) slice the cake smoothly without page scroll.
- [ ] Slice separates cleanly showing interior layers and launches fireworks simultaneously.
- [ ] Full-screen frameless multilingual portrait loads all 10 scripts with zero tofu boxes.
- [ ] Music toggle starts only after user interaction; fullscreen toggle works cleanly.
- [ ] App installs as standalone PWA and loads cached assets offline.
- [ ] Replay Experience resets cleanly without leaking GPU memory.
- [ ] Portrait and landscape rotations keep all UI and 3D scenes properly framed.
