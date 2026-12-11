# Advanced volume 2: 3-D, models and animation

Questions this answers: how do I make a 3-D scene that reads as a real place and not a set? How do I keep old versions reproducible while adding new ones? How do I prove a motion loops and a rig does not break? How do I review a model when the default camera hides the layout?

Sources: `M3D` Make 3D (repo lessons, plus its model-iteration and scene-craft files), `PAPER` Paper Again (in Growth), `GROW` Growth, `AQ` Grand Ocean and Coastal Habitat notes (inside `M3D`).

## A. Review a model

1. **Look from several named views.** Front, behind, side, inside. Each view catches something the others hide. Keep the camera moves in a scratch script.
   - *Example:* a wall hid the benches from the front; the side view showed the sun and beams.
   - *Source:* `M3D` small test models.
2. **Look at every scene at two times, if it moves.** A single frame cannot show motion.
   - *Source:* `M3D` (check motion at two times).
3. **Rotate the view when the layout is unclear.** The default camera looks down and hides walls and projections.
   - *Source:* `M3D` Cornice V01 to V04.
4. **Check the picture, not only the numbers.** A bonsai passed every test and still looked like a bare line of sticks. Ask what the real thing does.
   - *Source:* `M3D` 2026-11-02.
5. **Pick the camera where the room is open.** Put it at the open end, not outside the far wall.
   - *Source:* `M3D` second look.
6. **Make ceilings see-through when viewed from above.** An opaque ceiling blocks the default view.
   - *Source:* `M3D` second look.
7. **Build the part on its own first.** One of each animal in a scratch scene showed the shark's tail floating off its body. Fix the part, then compose.
   - *Source:* `M3D` (small test models, Jimmy liked this).

## B. Keep old versions reproducible

8. **Gate every version block.** Each increment is `if (v >= N && v < M)`, never a deletion. Hash the old output before a change and compare after.
   - *Example:* V01 to V04 hashed before and after a new version; no change means the old versions held.
   - *Source:* `M3D` (Grand Ocean, Cornice); `GROW`.
9. **Put a new material in the version's own header.** Adding it to the shared list changed the history of 25 older scenes, though their geometry was the same.
   - *Source:* `M3D` Earth dot map V21.
10. **Redraw when the photo changes the layout.** A longer room and a different TV wall were faster to redraw than to patch. Keep the first version reproducible and start a new file.
    - *Source:* `M3D` second look.

## C. Motion that loops and rests

11. **Make every motion loop by construction.** One loop length per file; each motion repeats a whole number of times. The last frame then equals the first, and a test can prove it.
    - *Source:* `M3D` round 7.
12. **The first frame is the rest pose.** Start the path at the model's own position, with phases that are zero at the start. Editing and still renders then need no separate pose.
    - *Example:* a sine with a phase was 17° off at t = 0; the test caught it.
    - *Source:* `M3D` round 7; hawk.
13. **Check the rest pose is the identity.** If the pose at the start is not the identity, the object jumps when the motion plays.
    - *Source:* `M3D` compact and animated.
14. **Sample every vertex over the whole loop.** Ground clearance, reach and fold, across every time, not one picture.
    - *Example:* a wing tip 0.7 in below the ground at the pull-out, found only by sampling.
    - *Source:* `M3D` hawk.
15. **A swinging leg tilts the foot.** Turn the foot back at the ankle and dip the body by the hip-to-ankle drop.
    - *Source:* `M3D` round 7.
16. **Do not flap near the ground.** Start flapping once the bird has climbed clear.
    - *Source:* `M3D` hawk V07.
17. **Energy, not a chosen speed.** A flight that integrates gravity, drag and thrust along the path looks real; a speed picked from height looks like a ride.
    - *Source:* `M3D` hawk V07.
18. **Close a loop by solving, not by hand.** Bisect the thrust so the lap closes with no speed jump.
    - *Source:* `M3D` hawk V07.
19. **Bank from the turn, then cap it near the ground.** A coordinated turn banked a wing tip into the ground.
    - *Source:* `M3D` hawk V07.
20. **Give the prey a story with a time profile.** Still, a dash, a dive under the ground, a wait, a walk home. A flat stretch in the profile is how a path waits.
    - *Source:* `M3D` hawk V07.

## D. Shapes and meshes

21. **A closed mesh on a skeleton line.** A loft along joints, capped, with a bend at each joint. The surface stays smooth and joins.
    - *Example:* a stack of rotated boxes hinges only at its seams; a loft bends.
    - *Source:* `M3D` hawk.
22. **Prove a mesh is closed with a number.** Every edge in exactly two triangles, and a positive signed volume.
    - *Source:* `M3D` hawk.
23. **Thin things are open sheets, double-sided.** Leaves, grass and flags are not solids; draw them double-sided.
    - *Source:* `M3D` hawk.
24. **Parts that follow a joint get an attach.** Eyes and a beak ride the head; no copy of the head motion.
    - *Source:* `M3D` hawk.
25. **Fix the container before the contents.** A "set-like" scene was a box. A lobed outline, derived walls and a rolling floor made it a place.
    - *Source:* `M3D` habitat.
