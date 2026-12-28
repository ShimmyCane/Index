// Home page: the settings gear and the style picker.
(function () {
    var body = document.body;
    var gear = document.getElementById('gear');
    var panel = document.getElementById('panel');
    var options = panel.querySelectorAll('button[data-style]');
    var KEY = 'index-style';
    var PICKED = 'index-style-picked';   // set when you choose a style yourself

    function setStyle(name) {
        body.setAttribute('data-style', name);
        options.forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.getAttribute('data-style') === name));
        });
        try { localStorage.setItem(KEY, name); } catch (e) { /* storage blocked */ }
    }

    function togglePanel(open) {
        panel.hidden = !open;
        gear.setAttribute('aria-expanded', String(open));
    }

    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    // earlier visits saved "geometric" even when nobody chose it, so only a real choice keeps it
    var picked = null;
    try { picked = localStorage.getItem(PICKED); } catch (e) { /* storage blocked */ }
    if (saved === 'geometric' && !picked) saved = null;
    setStyle(saved && panel.querySelector('[data-style="' + saved + '"]') ? saved : 'voronoi');

    gear.addEventListener('click', function () { togglePanel(panel.hidden); });
    options.forEach(function (b) {
        b.addEventListener('click', function () {
            try { localStorage.setItem(PICKED, 'yes'); } catch (e) { /* storage blocked */ }
            setStyle(b.getAttribute('data-style'));
        });
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') togglePanel(false);
    });
})();
