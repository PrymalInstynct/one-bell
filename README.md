# ![One Bell — Self-hosted kettlebell coach. Pick a workout. Follow every rep.](docs/images/one-bell.png)

**One kettlebell, a little floor space, and a browser.** One Bell suggests three workouts each day, shows you how to do every move, and talks you through the set. Tomorrow’s picks take today’s effort into account.

[Quick start](#quick-start) · [Camera coaching](#camera-coaching) · [Voice guide](docs/voice.md) · [Development](#develop) · [Releases](https://github.com/PrymalInstynct/one-bell/releases)

## What should I train today?

Tell One Bell which bells you own and how much time you have. **Today** offers a best fit, something different, and a shorter option. Swipe to switch, swap a move, or deal yourself a fresh hand.

![Today in dark mode. Robin has a 16 kg bell and can choose On the Minute, Quick Burn, or Pocket Rocket alongside a recovery estimate and a weekly goal.](docs/images/today.png)

Choose from **12 workout formats**. Pair strength moves, race the clock in intervals, or let a deck of cards decide the next set. Most sessions include a warm-up and stretches for the muscles you used.

## See the move. Hear the cue. Count the reps.

![Three phone screens showing the exercise library, a timed two-hand swing with 38 seconds remaining, and a goblet squat practice session with the cue “Sit a little deeper.”](docs/images/training.png)

*The phone screens above use sample profiles and a simulated camera feed.*

**Learn the movement.** Drag the 3D figure to see a swing from the side. Step through the hip hinge, see which muscles are working, and check common mistakes. The library includes 42 strength moves, 12 warm-ups, and 12 stretches. The demos run locally. Optional YouTube tutorials need internet access.

**Keep both hands on the bell.** [Heart and Michael](docs/voice.md) announce the next move, rep target, and time remaining. Choose how much coaching you want and slow the voice down if you like. Adjust rests mid-workout or end early and keep the work you finished.

## Camera coaching

On a wide screen, you can compare your form with the 3D demo as you move. The pink lines follow your shoulders, hips, knees, and feet. Here, One Bell has counted two clean squats with 18 seconds left in the set.

![One Bell’s racked front squat workout. The 3D demo and a filmed lifter are both at the bottom of a squat. Pink lines trace the lifter’s pose, two green marks show clean reps, and the timeline shows a one-arm row up next.](docs/images/camera-coaching.png)

*We replayed [Taco Fleur’s Kettlebell racked squat](https://commons.wikimedia.org/wiki/File:Kettlebell_racked_squat.webm) through the camera input. The app mirrored the cropped, slowed footage and drew the pose lines. The original video and this adapted screenshot are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).*

The [optional camera](docs/camera.md) counts reps and gives form cues on 39 of the 42 strength moves. It’s off by default. Video stays on your device. Only workout statistics go to your server.

## See what’s changing

![Progress in dark mode. Robin’s training log shows weekly minutes, a calendar of training days, and totals for 29 workouts and 1,071 swings.](docs/images/progress.png)

- **Recovery** — The body map highlights muscles you’ve worked recently. One Bell uses that estimate to plan the next session. You can read the reasoning in *What this is based on*.
- **Personal records** — Turn on **Beat your best** to compare your pace with a previous effort using the same bell. Weekly goals, quests, and collectible bells give you smaller milestones along the way.
- **Shared households** — Each person gets their own plan, history, and paused workout. See the household’s combined training time for the week.

<details>
<summary><strong>Workout controls and preferences</strong></summary>

- Flag sore joints and like or hide exercises to shape future suggestions.
- In **Every minute**, tap **Done** after your reps to rest until the next minute. If time runs out, only camera-counted reps are saved. Timed holds end automatically.
- You get 30 seconds between the warm-up, exercises, and stretches, at least 12 to switch sides, and at least 20 to get down on the floor or back up. A workout against the clock leaves those pauses to you unless the camera is on.
- Set rest periods between exercises, sets, and rounds. Longer rests can mean fewer rounds to fit the time available. Use the timer button to change the remaining rests.
- Quick settings pause the workout. Focus mode keeps the next move visible. On a wide screen you can see the timeline and compare the demonstration with your camera view.
- Use **End** to save a partial set or skip to stretching. Switch profiles from **Today** or **Settings**. Voice, sound, camera, and screen preferences stay with the device.

</details>

## Quick start

Run the image with Docker. The named volume keeps your profiles and workouts across container updates.

```bash
docker volume create one-bell-data
docker run -d --name one-bell \
  -p 127.0.0.1:8080:8080 \
  -v one-bell-data:/data \
  ghcr.io/prymalinstynct/one-bell:latest
```

Open <http://localhost:8080>, create a profile, and choose your bell. The command above keeps the app on this computer. For camera access from a phone, serve the app over HTTPS on your trusted network.

> **There’s no sign-in.** Anyone who can reach the app can see and change every profile. Keep it off the public internet.

To build locally, run `docker build -t one-bell .` from the repository and use `one-bell` in place of the registry image above.

## Run

| Setting | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port of the web server |
| `DB` | `/data/onebell.db` in the image | The SQLite file with profiles and workouts |
| `ALLOWED_HOSTS` | empty, allows all | Names and addresses the app answers to, separated by commas |
| `TZ` | the container's | Time zone for the server. Days and weeks follow the clock of the phone |

The container runs as an unprivileged user and only writes to `/data`. `/healthz` answers `ok` when the database can be read.

The database is brought up to date at startup. An older app refuses a newer database, so a rollback across a database change needs the backup from before the update. To change the database, add an entry to `MIGRATIONS` in `server/store.js` and leave the old ones alone. One person's data can be downloaded in Settings.

## Contributing

This repository receives updates from the maintainer’s private development repository. Issues and pull requests are welcome on GitHub. The maintainer applies accepted changes upstream so the next sync includes them. Merging directly into GitHub’s `main` pauses automatic updates until the two copies are reconciled.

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

GitHub Actions runs the tests on changes and, when a change is published from `main`, builds the container and starts it for a smoke test. A successful release publishes the image to [GHCR](https://github.com/PrymalInstynct/one-bell/pkgs/container/one-bell), tags the image with `X.Y.Z` and `latest`, creates a `vX.Y.Z` Git tag, and publishes a [GitHub release](https://github.com/PrymalInstynct/one-bell/releases) with notes. Commit messages determine the next version.

| Commits since the last version | New version |
| --- | --- |
| A breaking change (`feat!:`, or `BREAKING CHANGE:` in the text) | Major |
| `feat:` | Minor |
| Anything else, dependency updates included | Patch |
| Only `docs:`, `test:` or `ci:` | None |

A published version never changes. Use `latest` for the newest release or pin a numbered image tag to stay on a specific version.
