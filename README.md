# One Bell

A coach for training with a single kettlebell. It deals you three workouts every day, shows each exercise on a 3D figure you can turn around, runs the timer, and remembers which muscles still need a rest.

## Quick start

Run the published image with Docker and a named volume for its database:

```bash
docker volume create one-bell-data
docker run -d --name one-bell \
  -p 127.0.0.1:8080:8080 \
  -v one-bell-data:/data \
  ghcr.io/prymalinstynct/one-bell:latest
```

Open <http://localhost:8080>. For camera access, use `localhost` or serve the app over HTTPS; browsers block camera access on ordinary HTTP network addresses. The app has no sign-in, so anyone who can open it can see and change every profile. Keep it on a trusted network.

To build locally, run `docker build -t one-bell .` from the repository and use `one-bell` in place of the registry image above.

## Features

- **Exercises:** strength moves, warm-up drills and stretches. Each has steps, common mistakes with their fix, the muscles it works, and a video from a coach on YouTube. The figure works without the internet, the videos do not.
- **Workouts:** twelve kinds, from strength pairs to a deck of cards. Most start with a warm-up and end with stretches for the muscles you used. In **Every minute**, tap **Done** when you finish your reps and rest until the next minute. If time runs out, only camera-counted reps are saved. Timed holds end automatically. Exercises can be swapped, liked, hidden or avoided because of a sore joint.
- **Today and Progress** — Swipe the workout title to switch workouts or drag the figure to rotate it. Check recovery and weekly progress on Today. Expand charts on smaller screens and choose a date range to explore past workouts.
- **Workout controls** — Quick settings pause the workout while you adjust sound, camera or rests. Focus mode keeps the next move visible and works even without browser fullscreen. On desktop, follow the workout timeline and compare your camera view with the demonstration side by side.
- **Adaptive coaching:** choose Minimal, Standard or Detailed in Voice settings. Hear a sample before training.
- **Beat your best:** challenges and timed density workouts can show your average pace against your best score for the same workout and bell. During work, see whether you are on, ahead of or behind that pace. Your first saved score sets the target. Turn **Beat your best** off before starting to hide it.
- **Rest:** choose how long to rest between exercises, sets and rounds, in Settings for every workout or on the page before a workout for that one. Longer rests mean fewer rounds where the workout allows it, so it still fits your time. During a workout, the timer button at the top changes the rests that are still to come.
- **Stopping early:** "End" saves what you have done so far, also in the middle of a set, or skips to the stretches.
- **Camera:** a webcam or phone camera counts your repetitions, ends the set and shows after each one whether it was clean, or what to change. It also says so when you do something else entirely. Clean ones in a row make a chain that pays extra points. The pose model comes with the app and runs in your browser, so no picture leaves the device. Off until you turn it on. See [docs/camera.md](docs/camera.md).
- **Voice:** two recorded voices, Heart and Michael, announce the move and rep target, timed-set progress, and camera counts and streaks, at normal or slower speed. They come with the app and sound the same on every device. See [docs/voice.md](docs/voice.md).
- **Recovery:** every set tires the muscles it uses, and about half of that is gone after a day. Tired muscles are left alone. This is our own estimate, not a measurement.
- **Reasons to come back:** weekly goals with spare weeks, daily quests, levels, badges, bells to collect, challenges with records, and minutes for the whole household.
- **Several people:** the name at the top of Today, or "Switch user" in Settings, changes who is training. A paused workout waits for the person who paused it. With more than one person the app asks who is training every time it starts; "Ask who is training" in Settings turns that off for a device. With one person it never asks.
- **Settings:** everything that can be changed is in one place, in the main menu. Voice, sounds, camera and screen belong to the device, the rest to the person.
- **Evidence:** the page "What this is based on" links every claim to its study or coach, and says which parts are our own guesses.

## Develop

```bash
npm ci
npm run dev           # the API on port 8092, the app with live reload on port 5173
npm test              # poses, workouts, player, camera, progress, texts and the server
npm run build && npm run walkthrough   # uses the app like a person would; needs Chromium (CHROMIUM names the program)
```

`npm run walkthrough` starts its own server with a throwaway database. It checks every screen for accessibility in light, dark and wide, plays a whole workout, a set of intervals, a round of box breathing and a challenge, loses the connection on the way, changes who is training, and does squats in front of a made-up camera. `node scripts/walkthrough.js first intervals` runs only those parts.

| Folder | What is in it |
| --- | --- |
| `src/data` | The movements, their videos, and the evidence |
| `src/figure` | The figure: solving a pose, building the body, drawing it |
| `src/engine` | Recovery, workouts, player, levels and quests. No screen code, all of it tested |
| `src/eye` | The camera: finding the body, counting, form, and the pose model |
| `src/voice` | Everything the coach can say, and the recordings |
| `src/app` | The screens |
| `server` | The API and the static files. Node only, no packages |

New exercises: see [docs/adding-moves.md](docs/adding-moves.md).

## Release

GitHub Actions runs the tests on changes and, when a change is published from `main`, builds the container and starts it for a smoke test. A successful release publishes the image to [GHCR](https://github.com/PrymalInstynct/one-bell/pkgs/container/one-bell), tags the image with `X.Y.Z` and `latest`, creates a `vX.Y.Z` Git tag, and publishes a [GitHub release](https://github.com/PrymalInstynct/one-bell/releases) with notes. Commit messages choose the next version:

| Commits since the last version | New version |
| --- | --- |
| A breaking change (`feat!:`, or `BREAKING CHANGE:` in the text) | Major |
| `feat:` | Minor |
| Anything else, dependency updates included | Patch |
| Only `docs:`, `test:` or `ci:` | None |

A published version never changes. Use `latest` for the newest release or pin a numbered image tag to stay on a specific version. See the [GitHub releases](https://github.com/PrymalInstynct/one-bell/releases) for release notes.

## Run

| Setting | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port of the web server |
| `DB` | `/data/onebell.db` in the image | The SQLite file with profiles and workouts |
| `ALLOWED_HOSTS` | empty, allows all | Names and addresses the app answers to, separated by commas |
| `TZ` | the container's | Time zone for the server. Days and weeks follow the clock of the phone |

The container runs as an unprivileged user and only writes to `/data`. `/healthz` answers `ok` when the database can be read.

The database is brought up to date at startup. An older app refuses a newer database, so a rollback across a database change needs the backup from before the update. To change the database, add an entry to `MIGRATIONS` in `server/store.js` and leave the old ones alone. One person's data can be downloaded in Settings.
