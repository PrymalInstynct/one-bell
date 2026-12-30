# The camera

One Bell can watch you train through a webcam or the camera of a phone. It counts repetitions, ends a set when the last one is done, and shows after each one whether it was clean. It is off until someone turns it on, in Settings, in the player or on the practice page of a movement (`#/watch/swing`).

## Where the picture goes

Nowhere. The browser in front of you does all the work: it loads the pose model from One Bell, looks at the pictures and throws them away. The server never gets a picture, and the internet is not involved. A finished workout keeps numbers only: repetitions, how many were clean and how many it could not judge, seconds per repetition, how often each fault came up, and the length of the chains. `server/check.js` drops everything else.

So the camera must be connected to the device that shows One Bell. A camera attached to a computer running the container is not available to a browser on another device. Browsers only open a camera on a secure page: HTTPS or `localhost`, not `http://` with a network address.

## From picture to repetition

1. **`src/eye/camera.js`** opens the camera and sends a picture to a worker, up to 22 times a second. It waits for the answer before it sends the next one, so a slow device looks less often instead of falling behind.
2. **`src/eye/worker.js`** finds 33 points of the body with the pose model. It uses the graphics chip, or the processor when there is none or it is slow. The number on `data-speed` of the mirror's canvas says which, and how long a look takes. Without a graphics chip the figure is drawn by the processor too, so the figure may move in steps while the camera keeps up.
3. **`src/eye/body.js`** turns the points into measures that don't depend on where the camera stands: angles of the joints, and heights as a share of the body. The figure of the app gives the same measures.
4. **`src/eye/count.js`** knows the two ends of every movement from its figure, and where between them the person is. From one end to the other and back is a repetition. A body that looks unlike the movement doesn't count, which keeps out picking up the bell or a sip of water.
5. **`src/eye/form.js`** has the checks, and **`src/eye/coach.js`** judges every repetition with them as soon as the body has come to rest at its end, a quarter of a second to about a second after it was counted.
6. **`src/app/eye.jsx`** shows it. The voice is slower to speak than the screen: only after the same fault twice, and at most every seven seconds.

For one-sided movements the coach follows the arm that looks like the movement, so changing hands in the middle of a set is fine.

## Clean or not

Every repetition gets one of four verdicts. The word and the edge of the whole screen show it, so it can be read from three steps away. The word covers the name of the exercise, and never your picture or the figure.

| Verdict | When | Screen | Chain |
| --- | --- | --- | --- |
| Clean | More than half of the checks could be made, and none failed | Green | One longer |
| Fault | A check failed | Orange, with what to do: "Deeper", "Stand tall". The part of the body is marked in the mirror | Ends |
| Half | You turned back before one of the ends. It is not counted | Orange, "Not counted" | Ends |
| Can't tell | Too much was out of view, or seen from the wrong side | White, in smaller letters | Stays as it is |

Clean repetitions in a row make a chain, which goes on from set to set until the workout ends. Every fifth one pays: 2 points, then 4, 6, 8, and 10 from there on, at most 100 in one workout (`src/engine/chain.js`). A carry has no repetitions to add, but a fault in it ends the chain. The voice announces a chain of three or more when a rest begins. The practice page shows chains too, without points.

## Something else entirely

A movement that looks unlike the exercise is not counted, and from three steps away silence is easy to miss. So the coach also follows how often the body goes back and forth (`src/eye/lost.js`). After four rounds of steady movement and at least six seconds without a single repetition it says "That doesn't match the exercise. Watch the figure", and then the first cue of the exercise. Picking up the bell, walking about or a few tries stay below that. It takes as long again before it says so once more.

It stays silent in exercises on the back, plank drags, get-ups, windmills and seated twists: their own movement, or a body that is half hidden, would set it off. It also often misses someone who does a floor exercise instead of a standing one. A similar exercise, like a two-hand row instead of a one-hand row, may simply be counted.

## Between two exercises

Nothing is counted during a rest or a countdown. Where a workout goes straight from one exercise or side to the next, a countdown of 5 to 10 seconds comes in between while the camera is on. Changing sides gets at least 12 seconds, and getting down or up 20, with or without a camera (`src/engine/turns.js`). Only a workout against the clock leaves that to you when the camera is off. In workouts against the clock it runs on the clock.

## The size of the picture

Nothing has to be set. The app asks for 1080p at 30 pictures a second and at least 20, then reads what the camera can do (`src/eye/lens.js`). The largest picture shows the shape of the sensor, 4:3 or 16:9, and the app uses that shape, because any other cuts something off. A phone that is held upright gives an upright picture, and the mirror takes the shape of whatever comes, also when the phone is turned.

While it runs, the app counts the pictures that really arrive. Below 20 a second for about six seconds it steps down, from 1080p to 720p to 480p. When a smaller picture is no faster it goes back: a dark room slows a camera down at any size. So 20 a second is the aim and not a promise. A browser that doesn't tell what the camera can do gets 16:9.

