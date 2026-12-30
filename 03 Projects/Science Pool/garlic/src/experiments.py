#!/usr/bin/env python3
"""Writes experiments.html: two pages (one sheet) for each experiment.

Edit the words and drawings here, then:
  python3 "03 Projects/Science Pool/garlic/src/experiments.py"
  node "03 Projects/Science Pool/tools/build.js" garlic experiments
"""
from pathlib import Path

HERE = Path(__file__).parent
INK = '#2b2a33'

# ---------- small drawings (each step picture is 220 x 130) ----------
def g(body, x=0, y=0, s=1):
    return f'<g transform="translate({x},{y}) scale({s})">{body}</g>'

def txt(x, y, words, size=15):
    return f'<text x="{x}" y="{y}" text-anchor="middle" stroke="none" fill="{INK}" style="font-size:{size}px;font-weight:700">{words}</text>'

def pic(*parts, h=130):
    return f'<svg viewBox="0 0 220 {h}"><g stroke="{INK}" stroke-width="3" fill="#fff" stroke-linejoin="round" stroke-linecap="round">{"".join(parts)}</g></svg>'

def cup(x, y, liquid='#d3e8fb', inside=''):
    return g(f'<path d="M0 0H56L48 72H8Z" fill="#fff"/><path d="M3 24H53L48 72H8Z" fill="{liquid}"/>{inside}', x, y)

def jar(x, y, liquid='#fdf3d6', inside=''):
    return g(f'<path d="M10 12H50V20Q60 24 60 36V78Q60 88 50 88H10Q0 88 0 78V36Q0 24 10 20Z" fill="{liquid}"/>'
             f'<rect x="9" y="2" width="42" height="11" rx="4" fill="#ffb8a8"/>{inside}', x, y)

def clove(x, y, s=1, fill='#fff8e6'):
    return g(f'<path d="M20 0C22 14 40 20 40 38C40 50 30 54 20 54C10 54 0 50 0 38C0 20 18 14 20 0Z" fill="{fill}"/>', x, y, s)

def knife(x, y):
    return g('<path d="M0 8H62Q80 10 86 24H0Z" fill="#dde3ea"/><rect x="-34" y="6" width="36" height="18" rx="7" fill="#a98467"/>', x, y)

def arrow(x1, y1, x2, y2):
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    head = ' '.join(f'{x2 - 11*math.cos(a+d):.0f},{y2 - 11*math.sin(a+d):.0f}' for d in (-.5, .5))
    return f'<path d="M{x1} {y1}L{x2} {y2}" fill="none"/><polygon points="{x2},{y2} {head}" fill="{INK}"/>'

def clock(x, y, words):
    return f'<circle cx="{x}" cy="{y}" r="24"/><path d="M{x} {y-15}V{y}L{x+11} {y+6}" fill="none"/>' + txt(x, y + 44, words)

def onion(x, y):
    return g('<path d="M36 0C40 16 72 26 72 54C72 76 56 86 36 86C16 86 0 76 0 54C0 26 32 16 36 0Z" fill="#f4dcc8"/>'
             '<path d="M36 8C16 30 14 64 26 84M36 8C56 30 58 64 46 84" fill="none"/>', x, y)

def lens(x, y, inside=''):
    return g(f'<circle cx="0" cy="0" r="42" fill="#eef7e6"/>{inside}<path d="M30 30L58 58" stroke-width="12"/>', x, y)

def bricks():
    rows = ''
    for r, y in enumerate((-24, -8, 8)):
        off = 0 if r % 2 == 0 else 13
        for c in range(2 if r % 2 else 3):
            rows += f'<rect x="{-33 + off + c*26}" y="{y}" width="24" height="15" rx="4"/>'
    return rows

def dropper(x, y, colour='#c58b3a'):
    return g(f'<rect x="4" y="0" width="14" height="20" rx="6" fill="#ffb8a8"/><path d="M6 20H16L13 54H9Z"/><path d="M11 62q9 14 0 17q-9-3 0-17z" fill="{colour}"/>', x, y)

