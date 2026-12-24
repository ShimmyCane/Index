# Learning candy colours from photos

The page reads candy with fixed colour rules. This script learns the colours from real photos instead, and says honestly whether that reads better.

## Photos to take (about 20; send 5 first)

- Real Skittles on a real graham cracker, held flat above, the cracker filling most of the picture.
- Light: by a window, under an evening lamp, and somewhere dimmer.
- All five colours in a row. Two of the same colour touching, and two different ones touching.
- Some placed below the red ones (low notes).
- A few tilted, a few with a plate or table around the cracker, and one empty cracker.
- Only candy and cracker in the frame: no faces, names or anything personal.

## Steps

Photos stay out of this public repo: put them in `../private/photos/` (ignored by git) or outside the repo.

    node tools/learn.js read  private/photos     # writes <name>.guess.json and a ringed <name>.read.png
    # check each ringed picture, then save the corrected guess as <name>.json
    node tools/learn.js learn private/photos     # learns, scores, writes js/learned.js

An answer file: `{"d": 0.075, "candies": [["red", 0.17, 0.26], ...]}` (diameter, then colour, x, y, all as fractions of the picture's width).

`learn` scores each photo with colours learned from the *other* photos, next to the fixed rules. It keeps only colour numbers, in `tools/samples.json`, so later photos add to earlier ones. JPEG and PNG are read; HEIC is not.

## How it reads

`js/model.js`: the cracker is used to cancel the colour of the light; each colour is then matched to what was learned. Anything unlike all of it is left to the fixed rules.

## Not done

The page does not use the learned colours yet. That happens once real photos show they read better.

Check: `node tests/learn_test.js`.
