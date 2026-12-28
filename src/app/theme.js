// The brand colours live in style.css. The 3D figure reads them from there, so a new scheme is one block of CSS.
const seen = new Map();
/** A colour from style.css, such as tone('pop'). Light and dark can differ. */
export function tone(name) {
  const key = `${name}|${matchMedia('(prefers-color-scheme: dark)').matches}`;
  if (!seen.has(key)) seen.set(key, getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim());
  return seen.get(key);
}

// Competition kettlebells have one colour for each weight. Only the weight picker and the competition bell use these.
const CODES = { 8: '#f59ac0', 12: '#4aa3ff', 16: '#f5c518', 20: '#a98bff', 24: '#3fc27a', 28: '#ff8a3d', 32: '#ff5a4d' };
export const codeOf = kg => CODES[Object.keys(CODES).reduce((a, b) => (Math.abs(b - kg) < Math.abs(a - kg) ? b : a))];
