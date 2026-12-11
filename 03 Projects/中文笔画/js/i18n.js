// English toggle (top of the page). Only the interface changes: characters and pinyin never do.
// Static text is swapped by its exact Chinese text; messages go through tr(). Anything not in EN stays Chinese.
(function () {
  var EN = {
    '中文筆畫': 'Chinese Strokes',
    '上傳日期': 'Upload dates',
    '🔊 讀音': '🔊 Listen',
    '🙋 幫忙': '🙋 Help',
    '💡 提示': '💡 Hint',
    '▶ 筆順': '▶ Strokes',
    '👀 答案': '👀 Answer',
    '↩️ 重寫': '↩️ Redo',
    '⏭ 下一個字': '⏭ Next',
    '這一課的字': 'Characters in this lesson',
    '星星越多，寫得越好': 'More stars, better writing',
    '錯誤記錄': 'Error log',
    '清空': 'Clear',
    '設定': 'Settings',
    '家庭登入': 'Family sign-in',
    '登入後，意見也會存到家庭資料庫': 'Signed in, your notes also go to the family database',
    '電子郵件': 'Email',
    '密碼': 'Password',
    '🔑 登入': '🔑 Sign in',
    '🚪 登出': '🚪 Sign out',
    '🔎 檢查資料庫': '🔎 Check database',
    '寫過的字': 'Characters written',
    '個': '',
    '清零': 'Reset',
    '版本': 'Version',
    '筆順提示': 'Stroke guide',
    '關：看不到淡淡的字': 'Off: no faint guide',
    '寫錯幾次給答案': 'Show answer after misses',
    '動畫速度': 'Animation speed',
    '慢': 'Slow',
    '快': 'Fast',
    '朗讀字音': 'Read aloud',
    '寫之前讀一次，寫完再讀一次': 'Read before and after writing',
    '筆畫名': 'Stroke names',
    '每一筆說出名字：橫、豎、撇、捺…': 'Say each stroke name',
    '聲音': 'Sound',
    '顯示錯誤': 'Show errors',
    '給我們的改進意見': 'Notes for improvement',
    '寫下你覺得哪裡可以更好': 'Tell us what could be better',
    '哪裡可以更好？': 'What could be better?',
    '儲存意見': 'Save note',
    '複製意見': 'Copy notes',
    '未處理': 'Open',
    '全部': 'All',
    '寫完了！': 'Done!',
    '再寫一次': 'Write again',
    '下一個字 ▶': 'Next ▶',
    '開': 'On',
    '關': 'Off',
    '照著淡淡的字，一筆一筆寫，注意筆順喔': 'Follow the faint character, one stroke at a time',
    '現在你來寫！': 'Now you write!',
    '跟著寫一次，記住它': 'Write it once more, and remember it',
    '沒關係，看看正確的寫法': 'That is OK. Look at the right way',
    '看答案，這樣寫才對': 'Here is the right way to write it',
    '看好了！現在跟著寫一次': 'Good. Now write it along',
    '這一筆寫反了，換個方向': 'That stroke is backwards. Turn it around',
    '筆順全對！': 'Perfect stroke order!',
    '這個字還沒有筆順資料': 'No stroke data for this character yet',
    '這一課沒有字': 'No characters in this lesson',
    '還沒登入。意見只存在這台裝置上。': 'Not signed in. Notes stay on this device.',
    '這台裝置只存在這裡。登入後才會檢查家庭資料庫。': 'This device only. Sign in to check the family database.',
    '已登入': 'Signed in',
    '好！': 'Good!',
    '💡 看，這是': '💡 Look, this is',
    '🙋 這是': '🙋 This is',
    '🙋 這一筆叫': '🙋 This stroke is called',
    '不對哦': 'Not quite',
  };
  var lang = 'zh';
  try { lang = localStorage.getItem('zhbh.lang') === 'en' ? 'en' : 'zh'; } catch (e) { lang = 'zh'; }
  var original = new Map();

  function tr(text) {
    if (lang !== 'en' || !text) return text;
    // Stroke-number messages: 第 N 筆, 下一筆是第 N 筆, 好！ ...
    text = text.replace(/第 (\d+) 筆/g, 'stroke $1').replace(/這是stroke/g, 'this is stroke').replace(/下一筆是stroke/g, 'next is stroke').replace(/該寫stroke/g, 'write stroke')
      .replace(/不對哦，現在該寫/g, 'Not quite. Now write ').replace(/好！下一筆是/g, 'Good! Next is ');
    var k = text.trim();
    return EN[k] !== undefined ? text.replace(k, EN[k]) : text;
  }
  function applyStatic() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue.trim()) continue;
      if (!original.has(node)) original.set(node, node.nodeValue);
      node.nodeValue = lang === 'en' ? tr(original.get(node)) : original.get(node);
    }
    document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(function (el) {
      if (!el.dataset.zh) el.dataset.zh = el.placeholder;
      el.placeholder = lang === 'en' ? (EN[el.dataset.zh] || el.dataset.zh) : el.dataset.zh;
    });
    var btn = document.getElementById('langBtn');
    if (btn) btn.textContent = lang === 'en' ? '中文' : 'English';
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  }
  function setLang(next) {
    lang = next;
    try { localStorage.setItem('zhbh.lang', next); } catch (e) { /* blocked: this page only */ }
    applyStatic();
  }

  window.I18n = { tr: tr, apply: applyStatic, lang: function () { return lang; } };
  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('langBtn');
    if (btn) btn.addEventListener('click', function () { setLang(lang === 'en' ? 'zh' : 'en'); });
    applyStatic();
  });
})();
