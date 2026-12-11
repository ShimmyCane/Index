# Advanced volume 1: games, simulation and balance

Questions this answers: how do I know a game is balanced without playing it all day? How do I test a rule that is random? When a physics or sky rule is hand-written, how do I know it is right? How do I keep a spawner or a level curve honest as sizes change?

Sources: `FGW` Felix Gear Wars, `PA` Paper Airplanes x A-10, `FISH` Fishes, `FMZ` Felix Maze, `EW` Expansion Wars, `GC` Generate Clouds, `GROW` Growth.

## A. Measure balance before tuning

1. **Play the game with a bot, and count.** Run whole games headless with a novice, average and expert bot; report run length, time per level and what took the lives. Try a change with one override first, then make it the default.
   - *Why:* a balance change that feels right can move the run length by 10x. The bot shows it in minutes.
   - *Example:* a 36-game sweep takes about 10 minutes (`FISH` tools/balance.js). `PA` tools/battle_balance.js does the same for fights.
   - *Source:* `FISH` balance lab; `PA` round 26.
2. **Keep the rules free of the screen.** A rules core with no DOM lets a bot play every level, and a matrix test check every counter.
   - *Source:* `FGW` planning #1.
3. **Test the rule, not the random outcome.** Assert "price = living allies + 1", not "the price reads 1, 2, 3". Random results fail tests that assume one sequence.
   - *Source:* `FISH` working process.
4. **Thin the defence before buffing the attack.** Removing two bunkers and a searchlight flipped a level from no wins to most wins; adding units did less.
   - *Source:* `PA` round 26.
5. **Trace one fight before changing a number.** Most fight losses came from the layout (guns firing at tanks 650 to 1100 m away). Sampling unit positions over time showed it; a stat change would not have.
   - *Source:* `PA` round 26.
6. **State a stalemate as a finding.** A fight that times out with no winner is a result. Count the survivors on each side to see whether the attack is stuck or being beaten.
   - *Source:* `PA` round 26.
7. **Write new code in a new file while a sweep runs.** Editing the game mid-sweep mixes two versions in one report.
   - *Source:* `FISH` balance lab.

## B. Spawners, sizes and levels

8. **Tie the spawner to the player, not fixed counts.** Choose each new fish from a size band relative to the player, then its role by ratio. The difficulty stays true as the player grows.
   - *Example:* a shrimp at size 0.9 never appears past level 2 under a 25 to 85% band, so scenery is placed by level instead.
   - *Source:* `FISH` schematic and spawner notes.
9. **Count only what can hurt the player as a threat.** A wary prey fish bigger than you makes the ratio lie.
   - *Source:* `FISH` (both entries on threats).
10. **A size rescale must cover every table.** Tripling start size without the species sizes meant nothing in the sea was big enough to eat or fear from level 13.
    - *Source:* `FISH` balance lab.
11. **A narrow band needs the spawner to aim for it.** "Eat only fish 80 to 87% of your size" left nothing to spawn. Pick with tolerance, then size the fish into its band.
    - *Source:* `FISH` balance lab (`fitRole`).
12. **Clamp a meal rule both ways.** A minimum with no maximum let one fish give two levels.
    - *Source:* `FISH` balance lab (`mealGain`).
13. **A fixed number scales badly with size.** Regeneration of 3 health a second was 14% at level 1 and under 2% at level 15. Use a share of max health.
    - *Source:* `FISH` balance lab.
14. **Effort doubles with time: use a log scale.** A logarithmic time scale is a linear effort scale in log(time). Check the next level against the published ones before trusting a midpoint.
    - *Source:* `EW` level 6.
15. **Calibrate levels from samples, anchored to a named reference.** A child's "that's a level 2" moved every boundary, so anchor the scale to a named puzzle.
    - *Source:* `FMZ` #14, #18.
16. **Scores that read the same are useless.** Add measures that vary, and check the spread over real samples.
    - *Source:* `FMZ` #15.

## C. Hand-written rules against physics or a model

17. **Measure a hand-written rule before trusting it.** Tuned-by-eye numbers were off by a third to an order of magnitude; the eye could not see it.
    - *Example:* sunlight on rain was 2x too dim near the sun and 10 to 30x too bright sideways. A fitted lobe replaced it.
    - *Source:* `GC` findings table.
18. **Good enough is the goal.** One reference run, a simple fitted rule, then stop. A long run past the point of enough data wastes time.
    - *Source:* `GC` lessons.
19. **Keep the old rule when the new one loses structure.** A physically better cloud light flattened every cloud. Write down "tried, kept the old one, here is why". That is a result.
    - *Source:* `GC` lessons.
20. **Look at several scene types, not one.** A rule that looks right on a cumulus can wreck a stratus. Render at least three scene types.
    - *Source:* `GC` lessons; `GC` rainbow notes.
