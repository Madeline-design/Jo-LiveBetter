/* ============================================================
   高性价比人生指南 · 可翻阅网页
   数据来自 window.BOOK_DATA（EPUB 解析，CC BY 4.0）
   ============================================================ */
(function () {
  'use strict';

  const DATA = window.BOOK_DATA;
  const chapters = DATA.chapters;

  /* ---------- 工具 ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function stripLeadingNo(title) {
    return String(title).replace(/^\d+\.\s*/, '');
  }
  // 推断花费档
  function costLevel(cost) {
    const c = cost || '';
    if (/不花钱|不用花|零成本|不额外花/.test(c)) return 'free';
    if (/几十元|几元|十几元|一百|100|200|300|几十块|几块钱/.test(c)) return 'low';
    return 'more';
  }
  // 推断特性
  function traitsOf(cost) {
    const c = cost || '';
    const t = [];
    if (!/难在|要熬|坚持|毅力|难的地方/.test(c)) t.push('noeffort');
    if (!/小时|半天|一天|每天|几分钟|分钟/.test(c) || /不额外占时间|不占时间|几秒|2 秒|5 秒/.test(c)) t.push('notime');
    if (/难在|要熬|坚持|毅力|难的地方/.test(c)) t.push('effort');
    return t;
  }

  /* ============================================================
     Part 1 · 沉浸式阅读器（Apple Books 风格）
     ============================================================ */
  // 构建页面数组：封面 → 目录 → 每章（扉页 + 若干内容页）
  const ITEMS_PER_PAGE = 3;
  const pages = [];
  pages.push({ kind: 'cover' });
  pages.push({ kind: 'toc' });

  chapters.forEach((ch, ci) => {
    pages.push({ kind: 'chapter', chapterIndex: ci });
    for (let i = 0; i < ch.items.length; i += ITEMS_PER_PAGE) {
      pages.push({
        kind: 'content',
        chapterIndex: ci,
        start: i,
        items: ch.items.slice(i, i + ITEMS_PER_PAGE)
      });
    }
  });

  const chapterPageIndex = [];
  pages.forEach((p, idx) => {
    if (p.kind === 'chapter') chapterPageIndex[p.chapterIndex] = idx;
  });

  let curPage = 0;
  let flipping = false;
  const reader = $('#reader');
  const readerPages = $('#readerPages');
  const pageEl = $('#readerPage');

  // 把划线套用到文本上（片段：[{s,e,color}]，均为相对纯文本的索引）
  function applyHighlights(text, key) {
    const en = window.Enhance;
    const marks = en ? en.getMarks(key) : [];
    if (!marks.length) return esc(text);
    // 按位置排序，处理重叠：后划线优先
    const spans = marks.slice().sort((a, b) => a.s - b.s || a.e - b.e);
    // 归一化区间，避免相互覆盖导致重复
    const result = [];
    let cursor = 0;
    spans.forEach((m) => {
      const s = Math.max(cursor, Math.min(m.s, text.length));
      const e = Math.max(s, Math.min(m.e, text.length));
      if (s > cursor) result.push({ text: text.slice(cursor, s), color: null });
      if (e > s) result.push({ text: text.slice(s, e), color: m.color });
      cursor = e;
    });
    if (cursor < text.length) result.push({ text: text.slice(cursor), color: null });
    return result.map((seg) => seg.color
      ? `<mark class="hl-mark hl-${seg.color}" data-mark="${key}">${esc(seg.text)}</mark>`
      : esc(seg.text)).join('');
  }

  function coverHTML() {
    return `
      <div class="rp-cover">
        <div class="rp-cover-inner">
          <div class="rp-cover-kicker">开源人生说明书 · CC BY 4.0</div>
          <h1 class="rp-cover-title">高性价比<br><em>人生指南</em></h1>
          <div class="rp-cover-rule"></div>
          <p class="rp-cover-sub">长寿防病 · 急救 · 省钱理财 · 法律红线<br>失业兜底 · 恋爱婚育 · 出国 · 技能</p>
          <div class="rp-cover-stats">
            <span><b>${DATA.total}</b> 条建议</span>
            <span><b>${chapters.length}</b> 章</span>
            <span><b>A 级 ${chapters.reduce((n,c)=>n+c.items.filter(i=>i.grade==='A').length,0)}</b> 条</span>
          </div>
          <p class="rp-cover-foot">这是一份按性价比排好的备选单，不是任务清单 —— 挑走一两条就算数。</p>
        </div>
      </div>`;
  }

  function tocHTML() {
    const lines = chapters.map((ch, i) => {
      const t = stripLeadingNo(ch.title);
      return `<div class="rp-toc-line" data-goto="${chapterPageIndex[i]}"><span>${String(i+1).padStart(2,'0')}</span><b>${esc(t)}</b><i>${ch.items.length} 条</i></div>`;
    }).join('');
    return `
      <div class="rp-toc-title">目录</div>
      <div class="rp-toc-sub">全书 ${chapters.length} 章 · ${DATA.total} 条建议</div>
      <div class="rp-toc-grid">${lines}</div>`;
  }

  function chapterHTML(p) {
    const ch = chapters[p.chapterIndex];
    const title = stripLeadingNo(ch.title);
    const intro = (ch.intro || '').replace(/\n+/g, '\n');
    return `
      <div class="rp-chapter">
        <div class="rp-chapter-num">${String(p.chapterIndex+1).padStart(2,'0')}</div>
        <div class="rp-chapter-kicker">第 ${p.chapterIndex+1} 章</div>
        <h2>${esc(title)}</h2>
        <div class="rp-chapter-rule"></div>
        <div class="rp-chapter-desc">${esc(intro)}</div>
        <div class="rp-chapter-count">本章共 ${ch.items.length} 条建议</div>
      </div>`;
  }

  function contentHTML(p) {
    const ch = chapters[p.chapterIndex];
    const chNo = p.chapterIndex + 1;
    const en = window.Enhance;
    const items = p.items.map((it) => {
      const plain = it.plain || '';
      const cost = it.cost || '';
      const key = chNo + '-' + it.no;
      const favOn = en && en.isFav(key);
      const likeOn = en && en.isLike(key);
      const hasNote = en && en.getNote(key);
      const hasMark = en && en.getMarks(key).length;
      const tools = [
        `<button class="rp-tool ${likeOn?'on-like':''}" data-like="${key}" title="点赞（仅本机可见）">${likeOn?'👍':'👆'}</button>`,
        `<button class="rp-tool ${favOn?'on':''}" data-fav="${key}" title="收藏">${favOn?'★':'☆'}</button>`,
        `<button class="rp-tool ${hasNote||hasMark?'on':''}" data-note="${key}" title="备注/划线">✎</button>`
      ].join('');
      return `
        <article class="rp-entry" data-open="${key}">
          <div class="rp-entry-head">
            <span class="rp-entry-no">${chNo}.${it.no}</span>
            <span class="rp-entry-grade grade-${it.grade}">${it.grade}</span>
            <span class="rp-entry-tools">${tools}</span>
          </div>
          <h3 class="rp-entry-title">${esc(stripLeadingNo(it.title))}</h3>
          <p class="rp-entry-text" data-key="${key}">${applyHighlights(plain, key)}</p>
          <p class="rp-entry-cost"><span>成本</span>${esc(cost)}</p>
        </article>`;
    }).join('');
    return `
      <div class="rp-content-head"><span>${esc(stripLeadingNo(ch.title))}</span><span>第 ${chNo} 章</span></div>
      <div class="rp-entries">${items}</div>
      <div class="rp-content-foot"><span>高性价比人生指南</span><span>${chNo}.${p.start+1}–${p.start+p.items.length}</span></div>`;
  }

  function renderPage(el, idx, keepScroll) {
    const p = pages[idx];
    const prevTop = keepScroll ? el.scrollTop : 0;
    if (p.kind === 'cover') el.innerHTML = coverHTML();
    else if (p.kind === 'toc') el.innerHTML = tocHTML();
    else if (p.kind === 'chapter') el.innerHTML = chapterHTML(p);
    else el.innerHTML = contentHTML(p);
    el.scrollTop = prevTop;
    bindPageLinks(el);
  }

  function pageLabel(idx) {
    const p = pages[idx];
    if (p.kind === 'cover') return '封面';
    if (p.kind === 'toc') return '目录';
    const ch = chapters[p.chapterIndex];
    if (p.kind === 'chapter') return `第${p.chapterIndex+1}章`;
    return `第${p.chapterIndex+1}章 · ${p.start+1}–${p.start+p.items.length}`;
  }

  function updateBookUI() {
    $('#readerProgressFill').style.width = ((curPage) / (pages.length - 1) * 100) + '%';
    $('#readerPageInfo').textContent = pageLabel(curPage);
    $('#readerPrev').disabled = curPage <= 0;
    $('#readerNext').disabled = curPage >= pages.length - 1;
    $('#readerBookTitle').textContent = pages[curPage].kind === 'cover' ? '高性价比人生指南' : pageLabel(curPage);
    let activeToc = null;
    $$('.toc-item').forEach((el) => {
      const ci = +el.dataset.chapter;
      const active = pages[curPage].chapterIndex === ci;
      el.classList.toggle('active', active);
      if (active && !activeToc) activeToc = el;
    });
    // 桌面常驻侧栏：让当前章滚动到可见区域
    if (activeToc && isTwoCol()) {
      const list = activeToc.parentNode;
      const top = activeToc.offsetTop, bottom = top + activeToc.offsetHeight;
      if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
        list.scrollTo({ top: Math.max(0, top - list.clientHeight / 2), behavior: 'smooth' });
      }
    }
  }

  function goToPage(target, animate) {
    if (flipping || target === curPage) return;
    if (target < 0 || target >= pages.length) return;
    hideSelectionMenu();
    closeNotePop();
    if (!animate) {
      curPage = target;
      renderPage(pageEl, curPage);
      updateBookUI();
      return;
    }
    flipping = true;
    const dir = target > curPage ? 'next' : 'prev';
    // 克隆当前页做滑走动画（卷页阴影由 CSS ::after 实现）
    const outgoing = document.createElement('div');
    outgoing.className = 'reader-page turn-out-' + dir;
    outgoing.innerHTML = pageEl.innerHTML;
    readerPages.appendChild(outgoing);
    // 新页从另一侧滑入
    pageEl.className = 'reader-page turn-in-' + dir;
    curPage = target;
    renderPage(pageEl, curPage);
    updateBookUI();
    const done = () => {
      if (outgoing.parentNode) outgoing.parentNode.removeChild(outgoing);
      pageEl.className = 'reader-page';
      flipping = false;
    };
    setTimeout(done, 560);
  }

  function nextPage() { goToPage(curPage + 1, true); }
  function prevPage() { goToPage(curPage - 1, true); }

  // 绑定页面内链接（目录跳转、条目打开详情）
  function bindPageLinks(el) {
    el.querySelectorAll('[data-goto]').forEach((n) => {
      n.addEventListener('click', () => goToPage(+n.dataset.goto, true));
    });
    el.querySelectorAll('[data-open]').forEach((n) => {
      n.addEventListener('click', (e) => {
        if (e.target.closest('[data-fav],[data-note],[data-like]')) return;
        openDetailByKey(n.dataset.open);
      });
    });
  }

  // 构建目录侧栏
  function buildTOC() {
    $('#tocList').innerHTML = chapters.map((ch, i) => `
      <button class="toc-item" data-chapter="${i}" data-page="${chapterPageIndex[i]}">
        <span class="toc-num">${String(i+1).padStart(2,'0')}</span>
        <span class="toc-txt">${esc(stripLeadingNo(ch.title))}</span>
      </button>`).join('');
    $$('.toc-item').forEach((el) => {
      el.addEventListener('click', () => {
        goToPage(+el.dataset.page, true);
        closeTOC();
      });
    });
  }

  /* ---------- 目录：桌面常驻侧栏 / 手机抽屉 ---------- */
  function isTwoCol() { return document.body.classList.contains('two-col'); }
  function updateShell() {
    const layout = document.body.getAttribute('data-layout') || 'auto';
    // desktop 强制两栏；mobile 强制单栏；auto 按屏宽（≥900px 用两栏）
    const two = layout === 'desktop' || (layout === 'auto' && window.innerWidth >= 900);
    document.body.classList.toggle('two-col', two);
    if (two) { // 清掉抽屉遗留状态，避免遮罩残留
      $('#tocMask').classList.add('hidden');
      $('#tocDrawer').classList.remove('open');
    }
    const btn = $('#readerMenuBtn');
    if (btn) btn.title = two ? '收起 / 展开目录' : '打开目录';
  }
  function openTOC() {
    if (isTwoCol()) { // 两栏：切换侧栏折叠
      $('#tocDrawer').classList.toggle('collapsed');
      return;
    }
    $('#tocMask').classList.remove('hidden'); $('#tocDrawer').classList.add('open');
  }
  function closeTOC() { $('#tocMask').classList.add('hidden'); $('#tocDrawer').classList.remove('open'); }
  $('#readerMenuBtn').addEventListener('click', openTOC);
  $('#tocClose').addEventListener('click', () => {
    if (isTwoCol()) $('#tocDrawer').classList.add('collapsed');
    else closeTOC();
  });
  $('#tocMask').addEventListener('click', closeTOC);
  window.addEventListener('resize', updateShell);

  /* ---------- 工具栏自动隐藏 ---------- */
  let uiTimer = null;
  function pokeUI() {
    reader.classList.remove('ui-idle');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => reader.classList.add('ui-idle'), 3200);
  }
  readerPages.addEventListener('mousemove', pokeUI);
  reader.addEventListener('click', (e) => {
    if (e.target.closest('.reader-topbar, .reader-bottombar')) return;
    pokeUI();
  });

  /* ---------- 选中文字 → 划线 / 备注 / 收藏 / 复制 ---------- */
  let selPending = null; // {key, s, e, text}
  const selMenu = $('#selectionMenu');

  function hideSelectionMenu() { selMenu.classList.add('hidden'); }
  function captureSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) { hideSelectionMenu(); return; }
    const range = sel.getRangeAt(0);
    const host = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
    const endHost = range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer;
    const textEl = host.closest('.rp-entry-text[data-key]');
    if (!textEl || textEl !== endHost.closest('.rp-entry-text[data-key]')) { hideSelectionMenu(); return; }
    const key = textEl.dataset.key;
    const raw = textEl.textContent;
    // 用 Range 计算选区相对整个段落纯文本的起止，支持跨 <mark> 节点
    const pre = range.cloneRange();
    pre.selectNodeContents(textEl);
    pre.setEnd(range.startContainer, range.startOffset);
    let s = pre.toString().length;
    let e = s + range.toString().length;
    const selText = raw.slice(s, e);
    if (!selText.trim()) { hideSelectionMenu(); return; }
    // 去掉首尾空白，让划线更贴合
    const lead = selText.length - selText.trimStart().length;
    const trail = selText.length - selText.trimEnd().length;
    s += lead; e -= trail;
    selPending = { key, s, e, text: raw.slice(s, e) };
    const rect = range.getBoundingClientRect();
    const vw = window.innerWidth, mw = selMenu.offsetWidth || 250;
    let left = rect.left + rect.width / 2 - mw / 2;
    left = Math.max(8, Math.min(left, vw - mw - 8));
    let top = rect.top - selMenu.offsetHeight - 10;
    if (top < 8) top = rect.bottom + 10;
    selMenu.style.left = left + 'px';
    selMenu.style.top = top + 'px';
    selMenu.classList.remove('hidden');
  }
  document.addEventListener('mouseup', (e) => {
    if (e.target.closest && e.target.closest('#selectionMenu')) return;
    setTimeout(captureSelection, 0);
  });
  document.addEventListener('touchend', (e) => {
    if (e.target.closest && e.target.closest('#selectionMenu')) return;
    setTimeout(captureSelection, 120);
  }, { passive: true });

  function addMarkOfColor(color) {
    if (!selPending || !window.Enhance) return;
    window.Enhance.addMark(selPending.key, selPending.s, selPending.e, color);
    window.getSelection().removeAllRanges();
    hideSelectionMenu();
    renderPage(pageEl, curPage);
    toastLocal('已划线');
  }

  function copySelText() {
    if (!selPending) return;
    const text = selPending.text;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement('textarea'); ta.value = text;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
    window.getSelection().removeAllRanges();
    hideSelectionMenu();
    toastLocal('已复制');
  }

  selMenu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'line') addMarkOfColor(btn.dataset.color);
    else if (act === 'copy') copySelText();
    else if (act === 'note') {
      const key = selPending ? selPending.key : null;
      window.getSelection().removeAllRanges();
      hideSelectionMenu();
      if (key) openNotePop(key, selPending.text);
    } else if (act === 'fav') {
      const key = selPending ? selPending.key : null;
      window.getSelection().removeAllRanges();
      hideSelectionMenu();
      if (key && window.Enhance) {
        const on = window.Enhance.toggleFav(key);
        renderPage(pageEl, curPage, true);
        toastLocal(on ? '已加入收藏' : '已取消收藏');
      }
    }
  });

  /* ---------- 备注浮层 ---------- */
  let notePopKey = null, noteTimer = null;
  function openNotePop(key, quote) {
    notePopKey = key;
    $('#notePopQuote').textContent = quote || '';
    $('#notePopQuote').classList.toggle('hidden', !quote);
    $('#notePopInput').value = (window.Enhance && window.Enhance.getNote(key)) || '';
    $('#notePop').classList.remove('hidden');
    setTimeout(() => $('#notePopInput').focus(), 60);
  }
  function closeNotePop() {
    if (notePopKey && window.Enhance) {
      window.Enhance.setNote(notePopKey, $('#notePopInput').value);
      notePopKey = null;
      renderPage(pageEl, curPage, true);
    }
    $('#notePop').classList.add('hidden');
  }
  $('#notePopClose').addEventListener('click', closeNotePop);
  $('#notePopSave').addEventListener('click', closeNotePop);
  $('#notePopInput').addEventListener('input', () => {
    const tip = $('#notePopTip');
    tip.textContent = '正在保存…';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      if (notePopKey && window.Enhance) window.Enhance.setNote(notePopKey, $('#notePopInput').value);
      tip.textContent = '✓ 已自动保存到本机';
    }, 400);
  });

  // 条目上的点赞 / 收藏 / 备注小按钮
  pageEl.addEventListener('click', (e) => {
    const likeBtn = e.target.closest('[data-like]');
    if (likeBtn) {
      e.stopPropagation();
      const key = likeBtn.dataset.like;
      const on = window.Enhance.toggleLike(key);
      renderPage(pageEl, curPage, true);
      toastLocal(on ? '已点赞 · 仅你本机可见' : '已取消点赞');
      return;
    }
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      e.stopPropagation();
      const key = favBtn.dataset.fav;
      const on = window.Enhance.toggleFav(key);
      renderPage(pageEl, curPage, true);
      toastLocal(on ? '已加入收藏' : '已取消收藏');
      return;
    }
    const noteBtn = e.target.closest('[data-note]');
    if (noteBtn) {
      e.stopPropagation();
      const key = noteBtn.dataset.note;
      const it = findItemByKey(key);
      openNotePop(key, it ? (it.plain || '').slice(0, 60) : '');
    }
  });

  function findItemByKey(key) {
    const [chNo, no] = key.split('-').map(Number);
    const ch = chapters[chNo - 1];
    return ch ? ch.items.find(x => x.no === no) : null;
  }

  function toastLocal(msg) {
    let el = document.getElementById('localToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'localToast'; el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  /* ---------- 阅读页翻页按钮 ---------- */
  $('#readerPrev').addEventListener('click', prevPage);
  $('#readerNext').addEventListener('click', nextPage);

  /* ---------- 跟手拖动翻页（Apple Books 卷页手感） ---------- */
  let drag = null;
  readerPages.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    // 若起点在可点击/可选区域之外也允许拖动；文字选择由浏览器处理
    drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, active: false, t: Date.now() };
  }, { passive: true });
  readerPages.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const dx = e.touches[0].clientX - drag.x;
    const dy = e.touches[0].clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) < 8 || Math.abs(dy) > Math.abs(dx)) return; // 纵向滚动优先
      drag.active = true;
      // 末端页不可继续拖动
      if ((dx < 0 && curPage >= pages.length - 1) || (dx > 0 && curPage <= 0)) { drag = null; return; }
    }
    drag.dx = dx;
    // 阻尼：越拖越沉
    const damped = dx * 0.55;
    pageEl.style.transform = `translateX(${damped}px)`;
    pageEl.style.boxShadow = dx < 0 ? `14px 0 30px -12px rgba(0,0,0,.28)` : `-14px 0 30px -12px rgba(0,0,0,.28)`;
    pageEl.style.transition = 'none';
  }, { passive: true });
  readerPages.addEventListener('touchend', () => {
    if (!drag) return;
    const dx = drag.dx;
    const active = drag.active;
    drag = null;
    pageEl.style.transition = '';
    pageEl.style.transform = '';
    pageEl.style.boxShadow = '';
    if (!active) return;
    if (dx < -60) nextPage();
    else if (dx > 60) prevPage();
  }, { passive: true });

  /* ============================================================
      Part 2 · 检索
     ============================================================ */
  // 扁平化所有条目，带全局索引
  const flat = [];
  chapters.forEach((ch, ci) => {
    ch.items.forEach((it) => {
      const cost = it.cost || '';
      const plain = it.plain || '';
      flat.push({
        ...it,
        chapterIndex: ci,
        chapterNo: ci + 1,
        chapterTitle: stripLeadingNo(ch.title),
        _cost: cost,
        _plain: plain,
        _traits: traitsOf(cost),
        _costLevel: costLevel(cost),
        _searchText: [it.title, it.cost, it.plain, it.benefit, it.note,
          (it.sources || []).join(' ')].join(' ').toLowerCase()
      });
    });
  });

  const filters = { topic: '', grades: new Set(), costs: new Set(), traits: new Set(), q: '', sort: 'default', onlyFav: false, onlyNote: false, onlyLike: false };

  // 初始化主题下拉
  $('#fTopic').innerHTML = '<option value="">全部主题</option>' + chapters.map((ch, i) =>
    `<option value="${i}">${i+1}. ${esc(stripLeadingNo(ch.title))}</option>`).join('');

  function bindChipGroup(sel, set) {
    $$(sel + ' .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.val;
        if (set.has(v)) set.delete(v); else set.add(v);
        btn.classList.toggle('active');
        renderResults();
      });
    });
  }
  bindChipGroup('#fGrade', filters.grades);
  bindChipGroup('#fCost', filters.costs);
  bindChipGroup('#fTrait', filters.traits);

  // 把筛选栏的视觉状态与 filters 数据同步（供"点击标签取消条件"后调用）
  function syncChipUI() {
    $$('#fGrade .chip').forEach(b => b.classList.toggle('active', filters.grades.has(b.dataset.val)));
    $$('#fCost .chip').forEach(b => b.classList.toggle('active', filters.costs.has(b.dataset.val)));
    $$('#fTrait .chip').forEach(b => b.classList.toggle('active', filters.traits.has(b.dataset.val)));
    const mine = { fav: filters.onlyFav, note: filters.onlyNote, like: filters.onlyLike };
    $$('#fMine .chip').forEach(b => b.classList.toggle('active', !!mine[b.dataset.val]));
    if ($('#fTopic')) $('#fTopic').value = filters.topic;
    if ($('#searchInput') && filters.q !== $('#searchInput').value) $('#searchInput').value = filters.q;
  }
  window.__bookSyncChipUI = syncChipUI;

  $('#fTopic').addEventListener('change', (e) => { filters.topic = e.target.value; renderResults(); });
  $('#sortSelect').addEventListener('change', (e) => { filters.sort = e.target.value; renderResults(); });
  $('#searchInput').addEventListener('input', (e) => {
    filters.q = e.target.value.trim().toLowerCase();
    $('#clearSearch').classList.toggle('show', !!filters.q);
    renderResults();
  });
  $('#clearSearch').addEventListener('click', () => {
    $('#searchInput').value = ''; filters.q = '';
    $('#clearSearch').classList.remove('show'); renderResults();
  });

  function resetFilters() {
    filters.topic = ''; filters.grades.clear(); filters.costs.clear(); filters.traits.clear();
    filters.q = '';
    $('#fTopic').value = '';
    $('#searchInput').value = '';
    $('#clearSearch').classList.remove('show');
    $$('.chip').forEach((c) => c.classList.remove('active'));
    renderResults();
  }
  $('#resetFilter').addEventListener('click', resetFilters);
  $('#resetFilter2').addEventListener('click', resetFilters);

  function getFiltered() {
    let list = flat.filter((it) => {
      if (filters.topic !== '' && it.chapterIndex !== +filters.topic) return false;
      if (filters.grades.size && !filters.grades.has(it.grade)) return false;
      if (filters.costs.size && !filters.costs.has(it._costLevel)) return false;
      if (filters.traits.size && ![...filters.traits].some(t => it._traits.includes(t))) return false;
      if (filters.onlyFav && !(window.Enhance && window.Enhance.isFav(it.chapterNo + '-' + it.no))) return false;
      if (filters.onlyNote && !(window.Enhance && window.Enhance.getNote(it.chapterNo + '-' + it.no))) return false;
      if (filters.onlyLike && !(window.Enhance && window.Enhance.isLike(it.chapterNo + '-' + it.no))) return false;
      if (filters.q) {
        const terms = filters.q.split(/\s+/).filter(Boolean);
        if (!terms.every(t => it._searchText.includes(t))) return false;
      }
      return true;
    });
    const gradeRank = { A: 0, B: 1, C: 2 };
    if (filters.sort === 'grade') {
      list.sort((a,b) => gradeRank[a.grade]-gradeRank[b.grade] || a.chapterIndex-b.chapterIndex || a.no-b.no);
    } else if (filters.sort === 'cost') {
      const cr = { free:0, low:1, more:2 };
      list.sort((a,b) => cr[a._costLevel]-cr[b._costLevel] || gradeRank[a.grade]-gradeRank[b.grade]);
    } else if (filters.sort === 'chapter') {
      list.sort((a,b) => a.chapterIndex-b.chapterIndex || a.no-b.no);
    }
    return list;
  }

  // 搜索关键词高亮（先转义再包 <mark>）
  function highlight(text, q) {
    const safe = esc(text);
    if (!q) return safe;
    const terms = q.split(/\s+/).filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!terms.length) return safe;
    try {
      return safe.replace(new RegExp('(' + terms.join('|') + ')', 'gi'), '<mark class="hl">$1</mark>');
    } catch (e) { return safe; }
  }

  function cardHTML(it) {
    const cost = it._cost || '';
    const plain = it._plain || '';
    const key = it.chapterNo + '-' + it.no;
    const tags = [];
    tags.push(`<span class="tag ${it._costLevel==='free'?'green':it._costLevel==='low'?'violet':''}">${it._costLevel==='free'?'不花钱':it._costLevel==='low'?'少花钱':'要花钱'}</span>`);
    if (it._traits.includes('noeffort')) tags.push('<span class="tag green">无需毅力</span>');
    if (it._traits.includes('effort')) tags.push('<span class="tag amber">需要坚持</span>');
    if (it._traits.includes('notime')) tags.push('<span class="tag violet">不费时间</span>');
    if ((it.sources || []).length) tags.push(`<span class="tag">${it.sources.length} 条来源</span>`);
    const q = filters.q || '';
    const favMark = (window.Enhance && window.Enhance.isFav(key))
      ? '<span class="card-fav-mark" title="已收藏">★</span>' : '';
    const likeMark = (window.Enhance && window.Enhance.isLike(key))
      ? '<span class="card-like-mark" title="我点过赞">👍</span>' : '';
    const noteMark = (window.Enhance && window.Enhance.getNote(key))
      ? '<span class="card-note-mark" title="有我的备注">✎</span>' : '';
    return `
      <div class="card" data-key="${key}">
        <div class="card-top">
          <span class="card-no">${it.chapterNo}.${it.no}</span>
          <span class="card-chapter">${esc(it.chapterTitle)}</span>
          <span class="card-grade grade-${it.grade}">${it.grade} 级</span>
          ${likeMark}${favMark}${noteMark}
        </div>
        <div class="card-title">${highlight(stripLeadingNo(it.title), q)}</div>
        <div class="card-plain">${highlight(plain, q)}</div>
        <div class="card-cost">
          <svg viewBox="0 0 24 24" width="13" height="13"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <span>${highlight(cost.length > 70 ? cost.slice(0,70)+'…' : cost, q)}</span>
        </div>
        <div class="card-tags">${tags.join('')}</div>
      </div>`;
  }

  function renderResults() {
    const list = getFiltered();
    $('#resultCount').textContent = list.length;
    $('#cards').innerHTML = list.map(cardHTML).join('');
    $('#emptyState').classList.toggle('hidden', list.length > 0);
    // 空结果时说明原因，避免用户以为搜索坏了
    const emptyHint = $('#emptyHint');
    if (emptyHint) {
      const active = [];
      if (filters.q) active.push('关键词「' + filters.q + '」');
      if (filters.onlyFav) active.push('只看收藏');
      if (filters.onlyLike) active.push('只看点赞');
      if (filters.onlyNote) active.push('有我备注');
      if (filters.grades.size) active.push('证据等级');
      if (filters.costs.size) active.push('花费类型');
      if (filters.traits.size) active.push('特性');
      if (filters.topic !== '') active.push('章节');
      emptyHint.textContent = active.length
        ? '当前生效的条件：' + active.join(' + ') + '。去掉其中一两个也许就有结果了。'
        : '换个关键词试试。';
    }
    // 激活筛选标签
    const af = [];
    if (filters.topic !== '') af.push(chapters[+filters.topic] ? stripLeadingNo(chapters[+filters.topic].title) : '');
    // 记录每个条件对应的清除动作，点击标签即可单独取消
    const clears = [];
    if (filters.topic !== '') {
      const t = chapters[+filters.topic] ? stripLeadingNo(chapters[+filters.topic].title) : '';
      af.push(t); clears.push(() => { filters.topic = ''; });
    }
    filters.grades.forEach(g => { af.push(g + ' 级'); clears.push(() => filters.grades.delete(g)); });
    const costNames = { free:'不花钱', low:'少花钱', more:'要花钱' };
    filters.costs.forEach(c => { af.push(costNames[c]); clears.push(() => filters.costs.delete(c)); });
    const traitNames = { noeffort:'无需毅力', notime:'不费时间', effort:'需要坚持' };
    filters.traits.forEach(t => { af.push(traitNames[t]); clears.push(() => filters.traits.delete(t)); });
    if (filters.q) { af.push('“' + filters.q + '”'); clears.push(() => { filters.q = ''; $('#searchInput').value = ''; }); }
    if (filters.onlyFav) { af.push('★ 只看收藏'); clears.push(() => { filters.onlyFav = false; }); }
    if (filters.onlyLike) { af.push('👍 只看点赞'); clears.push(() => { filters.onlyLike = false; }); }
    if (filters.onlyNote) { af.push('✎ 有我备注'); clears.push(() => { filters.onlyNote = false; }); }

    $('#activeFilters').innerHTML = af.map((a, i) =>
      `<span class="af-tag" data-af-idx="${i}" title="点击取消这一项">${esc(a)} ×</span>`).join('');
    $$('#activeFilters .af-tag').forEach(tag => {
      tag.addEventListener('click', () => {
        const fn = clears[+tag.dataset.afIdx];
        if (!fn) return;
        fn();
        syncChipUI();
        renderResults();
      });
    });
    $$('.card').forEach((n) => n.addEventListener('click', () => openDetailByKey(n.dataset.key)));
  }

  /* ============================================================
     详情抽屉
     ============================================================ */
  let drawerItem = null;
  function openDetailByKey(key) {
    const [chNo, no] = key.split('-').map(Number);
    const ch = chapters[chNo - 1];
    if (!ch) return;
    const it = ch.items.find(x => x.no === no);
    if (!it) return;
    drawerItem = { chNo, no };
    $('#drawerKicker').textContent = `第 ${chNo} 章 · ${stripLeadingNo(ch.title)} · 第 ${no} 条`;

    const sources = (it.sources || []).map(s => `<li><a href="${esc(s)}" target="_blank" rel="noopener">${esc(s)}</a></li>`).join('');
    const en = window.Enhance;
    const favOn = en && en.isFav(key);
    const likeOn = en && en.isLike(key);
    const myNote = en ? (en.getNote(key) || '') : '';
    $('#drawerBody').innerHTML = `
      <div class="drawer-actions">
        <button class="like-btn ${likeOn ? 'on' : ''}" id="likeBtn" data-key="${key}" title="点赞，仅你本机可见">
          <span class="thumb">${likeOn ? '👍' : '👆'}</span><span class="like-label">${likeOn ? '已点赞' : '点赞'}</span>
        </button>
        <button class="fav-btn ${favOn ? 'on' : ''}" id="favBtn" data-key="${key}">
          <span class="star">${favOn ? '★' : '☆'}</span><span class="fav-label">${favOn ? '已收藏' : '收藏'}</span>
        </button>
        <button class="share-btn" id="shareBtn" data-key="${key}" title="复制这条的分享链接">
          <svg viewBox="0 0 24 24" width="15" height="15"><path d="M10 14a4 4 0 005.66 0l2-2a4 4 0 00-5.66-5.66L11 7.34M14 10a4 4 0 00-5.66 0l-2 2A4 4 0 0012 17.66l1-1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          复制链接
        </button>
      </div>
      <div class="drawer-title">${esc(stripLeadingNo(it.title))}</div>
      <div class="dfield">
        <div class="dfield-label"><span class="bar" style="background:var(--violet)"></span>我的备注</div>
        <textarea class="note-input" id="noteInput" data-key="${key}" placeholder="写下你的想法、提醒或使用心得…（自动保存）">${esc(myNote)}</textarea>
        <div class="note-save-tip" id="noteSaveTip">已自动保存到本机</div>
      </div>
      <div class="dfield">
        <div class="dfield-label"><span class="bar"></span>说人话</div>
        <div class="dfield-text plain">${esc(it.plain || '')}</div>
      </div>
      <div class="dfield">
        <div class="dfield-label"><span class="bar"></span>成本</div>
        <div class="dfield-text">${esc(it.cost || '')}</div>
      </div>
      <div class="dfield">
        <div class="dfield-label"><span class="bar" style="background:var(--green)"></span>收益（原始研究数字）</div>
        <div class="dfield-text">${esc(it.benefit || '')}</div>
      </div>
      <div class="dfield">
        <div class="dfield-label"><span class="bar" style="background:var(--amber)"></span>证据等级：<b class="grade-${it.grade}" style="padding:1px 7px;border-radius:5px">${it.grade}</b></div>
      </div>
      ${sources ? `<div class="dfield"><div class="dfield-label"><span class="bar" style="background:var(--violet)"></span>来源（${it.sources.length}）</div><ul class="src-list">${sources}</ul></div>` : ''}
      ${it.note ? `<div class="dfield"><div class="dfield-label"><span class="bar" style="background:var(--amber)"></span>备注 / 争议</div><div class="note-box">${esc(it.note)}</div></div>` : ''}
    `;
    openDrawer();
  }

  function openDrawer() {
    $('#drawerMask').classList.remove('hidden');
    $('#drawer').classList.add('open');
  }
  function closeDrawer() {
    $('#drawerMask').classList.add('hidden');
    $('#drawer').classList.remove('open');
  }
  $('#drawerClose').addEventListener('click', closeDrawer);
  $('#drawerMask').addEventListener('click', closeDrawer);
  $('#drawerToBook').addEventListener('click', () => {
    if (!drawerItem) return;
    const ci = drawerItem.chNo - 1;
    const target = findContentPage(ci, drawerItem.no);
    closeDrawer();
    switchView('book');
    // 等视图切换后再翻页
    setTimeout(() => goToPage(target, true), 60);
  });

  function findContentPage(chapterIndex, no) {
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      if (p.kind === 'content' && p.chapterIndex === chapterIndex &&
          no >= p.start + 1 && no <= p.start + p.items.length) return i;
    }
    return chapterPageIndex[chapterIndex];
  }

  /* ============================================================
     视图切换 / 全局交互
     ============================================================ */
  function switchView(view) {
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    $('#view-book').classList.toggle('hidden', view !== 'book');
    $('#view-search').classList.toggle('hidden', view !== 'search');
    // 小屏下筛选浮动按钮只在检索视图显示
    const fb = document.getElementById('filterFab');
    if (fb) fb.classList.toggle('hidden', view !== 'search');
    if (view === 'search') renderResults();
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => switchView(t.dataset.view)));

  document.addEventListener('keydown', (e) => {
    if (!$('#view-book').classList.contains('hidden')) {
      if (e.key === 'ArrowRight') nextPage();
      else if (e.key === 'ArrowLeft') prevPage();
    }
    if (e.key === 'Escape') { closeDrawer(); closeTOC(); closeNotePop(); hideSelectionMenu(); }
  });

  // 移动端筛选面板开关：小屏时点击顶栏 tab 之外提供一个入口（复用 menuToggle 逻辑）
  // 小屏下为筛选面板加一个浮动按钮
  if (window.innerWidth <= 520) {
    const fb = document.createElement('button');
    fb.id = 'filterFab';
    fb.textContent = '筛选';
    Object.assign(fb.style, {
      position:'fixed', left:'12px', bottom:'18px', zIndex:'16',
      background:'var(--brand)', color:'#fff', border:'0', borderRadius:'20px',
      padding:'9px 18px', fontSize:'12px', fontWeight:'700', boxShadow:'var(--shadow)'
    });
    fb.classList.add('hidden'); // 默认隐藏，仅检索视图显示
    fb.addEventListener('click', () => $('#filterPanel').classList.toggle('open'));
    document.body.appendChild(fb);
  }

  /* ---------- 启动 ---------- */
  buildTOC();
  updateShell();
  renderPage(pageEl, curPage);
  updateBookUI();
  pokeUI();

  // 支持 URL 参数直达：?view=search 检索页；?page=N 书本第 N 页（从 1 开始）
  const params = new URLSearchParams(location.search);
  const viewParam = params.get('view');
  const pageParam = parseInt(params.get('page'), 10);
  if (!isNaN(pageParam) && pageParam >= 1 && pageParam <= pages.length) {
    goToPage(pageParam - 1, false);
  }
  if (viewParam === 'search') switchView('search');
  const itemParam = params.get('item');
  if (itemParam && /^\d+-\d+$/.test(itemParam)) {
    setTimeout(() => openDetailByKey(itemParam), 80);
  }

  // 暴露给增强模块（enhance.js）
  window.__book = {
    pages, flat, chapters, filters,
    goToPage, nextPage, prevPage, switchView, renderResults, openDetailByKey, findContentPage,
    openNotePop, closeNotePop, openTOC, toast: toastLocal, updateShell,
    get curPage() { return curPage; },
    setFavFilter(v) { filters.onlyFav = v; renderResults(); },
    setNoteFilter(v) { filters.onlyNote = v; renderResults(); },
    setLikeFilter(v) { filters.onlyLike = v; renderResults(); },
    setSort(v) { filters.sort = v; $('#sortSelect').value = v; renderResults(); },
    refresh() { renderPage(pageEl, curPage); renderResults(); }
  };
})();
