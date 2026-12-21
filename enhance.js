/* ============================================================
   增强模块：阅读设置 / 收藏备注 / 手机端 / 手势 / 进度
   依赖 app.js 暴露的 window.__book
   ============================================================ */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const B = window.__book;
  if (!B) { console.warn('enhance.js 需要 app.js 先加载'); return; }

  /* ---------------- 本地存储 ---------------- */
  const KEY_SET = 'htlb_settings_v1';
  const KEY_DATA = 'htlb_userdata_v1';
  const KEY_PROG = 'htlb_progress_v1';
  const KEY_LAYOUT = 'htlb_layout_v1';

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { /* 隐私模式下静默失败 */ }
  }

  let settings = Object.assign({ theme: 'light', font: 1, line: 1.75 }, load(KEY_SET, {}));
  let userdata = Object.assign({ favs: {}, notes: {}, marks: {}, likes: {} }, load(KEY_DATA, {}));
  if (!userdata.favs) userdata.favs = {};
  if (!userdata.notes) userdata.notes = {};
  if (!userdata.marks) userdata.marks = {};
  if (!userdata.likes) userdata.likes = {};
  if (!userdata.marks) userdata.marks = {};
  // 版面宽度：auto | desktop | mobile
  let layout = load(KEY_LAYOUT, 'auto') || 'auto';

  /* ---------------- 设置应用 ---------------- */
  const FONT_STEPS = [0.9, 1, 1.15, 1.32, 1.5];
  const FONT_LABELS = ['偏小', '标准', '偏大', '大', '超大'];

  function fontIndex() {
    let best = 1, diff = Infinity;
    FONT_STEPS.forEach((v, i) => { const d = Math.abs(v - settings.font); if (d < diff) { diff = d; best = i; } });
    return best;
  }

  function applySettings() {
    document.body.setAttribute('data-theme', settings.theme);
    document.documentElement.style.setProperty('--font-scale', settings.font);
    document.documentElement.style.setProperty('--line-scale', settings.line);
    // 主题按钮
    $$('.theme-opt').forEach(b => b.classList.toggle('active', b.dataset.theme === settings.theme));
    // 字号滑块
    const idx = fontIndex();
    $('#fontFill').style.width = (idx / (FONT_STEPS.length - 1) * 100) + '%';
    $('#fontDot').style.left = (idx / (FONT_STEPS.length - 1) * 100) + '%';
    $('#fontVal').textContent = FONT_LABELS[idx];
    $('#fontPreview').textContent = FONT_LABELS[idx] + '（' + Math.round(settings.font * 100) + '%）';
    // 行距按钮
    $$('.seg-opt').forEach(b => b.classList.toggle('active', parseFloat(b.dataset.line) === settings.line));
    // 版面宽度按钮
    $$('#layoutOptions .seg-opt').forEach(b => b.classList.toggle('active', b.dataset.layout === layout));
    const layoutVal = $('#layoutVal');
    if (layoutVal) layoutVal.textContent = { auto:'自适应', desktop:'宽屏', mobile:'手机' }[layout] || '自适应';
    save(KEY_SET, settings);
  }

  /* ---------------- 版面宽度切换 ---------------- */
  function applyLayout() {
    document.body.setAttribute('data-layout', layout);
    save(KEY_LAYOUT, layout);
    $$('#layoutOptions .seg-opt').forEach(b => b.classList.toggle('active', b.dataset.layout === layout));
    const layoutVal = $('#layoutVal');
    if (layoutVal) layoutVal.textContent = { auto:'自适应', desktop:'宽屏', mobile:'手机' }[layout] || '自适应';
    const lb = $('#layoutBtn');
    if (lb) lb.title = '版面：' + ({ auto:'自适应', desktop:'宽屏', mobile:'手机' }[layout]) + '（点击切换）';
    // 让 app.js 依据新版面重算「桌面两栏 / 手机单栏」
    if (B.updateShell) B.updateShell();
  }
  function cycleLayout() {
    const order = ['auto', 'desktop', 'mobile'];
    layout = order[(order.indexOf(layout) + 1) % order.length];
    applyLayout();
    toast('版面已切换为' + ({ auto:'自适应', desktop:'宽屏', mobile:'手机' }[layout]));
  }
  $('#layoutBtn').addEventListener('click', cycleLayout);
  $$('#layoutOptions .seg-opt').forEach(b => b.addEventListener('click', () => {
    layout = b.dataset.layout; applyLayout();
  }));

  /* ---------------- 设置面板开关 ---------------- */
  function openSettings() {
    $('#settingsMask').classList.remove('hidden');
    $('#settingsPanel').classList.remove('hidden');
    requestAnimationFrame(() => $('#settingsPanel').classList.add('show'));
  }
  function closeSettings() {
    $('#settingsPanel').classList.remove('show');
    $('#settingsMask').classList.add('hidden');
    setTimeout(() => $('#settingsPanel').classList.add('hidden'), 260);
  }
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#bnSettings').addEventListener('click', openSettings);
  $('#settingsClose').addEventListener('click', closeSettings);
  $('#settingsMask').addEventListener('click', closeSettings);
  $('#settingsDone').addEventListener('click', closeSettings);

  $$('.theme-opt').forEach(b => b.addEventListener('click', () => {
    settings.theme = b.dataset.theme; applySettings();
  }));
  $('#fontMinus').addEventListener('click', () => {
    const idx = Math.max(0, fontIndex() - 1); settings.font = FONT_STEPS[idx]; applySettings();
  });
  $('#fontPlus').addEventListener('click', () => {
    const idx = Math.min(FONT_STEPS.length - 1, fontIndex() + 1); settings.font = FONT_STEPS[idx]; applySettings();
  });
  $$('.seg-opt').forEach(b => b.addEventListener('click', () => {
    settings.line = parseFloat(b.dataset.line); applySettings();
  }));

  /* ---------------- 导出 / 导入 ---------------- */
  $('#exportBtn').addEventListener('click', () => {
    const payload = { settings, userdata, progress: load(KEY_PROG, {}), layout, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = '高性价比人生指南-我的数据.json'; a.click();
    URL.revokeObjectURL(url);
    toast('已导出备份文件');
  });
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (d.userdata) { userdata = Object.assign({ favs: {}, notes: {}, marks: {}, likes: {} }, d.userdata); save(KEY_DATA, userdata); }
        if (d.settings) { settings = Object.assign(settings, d.settings); applySettings(); }
        if (d.progress) save(KEY_PROG, d.progress);
        if (d.layout && ['auto','desktop','mobile'].includes(d.layout)) { layout = d.layout; applyLayout(); }
        updateFavBadge(); updateLikeBadge(); B.refresh && B.refresh();
        toast('导入成功');
      } catch (err) { toast('文件格式不正确'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* ---------------- 收藏 / 点赞 / 备注 API ---------------- */
  function isFav(key) { return !!userdata.favs[key]; }
  function getNote(key) { return userdata.notes[key] || ''; }
  function toggleFav(key) {
    if (userdata.favs[key]) delete userdata.favs[key]; else userdata.favs[key] = Date.now();
    save(KEY_DATA, userdata);
    updateFavBadge();
    return !!userdata.favs[key];
  }
  function setNote(key, text) {
    if (text && text.trim()) userdata.notes[key] = text;
    else delete userdata.notes[key];
    save(KEY_DATA, userdata);
  }
  function favCount() { return Object.keys(userdata.favs).length; }
  function noteCount() { return Object.keys(userdata.notes).length; }

  /* ---------------- 点赞 API（仅本机可见，不上传） ---------------- */
  function isLike(key) { return !!userdata.likes[key]; }
  function toggleLike(key) {
    if (userdata.likes[key]) delete userdata.likes[key]; else userdata.likes[key] = Date.now();
    save(KEY_DATA, userdata);
    updateLikeBadge();
    return !!userdata.likes[key];
  }
  function likeCount() { return Object.keys(userdata.likes).length; }

  /* ---------------- 划线（高亮）API ---------------- */
  // marks[key] = [{s, e, color}]，s/e 为相对纯文本的字符索引
  function getMarks(key) { return userdata.marks[key] || []; }
  function addMark(key, s, e, color) {
    if (!userdata.marks[key]) userdata.marks[key] = [];
    userdata.marks[key].push({ s, e, color });
    save(KEY_DATA, userdata);
  }
  function clearMarks(key) { delete userdata.marks[key]; save(KEY_DATA, userdata); }
  function markCount() { return Object.keys(userdata.marks).length; }

  window.Enhance = {
    isFav, toggleFav, getNote, setNote,
    isLike, toggleLike,
    getMarks, addMark, clearMarks,
    applySettings, openSettings, closeSettings, applyLayout, cycleLayout
  };

  function updateFavBadge() {
    const n = favCount();
    const badge = $('#favBadge');
    if (badge) { badge.textContent = n; badge.classList.toggle('hidden', n === 0); }
  }

  function updateLikeBadge() {
    const n = likeCount();
    const badge = $('#likeBadge');
    if (badge) { badge.textContent = n; badge.classList.toggle('hidden', n === 0); }
  }

  /* ---------------- 抽屉内的收藏按钮 / 备注框 ---------------- */
  let noteTimer = null;
  document.addEventListener('click', (e) => {
    const favBtn = e.target.closest('#favBtn');
    if (favBtn) {
      const key = favBtn.dataset.key;
      const on = toggleFav(key);
      favBtn.classList.toggle('on', on);
      favBtn.querySelector('.star').textContent = on ? '★' : '☆';
      favBtn.querySelector('.fav-label').textContent = on ? '已收藏' : '收藏';
      toast(on ? '已加入收藏' : '已取消收藏');
      B.refresh && B.refresh();
      return;
    }
    const likeBtn = e.target.closest('#likeBtn');
    if (likeBtn) {
      const key = likeBtn.dataset.key;
      const on = toggleLike(key);
      likeBtn.classList.toggle('on', on);
      likeBtn.querySelector('.thumb').textContent = on ? '👍' : '👆';
      likeBtn.querySelector('.like-label').textContent = on ? '已点赞' : '点赞';
      toast(on ? '已点赞 · 仅你本机可见' : '已取消点赞');
      B.refresh && B.refresh();
      return;
    }
    const shareBtn = e.target.closest('#shareBtn');
    if (shareBtn) {
      const key = shareBtn.dataset.key;
      // 保留现有的 URL 查询参数（如 view、theme 等），否则分享出去的链接他人无法打开
      const sp = new URLSearchParams(location.search);
      sp.set('item', key);
      const url = location.origin + location.pathname + '?' + sp.toString();
      copyText(url).then(() => toast('链接已复制，可分享这条建议'));
      return;
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'noteInput') {
      const key = e.target.dataset.key;
      const tip = $('#noteSaveTip');
      if (tip) { tip.textContent = '正在保存…'; tip.classList.add('saving'); }
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        setNote(key, e.target.value);
        if (tip) { tip.textContent = '✓ 已自动保存到本机'; tip.classList.remove('saving'); }
      }, 400);
    }
  });

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise((resolve) => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); resolve();
    });
  }

  /* ---------------- "我的收藏"视图 / 筛选联动 ---------------- */
  function activateMineView() {
    B.switchView('search');
    B.setFavFilter(true);
    B.setNoteFilter(false);
    B.setLikeFilter(false);
    const favChip = $('#fMine .chip[data-val="fav"]');
    const noteChip = $('#fMine .chip[data-val="note"]');
    const likeChip = $('#fMine .chip[data-val="like"]');
    if (favChip) favChip.classList.add('active');
    if (noteChip) noteChip.classList.remove('active');
    if (likeChip) likeChip.classList.remove('active');
    // 同步其余筛选 chip 的视觉状态，避免残留上次的高亮
    if (window.__bookSyncChipUI) window.__bookSyncChipUI();
    $('#searchInput').value = '';
    B.filters.q = '';
  }
  $('#fMine .chip[data-val="fav"]').addEventListener('click', (e) => {
    const on = !e.currentTarget.classList.contains('active');
    B.setFavFilter(on);
    if (on) {
      $('#fMine .chip[data-val="note"]').classList.remove('active'); B.setNoteFilter(false);
      $('#fMine .chip[data-val="like"]').classList.remove('active'); B.setLikeFilter(false);
    }
  });
  $('#fMine .chip[data-val="note"]').addEventListener('click', (e) => {
    const on = !e.currentTarget.classList.contains('active');
    B.setNoteFilter(on);
    if (on) {
      $('#fMine .chip[data-val="fav"]').classList.remove('active'); B.setFavFilter(false);
      $('#fMine .chip[data-val="like"]').classList.remove('active'); B.setLikeFilter(false);
    }
  });
  $('#fMine .chip[data-val="like"]').addEventListener('click', (e) => {
    const on = !e.currentTarget.classList.contains('active');
    B.setLikeFilter(on);
    if (on) {
      $('#fMine .chip[data-val="fav"]').classList.remove('active'); B.setFavFilter(false);
      $('#fMine .chip[data-val="note"]').classList.remove('active'); B.setNoteFilter(false);
    }
  });

  // 顶栏和底部导航的视图按钮（含"我的收藏"）
  $$('.tab[data-view], .bn-item[data-view]').forEach(btn => {
    if (btn.dataset.view !== 'fav') return;
    btn.addEventListener('click', activateMineView);
  });

  /* ---------------- 随机一条 ---------------- */
  $('#randomBtn').addEventListener('click', () => {
    const list = B.flat;
    const it = list[Math.floor(Math.random() * list.length)];
    B.openDetailByKey(it.chapterNo + '-' + it.no);
  });

  /* ---------------- 进度记忆 + 继续阅读 ---------------- */
  function saveProgress() {
    save(KEY_PROG, { page: B.curPage, at: Date.now() });
  }
  // 每次翻页后保存（监听页码变化）
  let lastPage = B.curPage;
  setInterval(() => {
    if (B.curPage !== lastPage) { lastPage = B.curPage; saveProgress(); }
  }, 600);
  window.addEventListener('beforeunload', saveProgress);

  // 在封面注入"继续阅读"按钮
  function injectResume() {
    const cover = $('#readerPage .rp-cover-inner');
    if (!cover) return;
    const prog = load(KEY_PROG, {});
    if (!prog.page || prog.page <= 1 || prog.page >= B.pages.length) return;
    if (cover.querySelector('.resume-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'resume-btn';
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15"><path d="M5 4l14 8-14 8z" fill="currentColor"/></svg> 继续阅读 · 第 ${prog.page + 1} 页`;
    btn.addEventListener('click', (e) => { e.stopPropagation(); B.goToPage(prog.page, true); });
    const stats = cover.querySelector('.rp-cover-stats');
    if (stats) stats.parentNode.insertBefore(btn, stats.nextSibling);
    else cover.appendChild(btn);
  }

  /* ---------------- 手机端底部导航 ---------------- */
  function syncNav(view) {
    $$('.tab[data-view]').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    $$('.bn-item[data-view]').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  }
  $$('.bn-item[data-view]').forEach(btn => {
    if (btn.dataset.view === 'fav') return; // fav 已单独绑定
    btn.addEventListener('click', () => B.switchView(btn.dataset.view));
  });
  // 顶栏普通 tab 点击时同步底部导航
  $$('.tab[data-view="book"], .tab[data-view="search"]').forEach(t => {
    t.addEventListener('click', () => syncNav(t.dataset.view));
  });
  // "在书本中查看"等内部 switchView 调用也要同步
  const origSwitch = B.switchView;
  // 用 MutationObserver 兜底同步：观察视图的 hidden 状态
  const obs = new MutationObserver(() => {
    const v = !$('#view-book').classList.contains('hidden') ? 'book'
      : !$('#view-search').classList.contains('hidden') ? 'search' : 'fav';
    syncNav(v);
  });
  obs.observe($('#view-book'), { attributes: true, attributeFilter: ['class'] });
  obs.observe($('#view-search'), { attributes: true, attributeFilter: ['class'] });

  /* ---------------- 手势翻页：跟手拖动在 app.js（控制页面动画处）实现 ---------------- */

  /* ---------------- 轻提示 ---------------- */
  let toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  /* ---------------- 键盘快捷 ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSettings(); }
  });

  /* ---------------- 启动 ---------------- */
  // URL 参数覆盖主题/版面（便于分享/预览）：?theme=dark|sepia|light  ?layout=mobile|desktop|auto
  const params = new URLSearchParams(location.search);
  const themeParam = params.get('theme');
  if (themeParam && ['light','dark','sepia'].includes(themeParam)) settings.theme = themeParam;
  const layoutParam = params.get('layout');
  if (layoutParam && ['auto','desktop','mobile'].includes(layoutParam)) layout = layoutParam;
  applySettings();
  applyLayout();
  updateFavBadge();
  updateLikeBadge();
  // 封面渲染后注入继续阅读按钮（app.js 已先渲染，这里等一帧确保 DOM 就绪）
  requestAnimationFrame(() => injectResume());
  // 目录跳转/翻页后重新尝试注入（仅封面页需要）
  setInterval(() => { if (B.curPage === 0) injectResume(); }, 800);
})();
