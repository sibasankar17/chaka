// Turning a wheel with a finger. It runs on for a while, heavy as stone, and then it comes to rest.
import { calm } from "../../web/src/services/env";

export interface Turning {
  /** What turns: its middle is the middle of the turn. */
  box(el: HTMLElement): Element;
  by(degrees: number): void;
  /** It has stopped. `animate` moves it the last bit: the frame is drawn again as long as it returns true. */
  rest(animate: (frame: (now: number) => boolean) => void): void;
  /** Whether it can be touched at all; whether a finger may begin to turn it. */
  free?(): boolean; may?(): boolean;
  /** While it runs on: something else moves it now. */
  taken?(): boolean;
  held?(on: boolean): void;
  /** A touch that did not turn it: at so many degrees, 0 is to the right. */
  tap?(degrees: number): void;
  /** Speeds in degrees per millisecond: the most, the least to run on, and the end; `keep`: what is left of it after a millisecond. */
  most: number; least: number; end: number; keep: number;
}
export const turned = (o: Turning) => (el: HTMLElement) => {
  let down: { id: number; x: number; y: number; a: number; t: number; v: number; drag: boolean; ran: boolean } | null = null, raf = 0;
  const angle = (e: PointerEvent) => { const b = o.box(el).getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  const animate = (frame: (now: number) => boolean) => { const f = (now: number) => { raf = 0; if (frame(now)) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  const press = (e: PointerEvent) => {
    if (down || e.button || o.free && !o.free()) return; const ran = !!raf; cancelAnimationFrame(raf); raf = 0;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, a: 0, t: 0, v: 0, drag: false, ran };
  };
  const move = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    if (!down.drag) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return; if (o.may && !o.may()) { down = null; return; }
      down.drag = true; down.a = angle(e); down.t = e.timeStamp; el.setPointerCapture(e.pointerId); o.held?.(true); return;
    }
    const a = angle(e), d = ((a - down.a) % 360 + 540) % 360 - 180, dt = Math.max(1, e.timeStamp - down.t);
    down.v = down.v * .6 + d / dt * .4; down.a = a; down.t = e.timeStamp; o.by(d);
  };
  const up = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return; const was = down; down = null;
    if (!was.drag) { if (was.ran) o.rest(animate); else if (e.type === "pointerup") o.tap?.(angle(e)); return; }
    o.held?.(false); let v = calm || e.timeStamp - was.t > 90 ? 0 : Math.max(-o.most, Math.min(o.most, was.v)), t = performance.now();
    if (Math.abs(v) < o.least) return o.rest(animate);
    animate(now => {
      if (o.taken?.()) return false; const dt = Math.min(40, Math.max(0, now - t)); t = now; o.by(v * dt); v *= Math.pow(o.keep, dt);
      if (Math.abs(v) > o.end) return true; o.rest(animate); return false;
    });
  };
  const all = { pointerdown: press, pointermove: move, pointerup: up, pointercancel: up };
  for (const [k, f] of Object.entries(all)) el.addEventListener(k, f as EventListener);
  return () => { cancelAnimationFrame(raf); for (const [k, f] of Object.entries(all)) el.removeEventListener(k, f as EventListener); };
};
