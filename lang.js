// Her dilin kendi adresi var (/, /tr/, /ja/, /ko/, /zh-hant/).
// 1) Eski ?lang=tr bağlantılarını yeni adrese taşır.
// 2) İngilizce sayfada, tarayıcı dili sitedeki başka bir dilse o sayfayı önerir (otomatik yönlendirmez).
(function () {
  var HINT = {
    'tr': 'Bu sayfayı Türkçe oku',
    'ja': 'このページを日本語で読む',
    'ko': '이 페이지를 한국어로 보기',
    'zh-Hant': '以繁體中文閱讀此頁'
  };
  var here = document.documentElement.lang;

  // Hedef, sayfadaki hreflang etiketinden okunur; bu dilde sayfa yoksa null.
  function target(l) {
    var link = document.querySelector('link[rel="alternate"][hreflang="' + l + '"]');
    return link ? new URL(link.href).pathname : null;
  }

  var asked = new URLSearchParams(location.search).get('lang');
  if (asked && asked !== here && (asked === 'en' || HINT.hasOwnProperty(asked)) && target(asked)) {
    location.replace(target(asked));
    return;
  }
  if (here !== 'en' || asked === 'en') return;

  var first = (navigator.language || 'en').toLowerCase();
  var want = first.split('-')[0];
  if (want === 'zh') want = /hant|-(tw|hk|mo)$/.test(first) ? 'zh-Hant' : 'en';
  if (!HINT.hasOwnProperty(want) || !target(want)) return;

  var p = document.createElement('p');
  p.className = 'lang-hint';
  p.lang = want;
  var a = document.createElement('a');
  a.href = target(want);
  a.textContent = HINT[want];
  p.appendChild(a);
  document.querySelector('.topbar').insertAdjacentElement('afterend', p);
})();
