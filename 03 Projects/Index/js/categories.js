// Category pages: the ⚙️ panel. One choice: Pattern (the category's background) or Plain.
// Saved on this device in localStorage as 'cat-bg'. Escape closes the panel.
(function () {
    var body = document.body;
    var gear = document.getElementById('gear');
    var panel = document.getElementById('panel');
    if (!gear || !panel) return;

    var KEY = 'cat-bg';
    var options = panel.querySelectorAll('button[data-bg]');

    function setBackground(choice) {
        body.setAttribute('data-bg', choice);
        Array.prototype.forEach.call(options, function (b) {
            b.setAttribute('aria-pressed', String(b.getAttribute('data-bg') === choice));
        });
        try { localStorage.setItem(KEY, choice); } catch (e) { /* private mode: keep the choice for this visit only */ }
    }

    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* no storage */ }
    setBackground(saved === 'plain' ? 'plain' : 'pattern');

    Array.prototype.forEach.call(options, function (b) {
        b.addEventListener('click', function () { setBackground(b.getAttribute('data-bg')); });
    });

    function openPanel(on) {
        panel.hidden = !on;
        gear.setAttribute('aria-expanded', String(on));
    }
    gear.addEventListener('click', function () { openPanel(panel.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') openPanel(false); });
})();

// The + under the title shows and hides the archived tiles.
(function () {
    var button = document.querySelector('.archive-toggle');
    if (!button) return;
    var wall = document.getElementById('archive');
    var name = document.querySelector('h1').textContent.trim();
    button.addEventListener('click', function () {
        var open = wall.hidden;
        wall.hidden = !open;
        button.textContent = open ? '\u2212' : '+';
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-label', (open ? 'Hide' : 'Show') + ' archived ' + name);
    });
})();
