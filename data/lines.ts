// Everything the game says while somebody plays, written and spoken. The clip names are given beside each list:
// a line and its clip in web/public/voice/f and /m must hold the same words.

/** Somebody has stopped. Clips n1 to n6. */
export const NUDGE: readonly string[] = [
  "ଭାବୁଛନ୍ତି କି? କାହାଣୀ ଶୁଣନ୍ତୁ, ଉତ୍ତରର ସୂଚନା ମିଳିବ।",
  "ଯେଉଁଟି ଠିକ୍ ଲାଗୁଛି, ସେଇଟି ଚୟନ କରନ୍ତୁ। ଭୁଲ ହେଲେ ବି ଚିନ୍ତା ନାହିଁ!",
  "ଆପଣ ଅଛନ୍ତି ତ? ଆପଣଙ୍କ ଚକ ଅପେକ୍ଷା କରିଛି।",
  "ଚକ ପ୍ରସ୍ତୁତ! ଏବେ ଚକ ଗଡ଼ାନ୍ତୁ।",
  "ନିଜର ନାମ ଓ ଗ୍ରାମ ଲେଖନ୍ତୁ, ଖେଳ ଆରମ୍ଭ ହେବ।",
  "ଚକ ଗୋଟିଏ ଉତ୍ତର ଅନୁମାନ କଲା। ମନକୁ ପାଇଲେ ଚୟନ କରନ୍ତୁ, ନହେଲେ ଅନ୍ୟ ଗୋଟିଏ ବାଛନ୍ତୁ।"
];

/** Friendly words for somebody in a hurry. Never about right or wrong. Clips: name + number (wait1, skip3). */
export const TEASE = {
  spin: [
    "ଚକ ଘୂରାଇବେ କି? ମଝିରେ ଟିପନ୍ତୁ!",
    "ଦେଖିବା, ଚକ କେଉଁ ପ୍ରଶ୍ନ ବାଛୁଛି! ମଝିରେ ଟିପନ୍ତୁ।",
    "ଏଇ ପ୍ରଶ୍ନଟି କଷ୍ଟ ଲାଗୁଛି କି? ମଝିରେ ଟିପି ଅନ୍ୟଟିଏ ଆଣନ୍ତୁ।"
  ],
  wait: [
    "ଓହୋ! ଉତ୍ତର ଜାଣିଛନ୍ତି କି? ନହେଲେ କାହାଣୀଟି ଶୁଣି ନିଅନ୍ତୁ।",
    "କାହାଣୀ ଏବେ ବି ବାକି ଅଛି। ଆଉ ଟିକିଏ ଶୁଣିବେ କି?",
    "ଅଧା କାହାଣୀରୁ ଚାଲିଲେ? ଶେଷ କଥାଟି ତ ଶୁଣନ୍ତୁ!"
  ],
  know: [
    "ଓହୋ! ଆଗରୁ ଜାଣିଥିଲେ କି?",
    "କାହାଣୀ ସରିବା ଆଗରୁ ଉତ୍ତର ଦେଇଦେଲେ!",
    "ବାଃ, ନିଜ ଉପରେ କେତେ ଭରସା!"
  ],
  fast: [
    "ଧୀରେ, ଧୀରେ! ଏତେ ଜୋରରେ ଗଲେ ଅର ଖସିଯିବ।",
    "ଏତେ ତରତର କାହିଁକି? ଟିକିଏ ପଢ଼ି ନିଅନ୍ତୁ।",
    "କୋଣାର୍କ ଗୋଟିଏ ଦିନରେ ଗଢ଼ା ହୋଇନଥିଲା। ଧୀରେ ଗଢ଼ନ୍ତୁ!"
  ],
  cut: [
    "ଆରେ, କାହାଣୀ ଅଧାରେ ରହିଲା! ପରେ ଆସି ଶୁଣିବେ।"
  ],
  skip: [
    "ଏଇଟି ଛାଡ଼ିଦେଲେ? ଠିକ୍ ଅଛି, ପରେ ଫେରିବା।",
    "ପ୍ରଶ୍ନଟି ଛାଡ଼ିଲେ! ସେ ଆପଣଙ୍କୁ ଅପେକ୍ଷା କରିବ।",
    "ପୁଣି ଗୋଟିଏ ଛାଡ଼ିଲେ! ତା’ର ଅର ଖାଲି ରହିଲା।",
    "ଏଇଟି ବି ଛାଡ଼ିଲେ? ମଝିରେ ଟିପନ୍ତୁ, ଚକ ନିଜେ ବାଛିଦେବ।",
    "ସବୁ ଛାଡ଼ି ଚାଲିଲେ ଆପଣଙ୍କ ଚକ କିଏ ଗଢ଼ିବ?",
    "ଆଉ ଗୋଟିଏ ଛାଡ଼ିଲେ! କେଉଁଟି ଆପଣଙ୍କ ମନକୁ ପାଇବ?"
  ],
  back: [
    "ଫେରି ଆସିବେ ତ? ଆପଣଙ୍କ ଚକ ଅପେକ୍ଷା କରିଛି।"
  ]
};
export type Mood = keyof typeof TEASE;

