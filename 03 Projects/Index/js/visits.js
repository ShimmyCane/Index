// Home page: count how often each project is opened on this device. The Voronoi style grows a
// project by its count. Nothing leaves the browser.
window.Visits = (function () {
    var STORE = 'index-visits';
    var memory = {};

    function read() {
        try {
            var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
            if (saved) return saved;
        } catch (e) { return memory; }
        // first run: carry over the Nursery counts this device already has
        var start = {};
        try {
            var old = JSON.parse(localStorage.getItem('nursery-clicks') || '{}');
            Array.prototype.forEach.call(document.querySelectorAll('.wall li[data-track]'), function (li) {
                var n = old[li.getAttribute('data-track')];
                if (n) start[li.querySelector('a').getAttribute('href')] = n;
            });
        } catch (e) { /* nothing to carry over */ }
        return start;
    }

    function count(href) { return Number(read()[href]) || 0; }

    function add(href) {
        var data = read();
        data[href] = (Number(data[href]) || 0) + 1;
        memory = data;
        try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { /* storage blocked */ }
    }

    function record(e) {
        if (e.defaultPrevented || (e.type === 'auxclick' && e.button !== 1)) return;   // edit modes stop the link
        var a = e.target.closest && e.target.closest('.wall a[href]');
        if (a) add(a.getAttribute('href'));
    }
    document.addEventListener('click', record);
    document.addEventListener('auxclick', record);

    return { count: count };
})();
