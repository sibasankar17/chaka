// The pictures a quiz may bring (own.ts, Screens), or the plain ones.
import screens from "virtual:screens";
import PlainBoard from "./plain/Board.svelte";
import PlainDraw from "./plain/Draw.svelte";
import PlainReview from "./plain/Review.svelte";
import PlainSign from "./plain/Sign.svelte";
import PlainWhole from "./plain/Whole.svelte";

export const Board = screens.Board ?? PlainBoard, Whole = screens.Whole ?? PlainWhole, Review = screens.Review ?? PlainReview, Sign = screens.Sign ?? PlainSign, Draw = screens.Draw ?? PlainDraw;