/** How many others chose the same answer: one, several (#), more than so many (#). Clips e1n1, e1n3, e1m20. */
export const SAME: readonly (readonly [string, string, string])[] = [
  [
    "ଆପଣଙ୍କ ଭଳି ଆଉ ଜଣେ ଏହି ଉତ୍ତର ଦେଇଛନ୍ତି!",
    "ଆପଣଙ୍କ ଭଳି ଆଉ # ଜଣ ଏହି ଉତ୍ତର ଦେଇଛନ୍ତି!",
    "ଆପଣଙ୍କ ଭଳି #ରୁ ଅଧିକ ଜଣ ଏହି ଉତ୍ତର ଦେଇଛନ୍ତି!"
  ],
  [
    "ଆଉ ଜଣଙ୍କ ମନ ଆପଣଙ୍କ ସହ ମିଳିଗଲା!",
    "ଆଉ # ଜଣଙ୍କ ମନ ଆପଣଙ୍କ ସହ ମିଳିଗଲା!",
    "#ରୁ ଅଧିକ ଲୋକଙ୍କ ମନ ଆପଣଙ୍କ ସହ ମିଳିଗଲା!"
  ],
  [
    "ଆପଣ ଏକା ନୁହଁନ୍ତି! ଆଉ ଜଣେ ବି ଏହା ବାଛିଛନ୍ତି।",
    "ଆପଣ ଏକା ନୁହଁନ୍ତି! ଆଉ # ଜଣ ବି ଏହା ବାଛିଛନ୍ତି।",
    "ଆପଣ ଏକା ନୁହଁନ୍ତି! #ରୁ ଅଧିକ ଜଣ ବି ଏହା ବାଛିଛନ୍ତି।"
  ]
];
/** Nobody has chosen it yet. Clips e0n1 to e0n3. */
export const SAME_NOBODY: readonly string[] = [
  "ଏହି ଉତ୍ତର ସବୁଠାରୁ ଆଗ ଆପଣ ଦେଲେ!",
  "ଏହା ବାଛିବାରେ ଆପଣ ପ୍ରଥମ!",
  "ଆପଣଙ୍କ ବାଟ ନିଆରା! ଏହା ଆଉ କେହି ବାଛିନାହାନ୍ତି।"
];
/** "More than # people" is said in these steps only: there is a clip for each. */
export const MANY: readonly number[] = [100, 50, 40, 30, 20, 15, 10];

/** The wheel turns by itself. Clips r1 to r3. */
export const LUCK: readonly string[] = ["ଦେଖିବା, ଚକ କେଉଁ ପ୍ରଶ୍ନ ଆଣୁଛି!","ଘୂର ରେ ଚକ, ଘୂର! ନୂଆ ପ୍ରଶ୍ନ ଆସୁଛି।","ଚକ ଘୂରିଲା! ଏବେ କେଉଁଠି ଅଟକିବ?"];

/** Part of the wheel is built. Clips s6, s12 (and half2), s18. */
export const STAGE: Readonly<Record<number, string>> = {6:"ଚକର ଏକ ଚଉଠ ଗଢ଼ା ହେଲା!",12:"ଅଧା ଚକ ଗଢ଼ା ହେଲା!",18:"ଆଉ ମାତ୍ର ଛଅଟି ଅର!"};

/** Second chance: listen now; then keep or change. Clips keep, keep2. */
export const KEEP: readonly [string, string] = ["ଏବେ କାହାଣୀ ଶୁଣନ୍ତୁ। ତା’ପରେ ଉତ୍ତର ରଖନ୍ତୁ, କିମ୍ବା ବଦଳାନ୍ତୁ।","ଏବେ କୁହନ୍ତୁ, ଏହି ଉତ୍ତର ରଖିବେ ନା ବଦଳାଇବେ?"];
