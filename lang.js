// Dil seçimi: ?lang= > kayıtlı seçim > tarayıcı dili > İngilizce.
// Site beş dilde; uygulamanın diğer dilleri (fr, de, it, es, pt-BR, zh-Hans) burada İngilizce açılır.
(function () {
  var LANGS = ['en', 'tr', 'ja', 'ko', 'zh-Hant'];
  var root = document.documentElement;

  function pick() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS.indexOf(q) >= 0) return q;
    try {
      var saved = localStorage.getItem('qw-lang');
      if (saved && LANGS.indexOf(saved) >= 0) return saved;
    } catch (e) {}
    var prefs = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < prefs.length; i++) {
      var l = prefs[i].toLowerCase();
      if (l.indexOf('zh') === 0) {
        if (l.indexOf('hant') >= 0 || /-(tw|hk|mo)$/.test(l)) return 'zh-Hant';
        continue;
      }
      var base = l.split('-')[0];
      if (LANGS.indexOf(base) >= 0) return base;
    }
    return 'en';
  }

  function setRoot(l) {
    root.lang = l;
    root.setAttribute('data-lang', l);
  }

  function apply(l) {
    setRoot(l);
    var title = document.body.getAttribute('data-title-' + l.toLowerCase());
    if (title) document.title = title;
    var sel = document.getElementById('lang');
    if (sel) sel.value = l;
    var links = document.querySelectorAll('a[data-page]');
    for (var i = 0; i < links.length; i++) {
      links[i].href = links[i].getAttribute('data-page') + '?lang=' + l;
    }
  }

  var current = pick();
  setRoot(current);

  document.addEventListener('DOMContentLoaded', function () {
    apply(current);
    var sel = document.getElementById('lang');
    if (!sel) return;
    sel.addEventListener('change', function () {
      current = sel.value;
      try { localStorage.setItem('qw-lang', current); } catch (e) {}
      apply(current);
      history.replaceState(null, '', '?lang=' + current);
    });
  });
})();
