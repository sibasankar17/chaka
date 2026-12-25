// Every word on the game's screens, in one place for proofreading. Odia only; # stands for a number.
// What the game says while somebody plays is in lines.ts, the questions in questions.ts.
export const FAMILY = "ବଢ଼େଇକୁଳ ସୂତାରବଂଶ", GATHERING = "ପରିବାର ସମାବେଶ", TITLE = `${FAMILY} ${GATHERING}`;
export const SHRINE = "ମା’ ରାମଚଣ୍ଡୀ ପୀଠ", AT_SHRINE = "ମା’ ରାମଚଣ୍ଡୀଙ୍କ ପୀଠ";

/** The four answers as people see them. */
export const KA = "କଖଗଘ";

export const NAV = { lobby: "ଅଗଣା", konark: "କୋଣାର୍କ", board: "ବିଜେତା" };

export const COMMON = {
  clear: "ଲିଭାନ୍ତୁ", close: "ବନ୍ଦ କରନ୍ତୁ", back: "← ପଛକୁ", again: "ପୁଣି", change: "ବଦଳାନ୍ତୁ", understood: "ଠିକ୍ ଅଛି",
  writeHere: "ଏଠାରେ ଲେଖନ୍ତୁ", rollWheel: "ଚକ ଗଡ଼ାନ୍ତୁ", home: "ଅଗଣାକୁ ଫେରନ୍ତୁ", points: "ପଏଣ୍ଟ",
};

export const GATE = { enter: "ଭିତରକୁ ଆସନ୍ତୁ" };

export const FORM = {
  village: "ଗ୍ରାମ (ଲେଖନ୍ତୁ କିମ୍ବା ବାଛନ୍ତୁ)", tag: "ଖେଳ ନାମ (ବଦଳାଇ ପାରିବେ)", name: "ନାମ",
  seen: "ଏହି ନାମ ସମସ୍ତେ ଦେଖିବେ।", otherTag: "ଅନ୍ୟ ଖେଳ ନାମ", whose: "ଏହି ଚକ କାହାର?",
};

export const PREFS = {
  title: "ସେଟିଂ", voice: "କାହାଣୀର ସ୍ୱର", female: "ନାରୀ", male: "ପୁରୁଷ", textOnly: "କେବଳ ଲେଖା",
  auto: "କାହାଣୀ ଆପେ ଆସିବ", sound: "ଶବ୍ଦ", awake: "ସ୍କ୍ରିନ୍ ଖୋଲା ରଖନ୍ତୁ", full: "ପୂରା ସ୍କ୍ରିନ୍",
  stocked: "ସବୁ ଫୋନରେ ରହିଲା। ନେଟ୍ ନଥିଲେ ବି ଖେଳ ଚାଲିବ।", stocking: "ଫୋନରେ ରଖାଯାଉଛି: #%",
};

export const LOBBY = {
  another: "ଆଉ ଜଣେ ଖେଳିବେ?", whichVillage: "ଆପଣ କେଉଁ ଗ୍ରାମର?", ready: "ଆପଣ ପ୍ରସ୍ତୁତ!", come: "ଆସନ୍ତୁ, ଚକ ଗଢ଼ିବା!",
  closed: "ଚକ ଗଢ଼ା ଶେଷ!", results: "ଫଳ ବାହାରିଛି!",
  sayForm: "୨୪ଟି ପ୍ରଶ୍ନରେ ନିଜ ଚକ ଗଢ଼ନ୍ତୁ। ସବୁ ଚକ ମିଶି ହେବ ଆମ କୋଣାର୍କ।", sayWait: "ଖେଳ ଆପେ ଆରମ୍ଭ ହେବ। ଏହି ପୃଷ୍ଠା ଖୋଲା ରଖନ୍ତୁ।",
  sayClosed: "ଏବେ ସୂର୍ଯ୍ୟ ଚକ ଘୂରିବ। ଖେଳ ବନ୍ଦ କରନ୍ତୁ ନାହିଁ।",
  start: "ଖେଳ ଆରମ୍ଭ କରନ୍ତୁ", resume: "ଖେଳ ଜାରି ରଖନ୍ତୁ", join: "ଯୋଗ ଦିଅନ୍ତୁ", board: "ଫଳ ଦେଖନ୍ତୁ",
  wipe: "ସବୁ ଲିଭାଇ ନୂଆ ଚକ", wipeSure: "ସବୁ ଉତ୍ତର ଲିଭିଯିବ। ପୁଣି ଛୁଅନ୍ତୁ", untilStart: "ଆରମ୍ଭ ହେବାକୁ ବାକି", lampsLit: "ଟି ଦୀପ ଜଳୁଛି",
  onPaper: "କାଗଜରେ ଖେଳିବେ?", paperWait: "ଖେଳ ଆରମ୍ଭ ହେଲେ ଏଠାରେ ଚକର ଫଟୋ ଉଠାନ୍ତୁ।", paperPhoto: "ଚକର ଫଟୋ",
};

