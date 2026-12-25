// The answer wheel on paper: a card of 1000 x 1000 units. What is printed here is what photo.ts reads.
import { STEP } from "./rules";

export const SITE = "https://sibasankar17.github.io/chaka/";   // printed in every QR; keep it 45 characters or less
export const RINGS = [195, 255, 315, 375], BEAD = 19;          // distance of the four circles from the middle; their size
/** Corner squares, and the small key square that tells which corner is the first. */
export const CORNERS = [[60, 60], [940, 60], [940, 940], [60, 940]] as const, KEYS = [[135, 60], [940, 135], [865, 940], [60, 865]] as const;

export type Point = readonly [number, number];
export const rad = (d: number) => d * Math.PI / 180;
export const polar = (r: number, d: number): [number, number] => [500 + r * Math.cos(rad(d - 90)), 500 + r * Math.sin(rad(d - 90))];
export const beadAt = (q: number, a: number) => polar(RINGS[a], q * STEP);

export const sheetId = (n: number) => "K" + String(n).padStart(4, "0");
export const checksum = (id: number) => ((id * 37 + 0x5B) ^ (id >> 5)) & 255;
/** The sheet's number in 24 marks round the rim: 1011, 12 bits of number, 8 bits of checksum. */
export function rimBits(id: number): number[] {
  const b = [1, 0, 1, 1];
  for (let i = 11; i >= 0; i--) b.push(id >> i & 1);
  for (let i = 7; i >= 0; i--) b.push(checksum(id) >> i & 1);
  return b;
}
