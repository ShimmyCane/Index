/* Positions only: where each plate sits and where the points are on it. No names here: names are read from
   the database table mm_parts (see supabase/). Each foot plate has an affine map from the drawing box (200 x 420)
   to plate pixels: X = a*x + b*y + c, Y = d*x + e*y + f. Set by eye; check each one on the plate. */
(function () {
  'use strict';
  var MM = window.MM = window.MM || {};
  MM.plates = {
    sole:  { href: 'plates/gray444_plantar.png',     w: 330, h: 800,  a: 2.33, b: 0,     c: -73,   d: 0, e: -1.97, f: 820 },
    top:   { href: 'plates/gray446_dorsal_foot.png', w: 291, h: 550,  a: 1.7,  b: 0,     c: 40,    d: 0, e: 1.6,   f: -45 },
    side:  { href: 'plates/gray442_ankle_side.png',  w: 700, h: 436,  a: 0,    b: 2.154, c: -112.3, d: 2, e: 0,     f: 0 },
    ankle: { href: 'plates/gray437_leg_front.png',   w: 260, h: 1000, a: 0.8,  b: 0,     c: 46,    d: 0, e: 0.8,   f: 544 }
  };
  MM.plates.leg = { href: 'plates/gray437_leg_front.png', w: 260, h: 1000, a: 0.8, b: 0, c: 46, d: 0, e: 0.8, f: 544 };
  MM.pictures = {
    head:  { href: 'plates/gray378_head_neck_side.png', w: 620, h: 700 },
    back:  { href: 'plates/gray409_back.png',           w: 733, h: 1156 },
    hand:  { href: 'plates/gray415_forearm_hand.png',   w: 337, h: 1000 },
    leg:   { href: 'plates/gray437_leg_front.png',      w: 260, h: 1000 }
  };
  /* Point and area positions in drawing coordinates, keyed by part id (see mm_parts). */
  MM.points = {
    'sole.ball': [100, 150], 'sole.arch': [62, 240], 'sole.heel': [100, 355], 'sole.toes': [100, 62], 'sole.KI1': [100, 175],
    'top.toes_top': [100, 62], 'top.midfoot': [100, 200], 'top.ankle_top': [100, 320],
    'top.LR1': [62, 58], 'top.SP1': [56, 72], 'top.LR2': [72, 95], 'top.ST44': [100, 100], 'top.ST42': [95, 190], 'top.LR3': [75, 215], 'top.GB41': [130, 220],
    'side.outer': [150, 220], 'side.toe_side': [150, 80], 'side.BL65': [150, 210], 'side.BL66': [150, 85],
    'ankle.ankle_front': [105, 200], 'ankle.ankle_side': [140, 240], 'ankle.SP6': [68, 110], 'ankle.KI3': [68, 190],
    'ankle.KI6': [60, 240], 'ankle.BL60': [135, 200], 'ankle.BL62': [142, 250], 'ankle.GB40': [140, 230], 'ankle.ST41': [105, 200],
    /* added round 2: approximate, to check on each plate */
    'sole.SP2': [62, 95], 'sole.SP3': [70, 170], 'sole.KI2': [68, 300],
    'top.ST43': [110, 150], 'top.GB43': [125, 110], 'top.ST45': [90, 40], 'top.SP4': [58, 185],
    'side.BL63': [150, 255], 'side.BL64': [150, 235], 'side.BL67': [150, 50],
    'ankle.KI7': [68, 150], 'ankle.SP5': [58, 250], 'ankle.LR4': [84, 215],
    'leg.ST36': [120, -40], 'leg.SP9': [60, -120], 'leg.GB34': [150, -120]
  };
  /* Picture plates (back, hand, leg): positions in plate pixels, read off the gridded plate. Approximate; check on each plate. */
  MM.pointsPx = {
    back: {
      'back.trapezius_upper': [345, 190], 'back.trapezius_middle': [380, 330], 'back.rhomboid': [445, 350],
      'back.latissimus': [280, 600], 'back.erector_spinae': [365, 560], 'back.lumbar_fascia': [450, 640],
      'back.infraspinatus': [265, 415], 'back.teres': [190, 470], 'back.deltoid': [80, 380]
    },
    hand: {
      'hand.forearm_flexors': [120, 380], 'hand.forearm_extensors': [190, 330], 'hand.wrist': [175, 640],
      'hand.thenar': [105, 750], 'hand.hypothenar': [215, 790], 'hand.palm': [160, 790], 'hand.fingers': [55, 830]
    },
    leg: {
      'leg.tibialis_anterior': [110, 300], 'leg.peronei': [50, 400], 'leg.extensor_digitorum': [100, 540], 'leg.shin': [160, 460]
    }
  };
  MM.plateMap = function (plate, x, y) {
    var p = MM.plates[plate];
    return [p.a * x + p.b * y + p.c, p.d * x + p.e * y + p.f];
  };
  MM.plateScale = function (plate) {
    var p = MM.plates[plate];
    return Math.max(1, Math.sqrt(Math.abs(p.a * p.e - p.b * p.d)));
  };
})();
