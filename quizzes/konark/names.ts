// Game tags, letters that sound alike, and the sample people of the demo.
/** A game tag is one word of each list, all from the world of Konark. None may hint at an answer. */
export const TAGS: readonly [readonly string[], readonly string[]] = [
  "କୋଣାର୍କ କଳିଙ୍ଗ ଉତ୍କଳ ଚନ୍ଦ୍ରଭାଗା ଅରୁଣ ସୁନେଲି ପଥର ଝଲମଲ ନିପୁଣ ଚତୁର ସାହସୀ ତେଜସ୍ୱୀ ହସକୁରା ରଙ୍ଗୀନ".split(" "),
  "କାରିଗର ଶିଳ୍ପୀ ନିହାଣ ହାତୁଡ଼ି କରତ ରନ୍ଦା ଅର ତୋରଣ କଳସ ପତାକା ଦୀପ କିରଣ ଶଙ୍ଖ ଘଣ୍ଟି ବୀଣା ବଂଶୀ ମର୍ଦ୍ଦଳ ଢେଉ".split(" "),
];

/** For finding a village typed in English letters: the English letter, then all that sound like it. */
export const ALIKE = ["kକଖ","gଗଘ","nଙଞଣନଂଁ","cଚଛ","jଜଝଯ","tଟଠତଥ","dଡଢଦଧ","pପଫ","bବଭୱଵ","mମ","rର","lଲଳ","sଶଷସ","hହ"];

export const DEMO_VILLAGES = ["ରାମପୁର","ଗୋପାଳପୁର","ନୂଆଗାଁ","ବଡ଼ଗାଁ"];
export const DEMO_PEOPLE = ["ସୁନୀତା","ରମେଶ","ମମତା","ବିକାଶ","ଲକ୍ଷ୍ମୀ","ପ୍ରକାଶ","ସସ୍ମିତା","ଦୀପକ","ଅନିତା","ମନୋଜ","ପୂଜା","ସଞ୍ଜୟ","ଗୀତା","ଅଶୋକ","ରୀନା","କୈଳାସ","ସରିତା","ଜଗଦୀଶ"];
