# Clockwork Map Portfolio — Build Blueprint

> **Revision, 2026-12-04: smoothness pass.**
> - **Camera:** each chapter is a single cubic-Bezier swoop on smootherstep (zero velocity and acceleration at both ends), then a dwell with a sub-degree sway.
> - **Settle-to-shot:** after scrolling stops within 0.42 vh of a chapter's rest point, an eased glide lands on it; user input cancels it.
> - **Reveals:** scrubbed, staggered CSS reveals driven by `--show`, `--k`, `--i` and `--dir`, with words masked in titles and questions, and an intro rise on load.
> - **Navigation:** gliding chapter jumps, a fade-through for far jumps, a themed curtain for page changes, and a "Skip the journey" button.

> **Revision, 2026-12-01 (later): layout and score.**
> - **Layout:** title cards alternate sides (MindHub, the Foundry and Write to me on the left; S3CURA and the Observatory on the right). The camera frames each machine in the space the card leaves.
> - **Score:** an original generated score in a dark medieval idiom: three-four cello ostinato, bowed lament, harp, formant choir, and war drums that respond to camera motion. One mood per chapter. Off by default, with a toggle in the HUD and on the prologue. Requested Game of Thrones themes weren't used; they're copyrighted.

> **Revision, 2026-12-01: feedback pass on the atlas.**
> - **Readability:** brighter secondary inks, heavier type (Cormorant SC 700, italic 600, body 470), larger mono labels, darker scrims behind cards, and backing plates on map labels.
> - **Story:** each chapter opens with a question, shown while the camera flies; the machine and its card are the answer.
> - **Machines as doors:** hovering a machine outlines it (postprocessing OutlineEffect) and shows a label; clicking opens its case study. On touch, the first tap shows the label and the second opens it. Each site declares its `links`.
> - **MindHub:** game-piece people on the promenade; threads arc between them over the keep and both light up when they connect.
> - **S3CURA:** the lighthouses became camera towers that pan and tilt to follow the nearest walker, and each walker is held in a tracker's corner-bracket frame.
> - **Write to me:** a letter on a parchment scroll (a native `<dialog>`) that unrolls, validates, and sends through EmailJS using the previous site's `REACT_APP_EMAILJS_*` settings. If those are missing or the send fails, it falls back to `mailto:`.