def glowstick(x, y, lit=False):
    body = f'<rect x="0" y="0" width="24" height="96" rx="11" fill="{"#c9f5a8" if lit else "#eeeeee"}"/><rect x="8" y="18" width="8" height="50" rx="3" fill="#ffe98f"/>'
    if lit:
        body += '<path d="M-10 14l-14-8M-12 46h-18M-10 78l-14 8M34 14l14-8M36 46h18M34 78l14 8" fill="none"/>'
    return g(body, x, y)

def nose(x, y):
    return g('<path d="M22 0C22 22 4 40 4 52C4 62 16 64 22 58C28 66 44 64 44 52C44 44 34 42 32 30" fill="#ffe0cc"/>', x, y)

def potato(x, y, s=1, fill='#f3d9a4'):
    return g(f'<path d="M8 22C14 0 54-4 70 14C84 30 72 54 44 56C14 58-2 42 8 22Z" fill="{fill}"/><path d="M24 20h.1M50 14h.1M46 40h.1" stroke-width="5"/>', x, y, s)

def pot(x, y):
    return g('<path d="M0 20H96V62Q96 74 84 74H12Q0 74 0 62Z" fill="#cfd6dd"/><path d="M-14 30H0M96 30h14" stroke-width="7"/>'
             '<path d="M22 10q-8-10 0-20M48 10q-8-10 0-20M74 10q-8-10 0-20" fill="none"/>', x, y)

def bottle(x, y, label, liquid='#e6f4ff'):
    return g(f'<path d="M12 0H30V14Q42 20 42 32V84Q42 90 36 90H6Q0 90 0 84V32Q0 20 12 14Z" fill="{liquid}"/><rect x="4" y="44" width="34" height="22" fill="#fff"/>'
             + txt(21, 60, label, 11), x, y)

def bubbles(x, y):
    return g('<circle cx="0" cy="0" r="6"/><circle cx="16" cy="-8" r="9"/><circle cx="30" cy="4" r="5"/><circle cx="8" cy="-22" r="7"/><circle cx="28" cy="-20" r="4"/>', x, y)

def cabbage(x, y):
    return g('<circle cx="40" cy="40" r="40" fill="#b9a6ee"/><path d="M40 2C10 20 12 60 36 78M40 2C70 20 68 60 46 78M14 24C34 34 36 54 34 66M66 24C46 34 44 54 46 66" fill="none"/>', x, y)

def cube(x, y, s=1, fill='#b0285f'):
    return g(f'<path d="M0 12L14 0H46V30L32 42H0Z" fill="{fill}"/><path d="M0 12H32V42M32 12L46 0" fill="none"/>', x, y, s)

def marker(x, y, colour='#7cc466'):
    return g(f'<rect x="0" y="0" width="22" height="62" rx="5" fill="{colour}"/><path d="M5 62h12l-6 16z" fill="{colour}"/>', x, y)

def strip(x, y, dots):
    return g('<rect x="0" y="0" width="40" height="104"/>' + dots, x, y)

def dot(cy, r, colour):
    return f'<circle cx="20" cy="{cy}" r="{r}" fill="{colour}"/>'

def brush(x, y, colour):
    return g(f'<circle cx="0" cy="0" r="28" fill="{colour}"/>', x, y)

def ring(x, y, fill='#fff', s=1):
    return g(f'<path d="M22 0L44 16L36 42H8L0 16Z" fill="{fill}"/>', x, y, s)

def eye(x, y):
    return g('<path d="M0 20Q30-12 60 20Q30 52 0 20Z"/><circle cx="30" cy="20" r="10" fill="#2b2a33"/>', x, y)

# ---------- the eight experiments ----------
E = []

