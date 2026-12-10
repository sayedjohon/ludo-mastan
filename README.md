# লুডু মাস্তান — ঢালিউড AAA সংস্করণ (Complete Publish Pack)

Complete, ready-to-publish web package for **Ludo Mastan**, containing the modular web app, standalone single-file offline build, AAA SFX/VFX engine, avatar image, and **all 318 Bangla voiceover audio files**.

## Folder Structure
- `index.html` — Modular production build (loads `./js/aaa_fx_engine.js`, `./assets/avatars/`, and `./assets/audio/`). Best for publishing to **Netlify, Vercel, GitHub Pages, Cloudflare Pages**, or any web host.
- `bangla_ludo_mastan_standalone.html` — Latest all-in-one single-file offline build (everything embedded). Double-click to play directly in any browser with zero server needed.
- `js/aaa_fx_engine.js` — Procedural Web Audio SFX, non-overlapping voice queue, and Canvas VFX particle/shockwave engine.
- `assets/audio/male/` — 152 male character Bangla voiceover files (`mastan`, `sultan`, `kabila`, `hero`).
- `assets/audio/female/` — 152 female character Bangla voiceover files (`shabnur`, `momtaz`, `purnima`, `moushumi`).
- `assets/audio/events/` — 14 event & narrator Bangla voiceover files (sixes, jora, paka, captures, victory, streaks).
- `assets/avatars/` — Character portrait images (drop your own PNG/JPG/WebP portraits here).

## Quick Publish (Free Static Hosting)
1. **Netlify Drop**: Unzip this archive and drag the `ludo_mastan_publish_pack` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
2. **GitHub Pages / Vercel / Cloudflare Pages**: Push the unzipped folder to a repo and deploy with root `/`.
3. **Local Preview**: Run `python3 -m http.server 8080` inside this folder and visit `http://localhost:8080`.

## Swapping Portraits or Voiceovers
Open `index.html` and search for `const CHARACTERS =`:
- **Custom Portraits**: Place your image in `assets/avatars/` and update `avatarUrl` for that character.
- **Custom Voiceovers**: Replace any `.mp3` inside `assets/audio/male/`, `assets/audio/female/`, or `assets/audio/events/` with the same filename (or add new paths to a character's `voices` object).
