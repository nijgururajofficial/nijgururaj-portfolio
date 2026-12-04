# Nijgururaj Ashtagi · Portfolio

**An Atlas of Systems.** The home page is a parchment map on a walnut table, viewed through a camera that scrolling flies across it. Each chapter lands on one place on the map. Brass tiles flip open there, and the machine for that system assembles out of the hatch:

- **II · MindHub:** a FastAPI keep, four provider towers streaming into an AI gateway, a search vault and an auth gate. People stand around it as game pieces, and glowing threads arc between them as they find each other.
- **III · S3CURA:** camera towers that turn to follow people walking the isle, each person held in a tracker's frame, around a relay with a turning queue, a sync dome and a playback mast.
- **IV · The Foundry:** a RAG archive beside a signal mill and a fine-tuning press.
- **V · The Observatory:** a dome, an orrery whose star dims on transit, and a black hole.

**Motion.** Each chapter is one continuous camera swoop that floats in and comes to rest, then holds still while the card is read. When scrolling stops near a chapter, the page glides the last stretch onto its resting shot; any scroll, key or touch cancels the glide. Cards rise in line by line, titles word by word from behind a mask, and leave upward. All of it is tied to scroll, so it plays backwards too. Chapter links glide to neighbouring chapters and fade through night to distant ones, and a curtain naming the destination drops between the atlas and the case pages. With reduced motion turned on, all of this gives way to instant cuts. The helpers are in [src/ui/motion.ts](src/ui/motion.ts).

Each chapter opens with a question while the camera is still flying, and the machine is the answer. Cards alternate sides chapter by chapter, and the camera swings each machine into the open side. Hovering over a machine outlines it; clicking it (tapping twice on a phone) opens its case study. The last chapter offers a letter on a parchment scroll that is emailed to me.

**The score** is the recorded track `public/audio/seven-ticks-before-dawn.mp3`, played by [src/ui/track.ts](src/ui/track.ts). Two audio players take turns and crossfade for three seconds at the loop point, so the ending runs back into the beginning without a gap. The score stays off until a visitor presses **Sound** in the top bar or the invitation on the prologue, and nothing downloads before that. It fades in and out, quiets while a letter is being written, and pauses when the tab is hidden. To change the music, replace that file, keeping the name or updating `TRACK` in [src/ui/sound.ts](src/ui/sound.ts). If the file can't load, the Sound button falls back to the score generated in the browser by [src/ui/score.ts](src/ui/score.ts). Make sure the music service's licence allows using the track on a public website.

Everything on the map is drawn in code at load time: the relief, the cartography, the machines and the lettering. There are no model or image downloads. The animation depends only on scroll position, so it runs backwards when you scroll up. The map ends in an end-credits roll with experience, education, stack and contact.

Every word is plain HTML. Without WebGL, or with `?view=read`, the same page lays out as a simple readable document. Each project also has a case-study page under `/work` with an animated system diagram.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Before you deploy

1. **Add your résumé** as `public/resume.pdf`. The build warns until it exists.
2. **Set your domain** in `SITE_URL` in [vite.config.ts](vite.config.ts). Canonical links, Open Graph tags and `sitemap.xml` use it.
3. **Connect the letterbox.** The "Unroll a letter" form sends through EmailJS, reusing the three settings the previous site used. In Vercel, under Project Settings → Environment Variables, check that these exist for Production:
   - `REACT_APP_EMAILJS_SERVICE_ID`
   - `REACT_APP_EMAILJS_TEMPLATE_ID`
   - `REACT_APP_EMAILJS_PUBLIC_KEY`

   The template receives `from_name`, `from_email`, `subject` and `message`, the same fields as before. Without these settings the letter opens the visitor's email app instead, so no letter is lost. To try sending locally, put the same three lines in a `.env.local` file; git ignores it.
4. **Refresh the share image** after you change the map or the prologue. Start `npm run dev`, then run:

   ```bash
   npm run og
   ```

## Build and host

```bash
npm run build
```

`dist/` is a static site with `index.html`, `work/*.html`, `sitemap.xml` and `robots.txt`. Any static host works:

- **Vercel or Netlify:** build command `npm run build`, output directory `dist`.
- **GitHub Pages:** publish `dist/`. Under a `/<repo>/` subpath, set `base: '/<repo>/'` in `vite.config.ts`.

The words load first, with about 3 KB of JavaScript (gzipped). The 3D chunk (Three.js and postprocessing, about 237 KB gzipped) loads after them.

## Checks

These scripts need the dev server running. Install the browser once:

```bash
npx playwright install chromium --only-shell
```

```bash
npm run shots
```

This captures stills of the atlas at chosen moments into `artifacts/atlas/`. For example, `VIEWS=desktop,mobile AT=mindhub:0.7,s3cura:0.3 npm run shots`.

```bash
npm run screens
```

This captures case pages on desktop and phone, for example `PAGES=/work/tess.html npm run screens`.

```bash
npm run check:a11y
```

This runs axe-core over the atlas, the read view, reduced motion, and the MindHub, TESS and Kerr pages.

```bash
npm run typecheck
```

## Where things live

| Path | Purpose |
|---|---|
| `index.html` | The six chapters, their title cards and the credits, all as static HTML |
| `src/main.ts` | Damped scroll, title cards, the chapter rail, and lazy start of the atlas |
| `src/atlas/world.ts` | The imagined archipelago: land field, elevation, site plateaus and hatches |
| `src/atlas/cartography.ts` | The printed map: relief shading, sea, contours, names, compass rose, cartouche |
| `src/atlas/kit.ts` | Hex tiles, meshing gear trains, lathe parts, pipes, embers, light beams, a scrubbable timeline |
| `src/atlas/sites/*.ts` | One machine per chapter, each with `assemble(t)` and `update(time)` |
| `src/atlas/scenes.ts` | Camera poses per chapter |
| `src/atlas/Atlas.ts` | Renderer, lighting, post-processing, scroll-to-camera mapping and map labels |
| `content/case/*.html` | Case-study bodies, included into `work/*.html` at build time |
| `src/diagrams/` | The SVG diagram engine used on case pages |
| `archive/` | Earlier versions: the Working Desk, the systems map and the editorial page |

## Content notes

- **Ethics principles:** the four principles in the credits are draft copy. Rewrite them in your own words.
- **S3CURA playback:** the map and the case-study diagram show playback (WebRTC/HLS) served from the cloud relay. Confirm that matches the real system.
- **Illustrative visuals:** the black hole and the dimming star on the map, the browser black hole on the Kerr page, and the TESS data are illustrations. Each one says so on the page.
- **Left out on purpose:** the phone number and the MindHub usage figures.