E.append(dict(
    n='1', colour='sage', title='Tiny Rooms', ask='What is an onion made of?',
    need=['1 onion', 'a lens or microscope (40× or more)', 'a drop of food color', 'a clear plate'],
    grown='cuts the onion.',
    steps=[
        ('Cut the onion. Take out one thick layer.', pic(onion(30, 24), knife(132, 56))),
        ('Peel off the very thin skin inside it.', pic('<path d="M40 30Q110 140 190 40L170 34Q110 108 60 28Z" fill="#f4dcc8"/>', '<path d="M122 82Q150 40 196 16" fill="none" stroke-width="6" stroke="#e3b9a0"/>', txt(176, 112, 'thin skin'))),
        ('Lay it flat. Add one drop of color.', pic('<ellipse cx="110" cy="96" rx="92" ry="22"/><rect x="66" y="88" width="88" height="14" rx="6" fill="#fbf0ea"/>', dropper(99, 4, '#7aa7e8'))),
        ('Look through the lens. Get close!', pic(eye(14, 44), arrow(84, 64, 112, 64), lens(160, 60, bricks()))),
    ],
    guess=('I think I will see…', ['smooth skin', 'little boxes', 'round dots']),
    saw='boxes', why='All living things are built from tiny rooms. The rooms are called cells. They are too small to see with just your eyes.',
    whypic=pic(onion(4, 24), arrow(86, 66, 118, 66), lens(166, 60, bricks())),
    word=('cell', 'sell', 'a tiny room that living things are made of'),
    garlic='Garlic is a cousin of the onion. It is made of tiny rooms too.',
    say='“Onions and garlic are made of ______.”'))

E.append(dict(
    n='2', colour='sky', title='Snap, Glow, Sniff', ask='What happens when a wall breaks?',
    need=['1 glow stick', '3 garlic cloves', 'a dark room', 'a small plate'],
    grown='cuts and crushes the garlic. Never cut a glow stick open.',
    steps=[
        ('Look at the glow stick. Is it glowing?', pic(glowstick(98, 16), txt(52, 68, 'dark'), txt(180, 68, 'inside'), arrow(148, 62, 126, 62))),
        ('Go somewhere dark. Bend it until it snaps. Shake!', pic('<path d="M46 108Q60 30 110 22Q160 30 174 108L152 112Q142 52 110 46Q78 52 68 112Z" fill="#c9f5a8"/><path d="M110 4v12M76 8l8 12M144 8l-8 12" fill="none"/>', txt(110, 90, 'SNAP!', 20))),
        ('Sniff a whole clove. Then a cut one.', pic(nose(20, 26), clove(86, 48), clove(140, 48), '<path d="M160 44v64" stroke-dasharray="6 6"/>', txt(106, 124, 'whole'), txt(160, 124, 'cut'))),
        ('Now sniff a squished clove.', pic(nose(28, 26), '<path d="M96 96q10-26 40-16q28-14 46 10q14 20-20 20q-30 12-50 0q-24 0-16-14z" fill="#fff8e6"/>', '<path d="M108 60q-8-10 0-20M134 56q-8-10 0-20M160 60q-8-10 0-20" fill="none"/>')),
    ],
    guess=('I think the most smelly clove will be…', ['whole', 'cut', 'squished']),
    saw='smell', why='Inside the glow stick, a thin wall keeps two liquids apart. Snap! The wall breaks, they meet, and they make light. Garlic rooms also keep two things apart. When they break, the two things meet and make the smell.',
    whypic=pic(glowstick(30, 18), arrow(72, 66, 130, 66), glowstick(164, 18, True), txt(101, 52, 'snap')),
    word=('mix', 'mix', 'when two things meet and get together'),
    garlic='Cutting garlic is like snapping the stick.',
    say='“Breaking let the two things ______.”'))

E.append(dict(
    n='3', colour='peach', title='Potato Fizz', ask='Can a potato make bubbles?',
    need=['1 raw potato', 'hydrogen peroxide (3%)', '2 clear cups', 'goggles'],
    grown='cuts, boils, and pours the peroxide. It is not for drinking. Keep goggles on.',
    steps=[
        ('Cut two potato pieces the same size.', pic(potato(24, 36, .9), knife(128, 52))),
        ('Boil one piece. Let it cool.', pic(pot(62, 30), txt(110, 128, 'one piece only'))),
        ('Put each piece in its own cup.', pic(cup(34, 26, '#fff', potato(10, 46, .5)), cup(130, 26, '#fff', potato(10, 46, .5, '#d8c08a')), txt(62, 122, 'raw'), txt(158, 122, 'boiled'))),
        ('A grown-up pours peroxide on both. Watch!', pic(bottle(18, 30, '3%'), cup(88, 46, '#d3e8fb', potato(10, 46, .5)), cup(154, 46, '#d3e8fb', potato(10, 46, .5, '#d8c08a')), arrow(62, 34, 96, 34))),
    ],
    guess=('I think the bubbles will come from…', ['raw', 'boiled', 'both']),
    saw='twocups', why='A raw potato has a helper called an enzyme. It breaks the peroxide into water and a gas. The gas makes bubbles. Boiling bends the helper out of shape, so it cannot work. Now pour off the liquid from the raw piece and add new. Fizz again? The helper does not get used up!',
    whypic=pic(cup(24, 40, '#d3e8fb', potato(10, 46, .5) + bubbles(12, 36)), cup(140, 40, '#d3e8fb', potato(10, 46, .5, '#d8c08a')), txt(52, 128, 'helper works'), txt(168, 128, 'helper broke')),
    word=('enzyme', 'EN-zime', 'a tiny helper that makes a change go fast'),
    garlic='Garlic has its own enzyme. It is a different one, and it helps make the smell and the color.',
    say='“Cooking stops the ______.”'))

