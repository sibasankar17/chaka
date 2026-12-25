// Turning a wheel with n spokes. Plain numbers: no screen and no clock, so that every rule can be tested exactly.
export const spokeOnTop = (rot: number, n: number) => ((Math.round(-rot * n / 360) % n) + n) % n;
/** The rotation that brings a spoke to the top by the shortest way. */
export const turnTo = (rot: number, q: number, n: number) => rot + ((-q * 360 / n - rot) % 360 + 540) % 360 - 180;
/** The same, but at least half a round further on. */
export const spinTo = (rot: number, q: number, n: number) => { const way = ((-q * 360 / n - rot) % 360 - 360) % 360; return rot + (way > -150 ? way - 360 : way); };
/** Heavy as stone: slow to start, slow to stop. */
export const stoneEase = (t: number) => t < .3 ? t * t / .3 : 1 - (1 - t) * (1 - t) / .7;
