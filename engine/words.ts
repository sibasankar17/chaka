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
  start: { about: "# questions, # spokes. Build your wheel!", enter: "Start" },
  play: {
    wheel: "Your wheel", spin: "Turn the wheel to a new question", fresh: "New question", story: "Story", prev: "‹ Back", next: "Next ›",
    hear: "Listen to the story", read: "Read the story", ready: "Your wheel is ready!", finish: "Roll the wheel", rest: "Well done! Take a short rest.", soon: "The wheel is almost ready!",
  },
  /** One-off messages in the header. */
  say: {
    last: "This is the last question!", listening: "A story is being told. The wheel turns when it is over.", arrived: "Here is question #!",
    thrice: "The same letter three times! You may change it.", auto: "To hear every story by itself, tap the sign at the top right.",
    first: "Read the question, then tap the answer that feels right.", final: "This spoke is finished.",
  },
  lines: {
    /** The wheel turns by itself. Clips r1 to r3. */
    luck: ["Let us see which question the wheel brings!", "Turn, wheel, turn! A new question is coming.", "The wheel is turning! Where will it stop?"],
    /** A quarter, a half, three quarters of the wheel. Clip: s and the number of answers; the half also has half2. */
    stage: ["A quarter of the wheel is built!", "Half of the wheel is built!", "Only a few spokes to go!"],
    /** Friendly words for somebody in a hurry. Never about right or wrong. Clips: name and number (wait1, skip3). */
    tease: {
      spin: ["Shall the wheel turn? Tap the middle!", "Let us see which question the wheel picks! Tap the middle.", "Is this one hard? Tap the middle for another."],
      wait: ["Oh! Do you know the answer? If not, hear the story first.", "The story is not over yet. A little more?", "Leaving in the middle of the story? The end is the best part!"],
      know: ["Oh! Did you know it already?", "An answer before the story was over!", "Well, you trust yourself!"],
      fast: ["Slowly, slowly! The spokes will come loose.", "Why such a hurry? Read a little.", "No good wheel was built in a day. Take your time!"],
      cut: ["The story stopped half way! Come back and hear it later."],
      skip: ["Leaving this one? All right, we will come back.", "You skipped a question! It will wait for you.", "Another one skipped! Its spoke stays empty.", "This one too? Tap the middle, and the wheel will choose.", "If you skip them all, who will build your wheel?", "One more skipped! Which one will you like?"],
      back: ["You will come back, won't you? Your wheel is waiting."],
    },
  },
  prefs: {
    title: "Settings", voice: "Voice of the stories", f: "Woman", m: "Man", text: "Text only", auto: "Stories come by themselves", sound: "Sound", awake: "Keep the screen on", full: "Full screen",
    stocked: "Everything is on this phone. It works without a signal.", stocking: "Being kept on this phone: #%",
  },
  /** The wheel looked at again, spoke by spoke; also the end of a quiz for one. */
  review: { title: "Your wheel is finished!", score: "# of # right", yourRight: "Your answer is right!", yours: "Your answer", right: "Right answer", blank: "This spoke stayed empty.", again: "Play again", tip: "Turn the wheel! Tap a spoke to see its question.", lamps: "A lamp marks every spoke with a right answer." },
  help: {
    guess: "The wheel's guess", thinking: "The wheel is thinking",
    /** Somebody has stopped. Clips n1 to n6. */
    nudge: ["Thinking? The story gives a hint.", "Choose what feels right. A mistake is no trouble!", "Are you there? Your wheel is waiting.", "The wheel is ready! Now roll it.", "Write your name, and the game begins.", "The wheel has guessed an answer. Take it if you like it, or choose another."],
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
    nav: { lobby: "Lobby", place: "Wheels", board: "Winners" },
    form: { group: "Village (write or choose)", tag: "Name in the game (you may change it)", name: "Name", seen: "Everybody will see this name.", other: "Another name", whose: "Whose wheel is this?" },
    lobby: {
      another: "Is somebody else playing?", which: "Where are you from?", ready: "You are ready!", come: "Come, let us build the wheel!", closed: "Building is over!", results: "The results are out!",
      sayForm: "Build your own wheel with # questions.", sayWait: "The game starts by itself. Keep this page open.", sayClosed: "The end is coming. Do not close the game.",
      start: "Start the game", resume: "Go on playing", join: "Join in", board: "See the results", wipe: "Clear it and start a new wheel", wipeSure: "All answers will be cleared. Tap again", until: "Starts in", lit: " waiting",
    },
    notice: { outbox: "# wheels will be sent when there is a signal.", soon: "The quiz starts soon.", over: "The results come soon! Do not close the game." },
    /** Why the server did not take a wheel. */
    why: { not_open: "The quiz is not open.", name_used: "This name is taken. Write the full name.", bad_name: "Write your name and village.", full: "The game is full.", old_round: "This wheel belongs to an earlier game." },
    whyElse: "It did not work. Ask a helper.",
    roll: { placed: "Your wheel has arrived!", then: "Then the results come. Do not close the game.", kept: "No signal. It is kept on this phone.", guest: "Your wheel came late. It is here, but not in the contest.", see: "See all wheels" },
    board: {
      leading: "Which village is ahead?", first: "Build the first wheel!", points: "Points", built: "built", rightAnswer: "right answer", right: "right", own: "alone", wait: "One moment, please", end: "The results come here when everybody has finished.",
      race: "The wheels race!", won: "won!", sample: "Sample scores", reveal: "Show the results", twins: "Twin wheels", twinsSame: " spokes alike. Go and meet!", cup: "Village cup", average: ["Average ", " · ", " wheels"],
    },
    own: { title: "Your wheel", see: "See your wheel", whose: "Whose wheel?", winners: "See the winners", place: "Place", total: "Total", placeOf: " wheels, place ", coming: "The right answers are coming…", later: "The right answers appear here with the results." },
    calendar: {
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], day: "days", parts: { night: "at night", morning: "in the morning", day: "in the afternoon", evening: "in the evening" },
    },
  },
  sun: {
    title: "Sun wheel", short: "Sun", points: "Sun wheel", how: "The Sun wheel stops on one answer of one question. Everybody who chose it gets +10.", wait: "The Sun wheel stops on one answer of one question. Everybody who chose it gets +10!",
    landed: ["Question ", ", answer "], hands: "Did you choose it? Hands up!", hits: " wheels get +10", got: "You are hit! +#", missed: "Not this time…", total: "Total", spin: "Spin",
    lobby: "Now the Sun wheel turns. Do not close the game.", soon: "The Sun wheel turns soon! Do not close the game.", caught: "The Sun is on your wheel! +#",
    roll: "When all wheels are finished, the Sun wheel turns.", yours: ["For question ", " you chose “", "”. If the wheel stops there, you get "],
  },
} as const;