E.append(dict(
    n='4', colour='lilac', title='Magic Cabbage Juice', ask='Can juice tell us what is sour?',
    need=['red (purple) cabbage', 'hot water and a bowl', '4 clear cups', 'lemon, vinegar, baking soda, water'],
    grown='chops the cabbage and pours the hot water.',
    steps=[
        ('Chop the cabbage into small bits.', pic(cabbage(20, 24), knife(142, 54))),
        ('Cover it with hot water. Wait until cool.', pic('<path d="M30 56H150Q146 112 90 112Q34 112 30 56Z" fill="#b9a6ee"/><path d="M60 40q-8-12 0-24M90 40q-8-12 0-24M120 40q-8-12 0-24" fill="none"/>', clock(188, 56, 'wait'))),
        ('Pour the purple juice into 4 cups.', pic(*[cup(4 + i*54, 34, '#c4a6e8') for i in range(4)])),
        ('Add one thing to each cup. Keep one plain.', pic(*[cup(4 + i*54, 40, '#c4a6e8') + txt(32 + i*54, 126, w, 13) for i, w in enumerate(['lemon', 'vinegar', 'plain', 'soda'])], arrow(32, 6, 32, 32), arrow(86, 6, 86, 32), arrow(194, 6, 194, 32))),
    ],
    guess=('I think vinegar will turn the juice…', ['pink', 'green', 'no change']),
    saw='fourcups', why='The purple color in cabbage changes when you add things to it. Acids turn it pink. Lemon and vinegar are acids. Baking soda is the opposite of an acid, so it turns blue or green.',
    whypic=pic(cup(6, 30, '#ff9db0'), cup(82, 30, '#c4a6e8'), cup(158, 30, '#9fd8c8'), txt(34, 122, 'acid'), txt(110, 122, 'middle'), txt(186, 122, 'opposite')),
    word=('acid', 'ASS-id', 'a kind of sour thing, like lemon or vinegar'),
    garlic='The vinegar in our garlic jar is an acid.',
    say='“Vinegar is an ______.”'))

E.append(dict(
    n='5', colour='vanilla', title='Leaky Beets', ask='What makes the red color get out?',
    need=['1 raw beet', '3 clear jars or cups', 'cold water, hot water, vinegar', 'a spoon'],
    grown='cuts the beet and pours the hot water. Beet juice stains clothes.',
    steps=[
        ('Cut 3 cubes, all the same size.', pic(cube(20, 46), cube(84, 46), cube(148, 46))),
        ('Rinse them until the water looks nearly clear.', pic('<path d="M60 8H130V26H104V40H86V26H60Z" fill="#cfd6dd"/><path d="M95 46v18" stroke="#3b73b8" stroke-width="10"/>', cube(72, 74))),
        ('One in cold water, one in vinegar, one in hot water.', pic(*[jar(10 + i*72, 10, '#f6fbff', cube(16, 56, .62)) + txt(40 + i*72, 122, w, 13) for i, w in enumerate(['cold', 'vinegar', 'hot'])])),
        ('Look after 10 minutes, 1 hour, and next day.', pic(clock(40, 46, '10 min'), clock(110, 46, '1 hour'), clock(180, 46, '1 day'))),
    ],
    guess=('I think the reddest water will be…', ['cold', 'vinegar', 'hot']),
    saw='threejars', why='The red color is kept inside the beet’s tiny rooms. Each room has a thin skin. Hot water hurts the skins, so the color leaks out fast. Vinegar may hurt them slowly. Is vinegar different from cold water? You are the scientist: look and see!',
    whypic=pic('<rect x="14" y="30" width="72" height="72" rx="16"/><circle cx="50" cy="66" r="22" fill="#b0285f"/>', arrow(94, 66, 126, 66), '<rect x="134" y="30" width="72" height="72" rx="16" stroke-dasharray="12 9"/><circle cx="160" cy="58" r="10" fill="#b0285f"/><circle cx="186" cy="80" r="8" fill="#b0285f"/><circle cx="178" cy="46" r="6" fill="#b0285f"/>', txt(50, 124, 'held in'), txt(170, 124, 'leaky')),
    word=('leaky', 'LEE-kee', 'letting things slip through'),
    garlic='If garlic’s tiny rooms get leaky, the things inside can meet.',
    say='“The color got out because the skins got ______.”'))