export const PLAY = {
  wheel: "ଆପଣଙ୍କ ଚକ", spinLabel: "ଚକ ଘୂରାଇ ନୂଆ ପ୍ରଶ୍ନ ଆଣନ୍ତୁ", newQuestion: "ନୂଆ ପ୍ରଶ୍ନ", story: "କାହାଣୀ",
  prev: "‹ ପଛକୁ", next: "ଆଗକୁ ›", keep: "ରଖନ୍ତୁ ›", guess: "ଚକର ଅନୁମାନ", thinking: "ଚକ ଭାବୁଛି",
  answerFirst: "ପ୍ରଥମେ ଉତ୍ତର, ତା’ପରେ କାହାଣୀ", hear: "କାହାଣୀ ଶୁଣନ୍ତୁ", read: "କାହାଣୀ ପଢ଼ନ୍ତୁ",
  ready: "ଆପଣଙ୍କ ଚକ ପ୍ରସ୍ତୁତ!", halfRest: "ବାଃ! ଟିକିଏ ବିଶ୍ରାମ ନିଅନ୍ତୁ।", halfSoon: "ଚକ ପ୍ରାୟ ତିଆରି!",
};

/** One-off messages in the header. */
export const SAY = {
  last: "ଏଇଟି ଶେଷ ପ୍ରଶ୍ନ!", listening: "କାହାଣୀ ଚାଲିଛି। ସରିଲେ ଚକ ଘୂରିବ।", arrived: "ପ୍ରଶ୍ନ # ଆସିଲା!",
  thrice: "ଏକା ଅକ୍ଷର ତିନି ଥର! ଚାହିଁଲେ ବଦଳାଇ ପାରିବେ।", answerFirst: "ଏଥର ପ୍ରଥମେ ଉତ୍ତର, ତା’ପରେ କାହାଣୀ।",
  autoHint: "ସବୁ କାହାଣୀ ଆପେ ଶୁଣିବାକୁ, ଉପର ଡାହାଣ ଚିହ୍ନଟି ଛୁଅନ୍ତୁ।",
  first: "କାହାଣୀ ଶୁଣନ୍ତୁ। ତା’ପରେ ଯେଉଁଟି ଠିକ୍ ଲାଗୁଛି, ସେଇଟି ଚୟନ କରନ୍ତୁ।",
};

export const NOTICE = {
  outbox: "#ଟି ଚକ ଇଣ୍ଟରନେଟ୍ ଆସିଲେ ଯିବ।", soon: "କୁଇଜ୍ ଶୀଘ୍ର ଆରମ୍ଭ ହେବ।", caught: "ଆପଣଙ୍କ ଚକରେ ସୂର୍ଯ୍ୟ! +#",
  sunSoon: "ସୂର୍ଯ୍ୟ ଚକ ଏବେ ଘୂରିବ! ଖେଳ ବନ୍ଦ କରନ୍ତୁ ନାହିଁ।",
};

