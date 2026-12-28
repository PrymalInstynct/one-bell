# The voice

The coach speaks with recordings, not with the voice of the browser: that one differs on every device, and on some it is hard to understand. The recordings were made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open speech model (Apache 2.0). It runs on your own computer when you record, and never on the server or the phone.

- **`src/voice/lines.js`** has every sentence the coach can say, and puts announcements together from them: "Rest.", "Next: Goblet squat.", "8 reps."
- **`src/voice/*.bin`** are the recordings: one file for each voice and speed, with a list of its sentences and an MP3 for each. The app loads the chosen one when it opens and keeps it in memory, so it goes on talking without a connection.
- **`src/app/sound.js`** plays them. When a sentence has no recording, or the file did not load, the browser's own voice says it.

The coach announces the exercise and target, calls out pauses, and reminds you what to do when you resume. The uneven push-up challenge includes a reminder to switch hands halfway through. The final countdown uses beeps. The camera can call out rep counts and clean streaks through 999 using recorded number clips.

In Every minute workouts, tap **Done** when you finish your reps. If the minute ends first, only reps counted by the camera are saved. A timed hold switches to rest automatically. The next set starts on the next minute.

## Adaptive coaching

In Settings, choose Voice detail and listen to a sample set. The choice stays on this device. Minimal keeps exercise changes, breathing, time calls and form corrections. Standard adds tips, camera counts and streaks. Detailed repeats technique reminders on later sets and includes extra cues when available.

## Beat your best

Challenges and timed density workouts can show progress against the best score with the same bell. Challenges match by event. Density workouts also match the duration and ordered exercises. The diary stores final scores, so the comparison assumes an even pace. Without a camera count, challenges show how many reps would match that pace by now. With no previous score, the workout screen explains that the first saved score will set the target. Turn **Beat your best** off there to hide pace comparisons for that workout.

## After changing a text

```bash
uv run scripts/voice.py          # records what is new and drops what nobody says any more
uv run scripts/voice.py --all    # everything again, after a change to a voice or its speed
```

This needs [uv](https://docs.astral.sh/uv/) and downloads the model (340 MB) the first time. `npm test` fails when a sentence has no recording. It also plays whole workouts of every kind and checks that each movement is announced. It can't hear how a recording sounds, so listen to new ones in the app.

To add a voice, give it a name in `PACKS` in `scripts/voice.py`, in `VOICES` in `src/app/sound.js` and in `SPEAKERS` in `src/app/pages/Settings.jsx`.
