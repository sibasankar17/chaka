// Every word the framework can show, in English. A quiz replaces what it wants to say in its own way or language.
// # stands for a number. Groups that belong to an option (help, twice, others, event, sun) are left out of a page that does not use it.
type Loose<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Loose<U>[] : { readonly [K in keyof T]: Loose<T[K]> };
export type Words = Loose<typeof ENGLISH>;
export type Calendar = Words["event"]["calendar"];

export const ENGLISH = {
  digits: "0123456789",
  /** The answers as people see them. */
  letters: "ABCD",
  common: { clear: "Clear", close: "Close", back: "← Back", again: "Again", change: "Change", understood: "All right", writeHere: "Please write something here", home: "Back to the start", settings: "Settings" },
  start: { about: "# questions. Tap the answer that you think is right!", enter: "Start" },
  play: {
    board: "Your answers", any: "Bring me any open question", fresh: "New question", story: "Story", prev: "‹ Back", next: "Next ›",
    hear: "Listen to the story", read: "Read the story", ready: "All questions are answered!", finish: "Finish", rest: "Well done! Take a short rest.", soon: "You are almost there!",
  },
  /** One-off messages in the header. */
  say: {
    last: "This is the last question!", listening: "A story is being told. You can go on when it is over.", arrived: "Here is question #!",
    thrice: "The same letter three times! You may change it.", auto: "To hear every story by itself, tap the sign at the top right.",
    first: "Read the question, then tap the answer that feels right.", final: "This question is answered.",
  },
  lines: {
    /** The board brings a question. Clips r1 to r3. */
    luck: ["Let us see which question comes!", "A new question is on its way.", "Which one will it be?"],
    /** A quarter, a half, three quarters of the questions. Clip: s and the number of answers; the half also has half2. */
    stage: ["A quarter is done!", "Half of the questions are answered!", "Only a few questions to go!"],
    /** Friendly words for somebody in a hurry. Never about right or wrong. Clips: name and number (wait1, skip3). */
    tease: {
      spin: ["Shall I choose the next question? Tap the arrows!", "Let us see which question comes! Tap the arrows.", "Is this one hard? Tap the arrows for another."],
      wait: ["Oh! Do you know the answer? If not, hear the story first.", "The story is not over yet. A little more?", "Leaving in the middle of the story? The end is the best part!"],
      know: ["Oh! Did you know it already?", "An answer before the story was over!", "Well, you trust yourself!"],
      fast: ["Slowly, slowly! Nobody is counting the seconds.", "Why such a hurry? Read a little.", "Good things need a moment. Take your time!"],
      cut: ["The story stopped half way! Come back and hear it later."],
      skip: ["Leaving this one? All right, we will come back.", "You skipped a question! It will wait for you.", "Another one skipped! Its place stays empty.", "This one too? Tap the arrows for any open question.", "If you skip them all, who will answer them?", "One more skipped! Which one will you like?"],
      back: ["You will come back, won't you? Your answers are waiting."],
    },
  },
  prefs: {
    title: "Settings", voice: "Voice of the stories", f: "Woman", m: "Man", text: "Text only", auto: "Stories come by themselves", sound: "Sound", awake: "Keep the screen on", full: "Full screen",
    stocked: "Everything is on this phone. It works without a signal.", stocking: "Being kept on this phone: #%",
  },
  /** The answers looked at again, one by one; also the end of a quiz for one. */
  review: { title: "You have finished!", score: "# of # right", yourRight: "Your answer is right!", yours: "Your answer", right: "Right answer", blank: "This question stayed open.", again: "Play again", tip: "Tap a number to see its question.", marks: "Every right answer has a mark." },
  help: {
    guess: "A guess", thinking: "Thinking",
    /** Somebody has stopped. Clips n1 to n6. */
    nudge: ["Thinking? The story gives a hint.", "Choose what feels right. A mistake is no trouble!", "Are you there? Your question is waiting.", "All is answered! Now finish.", "Write your name, and the game begins.", "Here is a guess. Take it if you like it, or choose another."],
  },
  twice: {
    keep: "Keep ›", after: "First the answer, then the story", explain: "This time: first the answer, then the story.",
    /** Listen now; then keep or change. Clips keep, keep2. */
    lines: ["Now hear the story. Then keep your answer, or change it.", "Now tell me: keep this answer, or change it?"],
  },
  others: {
    /** How many others chose the same: one, several (#), more than so many (#). Clips e1n1, e1n3, e1m20. */
    same: [
      ["One other person gave this answer too!", "# others gave this answer too!", "More than # others gave this answer too!"],
      ["Somebody else thinks like you!", "# others think like you!", "More than # others think like you!"],
      ["You are not alone! One more person chose this.", "You are not alone! # more people chose this.", "You are not alone! More than # people chose this."],
    ],
    /** Nobody has chosen it yet. Clips e0n1 to e0n3. */
    nobody: ["You are the first with this answer!", "Nobody chose this before you!", "You go your own way! Nobody else has chosen this."],
  },
  event: {
    nav: { lobby: "Lobby", place: "Everybody", board: "Winners" },
    form: { group: "Village (write or choose)", tag: "Name in the game (you may change it)", name: "Name", seen: "Everybody will see this name.", other: "Another name", whose: "Whose answers are these?" },
    lobby: {
      another: "Is somebody else playing?", which: "Where are you from?", ready: "You are ready!", come: "Come, let us play!", closed: "Answering is over!", results: "The results are out!",
      sayForm: "# questions are waiting for you.", sayWait: "The game starts by itself. Keep this page open.", sayClosed: "The end is coming. Do not close the game.",
      start: "Start the game", resume: "Go on playing", join: "Join in", board: "See the results", wipe: "Clear it and start again", wipeSure: "All answers will be cleared. Tap again", until: "Starts in", lit: " waiting",
    },
    notice: { outbox: "Answers of # players will be sent when there is a signal.", soon: "The quiz starts soon.", over: "The results come soon! Do not close the game." },
    /** Why the server did not take the answers. */
    why: { not_open: "The quiz is not open.", name_used: "This name is taken. Write the full name.", bad_name: "Write your name and village.", full: "The game is full.", old_round: "These answers belong to an earlier game." },
    whyElse: "It did not work. Ask a helper.",
    roll: { placed: "Your answers have arrived!", then: "Then the results come. Do not close the game.", kept: "No signal. Your answers are kept on this phone.", guest: "Your answers came late. They are here, but not in the contest.", see: "See who has finished" },
    board: {
      leading: "Which village is ahead?", first: "Be the first!", points: "Points", built: "answered", rightAnswer: "right answer", right: "right", own: "alone", wait: "One moment, please", end: "The results come here when everybody has finished.",
      race: "The race!", won: "won!", sample: "Sample scores", reveal: "Show the results", twins: "Think alike", twinsSame: " answers alike. Go and meet!", cup: "Village cup", average: ["Average ", " · ", " players"],
    },
    own: { title: "Your answers", see: "See your answers", whose: "Whose answers?", winners: "See the winners", place: "Place", total: "Total", placeOf: " players, place ", coming: "The right answers are coming…", later: "The right answers appear here with the results." },
    calendar: {
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], day: "days", parts: { night: "at night", morning: "in the morning", day: "in the afternoon", evening: "in the evening" },
    },
  },
  sun: {
    title: "The draw", short: "Draw", points: "The draw", how: "The draw stops on one answer of one question. Everybody who chose it gets +10.", wait: "The draw stops on one answer of one question. Everybody who chose it gets +10!",
    landed: ["Question ", ", answer "], hands: "Did you choose it? Hands up!", hits: " players get +10", got: "You are hit! +#", missed: "Not this time…", total: "Total", spin: "Draw",
    lobby: "Now comes the draw. Do not close the game.", soon: "The draw comes soon! Do not close the game.", caught: "The draw has hit you! +#",
    roll: "When everybody has finished, the draw begins.", yours: ["For question ", " you chose “", "”. If the draw stops there, you get "],
  },
} as const;
