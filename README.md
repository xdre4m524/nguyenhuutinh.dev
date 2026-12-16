# Nguyen Huu Tinh — 墨齋 Ink Study

Personal ink-wash (*thủy mặc*) portfolio of **Nguyen Huu Tinh (`xDre4m524`)**, live at [nguyenhuutinh.dev](https://nguyenhuutinh.dev).

## Highlights

- **Four Living Ink-Wash Chapters** — Dedicated nocturnal sumi-e backdrops (`Profile`, `Journey`, `Skills`, `Projects`) with continuous camera drift, drifting valley clouds, swaying bamboo silhouettes, and a moonlit sea horizon.
- **Interactive WebGL & Canvas Layers** — Three.js volumetric ink-cloud scene transitions, reactive ink-water shader with pointer ripples, fluid smoke cursor trail, floating embers, an interactive dragon canvas, and a bespoke Enso brush view cursor.
- **Zero-Byte Procedural Soundscape** — Web Audio API engine synthesizing a calm *Tu Tiên* pentatonic arrangement with Karplus-Strong silk strings, breathy bamboo Xiao, seamless nocturnal wind/lake beds, and tactile scroll/droplet interactions (no audio packs downloaded).
- **Responsive Desktop & Mobile** — Full-viewport scroll/keyboard chapter navigation on desktop; dedicated Bottom Ink Dock, tap-to-unfold Journey accordion, and mobile bottom-sheet modal with GPU-friendly fallbacks on mobile.
- **Live Social Links Editor (`/editor`)** — Protected behind Cloudflare Access (RS256 JWKS verification) and backed by Cloudflare KV (`SOCIALS_KV`), updating live social links without rebuilding.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Vinext + Vite 8 + React 19 + TypeScript |
| Styling | Tailwind CSS 4 + Custom CSS Motion |
| Graphics & Motion | Three.js + GSAP + HTML5 Canvas |
| Audio | Web Audio API (Procedural Karplus-Strong & Waveguide Synthesis) |
| Hosting & Edge | Cloudflare Workers + Workers KV + Cloudflare Access |
| Linting & Formatting | Oxlint + Oxfmt |

## Project Structure

```text
app/
  api/socials/            # Public read-only socials endpoint (KV + static seed fallback)
  editor/                 # Protected /editor UI and authenticated PUT/GET API
  fonts/                  # Custom ink-calligraphy display font
  globals.css             # Ink-wash design tokens, scene choreography, responsive layouts
  layout.tsx              # Metadata, OpenGraph, font wiring
components/portfolio/     # 4 chapters, WebGL/Canvas layers, cursor, procedural audio UI
hooks/                    # Adaptive performance quality & live socials hook
lib/
  cloudflare-access.ts    # Cloudflare Access JWT (RS256 JWKS) verification & KV reader
  default-socials.json    # Bundled fallback socials seed
  ink-soundscape.ts       # Procedural Guqin/Xiao/wind/water soundscape engine
  site-config.ts          # Profile, journey, skills, and projects content
  socials-schema.ts       # Input validation & URL sanitization for social links
public/
  assets/                 # Pre-compressed WebP chapter backdrops, artworks & dragon
  _headers                # Edge cache & noindex headers for /editor and /api/socials
```

## Local Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

```bash
npm run dev      # Start local Vinext / Vite dev server
npm run lint     # Run Oxlint across all source files
npm run format   # Format codebase with Oxfmt
npm run build    # Build client, SSR, and Cloudflare Worker bundles
npm run start    # Preview production Worker locally with Wrangler
```

## Deployment (Cloudflare Workers)

The app builds for Cloudflare Workers via `@cloudflare/vite-plugin` and `vinext`:

1. Create a Workers KV namespace bound as `SOCIALS_KV`.
2. Protect `/editor` and `/editor/*` with a **Cloudflare Access** self-hosted application (`HttpOnly`, `SameSite=Lax`, Binding Cookie enabled).
3. Configure Worker environment variables:
   - `CF_ACCESS_TEAM_DOMAIN` — your Cloudflare Access team domain (e.g. `<team>.cloudflareaccess.com`)
   - `CF_ACCESS_AUD` — the Application Audience (AUD) tag of your Access policy
4. Security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `/editor` `noindex`) are configured in `next.config.ts` and `public/_headers`.