> **Revision, 2026-11-30 (later): An Atlas of Systems.**
> The editorial page read as generic, so the home page returns to a scroll-driven map in the spirit of a
> title sequence, without borrowing any existing one.
> - **World:** a procedurally drawn parchment atlas (relief, ink-washed sea, contours, compass rose, cartouche) lies on a walnut table. Each system sits under a brass-collared hatch of hex tiles.
> - **Choreography:** each chapter dollies from a start pose to an end pose, and the camera flies between chapters on a lifted arc. While a chapter holds, the tiles flip to brass and its machine assembles out of the map. Everything is a pure function of scroll position, so it plays back in reverse when you scroll up.
> - **Machines:**
>   - MindHub: a keep, four provider towers, a vault and a gate.
>   - S3CURA: lighthouse cameras around a relay, a sync dome and a playback mast.
>   - The Foundry: an archive, a mill and a press.
>   - The Observatory: a dome, an orrery and a black hole.
> - **Labels:** map labels are projected from 3D and hidden when a part occludes them or a card overlaps them.
> - **Look:** PBR brass and iron, VSM shadows, depth of field, bloom, ACES tone mapping, grain and vignette (`postprocessing`).
> - **Type:** Cormorant SC for titles, EB Garamond for reading, IBM Plex Mono for coordinates.
> - **Page:** six chapters with sticky title cards, a chapter rail and an end-credits roll. Without WebGL, or with `?view=read`, the same HTML lays out as a plain page.
> - **Framing:** the card's real position decides where the camera puts its subject. On portrait screens the card becomes a bottom sheet and the lens widens.
> - **Code:** `src/atlas/` (world, cartography, materials, kit, scenes, sites/*, Atlas) and `src/main.ts`.
> - **Case pages:** restyled to match. The retired editorial files are in `archive/editorial/`.

> **Revision, 2026-11-30: redesign.**
> - **3D map retired:** the 3D map (Three.js, scroll-driven camera, boards) is replaced by an editorial single page. It's archived in `archive/systems-map/`.
> - **WebGL:** used only where it shines. That means a stateless particle light field in the hero and a ray-traced Schwarzschild black hole in Explorations.
> - **Diagrams:** project diagrams are now crisp, animated SVG at readable sizes, numbered to match the card lines.
> - **Type and palette:** Geist and Geist Mono, with Instrument Serif italic accents. The graphite + cobalt palette stays, with orange for data in motion.
> - **Case studies:** now standalone `/work` pages. The drawers are gone.
> - **Fallbacks:** the read view and poster modes are gone. The page itself is plain HTML, and live pieces only enhance it.
>
> Everything below documents the earlier versions.

> **Revisions, 2026-11-23**
> - **Palette:** now graphite + cobalt. Ground `#0F1115`, panel `#171A20`, lines `#3A4150`, text `#E6E8EC`, cobalt `#4C7DFF` for active parts, orange `#FF7A45` for data in motion.
> - **Scenes:** each realm's scene is now a literal 3D diagram of its card. The clockwork monuments are gone. Numbered card lines match numbered scene labels, with two-way hover highlighting and click-through to the case study.
> - **World:** the terraced astrolabe table is replaced by a grid floor with one board per realm.
> - **Realm names:** these are plain labels now (Overview, AI platform, Edge video platform, Selected systems, Explorations, Credentials & contact).
> - **Layout:** each card and its diagram are centred together, and the diagram's box is shaped by its extents.
>
> Sections 1 and 3 below describe the original clockwork concept.

## Context

The portfolio moves from the Working Desk (one artifact, `thinking-desk.html`) to a deployable site: a pitch-black astrolabe relief table where Guru's production systems rise as brass-and-terracotta instruments. Scrolling moves a camera along a spline through six realms (00–05), and every word stays in normal HTML so recruiters can skim, search engines can index it, and screen readers can use it.

Decisions already made:
- **Build target:** a deployable static site using Vite, TypeScript and Three.js, in `/Users/nijgururaj/Desktop/Guru/portfolio`.
- **Architecture:** the pasted Approach 1. A fixed WebGL canvas sits behind a native HTML scroll track, with no scroll hijacking.
- **Scroll feel:** continuous scrub with a soft settle. Native CSS `scroll-snap-type: y proximity` puts snap markers at each realm's framed shot. Index jumps fly to adjacent realms and cut to distant ones.
- **The desk:** retire it, but reuse its checked copy, its TESS light-curve generator, its Kerr shadow math and its diagram helpers. Move `thinking-desk.html` to `archive/`. The published artifact stays untouched.
- **Résumé:** Guru adds `public/resume.pdf`. The build warns if the file is missing.

Content rules carried over from the desk:
- Leave out the phone number and the unconfirmed MindHub scale figures.
- The ethics and margin-note copy stays flagged as placeholder.
- The S3CURA playback path in the diagram still needs Guru's confirmation.

---

## 1. World and realm map (pasted Section 1, as adopted)

**Palette tokens**

| Token | Value |
|---|---|
| void | `#080908` |
| contour | `#101210` |
| terracotta (active teeth, pulses, beacons) | `#B56D53` |
| olive (grid, conduits, status tags) | `#788163` |
| ivory (type, engraved ticks) | `#DDD5C4` |
| derived dark bronze for structure | olive-tinted `#3b3f31`, metalness 0.6, roughness 0.45 |

The derived bronze replaces gold, so the metal never reads as clinical gold.

**Type**
- Display: Fraunces (continuity with the desk).
- Body: Inter.
- Coordinates and tags: JetBrains Mono.
- All three are self-hosted woff2 through `@fontsource`, subset to Latin, and the display face is preloaded.

**Realms.** The numbers are the camera order, so they carry real information.

| # | id | Realm | Monument |
|---|---|---|---|
| 00 | `astrolabe` | The Astrolabe (hero) | Three counter-rotating rete rings with engraved ticks, seen from above at a 55° tilt |
| 01 | `mindhub` | The Inference Citadel | A turned spire for FastAPI on ECS Fargate, with a crown gear meshing four provider gears (OpenAI, Gemini, Anthropic, Bedrock). Terracotta pulses climb the spire for streaming. A dual-ring vault stands for BM25 and HNSW, and ratchet gates stand for auth, entitlements and Stripe. |
| 02 | `s3cura` | The Edge Outposts | 5–7 perimeter towers on outer terraces. Olive conduits bring RTSP in and terracotta conduits carry WebRTC/HLS out. A central relay holds an SQS escapement and DynamoDB shelves, and a periodic ring pulse stands for OTA provisioning. |
| 03 | `foundry` | The Retrieval & Signal Foundry | Twin mechanisms on one plateau. The RAG engine has SQL-slab and document hoppers feeding a differential gear. The signal pipeline runs Airflow DAG stages on a conveyor into a fine-tune press. |
| 04 | `observatory` | The Outer Observatory (secondary, at the map rim, smaller and quieter) | A Kerr lens extruded from the true `kerrShadow(0.9)` outline inside a rotating photon ring, a TESS dial engraved with the light curve, and an ethics tablet |
| 05 | `meridian` | The Meridian | The camera pulls back over the whole lit map while a terracotta meridian arc sweeps through every realm. The HTML holds education, the Springer ICDSA 2024 publication, the stack matrix, contact links and the résumé. |

---

## 2. Scroll → camera choreography

**`ScrollDirector` (`src/scroll/ScrollDirector.ts`)**
- Measures each `section.realm` (top and height) through a ResizeObserver.
- Builds a monotone cubic (Hermite) map from `scrollY` to the spline parameter `u`. For each realm:
  - 0–18% of the section: arrive.
  - 18–78%: hold at the framed pose `s_i`, with tiny drift.
  - 78–100%: depart halfway toward `s_{i+1}`.
- Damps the displayed value every frame: `u += (uTarget − u)·(1 − e^(−6·dt))`.
- Exposes `local[i]` (0–1) so each realm can drive its own assembly.

**Soft settle.** One invisible `.snap` marker sits at each realm's hold start, with `scroll-snap-align: start` and `scroll-snap-type: y proximity` on `html`. The settle is done by the browser, so it stays accessible and never traps the user. Snapping is turned off in read view.

**Jumps (HUD rail and nav)**
- One realm away: `scrollTo` with smooth behavior, and the camera flies.
- More than one realm away: a 160 ms fade to void, an instant scroll, the damped `u` set straight to the target, then a fade back in.
- Reduced motion: always this crossfade cut.

**`CameraRig` (`src/scene/CameraRig.ts`)**
- The position curve is a centripetal `CatmullRomCurve3`, rebuilt on resize from each realm's fitted hold pose plus a "transit lift" point between realms, so the camera never clips through towers.
- A second curve holds the look-at targets.
- Both curves are arc-length parameterized (`getPointAt`).
- During holds, the camera drifts on a ±0.6° sinusoidal orbit, plus pointer parallax of up to 1.5° on fine-pointer devices only.

**Framing and safe zones.** This is the collision choreography the pasted spec called out. Each realm config sets `focus`, `radius` (bounding sphere) and `cardSide`.
- **Landscape (aspect ≥ 1.1):** the card takes `min(440px, 38vw)` on `cardSide`. `camera.setViewOffset()` shifts the projection centre to the middle of the free region, so the composition holds from 1280 px wide up to 3440 px ultrawide without moving the camera.
- **Portrait:** the card becomes a bottom sheet up to 46 vh tall, and the projection centre shifts up.
- **Fit distance:** `d = radius / sin(fovFree/2)`. Horizontal FOV is clamped on portrait, using `vFOV = 2·atan(tan(hMin/2)/aspect)`.
- **Debug overlay (`?debug`):** draws the projected monument rectangle against the card rectangle and publishes `window.__framing` for the automated check.

---

## 3. Scene construction (all procedural, no model downloads)

**Stage (`src/scene/Stage.ts`)**
- `WebGLRenderer` with `alpha: false`, sRGB output, ACES tone mapping at low exposure, and the void colour as the clear colour.
- Light: one directional key light (shadows on tier 2 only, 1024 px map) plus a hemisphere fill.
- A small PMREM environment built from a generated dark gradient room, so the bronze gets a little sheen.
- **No post-processing.** Grain and vignette are CSS overlays, as on the desk, so they cost nothing on the GPU.

**Table (`Table.ts`)**
- A seeded-noise heightfield, 256² on tier 2 and 128² on tier 1, quantized into about 8 terraces with beveled risers.
- Plateaus are flattened under each realm's focus.
- The shader draws olive contour lines from `fract(h·steps)`, a faint engraved latitude/longitude grid, and concentric arcs centred on the astrolabe.

**Kit (`src/scene/kit/`)**
- `gear.ts`: a trapezoid tooth profile, hub hole and spoke cutouts, built with `ExtrudeGeometry` with a bevel and cached by teeth/module/thickness.
  - Meshing pairs turn at `ω₂ = −ω₁·N₁/N₂`, with a half-tooth phase offset along the line of centres.
- `ring.ts`: torus or extruded rings, with tick engravings as an `InstancedMesh`.
- `tower.ts`: `LatheGeometry` turned profiles.
- `conduit.ts`: `TubeGeometry` with a shader band moving along uv.x, so the data pulses cost no extra geometry.
- `dial.ts`: a canvas texture. The TESS dial draws with the ported light-curve generator.
- Static parts of each realm are merged with `BufferGeometryUtils.mergeGeometries`.

**Realms (`src/scene/realms/R0X*.ts`).** Each exports `build()`, `assemble(t)` and `update(t, time)`.
- Assembly is a pure function of `local[i]` over the 5–35% window: parts rise from under the terrain with a slight overshoot and gears spin up with staggered indices. Because it depends only on scroll position, scrubbing backward runs it cleanly in reverse.
- Continuous spin runs as `time × assemblyFactor`.
- Build order: R00 and R01 build at boot, and the rest build in `requestIdleCallback`. Realms more than one away from the current one are hidden, except in the R05 overview.

**Budgets**
- Under 300k triangles and under 150 draw calls.
- JS at or under 180 KB gzipped (Three.js imported by name so it tree-shakes); fonts at or under 120 KB.

---

## 4. HTML layer and 3D sync

**`index.html`** holds all content as static HTML for SEO, no-JS reading and screen readers.
- A `header.hud` with the brand and the nav: Work (01–02), Systems (03), Explorations (04), Contact (05). It also holds the **Simple read view** toggle (`aria-pressed`) and the **Résumé** link (`/resume.pdf`, `download`).
- `<canvas id="stage" aria-hidden="true">`, fixed behind the content. It fades in only after its first rendered frame, so the LCP is the hero text.
- `section.realm#astrolabe … #meridian`. Each holds a sticky `.realm-card` and a `.snap` marker:
  - The card shows realm number and name, role and dates, a 2–3 line summary, three facts and stack chips, and a **Read the case study** button.
  - The hero says "Backend Engineer — AI Platforms, Distributed Systems & Cloud Infrastructure", with Explore realms, Résumé and Contact.

**Case studies, from one source each**
- Partials live in `content/case/{mindhub,s3cura,rag,signals,tess,kerr}.html`.
- A small Vite plugin of about 40 lines (`vite/htmlPartials.ts`, using `transformIndexHtml`) inserts each partial in two places:
  - A `<dialog class="case">` drawer in `index.html`, opened through a `#case-mindhub` hash.
  - A standalone page at `work/mindhub.html`, also a Vite multi-page input, for direct links and SEO.
- Drawers reuse the desk's focus handling: return focus on close, close on Esc or backdrop click, and lock body scroll.
- While a drawer is open, the scene renders one dimmed frame and then pauses.

**Projected tags (`ui/Tags.ts`)**
- JetBrains Mono, olive. At most 6 per realm, for things like provider names and `BM25 · HNSW`.
- They are placed by projecting world points each frame, appear only in hold windows, and are hidden when their rectangle intersects the card.

**Realm rail (`ui/Hud.ts`)**
- Desktop: vertical ticks 00–05 at the right edge. They mark the current realm with `aria-current="step"` and can be clicked to jump.
- Mobile: an "01 / 05" pill with previous and next buttons.
- No single-character global shortcuts, to meet WCAG 2.1.4. Skip links go to the case studies and to contact.

---

## 5. Modes, tiers and fallbacks (progressive enhancement)

- **The default CSS is the read view.** The same DOM lays out as a clean editorial document, so the site works with no JS.
- JS adds `html.map` only after WebGL is confirmed. The **Simple read view** toggle removes the class and stops the render loop. The choice is remembered with `localStorage` inside try/catch, and `?view=read` forces it.

`src/capabilities.ts` picks the starting mode:

| Condition | Mode |
|---|---|
| `?view=read`, the remembered preference, or `navigator.connection.saveData` | read |
| WebGL context fails with `failIfMajorPerformanceCaveat`, or a software renderer (SwiftShader or llvmpipe through `WEBGL_debug_renderer_info`) | poster |
| `prefers-reduced-motion` | still: framed poses only, no spin or fly, crossfade cuts per realm |
| coarse pointer / mobile | tier 1: DPR ≤ 1.5, no MSAA, 128² terrain, fewer instances, no shadows |
| desktop | tier 2: DPR ≤ 2, MSAA, shadows |

**Runtime governor.** It tracks a 90-frame rolling frame time.
- Above 22 ms, it steps down in order: lower DPR by 0.25, then turn off shadows, then lower terrain detail.
- Above 28 ms on the lowest tier, it switches to poster mode and shows a quiet notice: "Switched to still images for smoother scrolling."
- `webglcontextlost` also switches to poster mode, and the scene rebuilds on restore.

**Poster mode**
- Each realm uses an art-directed `<picture>`: AVIF with a WebP fallback, at 1600×1000 landscape and 800×1200 portrait, in `public/posters/`.
- `scripts/render-posters.ts` (Playwright) renders them from the real scene at build time, and posters crossfade as sections enter.

**Idle rendering**
- Pause when `document.hidden`, in read view, or while a drawer is open.
- Drop to 30 fps once the camera has settled and only slow spins remain.

---

## 6. Reuse from `thinking-desk.html` (ported into TypeScript modules)

| Desk code | New module | Used for |
|---|---|---|
| `rng`, `gauss` | `src/lib/rng.ts` | terrain noise, deterministic art |
| `LC`, `trend`, `dots`, `wobble`, raw and fold plot builders | `src/lib/tess.ts` | the R04 dial texture and the TESS case-study plots, still labelled illustrative |
| `kerrShadow(a)` and `drawKerr` | `src/lib/kerr.ts` | the R04 lens geometry and the interactive spin slider in the Kerr case study |
| `box`, `arrowDef`, `ln`, `label` | `src/lib/sketch.ts` | the MindHub and S3CURA architecture diagrams in their case studies |

The copy also carries over: notebook entries, the RAG, Financial News and Image-to-Text summaries, TESS, Kerr, ethics, About, Contact and the toolkit. The `:root` palette tokens carry over too.

---

## 7. Project layout

```
portfolio/
  index.html  work/{mindhub,s3cura,rag,signals,tess,kerr}.html
  content/case/*.html                 # single source for drawers + pages
  src/main.ts  src/capabilities.ts
  src/scroll/ScrollDirector.ts
  src/scene/{Stage,CameraRig,Table,materials}.ts  src/scene/kit/*.ts  src/scene/realms/R00…R05.ts
  src/ui/{Hud,Drawer,Tags,ReadView}.ts
  src/lib/{rng,tess,kerr,sketch}.ts
  src/styles/{tokens,base,read,map,hud,drawer}.css
  vite/htmlPartials.ts  vite.config.ts
  scripts/{render-posters,check-framing}.ts
  public/{resume.pdf (Guru), posters/, og.png, robots.txt, sitemap.xml}
  docs/SPEC.md                        # this blueprint, committed with the code
  archive/thinking-desk.html
```

Dependencies:
- Runtime: `three`, pinned to an exact version.
- Dev: `vite`, `typescript`, `@fontsource/*`, `playwright`, `@axe-core/playwright`.
- No GSAP and no Lenis, so native scroll physics stay intact.

SEO:
- A per-page `<title>` and description, Open Graph tags with `og.png` (rendered from the R05 poster), Person JSON-LD, a canonical URL and a sitemap.
- One `SITE_URL` constant in `vite.config.ts` stays a placeholder until Guru picks a domain.

---

## 8. Implementation order

1. **Scaffold.** Run `git init`, set up Vite and TypeScript, add the tokens, fonts and `docs/SPEC.md`, and move the desk to `archive/`.
2. **HTML first.** Build `index.html` with every realm card, the read-view CSS, the partials plugin, the drawers and the `work/*` pages. This step ships on its own as a fast, accessible portfolio.
3. **Motion skeleton.** Build the Stage, `ScrollDirector`, `CameraRig` with grey placeholder blocks per realm, the snap markers, the HUD rail and jumps, and the `?debug` framing overlay. Tune framing here, before any real art.
4. **Table and kit.** The terrain shader, gears with meshing, rings, towers, conduits with pulses, dials and materials.
5. **Monuments.** R00–R05, with assembly driven only by scroll position, plus projected tags.
6. **Tiers and fallbacks.** Capabilities, the governor, still and poster modes, the poster render script, and context-loss handling.
7. **Polish and ship.** Perf pass, a11y pass, SEO meta, `og.png`, sitemap, and deploy notes for Vercel, Netlify or GitHub Pages.

---

## 9. Verification

- **Dev loop:** run `npm run dev` and use the browser pane at 375×812, 768×1024, 1280×800, 1440×900, 1920×1080, 2560×1080 and 3440×1440.
- **Framing:** `scripts/check-framing.ts` (Playwright) runs every viewport against every realm. It scrolls to the snap point, waits for the camera to settle, reads `window.__framing`, and checks two things: the monument never overlaps the card, and at least 85% of the monument is on screen. It saves screenshots to `artifacts/framing/`.
- **Fallbacks:**
  - `?view=read`, and JS turned off (the page must read in full).
  - `?tier=poster`, and Chrome with `--disable-webgl`.
  - Reduced motion emulated in Playwright.
  - A forced context loss through `WEBGL_lose_context`.
  - A throttled CPU, to confirm the governor steps down.
- **Performance:** Lighthouse mobile targets are LCP < 2.0 s, CLS < 0.02 and TBT < 200 ms. A frame-time readout in `?debug` should show 60 fps on desktop and at least 30 fps on a mid-range phone.
- **Accessibility:**
  - axe-core on both the read and map modes.
  - A keyboard pass: HUD → rail → cards → drawer → Esc, with focus returning where it started.
  - A VoiceOver spot check.
  - Contrast: terracotta 5.0:1 and olive 4.9:1 on the void, both checked during the desk work.
- **Build:** `npm run build && npm run preview`. Every `work/*` page should render, and `resume.pdf` should resolve, or the build prints a warning. Sitemap URLs should match the pages.
