# ଚକ · Chaka

A small framework for quizzes made from a list of questions.
You write one file with questions; you get a web page for the phone that also works without a signal.

It was made for the Konark quiz of a family gathering: 24 questions, 24 spokes, all in Odia.
**Play it** (version 1, made before this framework): https://sibasankar17.github.io/chaka/

## Your first quiz

You need [Node.js](https://nodejs.org) 22.12 or newer. Get the framework:

```sh
git clone https://github.com/sibasankar17/chaka.git
cd chaka
npm install
```

Begin a quiz. Its name may have small letters, digits and `-`:

```sh
npm run quiz -- new capitals
```

Open `quizzes/capitals/questions.md` and replace everything in it with your own questions:

```markdown
# Capitals

1. What is the capital of France?
- Lyon
- Paris *
- Nice
> A tower of iron stands there. It was built for a fair in 1889 and should have been taken down after 20 years.

2. What is the capital of Japan?
- Tokyo *
- Kyoto

3. What is the capital of Australia?
- Sydney
- Melbourne
- Perth
- Canberra *
> Two big cities both wanted to be the capital. So a new one was built between them.
```

- 3 to 40 questions, each with 2 to 4 answers.
- `*` marks the right answer.
- `>` begins a short story that helps to find it. You may leave it out.

Look for mistakes. Each one is shown with its file and line:

```sh
npm run quiz -- check capitals
```

Play it at the address that is shown. When you save `questions.md`, the page changes at once. `Ctrl+C` ends it:

```sh
npm run quiz -- dev capitals
```

Make the finished page, and look at it:

```sh
npm run quiz -- build capitals --show
```

The page is in `dist/capitals/`. Copy this folder to any web host; it needs no server of its own.
The right answers are inside the page: fine for fun, not for prizes.

## More than questions

Everything else has a default. To change it, put these beside `questions.md`:

| File | What it is for |
|---|---|
| `quiz.ts` | Options, words in another language, colours of the page, voices, pictures |
| `look.ts` | Your own sounds and colours |
| `screens.ts` | Your own entrance, your own board, and a place where everybody's answers stand together |
| `public/` | Files for the page: `voice/f/01.mp3`, `voice/m/01.mp3`, `art/*.webp`, `snd/*.mp3` |

A small `quiz.ts`:

```ts
import type { QuizFile } from "../../engine/quiz";

export default {
  options: { help: true },
  words: { start: { enter: "Let's go" } },
} satisfies QuizFile;
```

| Option | What it does |
|---|---|
| `help` | After a while the game makes a guess |
| `together` | Everybody plays the same event, with an organiser. Needs the server |
| `secret` | Only the server knows the right answers. Then `questions.md` must not have a `*` |
| `draw` | At the end questions are drawn: extra points for whoever chose the drawn answer |
| `groups` | Teams, for example villages |
| `others` | Tells how many others chose the same answer |
| `twice` | The numbers of questions where the story comes after the answer, and the answer may be changed. Needs `secret` |

`secret`, `draw`, `groups` and `others` need `together`. A combination that does not work is named by `check`. All words are in `engine/words.ts`. `quizzes/rivers/` is the smallest example, `quizzes/konark/` uses everything.

## Voices

```sh
npm run quiz -- voice capitals
```

writes `lines.json`: every sentence that can be spoken, by the name of its clip. Have them read by a voice model or by somebody you know,
and choose the best try for each one. Then bring the clips in, as a ZIP file or a folder:

```sh
npm run quiz -- voice capitals clips.zip
```

- Finished clips are called `voice/f/01.mp3` (female) and `voice/m/01.mp3` (male).
- The folder of our voice notebook (`state.json` and `takes/`) is understood too. It has several tries for each sentence, and only a chosen one is taken.
  With `--take=1` the first try is taken wherever nobody has chosen.
- A clip whose sentence has changed since is left out, and you are told.

## Playing together

`server/` is a small Cloudflare Worker that keeps the event, marks the answers and updates every screen.

1. Set `together: true` in `quiz.ts`.
2. Copy `server.ts` and `wrangler.jsonc` from `quizzes/konark/` into the folder of your quiz. In `wrangler.jsonc`, write your own name for the Worker, and in `ORIGINS` the address of your web page.
3. Deploy the Worker from the folder of your quiz. In Cloudflare, add the secret `ADMIN_TOTP` (the key of the organiser's authenticator app, see below) and, with `secret: true`, `ANSWER_KEY` (one letter for each question, `A` to `D`). Never write them into a file here.
4. Write the address of the Worker into `public/config.js` of your quiz: `const API="https://…";`. While it is empty, the page shows a demo with made-up people.

The organiser's page is `organiser.html`, beside the quiz. It starts the countdown, closes the quiz and shows the winners.

The organiser signs in with the six digits of an authenticator app and then stays signed in for 14 days. `npm run quiz -- totp` makes the key for it:
scan the QR code with the app, and set the same key as the secret `ADMIN_TOTP`. The key is shown once and saved nowhere.
Phone lost? Run it again and replace the secret; the old key and everybody who was signed in are out at once.

On a test server of your own, the variable `OPEN_DESK=1` opens the organiser's page without a code. It is for development only: never set it in Cloudflare.

## Working on the framework

| Folder | What is in it |
|---|---|
| `quizzes/` | One folder for each quiz. Nothing outside it knows any of them |
| `engine/` | The rules, without a browser or a server |
| `web/` | The page (Svelte) and its offline worker `sw.js` |
| `server/` | The event server |
| `tools/` | The `quiz` commands and the build |
| `tests/` | `npm run check` checks the types, `npm test` the rules |

The framework knows questions, answers, stories and a **board**: the picture that shows which questions are open, and lets one be picked. Its own board is a set of numbered tiles.
A quiz may bring another one in `screens.ts`; `web/src/own.ts` says what each part is given and may do. The wheel belongs to Konark alone.

The game keeps itself, its voices and its pictures on the phone. After the first visit it opens and plays without a signal (browsers allow this only on `https` or `localhost`).
A new version replaces the old one only when all its parts have arrived.

## Thanks

- The voices of the Konark quiz were made with [Indic Tiny TTS: Odia](https://huggingface.co/sulabhkatiyar/indic-tiny-tts-odia) by sulabhkatiyar (CC BY 4.0), trained on the Rasa voices of AI4Bharat.
- Its font is Baloo Bhaina 2 by Ek Type (SIL Open Font License 1.1).
- Its pictures were made with OpenAI's image tool in Codex, and its sounds of wood, stone and bell with Sound.
