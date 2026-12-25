// What a quiz may bring of its own, besides its content. Everything has a default in the framework.
import type { Component } from "svelte";
import type { Answer, Letter } from "../../engine/rules";
import type { Sounds } from "./services/sound";

/** look.ts: drawings and sounds. It also imports the quiz's own colours (theme.css). */
export interface Look {
  sounds?: Sounds;
  /** The flame beside a name in the lobby: SVG for the box "0 0 56 52". */
  lamp?: string;
  /** The sign beside a right answer: SVG for the box "-25 -25 50 50". */
  mark?: string;
  /** The band along the top of the page: SVG for the box "0 0 1600 26". */
  edge?: string;
  /** The picture behind the lobby: its name in public/art. On the page it is --dawn, and the body has the class "dawn". */
  dawn?: string;
  /** How many milliseconds the quiz's own entrance takes to open. */
  gateOpens?: number;
  /** The name of the place with everybody's finished answers, in the address and the menu. */
  placeName?: string;
}
/** Everything stays mounted; `hidden` says when it is not on show. `passing`: it is opening, for `gateOpens` milliseconds. Its button has the id "enter"
 *  and calls `enter` with the tap; a tap anywhere else on the picture says `sure: false`, so that a double tap on the home button does not lead in again. */
export interface GateProps { hidden: boolean; passing: boolean; enter: (tap?: Event, sure?: boolean) => void }
export interface PlaceProps { hidden: boolean }

/** The board: the picture on the question screen that shows which questions are open, answered and on show, and lets one be picked. It has exactly
 *  one outer element, which gets the room above the question; with `whole` there is no question beside it. */
export interface BoardProps {
  /** How many answers each question has, what was answered, and whose story was heard. */
  choices: readonly number[]; answers: readonly Answer[]; heard: readonly boolean[];
  /** The question on show. */
  now: number;
  /** An answer is being taken, or a question is being brought. */
  locked: boolean;
  /** A story is being told: nothing can be picked, and `free` says why. */
  told: boolean;
  /** It invites: `any` can be tapped. */
  call: boolean;
  whole: boolean;
  /** It is on show, with a question that can be played. */
  live: boolean;
  /** Somebody picked question q, or one of its answers. */
  pick(q: number, a?: Letter): void;
  /** Bring me any open question. */
  any(): void;
  /** For a board that a finger moves: question q passes by; it has stopped at q. */
  passing(q: number): void; stopped(q: number): void;
  /** Whether a finger may move it now. If not, the player is told why. */
  free(): boolean;
}
/** What a board may do besides (`export function` in the component). */
export interface BoardMoves {
  /** Brings question q, and is ready when it has arrived. Until then the board is locked. */
  bring?(q: number): Promise<void>;
}
/** All answers at once, as a picture. `where`: at half of the questions, or when the answers have been sent. */
export interface WholeProps { answers: readonly Answer[]; where: "half" | "sent" }
/** One's answers looked at again. A question that is picked is shown in the list below. `marks`: which were right, if that is known. */
export interface ReviewProps { answers: readonly Answer[]; marks: readonly boolean[]; label: string; pick(q: number): void }
/** The draw: `answers` that were drawn so far, the latest at question `now` (-1: none yet). `turned`: how far it has moved, in degrees; one question
 *  is 360 / their number, and question q has arrived at -q times that. */
export interface DrawProps { answers: readonly Answer[]; now: number; turned: number; moving: boolean }
/** A small sign for somebody's finished answers, beside a name or a bar. It fills the width it is given. */
export interface SignProps { turned?: number | null }

/** screens.ts: whole screens and pictures. */
export interface Screens {
  /** The entrance, over the whole page. Default: ui/parts/Start.svelte. */
  Gate?: Component<GateProps>;
  /** Where everybody's finished answers are seen together. */
  Place?: Component<PlaceProps>;
  /** Defaults: numbered tiles (ui/slots.ts). */
  Board?: Component<BoardProps, BoardMoves>;
  Whole?: Component<WholeProps>;
  Review?: Component<ReviewProps>;
  Draw?: Component<DrawProps>;
  Sign?: Component<SignProps>;
}
