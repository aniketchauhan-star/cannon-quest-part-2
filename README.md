<div align="center">

# 💥 Cannon Quest

**Load operation orbs into a cannon, fire at the equation, and free x from its cage.**

[![Live demo](https://img.shields.io/badge/▶_Play-live_demo-00C7B7?style=for-the-badge)](https://cannon-quest.vercel.app)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![GSAP](https://img.shields.io/badge/GSAP-88CE02?style=flat-square&logo=greensock&logoColor=black)

<img src="art/start_screen/start_mockup.png" width="100%" alt="Cannon Quest title screen: the Cannon Quest logo above a wooden deck, with a teal and gold cannon on the left, a round Play button in the middle and a purple x locked in a golden cage on the right">

</div>

## About

Cannon Quest is a 2D algebra game about solving linear equations with **x on both sides**. A purple
**x** is locked in a golden cage, and the cloud shows an equation such as **3x + 7 = 4x + 2**. The
player loads two operation orbs (−3x, −2, ×6, ÷3 …) into a cannon and fires. Each shot applies its
operation to **both whole sides** of the equation, and when x stands alone the cage bursts open. It
is designed for learners aged about 11–15. The learning goal: whatever you do to one side, you do to
the other; gather the x-terms on one side, the numbers on the other, then divide.

## Highlights

- **Six two-step rounds, all with x on both sides:** 5x = 3x + 8, 3x + 7 = 4x + 2, 12 − 2x = x,
  3(x + 2) = 2x (a bracket and a negative answer), x/2 = x − 3 (multiply by −2) and
  (x + 4)/3 = x/2 (clear the fractions with ×6)
- **Two orbs, one blast:** every round is played on the two-socket cannon. The player loads two
  orbs, in order 1 → 2, and one FIRE solves the equation (−3x, ÷2: 5x = 3x + 8 → 2x = 8 → x = 4);
  x alone on the right ("5 = x") swaps round to "x = 5"
- **Real algebra on screen.** Each orb splits into two identical terms that land on both sides,
  like terms join, cancelling terms vanish, and a bracket is multiplied out on screen. Exact
  fractions and negatives are used, and any route that frees x in the round's volleys is accepted
- **Orbs colour-coded by operation:** + orange, − cyan, × green, ÷ violet, with high-contrast labels
- **Gentle feedback.** A miss is never called "wrong". The first miss gets a retry, and a second
  miss shows the solution step by step
- **A big win moment.** The cage cracks slowly, x bursts out and dances, and the cloud explodes into
  puffs before the next equation forms
- **Spotlight tutorial** on the first screen (equation, cannon, orbs, tap −3x, tap ÷2, tap FIRE), with a
  hand to show each step and an idle hint after a few seconds
- **Recorded voice-over** with captions that appear word by word, plus recorded CC0 sound effects
  and background music
- **Game feel:** camera lean-ins, screen shake and cannon-blast particles, all built from GSAP
  timelines. Reduced-motion is supported, and slower devices automatically get fewer particles
- **Works offline** from `index.html`, with fonts and sound effects embedded. Every string is
  looked up by key, so the game is ready for translation (`?lan=xx`)

## How to play

1. Press **Play** and read the equation on the cloud.
2. Tap or drag two orbs from the tray into the cannon's two sockets. They fire in order, 1 then 2.
3. Tap **FIRE**. Each orb's operation is applied to both sides of the equation in turn.
4. Get **x** alone to free it from the cage. After six rounds, the quest is complete.

Keyboard: `1`–`8` load an orb, `Backspace` removes the last one, `Enter` fires.

## Tech stack

- **HTML5, CSS3 and vanilla JavaScript**, written as source files in `src/` and joined by `build.sh`
- **GSAP 3.15.0**, bundled locally in `libs/` for all animation
- **Web Audio** playback of Opus (`.webm`) sound effects, music and voice clips
- **WebP** sprites and a key-based i18n layer (`js/i18n.js`, `locales/locales.json`)
- **Tooling:** Node.js for the build, and Python (Pillow, NumPy, SciPy, OpenCV) with FFmpeg for
  cutting art, voice clips and music

## Run locally

```bash
git clone https://github.com/aniketchauhan-star/cannon-quest.git
cd cannon-quest
npx serve .
```

Then open the address it prints, or simply double-click `index.html`. The game is already built.
After editing anything in `src/` or `locales/locales.json`, rebuild with:

```bash
./build.sh
```

## Project structure

```
cannon-quest/
├── index.html      # the built game page (open this to play)
├── js/             # built game script, embedded sound effects, i18n helper
├── libs/           # GSAP, bundled locally
├── locales/        # every on-screen and spoken line, by key (English)
├── assets/         # sprites (WebP), sound effects, music, voice clips and fonts
├── src/            # game source; build.sh joins it into index.html and js/script.js
├── tools/          # scripts that cut sprites, voice clips and the music loop
├── art/            # source art sheets and mockups (not loaded by the game)
├── docs/           # voice-over scripts, design review notes, developer notes
├── build.sh        # rebuilds the game from src/ and locales/
└── CREDITS.md      # music, sound effect, font and library credits
```

For the full behaviour of every screen, editing tables and asset pipelines, see
[docs/DEVELOPER-NOTES.md](docs/DEVELOPER-NOTES.md). The design review and what changed for each
point are in [docs/DESIGN_REVIEW.md](docs/DESIGN_REVIEW.md).

## Credits

- Design & development: **Aniket Chauhan**, UI/UX Designer & Developer
- Design review feedback: Karan
- Music: "War on Water: Chapter 1" by yd (CC0), mixed with CC0 nature and cannon recordings by
  Joseph Sardin (BigSoundBank)
- Sound effects: CC0 and public-domain recordings from Kenney, rubberduck, BigSoundBank and
  Wikimedia Commons
- Fonts: Poppins and Trig Text (SIL Open Font License), Swifty Math (GUST Font License)
- Animation: GSAP by GreenSock

Full sources and licences are listed in [CREDITS.md](CREDITS.md).