26. **Define the shape once as a function.** One polar outline gives the walls, the stations, the window arc, and a bounds check.
    - *Source:* `M3D` habitat.
27. **Extrusion is still a box.** Add height variation: a lean by angle, several floors, space underneath.
    - *Source:* `M3D` not an extrusion.
28. **Rest spheres on the floor, not in it.** Half-buried spheres hang under the model.
    - *Source:* `M3D` habitat.
29. **Opaque rock, transparent water.** Translucent boulders look like bubbles.
    - *Source:* `M3D` habitat.

## E. Counts, bounds and performance

30. **Set the object count first.** A fish is 6 to 10 parts, so ten fish is already 100. Set the count per increment, then the detail.
    - *Source:* `M3D` Grand Ocean.
31. **Group many movers.** A school is one group with one path; each fish stays a named, tappable child.
    - *Source:* `M3D` Grand Ocean.
32. **Test a group's spread, not its centre.** A school passed the centre test while its members crossed a wall.
    - *Source:* `M3D` habitat.
33. **Check bounds with absolute positions.** A pose's translation is an offset from rest; check the pivot transformed by the pose.
    - *Source:* `M3D` cars on the slope.
34. **Seed each random choice by the object's key.** Adding objects later never moves the ones already made.
    - *Source:* `M3D` Grand Ocean; `GROW`.
35. **Big bundles slow every check.** A 37 MB sample bundle takes about two minutes to load headless. Generate a small index for the front page.
    - *Source:* `M3D` split the front page.
36. **Round the size first, then place the centre.** A post centred at half a rounded height dipped below ground.
    - *Source:* `M3D` Coaster Park.

## F. Data, scale and the real world

37. **Pick the scale first, then state it.** One inch equals a set distance; write the real size beside the model size.
    - *Source:* `M3D` Earth V22.
38. **Keep the real order of heights.** Even when stretched, keep the order: low orbit, navigation, geostationary, the Moon.
    - *Source:* `M3D` Earth V22.
39. **Exaggerate, do not dodge a minimum-size rule.** Raise the tiny parts to the minimum; do not skip the check.
    - *Source:* `M3D` Earth V22 (262 warnings went to zero).
40. **Real data for an outline, checked on known points.** Test a dozen known land and sea points before building on a mask. Expect coastal points to land one cell off.
    - *Source:* `M3D` Earth dot map.
41. **Measure a coverage share before judging by eye.** Boxes of latitude and longitude covered 55% of the sphere; real land is about 29%.
    - *Source:* `M3D` shaders round.
42. **Read the live data before a repo SQL file.** The repo named a function the live project did not have.
    - *Source:* `M3D` requests and to-do.

## G. Architecture and 3-D review

43. **Walls meet the floor and the ceiling line.** A gap under a cornice is the first thing to check.
    - *Source:* Index preferences §7 (Cornice, 2026-11-03).
44. **Sweep without a sweep object.** Straight pieces are boxes; arc pieces are short boxes rotated so their local x runs along the inward normal.
    - *Source:* `M3D` Cornice.
45. **Half scale is one number.** Derive every height from one scale constant.
    - *Source:* `M3D` Cornice.

## H. Physics of materials (Paper Again)

46. **Name the target look before building.** Growth was built from hand-placed dents and looked like a mesh with pieces falling out; the fix was the target.
    - *Source:* `PAPER` #1.
47. **Three things make a particle model look like paper.** Plastic bend springs, self-contact, and contact friction. Without friction a ball flattens in a second.
    - *Source:* `PAPER` #3.
48. **Self-contact does not hold a ball.** Use a soft shell until the first cut, and list it as a limit.
    - *Source:* `PAPER` #4.
49. **Define cuts on the flat sheet, not in the world.** A cut in world space missed the layers of a crumpled ball.
    - *Source:* `PAPER` #5.
50. **Break every spring that crosses a cut, including two-cell bend springs.** Otherwise the pieces reconnect.
    - *Source:* `PAPER` #6.
51. **Count pieces by faces, not particles.** Loose particles counted as pieces (10 instead of 2).
    - *Source:* `PAPER` #7.
52. **Bake the frames once; check the cache with a fingerprint.** A replay of ten increments took 40 s; the baked cache loads from `file://` through a script tag.
    - *Source:* `PAPER` #9.
53. **Say what the model is not.** A list of known limits sits next to every result.
    - *Source:* `PAPER` known limits.

## I. Simulations as planning pages (Growth)

54. **Run the population model before writing the story.** The first parameters crashed to zero. Damping (roots survive grazing, other food, deep burrows) gave a believable arc.
    - *Source:* `GROW` #4.
55. **Put tokens in the text, not numbers.** `{rabbits}` keeps the text true when a variable changes. Leave an unknown token visible so a typo shows.
    - *Source:* `GROW` #3.
56. **Normalising lines can mislead.** Each line scaled to its own top made one coyote look as big as 134 rabbits. Say "top of the line = N" in the legend.
    - *Source:* `GROW` #10.
