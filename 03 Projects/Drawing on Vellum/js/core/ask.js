/* Drawing on Vellum: the words that go to an AI with the drawings. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.ASK = [
    'We are inventing something together. Below is my drawing table as JSON: numbered sheets (what each one is, what I said or typed, and my lines read as',
    'lines, circles and boxes in inches) and the 3-D model so far.',
    'Units are inches: x is width, y is depth (front to back), z is up. A sheet with "lies_on" is trace paper over that sheet, at the same scale and',
    'origin. A line marked "exact" was drafted to size.',
    '"annotations" are words with arrows, dimensions and hatched materials: they say what I mean, and a dimension is the size to build.',
    'Reply with JSON only, so I can paste it back: {"reply": "what you built, what you left as a sketch and any question you have, naming sheets by',
    'number", "operations": [ ... ]}.',
    'Add a part with {"op":"add","id","shape","name","color", ...}: shape "box" {"center":[x,y,z],"size":[x,y,z],"turn":[degrees about x,y,z]}; "rod"',
    '{"from":[x,y,z],"to":[x,y,z],"d"};',
    '"disc" or "ring" {"center","axis":"x"|"y"|"z","d","t"}; "cone" {"center" of its base,"d","h","sides"}; "ball" {"center","d"}. Colours: wood, darkwood,',
    'metal, black, red, green, blue, yellow, white, glass.',
    'Also {"op":"modify","id","set":{}} and {"op":"delete","id"}. New ids must be unused. Every part touches the ground or another part.',
    'On each operation add "sheet": the number, and "strokes": the "stroke" ids it came from. If a sheet is not defined or a line is unclear, ask in the',
    'reply instead of guessing.',
  ].join(' ');
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