21. **Tie a feature to what it depends on.** A fixed gap pattern looked fake; tying a rainbow to the rain on each ray made it break and move with the cloud.
    - *Source:* `GC` rainbow #4.
22. **Seeds hide coupling.** Anything seeded by place or day changes when the place changes. Re-check all samples after a seed input changes.
    - *Source:* `GC` rainbow (building).
23. **Check the astronomy against known values.** Noon at 51° N in early October must be about 36° high and due south; a wrong note gave 18:10 where the formula gave 17:33.
    - *Source:* `PA` round 17.
24. **Keep the sun in one vector.** Sky, disc, flare, glint, ground light and shadows read one sun vector, so moving the sun is one edit.
    - *Source:* `PA` round 17.
25. **Shadow length is 1 / tan(elevation): clamp the elevation.** Near the horizon a shadow runs to kilometres. Clamp to a few degrees and switch shadows off below 2°.
    - *Source:* `PA` round 17.
26. **Night needs an ambient floor.** Without one the ground is black at dusk. Check a dusk screenshot, not only a noon one.
    - *Source:* `PA` round 17.

## D. Physics and motion checks

27. **Gravity and drag need the right scale.** Scale gravity with the world. A stoop speed and a bank angle are consistent only when they use the same g.
    - *Source:* see volume 2, rule 17 (`M3D` hawk V07, "Scale the world, then scale gravity with it").
28. **A held stick gives a steady angle: pitch rate times stick over stability.** Raise stability until the held nose sits below the stall angle, then test the pull.
    - *Source:* `PA` round 22.
29. **Turn radius is speed over yaw rate.** Check it with a chord over 90°, not the yaw rate alone.
    - *Source:* `PA` round 22.
30. **A drone with GPS holds a speed.** Do not add drag on top of its speed controller, or it never reaches top speed.
    - *Source:* `PA` round 13.
31. **Measure top speed with the throttle held.** "It doesn't go fast" was a number, not a bug: thrust could not beat drag above about 125 knots.
    - *Source:* `PA` round 19.
32. **Give enemies a phase.** A chase at a fixed turn rate orbits. Approach, attack run, break away, return.
    - *Source:* `PA` round 8.
33. **Lead every moving shot, including allies'.** A shot aimed at where a target was misses it.
    - *Source:* `PA` round 8.

## E. Rules that must reach every path

34. **A "targetable" rule must be checked in every path.** The lock was fixed, but the aim and the hits still reached neutral buildings. One `isHostile` helper, called from the lock, the aim and the hit loop.
    - *Source:* `PA` round 16.
35. **A table of what each unit may shoot at.** One function `canHit(attacker, target)` decides, and both the reach check and the support check read it. A test pins each row.
    - *Source:* `PA` round 27.
36. **Keep mission data in one table.** Goals, starts, guns and waves in one list let the HUD, the radar and the spawner read the same rules.
    - *Source:* `PA` round 14.
37. **A rule set on one list must reach every spawner.** Routes and tank guns ignored the mission's guns setting; gate the firing, not just the spawn.
    - *Source:* `PA` round 15.
38. **A capture ring must reach where the capturers stop.** The ring was 14 m and units stopped 20 m short, so the flag never moved. Check the stop point against the radius.
    - *Source:* `PA` round 24.
39. **An unarmed unit needs its own movement path.** The battle loop skipped anything without a gun, so trucks never drove.
    - *Source:* `PA` round 25.
40. **One origin per theatre, in local metres.** The same layout then works as a level and as a zone of a bigger map.
    - *Source:* `PA` round 25.

## F. Test and tuning hygiene

41. **Count what the rule produced, not what it says.** A spawn rule is checked by counting the species it made.
    - *Source:* `FISH` working process.
42. **Put a test target bigger than the ally.** A small target next to a big ally died within a frame and the check saw nothing.
    - *Source:* `FISH` working process.
43. **A flaky check gets one retry of the set-up, and prints both numbers.** Allies die fast in a busy sea; print the numbers that explain a skip.
    - *Source:* `FISH` working process.
44. **A test that copies a game formula drifts.** Load the game's own data and functions instead of a copy.
    - *Source:* `FISH` working process.
45. **Random forms break tests that name a species.** Spawn the player's own form from the state instead.
    - *Source:* `FISH` working process.
46. **A level-up pauses spawns.** A test that polls for a species right after a level change sees nothing. Wait out the calm.
    - *Source:* `FISH` working process.
47. **Read the start state after a run begins.** A hard-coded goal showed the wrong number until the first level-up.
    - *Source:* `FISH` working process.
48. **Count the living units, not the list.** The game removes destroyed targets, so a trace looking for dead entries never sees them.
    - *Source:* `PA` round 26.
49. **Soak-test every level headless.** A long run of each level finds exceptions the unit tests miss, and shows stalls that are balance questions.
    - *Source:* `PA` round 25.
50. **Probe the late game after any size change.** Census the edible and threat fish at a late level.
    - *Source:* `FISH` balance lab.
