// Which picture to ask a camera for. No list of devices: the camera says what it can do, and its real speed is measured.
/** The short side of a picture, best first. */
export const SIZES = [1080, 720, 480];
/** Pictures a second: less than this is too few to follow a swing. */
export const ENOUGH = 20;
const WIDE = 16 / 9, CLASSIC = 4 / 3;

/** 4:3 or 16:9, whichever is closer. Upright or lying makes no difference. */
export const nearest = (w, h) => { const r = Math.max(w, h) / Math.min(w, h); return Math.abs(r - CLASSIC) < Math.abs(r - WIDE) ? CLASSIC : WIDE; };
/**
 * What to ask for. Always lying: a phone that is held upright turns the picture itself.
 * `resizeMode` keeps the browser from cutting a picture out of a larger one. With `strict` the camera has to be fast enough.
 */
export const wish = (shape = WIDE, short = SIZES[0], strict = true) => ({
  width: { ideal: Math.round(short * shape) }, height: { ideal: short }, frameRate: strict ? { min: ENOUGH, ideal: 30 } : { ideal: 30 }, resizeMode: { ideal: 'none' },
});
/** The shape of the sensor, from the largest picture it can take: any other shape would cut something off. Null when the browser doesn't tell. */
export const sensor = can => (can?.width?.max > 0 && can?.height?.max > 0 ? nearest(can.width.max, can.height.max) : null);

const SPAN = 3, GAP = 1; // seconds: how long to count, and the pause after which counting starts again (a page in the background)
/**
 * Finds out whether the camera keeps up. `see(shown, time, short)` takes the number of pictures so far, the time in seconds and the short side of the picture.
 * It answers with another short side to try, or null. Twice too slow in a row is a step down. If that doesn't help, the light is
 * to blame and not the size, so it goes back up and leaves it there.
 */
export function pace() {
  let from = null, last = null, slow = 0, before = null, done = false;
  return (shown, time, short) => {
    if (done) return null;
    if (!from || time - last > GAP) { from = { shown, time }; last = time; return null; }
    last = time; if (time - from.time < SPAN) return null;
    const rate = (shown - from.shown) / (time - from.time); from = { shown, time };
    if (rate >= ENOUGH * 0.95) { slow = 0; before = null; return null; }
    if (++slow < 2) return null;
    slow = 0;
    if (before && rate < before.rate * 1.15) { done = true; return before.short; }
    const next = SIZES.find(s => s < short); if (!next) { done = true; return null; }
    before = { rate, short }; return next;
  };
}
/** The size of the copy that the pose model gets. It works on a small square, so more would only take time. */
export const copy = (w, h) => { const k = Math.min(1, 480 / Math.min(w, h)); return { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k) }; };