The pose model gets a copy of at most 480 points on the short side, so a large picture costs the count nothing.

## Where to stand

Three steps away, so that you are in view from head to feet. The app says which way to turn: halfway to the side for most movements, side-on for rows and push-ups. From there it can make every check of that movement. Straight from the front it can't see how far you bend or lean, and from the side it can't see your knees fall inward or your shoulders tilt.

## What the checks look for

| Remark | Fault when |
| --- | --- |
| Deeper | The legs stop a fifth or more above the depth of the figure (lunges: a sixth) |
| Hips back | At the bottom of a hinge the knees bend past 100 degrees while the trunk stays above 35 degrees |
| Stand tall | The legs are more than a fifth short of standing |
| Don't lean back | The trunk leans back more than 21 degrees at the top |
| Lock it out | The elbow stays below 135 degrees at the top |
| Arm straight | The arm that holds the bell up is bent below 132 degrees |
| Chest still | The trunk rises more than 26 degrees with the pull |
| Fold further | The trunk is less than 28 degrees forward before the pull |
| Tip further | The trunk is less than 45 degrees forward at the bottom of a single-leg deadlift |
| Leg long | The knee of the lifted leg is bent below 130 degrees at the bottom of a single-leg deadlift |
| Hips higher | The hips stop more than a fifth below the top of the weighted bridge |
| Feet closer | The knees open past 118 degrees at the top of the weighted bridge |
| Arms long | The elbows bend below 108 degrees at the far end of a pullover |
| Hips down | The hips lift by about a tenth of the body's length as the bell goes back in a pullover |
| Over your chest | A pullover turns around more than a quarter of the way before the bell is above the chest |
| Hips in line | The hips hang or stick out by about a tenth of the body's length |
| Knees out | The knees are closer together than three quarters of the feet |
| Shoulders level | The shoulders tilt 14 degrees more than those of the figure |
| Slower down | The way down takes less than 0.4 seconds |

## No voice?

The voice is recorded and comes with the app, see [voice.md](voice.md). It needs one tap on the page before it may speak. The practice page and the settings say so when it did not load and the browser has no voice of its own.

## What it can't do

- It is off by 10 to 15 degrees. The limits in `form.js` are wide for that reason: it finds a clear fault, not a small one. It doesn't see the grip, a rounded back or how heavy the bell feels, and it is no protection from injury.
- A halo is counted each time the bell is back in front of the chest, in either direction. The camera can’t see the bell or the hands behind the head, so it never calls a halo the wrong exercise. This is only tested with a made-up person. Face the camera: from the side it misses some.
- Movements around the hips and legs (slingshot, figure eight), carries, warm-ups and stretches are not counted.
- In a pullover it can't see the lower back arch while the hips stay down, which is the most common mistake. It never says to reach further, because how far is right depends on the ribs.
- Seated twist, dead bug pullover and sit-up and press are counted, but their form is not checked. The app says so on their pages.
- An arm that stops just short of straight often gets through. In a test with the shake of the recordings, a press that ends at 117 degrees is nearly always noticed, one at 126 about every second time, although the limit is 135. It is worst from halfway to the side: facing the camera shows the arm better, but hides whether you lean back.
- A hinge that is all knees looks so little like a high pull or a snatch that it isn't counted at all.
- Picking up the bell for thrusters may count as the first one.
- It follows one person. Someone who walks through the picture can disturb it.
- Putting the bell down after a swing or a deadlift looks like half a repetition and may add one in a set on time. Sets with a target have ended by then.
- `test/eye.test.js` uses recorded points of a real coach for five movements. The others are only tested with a made-up person who moves like the figure (`test/person.js`), so try a new one yourself. In slow lifts that person shakes about twice as much as the recordings, so small mistakes are found more often than those tests suggest. All five films show good form: that real mistakes are found is not tested.

## Changing it

A new movement is counted without any work, because its figure says how it goes. To check form as well, add its name to the `for` list of a check. A new check is one entry in `CHECKS`: a remark to say, a text for the list, a word for across the room, the parts of the body to mark, and a test that returns `null` when it can't tell. `test/wrong.js` makes each mistake on purpose, and `test/eye.test.js` tries every check on every movement in its list, from where the app tells people to stand. Add your mistake there.

## The model and its library

| What | Version | From |
| --- | --- | --- |
| `src/eye/model/pose_landmarker_full.task` | float16, version 1 | [MediaPipe models](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker#models), Apache 2.0 |
| `@mediapipe/tasks-vision` | 0.10.35, exactly | npm, Apache 2.0 |

**Don't update the library without looking.** Version 1.5.0 sends figures about its use to `odml.pa.googleapis.com`; 0.10.35 doesn't. A test looks for such addresses in the installed files, and the `Content-Security-Policy` of the server blocks requests to other websites in any case. Another test holds the checksum of the model.

The policy also allows `'wasm-unsafe-eval'`, which the library needs to run. It doesn't allow running text as JavaScript.