/** Why the server did not take a wheel. */
export const WHY: Readonly<Record<string, string>> = {
  not_open: "କୁଇଜ୍ ଖୋଲା ନାହିଁ।", name_used: "ଏହି ନାମ ଆଗରୁ ଅଛି। ପୂରା ନାମ ଲେଖନ୍ତୁ।",
  sheet_used: "ଏହି କାଗଜ ଆଗରୁ ଯୋଡ଼ି ହୋଇସାରିଛି।", bad_name: "ନାମ ଓ ଗ୍ରାମ ଲେଖନ୍ତୁ।", full: "ଖେଳ ପୂର୍ଣ୍ଣ।",
};
export const WHY_ELSE = "ଯୋଡ଼ି ହେଲା ନାହିଁ। ସ୍ୱେଚ୍ଛାସେବୀଙ୍କୁ କୁହନ୍ତୁ।";

export const ROLL = {
  placed: "ଆପଣଙ୍କ ଚକ କୋଣାର୍କରେ ଲାଗିଲା!", sun: "ସମସ୍ତଙ୍କ ଚକ ସରିଲେ ସୂର୍ଯ୍ୟ ଚକ ଘୂରିବ।",
  yours: ["ଆପଣ ପ୍ରଶ୍ନ ", "ରେ “", "” ବାଛିଛନ୍ତି। ଚକ ସେଠାରେ ଅଟକିଲେ ଆପଣଙ୍କୁ "] as const,
  then: "ତା’ପରେ ଫଳ ବାହାରିବ। ଖେଳ ବନ୍ଦ କରନ୍ତୁ ନାହିଁ।", late: "ଇଣ୍ଟରନେଟ୍ ନାହିଁ। ଏହି ଫୋନରେ ରଖାଗଲା।",
  see: "କୋଣାର୍କ ଦେଖନ୍ତୁ", nextPaper: "ପର କାଗଜ",
};

export const KONARK = {
  title: "ଆମ ପୂର୍ବଜ କୋଣାର୍କ ଗଢ଼ିଥିଲେ। ଆଜି ଆମେ ପୁଣି ଗଢ଼ିବା।", none: "ପ୍ରଥମ ଚକ କାହାର ହେବ?", count: ["ମନ୍ଦିରରେ ", "ଟି ଚକ ବସିଛି"] as const,
  picture: "କୋଣାର୍କ ସୂର୍ଯ୍ୟ ମନ୍ଦିର", flank: ["ପଟ ", " · ଛୁଇଁଲେ ଆର ପଟ"] as const, add: "+ ଚକ",
};

export const BOARD = {
  leading: "କେଉଁ ଗ୍ରାମ ଆଗରେ?", firstWheel: "ପ୍ରଥମ ଚକ ଆପଣ ଗଢ଼ନ୍ତୁ!", built: "ଗଢ଼ା", rightAnswer: "ଠିକ୍ ଉତ୍ତର", right: "ଠିକ୍", sun: "ସୂର୍ଯ୍ୟ", own: "ନିଜେ",
  sunWheel: "ସୂର୍ଯ୍ୟ ଚକ", howSun: "ସୂର୍ଯ୍ୟ ଚକ ଗୋଟିଏ ପ୍ରଶ୍ନର ଗୋଟିଏ ଉତ୍ତରରେ ଅଟକିବ। ତାହା ବାଛିଥିବା ସମସ୍ତଙ୍କୁ +୧୦।", howEnd: "ସମସ୍ତଙ୍କ ଖେଳ ସରିଲେ ଏଠାରେ ଫଳ ବାହାରିବ।",
  wait: "ଟିକିଏ ଅପେକ୍ଷା କରନ୍ତୁ", waitSun: "ସୂର୍ଯ୍ୟ ଚକ ଗୋଟିଏ ପ୍ରଶ୍ନର ଗୋଟିଏ ଉତ୍ତରରେ ଅଟକିବ। ତାହା ବାଛିଥିବା ସମସ୍ତଙ୍କୁ +୧୦!",
  landed: ["ପ୍ରଶ୍ନ ", ", ଉତ୍ତର "] as const, hands: "ଏହା ବାଛିଥିଲେ? ହାତ ଟେକନ୍ତୁ!", hits: "ଟି ଚକକୁ +୧୦", got: "ଆପଣ ପାଇଲେ! +#", missed: "ଏଥର ନୁହେଁ…", total: "ମୋଟ",
  spin: "ଘୂରାନ୍ତୁ", reveal: "ଫଳ ଘୋଷଣା", race: "ଚକ ଦୌଡ଼!", won: "ଜିତିଲେ!", sample: "ନମୁନା ସ୍କୋର",
  twins: "ଯୋଡ଼ି ଚକ", twinsSame: "ଟି ଅର ସମାନ। ଦେଖା କରନ୍ତୁ!", cup: "ଗ୍ରାମ କପ୍", cupAverage: ["ହାରାହାରି ", " · ", "ଟି ଚକ"] as const,
};