E.append(dict(
    n='6', colour='mint', title='Unmix Green', ask='Is green really just green?',
    need=['a green washable marker', 'a coffee filter', 'a cup with a little water', 'a pencil and tape'],
    grown='tries one marker first. Some greens do not split.',
    steps=[
        ('Cut a long strip of coffee filter.', pic('<circle cx="66" cy="66" r="54"/><path d="M50 14V118M82 14V118" stroke-dasharray="7 7"/>', arrow(126, 66, 158, 66), strip(166, 14, ''))),
        ('Make a fat green dot near the bottom.', pic(strip(90, 20, dot(78, 9, '#7cc466')), marker(150, 6), arrow(146, 80, 124, 96))),
        ('Tape it to a pencil. The tip touches water. The dot stays above!', pic('<rect x="40" y="6" width="140" height="11" rx="4" fill="#ffe27a"/><path d="M64 58H156L150 118H70Z"/><path d="M68 100H152L150 118H70Z" fill="#d3e8fb"/><rect x="96" y="17" width="28" height="94"/><circle cx="110" cy="80" r="8" fill="#7cc466"/>', txt(188, 84, 'dot'), arrow(174, 80, 126, 80))),
        ('Wait. Watch the water climb.', pic(strip(56, 14, dot(24, 11, '#8fbdf0') + dot(52, 8, '#a8d98a') + dot(80, 11, '#ffe27a')), arrow(120, 108, 120, 24), clock(176, 56, 'wait'))),
    ],
    guess=('I think the green dot will…', ['stay green', 'split into colors', 'vanish']),
    saw='strip', why='The green ink can be a team of two colors, blue and yellow. Water carries them up the paper. One goes farther than the other, so they come apart. Now paint blue and yellow together. What do you get?',
    whypic=pic(brush(36, 62, '#8fbdf0'), txt(73, 70, '+', 30), brush(110, 62, '#ffe27a'), txt(151, 70, '=', 30), brush(190, 62, '#a8d98a'), txt(36, 116, 'blue'), txt(110, 116, 'yellow'), txt(190, 116, 'green')),
    word=('pigment', 'PIG-ment', 'a thing that has color'),
    garlic='Garlic makes blue pigments and yellow pigments. Together they look green.',
    say='“Blue and yellow make ______.”'))

