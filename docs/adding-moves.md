# Adding a movement

Everything about a movement is data. The app finds new entries by itself: the library, the workouts, the muscle map and the tests.

1. **Describe it.** Strength moves go in `src/data/strength.js`, warm-ups and stretches in `src/data/drills.js`. Copy a similar one. `tier` says how hard it is (1 to 4), `after` names the moves to practise first, `avoid` the joints it loads, `muscles` how much each muscle works (0 to 1), and `strain` how tiring a set is.
2. **Pose it.** A movement is a list of frames. Each frame has a pose (hips, tilt, feet, hands, bell) and the seconds to get there. The app plays every movement at the same slow speed, about a third of these times; `pace: 1` on a movement keeps real seconds, for counted breathing. `phases` names the parts of such a breath: in a workout the voice says each one and counts it, and the screen and the figure keep time with it. Write one-sided moves for the right side, the app mirrors them. `src/figure/poses.js` has poses to start from, and the top of `src/figure/solve.js` explains every field. Weight-bearing hands get `flat: true` with a place, so the palm lies down and the wrist bends. A foot or hand that moves to a new place gets `step` (lifted on the way), a swinging leg gets `swing`, and a jump gets `hop`.
3. **Look at it.** Run `npm run dev` and open <http://localhost:5173/sheet.html?ids=swing> for a contact sheet of its frames (`&left=1` mirrors them, `&angles=0,65,90` picks the views, `&moments=12` shows even steps in time, which reveals a wrong path between two good frames). `cover` in `src/data/moves.js` picks the frame for still pictures.
4. **Find a video.** Add it to `src/data/videos.js`: one clear demonstration, by a coach or a training organisation, that may be embedded.
5. **Test it.** `npm test` checks every frame and the way between them, on both sides: arms and legs reach where they should, and nothing sinks into the floor or hits the head with the bell. Joints stay within a healthy range, arms do not pass through the body, and planted hands and feet do not slide (`test/anatomy.js`). It cannot judge technique, so compare the figure with the video.

6. **Try it in front of the camera.** A strength move counted in reps is counted by the camera without extra work. Open `#/watch/<name>`, do a few, and see [camera.md](camera.md) for checking its form.

7. **Record it.** Run `uv run scripts/voice.py`, so the coach can say its name and cues. `npm test` fails until you do. See [voice.md](voice.md).

If a claim in the text comes from a study, add the study to `SOURCES` in `src/data/evidence.js` and name it in `cite`.