export const OWN = {
  title: "ଆପଣଙ୍କ ଚକ", see: "ଆପଣଙ୍କ ଚକ ଦେଖନ୍ତୁ", whose: "କାହାର ଚକ?", tip: "ଚକ ଘୂରାନ୍ତୁ! ଅର ଛୁଇଁଲେ ତା’ର ପ୍ରଶ୍ନ ଆସିବ।", winners: "ବିଜେତା ଦେଖନ୍ତୁ",
  place: "ସ୍ଥାନ", placeOf: "ଟି ଚକ ଭିତରେ ସ୍ଥାନ ", lamps: "ଯେଉଁ ଅରରେ ଦୀପ ଜଳୁଛି, ତା’ର ଉତ୍ତର ଠିକ୍।", coming: "ଠିକ୍ ଉତ୍ତର ଆସୁଛି…",
  later: "ଫଳ ବାହାରିଲେ ଠିକ୍ ଉତ୍ତର ଏଠାରେ ଦେଖାଯିବ।", blank: "ଏହି ଅରଟି ଖାଲି ଥିଲା।", yourRight: "ଆପଣଙ୍କ ଉତ୍ତର ଠିକ୍!", yours: "ଆପଣଙ୍କ ଉତ୍ତର", right: "ଠିକ୍ ଉତ୍ତର",
};

export const PAPER = {
  title: "କାଗଜରୁ ଖେଳକୁ", steps: ["ପଢ଼ନ୍ତୁ", "ରଙ୍ଗ କରନ୍ତୁ", "ଫଟୋ", "ଖେଳ!"], noPhone: "ଫୋନ୍ ନାହିଁ? ସ୍ୱେଚ୍ଛାସେବୀଙ୍କୁ କାଗଜ ଦିଅନ୍ତୁ।",
  see: "ଦେଖନ୍ତୁ", print: "ପ୍ରିଣ୍ଟ", first: "ପ୍ରଥମ ନମ୍ବର", many: "କେତେ?", front: "ସାମ୍ନା", back: "ପଛ", name: "ନାମ :", village: "ଗ୍ରାମ :", wheel: "ଉତ୍ତର ଚକ",
  overleaf: "ପଛ ପଟର ଚକରେ ଉତ୍ତର ରଙ୍ଗ କରନ୍ତୁ।", colourOne: "ପ୍ରତି ପ୍ରଶ୍ନ ପାଇଁ ଗୋଟିଏ ଗୋଲ ରଙ୍ଗ କରନ୍ତୁ।",
  scan: "ମଝିରେ ଥିବା QR ସ୍କାନ୍ କରନ୍ତୁ, ତା’ପରେ ଚକର ଫଟୋ ଉଠାନ୍ତୁ।", keep: "ଏହି କାଗଜ ସାଙ୍ଗରେ ରଖନ୍ତୁ।", keepWhy: "ସୂର୍ଯ୍ୟ ଚକ ଘୂରିବା ବେଳେ ଦରକାର ହେବ।",
};

export const SCAN = {
  title: "ଆପଣଙ୍କ ଚକ ଦେଖାନ୍ତୁ!", photo: "ଫଟୋ", sample: "ନମୁନା", noCorners: "ଚାରି କୋଣର କଳା ଚିହ୍ନ ଦେଖାଯାଉନାହିଁ। ପୁଣି ଫଟୋ ଉଠାନ୍ତୁ।",
  blanks: "#ଟି ଖାଲି ଅଛି", allRead: "ସବୁ ୨୪ଟି ପଢ଼ିଲି!", which: "ପ୍ରଶ୍ନ #: କେଉଁଟି?", none: "କିଛି ନୁହେଁ",
};