E.append(dict(
    n='7', colour='sage', title='Build a Color', ask='Can little pieces make something new?',
    need=['10 paper 5-sided shapes, or bricks', 'string or tape', 'blue and yellow crayons'],
    grown='helps cut the shapes. This one is a pretend model, not real molecules.',
    steps=[
        ('Cut out 5-sided shapes. Leave them white.', pic(ring(20, 40), ring(88, 40), ring(156, 40))),
        ('Pretend one alone has no color you can see.', pic(ring(88, 28, '#fff', 1.5), txt(110, 122, 'no color'))),
        ('Join two with string. Color them blue.', pic(ring(36, 36, '#8fbdf0', 1.3), ring(128, 36, '#8fbdf0', 1.3), '<path d="M94 66H128"/>')),
        ('Join two more. Color them yellow. Pile them all up!', pic(ring(30, 62, '#8fbdf0'), ring(70, 50, '#ffe27a'), ring(108, 68, '#8fbdf0'), ring(146, 54, '#ffe27a'), ring(62, 14, '#ffe27a'), ring(118, 16, '#8fbdf0'))),
    ],
    guess=('When blue and yellow pile up, it will look…', ['green', 'red', 'white']),
    saw='box', why='Molecules are pieces too tiny to see. In garlic, small ring shapes join together. Joined rings can catch some light, and that makes color. Lots and lots of them are enough for your eyes to see.',
    whypic=pic(ring(8, 40), ring(60, 40), arrow(112, 62, 134, 62), ring(138, 40, '#8fbdf0'), ring(176, 40, '#8fbdf0'), '<path d="M178 62h6"/>'),
    word=('molecule', 'MOL-uh-kyool', 'a very, very tiny piece that things are made of'),
    garlic='This is a pretend picture of how garlic builds its color.',
    say='“Small pieces joined to make something ______.”'))

E.append(dict(
    n='8', colour='sky', title='The Three Garlic Jars', ask='Which garlic will turn blue-green?',
    need=['3 cloves from one bulb', '3 small jars with lids', 'white vinegar', 'labels'],
    grown='does the cutting and boiling. These jars are for looking, not eating.',
    steps=[
        ('A: keep one clove whole.', pic(clove(78, 10, 1.6), txt(110, 126, 'A', 20))),
        ('B: cut one clove in half.', pic(clove(58, 10, 1.6), '<path d="M90 4V104" stroke-dasharray="8 7"/>', knife(150, 56), txt(30, 126, 'B', 20))),
        ('C: boil one clove 5 minutes. Cool it. Cut it.', pic(pot(36, 30), clove(166, 36, 1), txt(190, 126, 'C', 20))),
        ('Cover each with vinegar. Put them side by side, not in the fridge.', pic(*[jar(10 + i*72, 14, '#fdf3d6', clove(22, 46, .45)) + txt(40 + i*72, 124, w, 16) for i, w in enumerate('ABC')])),
    ],
    guess=('I think the jar with the most color will be…', ['A', 'B', 'C']),
    saw='days', why='Vinegar makes the tiny rooms leaky. Things that were apart can meet. The enzyme helps make pieces, and the pieces join into blue and yellow. Boiling stops the enzyme. Color can take days or even weeks, and some garlic stays white. That is a real result too!',
    whypic=pic(jar(8, 22, '#fdf3d6', clove(20, 42, .5, '#fff')), arrow(78, 66, 140, 66), jar(150, 22, '#fdf3d6', clove(20, 42, .5, '#a8d98a')), txt(109, 52, 'days')),
    word=('fair test', 'fair test', 'change only one thing, and keep the rest the same'),
    garlic='This is the big mystery. Use your other seven clues to explain it!',
    say='“My garlic changed (or did not) because ______.”'))

# ---------- page parts ----------
def lines(n):
    return '<div class="line"></div>' * n

def seen(kind):
    def boxes(labels, height=150):
        return '<div class="draws">' + ''.join(f'<div><span style="height:{height}px"></span><b>{l}</b></div>' for l in labels) + '</div>'
    if kind == 'boxes':
        return boxes(['with my eyes', 'with the lens'], 170)
    if kind == 'smell':
        noses = '👃 &nbsp; 👃👃 &nbsp; 👃👃👃'
        return ('<p>Glow stick: before <span class="blank"></span> after <span class="blank"></span></p>'
                '<table>' + ''.join(f'<tr><th>{w}</th><td>{noses}</td></tr>' for w in ['whole', 'cut', 'squished']) + '</table>'
                '<p>Circle how strong each one smells.</p>')
    if kind == 'twocups':
        return boxes(['raw potato', 'boiled potato', 'raw, new peroxide'])
    if kind == 'fourcups':
        return boxes(['lemon', 'vinegar', 'plain', 'soda'])
    if kind == 'threejars':
        rows = ''.join(f'<tr><th>{t}</th><td></td><td></td><td></td></tr>' for t in ['10 minutes', '1 hour', 'next day'])
        return f'<table class="tall"><tr><th></th><th>cold</th><th>vinegar</th><th>hot</th></tr>{rows}</table><p>Draw how red each water is.</p>'
    if kind == 'strip':
        return boxes(['my dot before', 'my strip after'], 170)
    if kind == 'box':
        return boxes(['my pile of color'], 165)
    rows = ''.join(f'<tr><th>day {d}</th><td></td><td></td><td></td></tr>' for d in [1, 3, 7, 14, 21])
    return f'<table class="days"><tr><th></th><th>A</th><th>B</th><th>C</th></tr>{rows}</table>'

