/* Reference and video search links for a named part. The names come from the database; only the search
   addresses are built here. Each link opens a search the reader can check. */
(function () {
  'use strict';
  window.MM_REFS = {
    links: function (name, videoQuery) {
      var q = encodeURIComponent(name || '');
      var v = encodeURIComponent(videoQuery || name || '');
      return {
        wiki: 'https://en.wikipedia.org/w/index.php?search=' + q + '+muscle+OR+anatomy',
        video: 'https://www.youtube.com/results?search_query=' + v,
        gray: 'https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy'
      };
    }
  };
})();
