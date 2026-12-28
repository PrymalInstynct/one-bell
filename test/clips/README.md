# Recorded movements

Points of the body from five films, found by the pose model of the app, ten times a second. The tests count the repetitions in them. There are no pictures in here.

The films are by Taco fleur on Wikimedia Commons, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0). These files are derived from them and have the same licence.

| File | Film |
| --- | --- |
| `swing.json` | [Kettlebell Swing Hip Hinge Style](https://commons.wikimedia.org/wiki/File:Kettlebell_Swing_Hip_Hinge_Style.webm) |
| `one-hand-swing.json` | [Single arm kettlebell swings](https://commons.wikimedia.org/wiki/File:Single_arm_kettlebell_swings.webm) |
| `squat.json` | [Kettlebell racked squat](https://commons.wikimedia.org/wiki/File:Kettlebell_racked_squat.webm) |
| `floor-press.json` | [Kettlebell Chest Press](https://commons.wikimedia.org/wiki/File:Kettlebell_Chest_Press.webm) |
| `row.json` | [Kettlebell Bent-over Dead Rows (side view)](https://commons.wikimedia.org/wiki/File:Kettlebell_Bent-over_Dead_Rows_(side_view).webm) |

Each look is `null` when nobody was found, or 19 points in a row (0, 7, 8, 11 to 16 and 23 to 32 of the [pose model](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)). A point is six whole numbers: x, y and z in millimetres, x and y on the picture in thousandths, and how well it was seen in percent.