def pages(e, n):
    foot = lambda p: f'<div class="foot"><span>Garlic Detective: experiment {e["n"]}, {e["title"]}</span><span>page {p}</span></div>'
    head = f'<div class="head"><span class="badge">Experiment {e["n"]}</span><h2>{e["title"]}</h2></div>'
    need = ''.join(f'<span class="chip"><span class="tick"></span>{x}</span>' for x in e['need'])
    steps = ''.join(f'<div class="step"><div class="num">{i}</div>{p}<p>{s}</p></div>' for i, (s, p) in enumerate(e['steps'], 1))
    q, choices = e['guess']
    choice = ''.join(f'<span class="choice">{c}</span>' for c in choices)
    word, say, meaning = e['word']
    front = (f'<section class="page">{head}<p class="ask">{e["ask"]}</p>'
             f'<div class="box {e["colour"]}"><h3>Get these</h3>{need}</div>'
             f'<div class="steps">{steps}</div>'
             f'<div class="box peach"><b>🧑 Grown-up job:</b> a grown-up {e["grown"]}</div>'
             f'<div class="box vanilla"><h3>🤔 My guess (circle one)</h3><p>{q}</p><p>{choice}</p></div>{foot(n)}</section>')
    back = (f'<section class="page">{head}'
            f'<div class="box"><h3>👀 What I saw</h3>{seen(e["saw"])}</div>'
            f'<div class="box {e["colour"]}"><h3>💡 Why did that happen?</h3><div class="why">{e["whypic"]}</div><p>{e["why"]}</p></div>'
            f'<div class="box vanilla word"><h3>🏷️ Science word: <span class="big">{word}</span> <small>say “{say}”</small></h3><p>{meaning}</p></div>'
            f'<div class="box sage"><b>🧄 Back to garlic:</b> {e["garlic"]}</div>'
            f'<div class="box"><h3>🗣️ Tell someone, then write</h3><p>{e["say"]}</p>{lines(1)}</div>{foot(n + 1)}</section>')
    return front + back

CSS = (HERE / 'worksheet.html').read_text().split('<style>')[1].split('</style>')[0]
CSS += '''
body{font-size:18px}
.page{gap:10px}
h3{font-size:20px}
.ask{font-size:28px;font-weight:700;text-align:center;line-height:1.2}
.chip{display:inline-block;margin-right:18px;font-size:17px}
.steps{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.step{border:2.5px solid var(--ink);border-radius:16px 10px 16px 10px;background:#fff;padding:6px 10px;position:relative}
.step svg{height:170px}
.step p{font-size:17px;line-height:1.3;min-height:44px}
.num{position:absolute;top:6px;left:8px;width:32px;height:32px;border:2.5px solid var(--ink);border-radius:50%;background:var(--vanilla);text-align:center;font-weight:700;line-height:27px}
.choice{display:inline-block;border:2.5px solid var(--ink);border-radius:30px;background:#fff;padding:3px 22px;margin:5px 16px 0 0}
.draws{display:flex;gap:10px;text-align:center}
.draws div{flex:1}
.draws span{display:block;border:2.5px dashed var(--ink);border-radius:12px;margin-bottom:2px}
table.tall td{height:50px}
table.days td{height:30px}
.why svg{height:118px}
.word .big{font-size:28px}
.word small{font-size:16px;font-weight:400}
.foot{font-size:11px}
'''

body = ''.join(pages(e, 1 + 2 * i) for i, e in enumerate(E))
(HERE / 'experiments.html').write_text(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=850">\n'
    f'<title>Garlic Detective: the experiments</title>\n<style>{CSS}</style>\n</head>\n<body>\n{body}\n'
    '<button class="print-btn noprint" onclick="window.print()">🖨️ Print</button>\n</body>\n</html>\n')
