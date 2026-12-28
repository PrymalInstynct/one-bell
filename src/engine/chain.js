// Chains of clean repetitions, worked out from the marks of the coach: a letter for each repetition (see MARK in eye/coach.js).
// A mistake or half a repetition breaks a chain. One the camera could not judge neither adds to it nor breaks it.
const BREAK = /[xh]/;
const cleanOf = marks => marks.split('c').length - 1;
/** How long each chain was, in order; the last one may still go on. */
export const chains = marks => marks.split(BREAK).map(cleanOf);
/** Clean repetitions in a row up to now. */
export const chain = marks => chains(marks).at(-1);

export const WORTH = 3; // from here on a chain is worth saying
/** The chain to announce in a rest, given how many marks were there the last time: 0 when nothing clean came since, or too little. */
export const news = (marks, heard) => { const n = chain(marks); return n >= WORTH && marks.slice(heard).includes('c') ? n : 0; };

export const LINK = 5; // every fifth one in a row pays
export const MOST = 100; // points in one workout
/** Points for a chain of `n`: 2 for the first five, 4 for the next, then 6, 8, and 10 from there on. */
const pays = n => { let sum = 0; for (let k = 1; k <= Math.floor(n / LINK); k++) sum += Math.min(10, 2 * k); return sum; };
export const bonus = (list = []) => Math.min(MOST, list.reduce((sum, n) => sum + pays(n), 0));
/** The chains worth keeping. */
export const kept = marks => chains(marks).filter(n => n >= LINK);
