/* References and videos for a named body part. Only search links are built here, so nothing is made up:
   each link opens a search the reader can check. Gray's plates are the anatomy references. */
(function () {
  'use strict';
  var GRAY = 'https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy';
  window.MM_REFS = {
    links: function (name) {
      var q = encodeURIComponent(name);
      return {
        wiki: 'https://en.wikipedia.org/w/index.php?search=' + q + '+muscle+OR+anatomy',
        video: 'https://www.youtube.com/results?search_query=' + q + '+anatomy+massage',
        gray: GRAY
      };
    }
  };
})();
