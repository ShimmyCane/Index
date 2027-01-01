// Home page, Voronoi style: each section is one map of cells, one cell per project. A cell's area
// follows how often the project has been opened on this device (js/visits.js).
window.Voronoi = (function () {
    var STYLE = 'voronoi';
    var GAP = 3;         // half the space between two cells
    var ROUNDS = 220;    // how long the cells are nudged toward their areas
    var api = { neighbours: null };

    // 1 for a project never opened, 2 after one visit, 3 after four, at most 5
    function weight(li) {
        var n = window.Visits ? window.Visits.count(li.querySelector('a').getAttribute('href')) : 0;
        return 1 + Math.min(4, Math.sqrt(n));
    }

    function hash(text) {
        var h = 2166136261;
        for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0) / 4294967296;
    }

    // keep the part of a polygon where nx*x + ny*y <= c; "tag" remembers which cell made each edge
    function cut(poly, nx, ny, c, tag) {
        var out = [];
        for (var i = 0; i < poly.length; i++) {
            var p = poly[i], q = poly[(i + 1) % poly.length];
            var dp = nx * p.x + ny * p.y - c, dq = nx * q.x + ny * q.y - c;
            if (dp <= 0) out.push(p);
            if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
                var t = dp / (dp - dq);
                out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, edge: dp < 0 ? tag : p.edge });
            } else if (dp === 0 && dq > 0) {
                out[out.length - 1] = { x: p.x, y: p.y, edge: tag };
            }
        }
        return out;
    }

    // the weighted (power) cell of each site inside the box
    function cells(sites, width, height) {
        return sites.map(function (s, i) {
            var poly = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
            sites.forEach(function (o, j) {
                if (i === j || !poly.length) return;
                poly = cut(poly, 2 * (o.x - s.x), 2 * (o.y - s.y), o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y + s.w - o.w, j);
            });
            return poly;
        });
    }

    function measure(poly) {
        var area = 0, x = 0, y = 0;
        for (var i = 0; i < poly.length; i++) {
            var p = poly[i], q = poly[(i + 1) % poly.length];
            var k = p.x * q.y - q.x * p.y;
            area += k; x += (p.x + q.x) * k; y += (p.y + q.y) * k;
        }
        return area ? { area: Math.abs(area / 2), x: x / (3 * area), y: y / (3 * area) } : { area: 0, x: 0, y: 0 };
    }

    // place the sites so each cell is round-ish and has its share of the area; same input, same map
    function solve(names, weights, width, height, zigzag) {
        var total = weights.reduce(function (a, b) { return a + b; }, 0);
        var cols = Math.max(1, Math.round(Math.sqrt(names.length * width / height)));
        var rows = Math.ceil(names.length / cols);
        var sites = names.map(function (name, i) {
            var row = Math.floor(i / cols);
            var inRow = row === rows - 1 ? names.length - row * cols : cols;
            return {
                x: (i % cols + 0.5 + (hash(name) - 0.5) * 0.5) * width / inRow,
                y: (row + 0.5 + (hash(name + '!') - 0.5) * 0.5) * height / rows,
                w: 0
            };
        });
        // a single short row would come out as plain rectangles: hold the cells high and low instead
        var slant = zigzag && rows === 1;
        if (slant) sites.forEach(function (s, i) { s.y = height * (i % 2 ? 0.78 : 0.22); });
        var target = weights.map(function (w) { return width * height * w / total; });
        for (var round = 0; round < ROUNDS; round++) {
            var found = cells(sites, width, height);
            found.forEach(function (poly, i) {
                var s = sites[i], m = measure(poly);
                if (m.area) {
                    // settle toward the middle of the cell, less and less as the areas come right
                    var pull = round < ROUNDS * 0.6 ? 0.5 : 0.1;
                    s.x += (m.x - s.x) * pull;
                    if (!slant) s.y += (m.y - s.y) * pull;
                }
                s.w += (target[i] - m.area) * 0.2;
            });
            // no site may be swallowed by a heavier neighbour
            sites.forEach(function (s, i) {
                sites.forEach(function (o, j) {
                    if (i === j) return;
                    var most = 0.9 * ((s.x - o.x) * (s.x - o.x) + (s.y - o.y) * (s.y - o.y));
                    if (o.w - s.w > most) o.w = s.w + most;
                });
            });
        }
        return cells(sites, width, height);
    }

    // shrink a convex cell by the gap
    function inset(poly, by) {
        var out = poly.slice();
        var centre = measure(poly);
        poly.forEach(function (p, i) {
            var q = poly[(i + 1) % poly.length];
            var nx = q.y - p.y, ny = p.x - q.x, len = Math.hypot(nx, ny);
            if (len < 0.01) return;
            nx /= len; ny /= len;
            if (nx * (centre.x - p.x) + ny * (centre.y - p.y) > 0) { nx = -nx; ny = -ny; }
            out = cut(out, nx, ny, nx * p.x + ny * p.y - by);
        });
        return out;
    }

    // how far a box of this size, centred here, is from fitting in the cell
    function inside(poly, x, y, w, h) {
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(function (corner) {
            var px = x + corner[0] * w / 2, py = y + corner[1] * h / 2, sign = 0;
            return poly.every(function (p, i) {
                var q = poly[(i + 1) % poly.length];
                var side = Math.sign((q.x - p.x) * (py - p.y) - (q.y - p.y) * (px - p.x));
                if (!side) return true;
                if (!sign) sign = side;
                return side === sign;
            });
        });
    }

    // fit the name in the cell: bigger cells get bigger lettering; shrink until every line is inside
    function letter(a, poly, box, area) {
        var centre = measure(poly);
        var start = Math.max(11, Math.min(30, Math.sqrt(area) / 7.5));
        var range = document.createRange();
        for (var size = start; size >= 9; size -= 1) {
            a.style.fontSize = size + 'px';
            var wide = [0.9, 0.75, 0.62, 0.5];
            for (var k = 0; k < wide.length; k++) {
                var w = box.w * wide[k];
                var cx = centre.x - box.x, cy = centre.y - box.y;
                var left = Math.max(0, Math.min(box.w - w, cx - w / 2));
                var top = Math.max(0, 2 * cy - box.h);
                var bottom = Math.max(0, box.h - 2 * cy);
                a.style.padding = top + 'px ' + (box.w - w - left) + 'px ' + bottom + 'px ' + left + 'px';
                range.selectNodeContents(a);
                var frame = a.getBoundingClientRect();
                var lines = Array.prototype.slice.call(range.getClientRects());
                if (lines.every(function (r) {
                    return r.width <= w + 1 && inside(poly,
                        box.x + r.left - frame.left + r.width / 2, box.y + r.top - frame.top + r.height / 2,
                        r.width, r.height * 0.7);
                })) return;
            }
        }
    }

    function build(wall) {
        var tiles = Array.prototype.slice.call(wall.children);
        var width = wall.clientWidth;
        if (!width || !tiles.length) return;
        var weights = tiles.map(weight);
        var total = weights.reduce(function (a, b) { return a + b; }, 0);
        // a section grows taller as its projects are used more, so cells keep their size across sections
        var unit = width < 560 ? 8200 : 12500;
        // a long section gets at least two rows, so names are not squeezed into slivers
        var least = tiles.length * 130 > width ? 240 : 150;
        var height = Math.max(least, Math.round(total * unit / width));
        var old = wall.classList.contains('archive');
        if (old) {
            // the archive is a smaller map than the section it belongs to
            var across = Math.max(2, Math.floor(width / 130));
            height = tiles.length > across ? Math.ceil(tiles.length / across) * 82 : 104;
        }
        wall.classList.add('built');
        wall.style.height = height + 'px';
        var found = solve(tiles.map(function (li) { return li.textContent.trim(); }), weights, width, height, old);

        found.forEach(function (raw, i) {
            var li = tiles[i], a = li.firstElementChild;
            var poly = inset(raw, GAP);
            if (poly.length < 3) return;
            var xs = poly.map(function (p) { return p.x; }), ys = poly.map(function (p) { return p.y; });
            var box = { x: Math.floor(Math.min.apply(null, xs)), y: Math.floor(Math.min.apply(null, ys)) };
            box.w = Math.ceil(Math.max.apply(null, xs)) - box.x;
            box.h = Math.ceil(Math.max.apply(null, ys)) - box.y;
            li.style.cssText = 'left:' + box.x + 'px;top:' + box.y + 'px;width:' + box.w + 'px;height:' + box.h + 'px';
            a.style.clipPath = 'polygon(' + poly.map(function (p) {
                return (p.x - box.x).toFixed(1) + 'px ' + (p.y - box.y).toFixed(1) + 'px';
            }).join(', ') + ')';
            letter(a, poly, box, measure(poly).area);
            api.neighbours.set(li, raw.map(function (p) { return tiles[p.edge]; }).filter(Boolean));
        });
    }

    api.reset = function (wall) {
        if (!wall.classList.contains('voronoi')) return;
        wall.classList.remove('voronoi', 'built');
        wall.style.height = '';
        Array.prototype.forEach.call(wall.children, function (li) {
            li.style.cssText = '';
            var a = li.firstElementChild;
            a.style.clipPath = a.style.padding = a.style.fontSize = '';
        });
        api.neighbours = null;
    };
    api.apply = function () {
        if (document.body.getAttribute('data-style') !== STYLE) return;
        api.neighbours = new Map();
        Array.prototype.forEach.call(document.querySelectorAll('.wall'), function (wall) {
            wall.classList.add('voronoi');
            build(wall);
        });
    };

    // coming back with the Back button shows the page as it was: redraw so the visit counts
    window.addEventListener('pageshow', function (e) {
        if (e.persisted && window.TileColors) window.TileColors.refresh();
    });
    return api;
})();
