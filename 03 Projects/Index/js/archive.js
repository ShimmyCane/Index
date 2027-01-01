// Home page: each section keeps its quieter projects in an archive, closed until its + is pressed.
// The archive is a second wall in the section, so every style draws it like any other.
(function () {
    var main = document.querySelector('main');
    // the polygonal wall has no headings, so its buttons sit in a row under the wall
    var bar = document.createElement('div');
    bar.className = 'archive-bar';
    var pairs = [];

    function set(pair, open) {
        pair.wall.hidden = !open;
        pair.buttons.forEach(function (b) {
            b.setAttribute('aria-expanded', String(open));
            b.setAttribute('aria-label', (open ? 'Hide' : 'Show') + ' archived ' + pair.name);
            // the plus or minus is drawn by the stylesheet
            b.textContent = (b.parentNode === bar ? pair.name + ' ' : 'Archive ') + pair.wall.children.length;
        });
    }

    Array.prototype.forEach.call(document.querySelectorAll('.archive-toggle'), function (button) {
        var pair = {
            name: button.closest('section').querySelector('h2').textContent.trim(),
            wall: document.getElementById(button.getAttribute('aria-controls')),
            buttons: [button]
        };
        var twin = button.cloneNode(true);
        twin.className = '';
        bar.appendChild(twin);
        pair.buttons.push(twin);
        pairs.push(pair);
        set(pair, false);
        pair.buttons.forEach(function (b) {
            b.addEventListener('click', function () {
                set(pair, pair.wall.hidden);
                if (window.TileColors) window.TileColors.refresh();
            });
        });
    });
    main.parentNode.insertBefore(bar, main.nextSibling);
})();
