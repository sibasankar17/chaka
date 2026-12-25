# ଚକ · Chaka

A quiz you play by building a Konark wheel: 24 questions, 24 spokes.
Made for the ବଢ଼େଇକୁଳ ସୂତାରବଂଶ family gathering, 30 December 2026.

**Play:** https://sibasankar17.github.io/chaka/

- **Lobby:** write your name, light a lamp, wait together. Every phone starts at the same moment.
- **Phone:** spin the wheel, tap an answer, roll it. Each question has a short story as a hint, to read or to hear.
- **Paper:** print both sides, colour one circle per question, photograph the wheel.
- **Konark:** every wheel is set into the Sun Temple.

Photos are read inside the browser and never leave the phone.

## How it fits together

- Points: 1 for each spoke built, 1 for each right answer, 10 each time the Sun wheel stops on your circle.
  Also: twin wheels (the two most alike, from different villages) and the village cup (best average).
- The website is plain HTML and JavaScript. GitHub Pages serves the `main` branch as it is.
- `server/` is a small Cloudflare Worker that saves wheels, marks them and updates every screen.
- `config.js` holds the server's address. While it is empty the site runs as a demo: sample people, nothing saved.
- `organiser.html` starts the countdown, opens and closes the quiz, reveals the winners and removes wrong entries. It needs the PIN.
- The answers and the PIN are secrets in Cloudflare (`ANSWER_KEY`, `ADMIN_PIN`). They are never in this repository.

## Voices

The stories in `voice/` were made with [Indic Tiny TTS: Odia](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-odia)
by sulabhkatiyar (CC BY 4.0), trained on the Rasa voices of AI4Bharat. The words are in `stories.js`.
To use a family member's voice instead, replace `voice/f/01.mp3` to `24.mp3` (or `voice/m/`).

The wheel prompts use the same Odia model. Their text is in `LUCK` in `index.html`.
The wood, chisel and bell effects in `snd/` were generated with Sound.
The game caches the effects with the voices and synthesises
the cues while the recordings are unavailable.

## Weak signal

`sw.js` keeps the game on the phone and the page fetches the voices in the background. After that it opens, starts at
zero, plays and speaks without a signal; the finished wheel is sent when the signal returns.
The font in `font/` is Baloo Bhaina 2 by Ek Type (SIL Open Font License 1.1).

The pictures in `art/` (stories, lobby, the entrance and temple on the welcome screen, and the carving on the wheel) were generated with OpenAI's image tool in Codex.
