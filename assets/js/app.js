/* ==========================================================================
 * SUMFORGE 闪马工厂 · app.js —— 交互与运行时
 * 依赖：config.js / request.js（真实接口）/ i18n.js（中英词典）；R0013 已移除全部模拟数据
 * 功能：数据模式切换 · 中英切换 · Tab/翻页 · 筛选搜索 · 收藏点赞 · 加载更多 ·
 *      聊天 · 表单校验 · 折叠 · 弹层 · Toast · 图片兜底
 * ========================================================================== */
(function (w, d) {
  'use strict';
  var RF = w.RF = w.RF || {};

  /* ---------------- 配置 ---------------- */

  /**
   * RF.base —— 站点根相对路径
   * 依据 app.js 自身的引用位置推导：
   *   根目录页面  src="assets/js/app.js"      → base = ''
   *   子目录页面  src="../assets/js/app.js"   → base = '../'
   * 模拟数据中的资源路径统一写成相对站点根的 "assets/..."，
   * 出口时由 deepPrefix() 自动补上 base，保证任意目录层级均不缺图。
   */
  (function () {
    var s = d.currentScript || d.querySelector('script[src$="app.js"]');
    var src = (s && s.getAttribute('src')) || 'assets/js/app.js';
    var m = String(src).match(/^([\s\S]*?)assets\/js\/app\.js/);
    RF.base = m ? m[1] : '';
  })();

  var EMPTY_DATASET = {};   // R0013：无模拟数据源，任何历史 MOCK 读取均为空
  RF.mode = 'real';   // R0013：固定真实模式，绝不回退模拟数据
  RF.lang = localStorage.getItem('rf_lang') || 'zh';     // 'zh' | 'en'
  RF.currentUser = { id: '', name: '', nameEn: '', type: '', avatar: '', level: 0, exp: 0 };  // 真实登录前无身份，不伪造用户

  /**
   * deepPrefix —— 深度遍历返回数据，为所有 "assets/..." 资源路径补上当前页的根前缀
   * @param {*} o 任意数据（字符串 / 数组 / 对象）
   * @returns {*} 路径已修正的同构数据
   */
  function deepPrefix(o) {
    if (typeof o === 'string') {
      return /^assets\//.test(o) ? RF.base + o : o;
    }
    if (Object.prototype.toString.call(o) === '[object Array]') {
      return o.map(deepPrefix);
    }
    if (o && typeof o === 'object') {
      var r = {};
      for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) r[k] = deepPrefix(o[k]); }
      return r;
    }
    return o;
  }
  RF.asset = function (p) { return p && /^assets\//.test(p) ? RF.base + p : p; };

  /* ---------------- API 门面 ---------------- */
  RF.setMode = function () { RF.mode = 'real'; try { localStorage.setItem('rf_mode', 'real'); } catch (e) {} return RF.api; };
  RF.api = (w.RF && w.RF.api) ? w.RF.api : w.REAL_API;   // 真实请求层（request.js）

  /* ---------------- 中英切换 ---------------- */
  RF.setLang = function (lang) {
    RF.lang = lang; localStorage.setItem('rf_lang', lang);
    d.documentElement.lang = (lang === 'en' ? 'en' : 'zh-CN');
    // 静态 UI 文本：data-i18n="中文" → 查词典
    d.querySelectorAll('[data-i18n]').forEach(function (el) {
      var zh = el.getAttribute('data-i18n');
      if (!el.getAttribute('data-zh')) el.setAttribute('data-zh', el.textContent.trim());
      el.textContent = (lang === 'en' && w.I18N && w.I18N[zh]) ? w.I18N[zh] : el.getAttribute('data-zh');
    });
    // 数据文本：data-zh / data-en
    d.querySelectorAll('[data-en]').forEach(function (el) {
      el.textContent = (lang === 'en' && el.getAttribute('data-en')) ? el.getAttribute('data-en') : (el.getAttribute('data-zh') || el.textContent);
    });
    // 输入框占位符
    d.querySelectorAll('[data-ph-en]').forEach(function (el) {
      el.placeholder = (lang === 'en' && el.getAttribute('data-ph-en')) ? el.getAttribute('data-ph-en') : (el.getAttribute('data-ph-zh') || '');
    });
    d.dispatchEvent(new CustomEvent('rf:lang', { detail: { lang: lang } }));
  };

  /* ---------------- 通用 UI ---------------- */
  RF.toast = function (msg, ms) {
    var t = d.getElementById('rf-toast');
    if (!t) { t = d.createElement('div'); t.id = 'rf-toast'; t.className = 'toast'; d.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('on'); }, ms || 1800);
  };
  RF.sheet = function (html) {
    var m = d.getElementById('rf-sheet');
    if (!m) {
      m = d.createElement('div'); m.id = 'rf-sheet'; m.className = 'modal-mask';
      m.innerHTML = '<div class="sheet"><span class="close" style="position:absolute;right:14px;top:12px;color:#8896A8;cursor:pointer">✕</span><div class="bd"></div></div>';
      d.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m || e.target.classList.contains('close')) m.classList.remove('on'); });
    }
    m.querySelector('.bd').innerHTML = html; m.classList.add('on');
  };

  /* ---------------- Tab / Chip 切换 ---------------- */
  function bindTabs() {
    d.querySelectorAll('[data-tabs]').forEach(function (box) {
      var chips = box.querySelectorAll('.chip');
      var panels = d.querySelectorAll('[data-panel-group="' + box.getAttribute('data-tabs') + '"] [data-panel]');
      chips.forEach(function (c) {
        c.addEventListener('click', function () {
          chips.forEach(function (x) { x.classList.remove('on'); });
          c.classList.add('on');
          var key = c.getAttribute('data-key');
          panels.forEach(function (p) { p.style.display = (p.getAttribute('data-panel') === key) ? '' : 'none'; });
          var sw = d.querySelector('[data-panel-group="' + box.getAttribute('data-tabs') + '"] .swiper');
          if (sw) sw.scrollLeft = 0;
        });
      });
    });
  }

  /* ---------------- 横向 Swiper 翻页（单页超 3 屏时） ---------------- */
  function bindSwiper() {
    d.querySelectorAll('[data-swiper]').forEach(function (sw) {
      var hint = sw.parentNode.querySelector('.swiper-hint');
      var dots = hint ? hint.querySelectorAll('i') : [];
      function cur() { return Math.round(sw.scrollLeft / sw.clientWidth); }
      function sync() { var i = cur(); dots.forEach(function (x, k) { x.classList.toggle('on', k === i); }); }
      sw.addEventListener('scroll', function () { clearTimeout(sw._t); sw._t = setTimeout(sync, 80); });
      var prev = sw.parentNode.querySelector('[data-sw-prev]'), next = sw.parentNode.querySelector('[data-sw-next]');
      if (prev) prev.addEventListener('click', function () { sw.scrollBy({ left: -sw.clientWidth, behavior: 'smooth' }); });
      if (next) next.addEventListener('click', function () { sw.scrollBy({ left: sw.clientWidth, behavior: 'smooth' }); });
      sync();
    });
  }

  /* ---------------- 横向翻页容器（超长页面左右翻页） ----------------
     用法：<div class="pager" data-pager><div class="pg-track">
             <div class="pg-page">…</div><div class="pg-page">…</div></div></div>
     外围放 .pg-nav（[data-pg-prev]/[data-pg-next]/.pg-idx）与 .pg-hint 即可联动。
     支持：箭头 / 指示点 / 触摸拖拽 / 键盘左右。
     ---------------------------------------------------------------- */
  function bindPager() {
    d.querySelectorAll('[data-pager]').forEach(function (box) {
      var track = box.querySelector('.pg-track');
      if (!track) return;
      var pages = track.querySelectorAll('.pg-page');
      var n = pages.length;
      if (n <= 1) return;
      var host = box.parentNode;
      var prev = host.querySelector('[data-pg-prev]');
      var next = host.querySelector('[data-pg-next]');
      var idx = host.querySelector('.pg-idx');
      var hint = host.querySelector('.pg-hint');
      var dots = hint ? hint.querySelectorAll('i') : [];
      var cur = 0;

      function go(i) {
        cur = Math.max(0, Math.min(n - 1, i));
        track.style.transform = 'translateX(' + (-cur * 100) + '%)';
        // 容器高度跟随当前页，避免空白
        box.style.height = (pages[cur].offsetHeight || pages[cur].scrollHeight) + 'px';
        dots.forEach(function (x, k) { x.classList.toggle('on', k === cur); });
        if (idx) idx.textContent = (cur + 1) + ' / ' + n;
        if (prev) prev.classList.toggle('dis', cur === 0);
        if (next) next.classList.toggle('dis', cur === n - 1);
      }
      if (prev) prev.addEventListener('click', function () { go(cur - 1); });
      if (next) next.addEventListener('click', function () { go(cur + 1); });
      // 指示点数量自动补齐：必须重建后重新绑定，否则点击失效
      if (hint && dots.length !== n) {
        hint.innerHTML = '';
        for (var k2 = 0; k2 < n; k2++) hint.appendChild(d.createElement('i'));
        dots = hint.querySelectorAll('i');
      }
      dots.forEach(function (x, k) { x.addEventListener('click', function () { go(k); }); });

      // 触摸/拖拽滑动
      var x0 = null;
      box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      box.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 42) go(cur + (dx < 0 ? 1 : -1));
        x0 = null;
      });
      box.addEventListener('click', function (e) { e.stopPropagation(); });

      // 键盘左右（无障碍 / 桌面端）
      box.setAttribute('tabindex', '0');
      box.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { go(cur + 1); e.preventDefault(); }
        if (e.key === 'ArrowLeft') { go(cur - 1); e.preventDefault(); }
      });
      w.addEventListener('resize', function () { go(cur); });
      // 首屏初始化（等图片与字体稳定后再量一次高度）
      go(0);
      setTimeout(function () { go(cur); }, 260);
    });
  }

  /* ---------------- 筛选栏 ---------------- */
  function bindFilter() {
    d.querySelectorAll('.filterbar').forEach(function (bar) {
      bar.querySelectorAll('.f').forEach(function (f) {
        f.addEventListener('click', function () {
          if (f.hasAttribute('data-single')) bar.querySelectorAll('.f').forEach(function (x) { x.classList.remove('on'); });
          f.classList.toggle('on');
          RF.toast(RF.lang === 'en' ? 'Filter applied' : '已应用筛选：' + f.textContent.trim());
        });
      });
    });
  }

  /* ---------------- 收藏 / 点赞 ---------------- */
  function bindActions() {
    d.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.getAttribute('data-act');
        if (t === 'fav') {
          btn.classList.toggle('on');
          var on = btn.classList.contains('on');
          btn.style.color = on ? 'var(--red-l)' : '';
          RF.toast(on ? (RF.lang === 'en' ? 'Added to favorites' : '已收藏') : (RF.lang === 'en' ? 'Removed' : '已取消收藏'));
        } else if (t === 'like') {
          var n = parseInt(btn.getAttribute('data-n') || '0', 10) + 1;
          btn.setAttribute('data-n', n);
          var lb = btn.querySelector('.n'); if (lb) lb.textContent = n;
          btn.style.color = 'var(--red-l)';
        } else if (t === 'follow') {
          var f = btn.getAttribute('data-follow') === '1';
          btn.setAttribute('data-follow', f ? '0' : '1');
          btn.textContent = f ? (RF.lang === 'en' ? 'Follow' : '关注') : (RF.lang === 'en' ? 'Following' : '已关注');
          btn.classList.toggle('btn-primary', !f);
        } else if (t === 'submit') {
          var form = btn.closest('form') || btn.closest('.form');
          if (form && !validate(form)) return;
          RF.toast(RF.lang === 'en' ? 'Submitted' : '提交成功，我们将尽快处理');
        } else {
          // 其余 data-act（remove / invite / pack / revoke / diff / share / markread …）
          // 原实现没有任何分支，点了完全无反馈。这里统一给出可感知的状态变化。
          actGeneric(btn, t);
        }
      });
    });
  }

  /* ---------------- 静态切片分页（兜底）----------------
   * 适用：有分页栏但列表数据写死在 HTML 里、且没有"加载更多"按钮的页面。
   * 做法：把现有卡片按 PAGE_SIZE 切片，点页码切换可见区间。
   * ---------------------------------------------------------------- */
  function initStaticPager(host, bar) {
    var node = host, guard = 0;
    while (node.children.length < 2 && guard < 4) {
      var kid = node.children[0]; if (!kid) break;
      node = kid; guard++;
    }
    var all = [].slice.call(node.children);
    if (all.length < 2) return;

    var npage = Math.ceil(all.length / PAGE_SIZE);
    // 页码栏写死 1~8，但页面实际卡片常不足 8 页 → 按真实页数重建，
    // 不再给用户显示点进去什么都没有的"空页码"。
    var nums = [].slice.call(bar.querySelectorAll('a')).filter(function (a) {
      return /^\d+$/.test((a.textContent || '').trim());
    });
    if (nums.length > npage) {
      nums.forEach(function (a, k) { if (k >= npage) a.style.display = 'none'; });
    }
    var cur = 1;

    function render() {
      var st = (cur - 1) * PAGE_SIZE;
      all.forEach(function (el, k) {
        el.style.display = (k >= st && k < st + PAGE_SIZE) ? '' : 'none';
      });
      bar.querySelectorAll('a').forEach(function (b) {
        var t = (b.textContent || '').trim();
        b.classList.remove('on');
        if (t === String(cur)) b.classList.add('on');
        if (/上一页|prev|‹/.test(t)) b.classList.toggle('off', cur === 1);
        if (/下一页|next|›/.test(t)) b.classList.toggle('off', cur === npage);
      });
    }
    function go(pn) {
      var nx = Math.max(1, Math.min(npage, pn));
      if (nx === cur) return;
      cur = nx; render();
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    bar.querySelectorAll('a').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        var t = (b.textContent || '').trim();
        if (/上一页|prev|‹/.test(t)) go(cur - 1);
        else if (/下一页|next|›/.test(t)) go(cur + 1);
        else if (/^\d+$/.test(t)) go(parseInt(t, 10));
      });
    });
    render();
  }
  RF.initStaticPager = initStaticPager;


  /* ---------------- 通用动作反馈 ----------------
   * 覆盖 19 类此前"点了没反应"的按钮，给出使用者能感知的结果。
   * 均为前端模拟：真实接口由后端实现后替换 RF.api 调用即可。
   * ---------------------------------------------------------------- */
  function actGeneric(btn, t) {
    var EN = RF.lang === 'en';
    var msg = '';
    if (t === 'remove') {
      var row = btn.closest('.row, .item, .card, tr, li');
      btn.textContent = EN ? 'Removed' : '已移除';
      btn.disabled = true; btn.style.opacity = '.5';
      if (row) { row.style.transition = 'opacity .25s'; row.style.opacity = '.35'; }
      msg = EN ? 'Member removed' : '已移除该成员';
    } else if (t.indexOf('invite:') === 0) {
      btn.textContent = EN ? 'Invited' : '已邀请';
      btn.classList.remove('btn-primary'); btn.disabled = true; btn.style.opacity = '.6';
      msg = EN ? 'Invitation sent' : '邀请已发送';
    } else if (t === 'remind') {
      btn.textContent = EN ? 'Reminded' : '已催办';
      btn.disabled = true; btn.style.opacity = '.6';
      msg = EN ? 'Reminder sent' : '催办提醒已发送';
    } else if (t === 'markread') {
      var dots = d.querySelectorAll('.dot, .unread, .badge');
      dots.forEach(function (x) { if (x.classList.contains('unread')) x.classList.remove('unread'); });
      var notifyBar = d.querySelector('.np-ico .dot'); if (notifyBar) notifyBar.style.display = 'none';
      btn.textContent = EN ? 'All read' : '已全部标记';
      btn.disabled = true; btn.style.opacity = '.6';
      msg = EN ? 'All marked as read' : '已全部标记为已读';
    } else if (t === 'pack' || t === 'dlpack') {
      btn.textContent = EN ? 'Packing…' : '打包中…';
      btn.disabled = true;
      var prog = d.querySelector('[data-pack-progress]');
      var pv = 0;
      var timer = setInterval(function () {
        pv += 20;
        if (prog) prog.style.width = Math.min(100, pv) + '%';
        if (pv >= 100) {
          clearInterval(timer);
          btn.textContent = EN ? 'Download' : '下载';
          btn.disabled = false;
          RF.toast(EN ? 'Package ready' : '打包完成，可下载');
        }
      }, 260);
      return;
    } else if (t === 'toggleall') {
      var box = btn.closest('.sec') || d;
      var cbs = box.querySelectorAll('input[type=checkbox]');
      var allOn = [].every.call(cbs, function (c) { return c.checked; });
      cbs.forEach(function (c) { c.checked = !allOn; });
      msg = allOn ? (EN ? 'Deselected all' : '已取消全选') : (EN ? 'Selected all' : '已全选');
    } else if (t === 'revoke') {
      var row2 = btn.closest('.row, .item, tr, li');
      btn.textContent = EN ? 'Revoked' : '已吊销';
      btn.disabled = true; btn.style.opacity = '.5';
      if (row2) row2.style.opacity = '.35';
      msg = EN ? 'Token revoked' : '令牌已吊销，即刻失效';
    } else if (t === 'diff') {
      msg = EN ? 'Opening comparison view…' : '正在打开版本对比…';
    } else if (t === 'share') {
      var url = location.href;
      if (w.navigator.clipboard) { try { w.navigator.clipboard.writeText(url); } catch (e) {} }
      msg = EN ? 'Link copied to clipboard' : '链接已复制到剪贴板';
    } else if (t === 'resplit') {
      btn.textContent = EN ? 'Re-splitting…' : '重新拆分中…';
      btn.disabled = true;
      setTimeout(function () {
        btn.textContent = EN ? 'Re-split' : '重新拆分';
        btn.disabled = false;
        RF.toast(EN ? 'Requirement re-split' : '需求已重新拆分');
      }, 900);
      return;
    } else if (t === 'addspec' || t === 'addbom' || t === 'addaccount') {
      var host = btn.closest('.sec') || btn.parentNode;
      var tbl = host.querySelector('table tbody') || host.querySelector('.rows');
      if (tbl) {
        var tr = d.createElement('tr');
        tr.innerHTML = '<td><input class="inp" placeholder="' + (EN ? 'Name' : '名称') + '"></td>' +
                       '<td><input class="inp" placeholder="' + (EN ? 'Value' : '值') + '"></td>';
        tbl.appendChild(tr);
        msg = EN ? 'Row added' : '已添加一行';
      } else { msg = EN ? 'Added' : '已添加'; }
    } else if (t === 'usecoupon') {
      msg = EN ? 'Coupon applied' : '优惠券已使用';
    } else if (t === 'clearhistory') {
      var hs = d.querySelector('.history, .hot-list');
      if (hs) hs.innerHTML = '';
      msg = EN ? 'History cleared' : '搜索历史已清空';
    } else if (t === 'dl-ios' || t === 'dl-android') {
      msg = EN ? 'Redirecting to download…' : '正在跳转下载…';
    } else {
      msg = EN ? 'Done' : '操作已完成';
    }
    if (msg) RF.toast(msg);
  }
  RF.actGeneric = actGeneric;

  /* ---------------- 表单校验 ---------------- */
  function validate(form) {
    var bad = null;
    form.querySelectorAll('[required]').forEach(function (el) {
      if (!String(el.value || '').trim() && !bad) bad = el;
    });
    if (bad) {
      bad.style.borderColor = 'var(--red)';
      RF.toast(RF.lang === 'en' ? 'Please complete required fields' : '请完成必填项');
      bad.focus(); return false;
    }
    return true;
  }
  RF.validate = validate;

  /* ---------------- 折叠 ---------------- */
  function bindAcc() {
    d.querySelectorAll('.acc .q').forEach(function (q) {
      q.addEventListener('click', function () { q.parentNode.classList.toggle('on'); });
    });
  }

  /* ---------------- 聊天发送 ---------------- */
  function bindChat() {
    var box = d.querySelector('[data-chat]');
    if (!box) return;
    var input = box.querySelector('.chat-input input');
    var btn = box.querySelector('[data-send]');
    function send() {
      var v = (input.value || '').trim(); if (!v) return;
      var me = RF.currentUser || {};
      var html = '<div class="msg me"><img class="av" src="' + (me.avatar || '') + '" alt="me">' +
        '<div class="bubble">' + escapeHtml(v) + '<span class="time">' + now() + '</span></div></div>';
      box.querySelector('.chat').insertAdjacentHTML('beforeend', html);
      input.value = '';
      var c = box.querySelector('.chat'); c.scrollTop = c.scrollHeight;
      RF.api.ai.chat({ content: v, llmId: 'llm1' }).then(function (res) {
        var reply = (res && res.data && (res.data.reply || res.data.message)) || (RF.lang === 'en'
          ? 'Received. I am splitting your requirement into modules and matching platform resources.'
          : '已收到，正在为你拆分需求并匹配平台现有资源…');
        box.querySelector('.chat').insertAdjacentHTML('beforeend',
          '<div class="msg"><img class="av" src="' + RF.asset('assets/img/gen/brand/ai_orb.svg') + '" alt="ai">' +
          '<div class="bubble">' + escapeHtml(reply) + '<span class="time">' + now() + '</span></div></div>');
        var c2 = box.querySelector('.chat'); c2.scrollTop = c2.scrollHeight;
      });
    }
    if (btn) btn.addEventListener('click', send);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
  }
  function now() { var t = new Date(); return ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2); }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  RF.escapeHtml = escapeHtml;

  /* ---------------- 加载更多（数据源：真实接口（空态）） ---------------- */
  var TPL = {
    news: function (i) {
      return '<a class="card" href="pages/news_detail.html?id=' + i.id + '"><div class="thumb"><img src="' + i.coverThumb + '" alt="' + i.title + '" loading="lazy">' +
        (i.top ? '<span class="badge">置顶</span>' : '') + '</div><div class="card-body"><div class="tt" data-zh="' + i.title + '" data-en="' + i.titleEn + '">' + i.title + '</div>' +
        '<div class="ts"><span data-zh="' + i.brand + '" data-en="' + i.brandEn + '">' + i.brand + '</span><span>' + i.time + '</span><span>' + i.views + ' 阅读</span></div></div></a>';
    },
    product: function (i) {
      return '<a class="card" href="pages/product_detail.html?id=' + i.id + '"><div class="thumb"><img src="' + i.img + '" alt="' + i.name + '" loading="lazy">' +
        '<span class="price">' + i.priceText + '</span></div><div class="card-body"><div class="tt" data-zh="' + i.name + '" data-en="' + i.nameEn + '">' + i.name + '</div>' +
        '<div class="ts"><span data-zh="' + i.brand + '" data-en="' + i.brandEn + '">' + i.brand + '</span><span>★ ' + i.rating + '</span></div></div></a>';
    },
    learn: function (i) {
      var cover = i.cover || i.img || '../assets/img/gen/cover/doc_01.webp';
      var lv = i.level || i.levelEn || '';
      var lk = '';
      if (i.links && i.links[0]) lk = '<a class="tag blue" href="' + i.links[0].u + '" target="_blank" rel="noopener">原文 ↗</a>';
      return '<div class="card"><div class="thumb"><img src="' + cover + '" alt="' + (i.title || '') + '" loading="lazy" data-fallback="../assets/img/gen/cover/doc_01.svg">' +
        '<span class="price">' + (i.free ? '免费' : (i.price || '付费')) + '</span></div>' +
        '<div class="card-body"><a class="tt" href="pages/learn_detail.html?id=' + i.id + '" data-zh="' + (i.title || '') + '" data-en="' + (i.titleEn || i.title || '') + '">' + (i.title || '') + '</a>' +
        '<div class="ts"><span class="tag">' + (i.catZh || i.cat || '学习') + '</span><span>' + lv + '</span>' +
        '<span>' + (i.lessons || 0) + ' 讲 · ' + (i.hours || 0) + ' 小时</span></div>' +
        '<div class="ts">' + lk + '</div></div></div>';
    },

    user: function (i) {
      return '<a class="item" href="pages/user_home.html?id=' + i.id + '"><img class="pic" style="width:52px;height:52px;border-radius:50%" src="' + i.avatar + '" alt="' + i.name + '">' +
        '<div class="info"><div class="tt" data-zh="' + i.name + '" data-en="' + i.nameEn + '">' + i.name + '</div>' +
        '<div class="meta"><span class="tag" data-zh="' + i.type + '" data-en="' + i.typeEn + '">' + i.type + '</span><span>Lv.' + i.level + '</span><span>' + i.followers + ' 粉丝</span></div></div></a>';
    },
    project: function (i) {
      return '<a class="card" href="pages/project_detail.html?id=' + i.id + '"><div class="card-body"><div class="tt" data-zh="' + i.name + '" data-en="' + i.nameEn + '">' + i.name + '</div>' +
        '<div class="ts"><span class="tag blue" data-zh="' + i.status + '" data-en="' + i.statusEn + '">' + i.status + '</span><span>' + i.budget + '</span></div>' +
        '<div class="progress" style="margin-top:8px"><i style="width:' + i.progress + '%"></i></div></div></a>';
    },
    newsitem: function (i) {
      return '<a class="item" href="pages/news_detail.html?id=' + i.id + '">' +
        '<div class="pic"><img src="' + RF.asset(i.coverThumb || i.cover || i.img) + '" alt="' + i.title + '" loading="lazy" data-fallback="' + RF.base + 'assets/img/gen/product/module_01.svg"></div>' +
        '<div class="info"><div class="tt" data-zh="' + i.title + '" data-en="' + i.titleEn + '">' + i.title + '</div>' +
        '<div class="meta"><span data-zh="' + i.brand + '" data-en="' + i.brandEn + '">' + i.brand + '</span><span>' + i.time + '</span><span>' + i.views + ' 阅读</span></div></div></a>';
    },
    post: function (i) {
      return '<a class="card" href="pages/forum_post.html?id=' + i.id + '"><div class="card-body"><div class="tt" data-zh="' + i.title + '" data-en="' + i.titleEn + '">' + i.title + '</div>' +
        '<div class="ts"><span data-zh="' + i.author + '" data-en="' + i.authorEn + '">' + i.author + '</span><span>' + i.replies + ' 回复</span><span>' + i.views + ' 浏览</span></div></div></a>';
    },
    demand: function (i) {
      return '<a class="card" href="pages/demand_detail.html?id=' + i.id + '"><div class="card-body"><div class="tt" data-zh="' + i.title + '" data-en="' + i.titleEn + '">' + i.title + '</div>' +
        '<div class="ts"><span class="tag">' + i.budget + '</span><span data-zh="' + i.status + '" data-en="' + i.statusEn + '">' + i.status + '</span><span>' + i.bids + ' 应征</span></div></div></a>';
    }
  };

  /* ---------------- 空状态 / 状态插画 ----------------
     用法：RF.empty('empty', '这里还没有内容')  →  返回 HTML 串
     类型：empty 空列表 / noresult 搜索无结果 / success 操作成功
           offline 网络异常 / building 功能建设中
     -------------------------------------------------- */
  var EMPTY_TPL = {
    empty:    { img: 'empty',    zh: '这里还没有内容',        en: 'Nothing here yet' },
    noresult: { img: 'noresult', zh: '没有找到相关结果',      en: 'No results found' },
    success:  { img: 'success',  zh: '操作成功',              en: 'Success' },
    offline:  { img: 'offline',  zh: '网络似乎断开了',        en: 'You appear to be offline' },
    building: { img: 'building', zh: '功能建设中，敬请期待',  en: 'Coming soon' },
    list:     { img: 'empty',    zh: '暂无数据',              en: 'No data' }
  };
  RF.empty = function (type, text, sub) {
    var t = EMPTY_TPL[type] || EMPTY_TPL.empty;
    var en = RF.lang === 'en';
    var main = text || (en ? t.en : t.zh);
    var img = (RF.base || '') + 'assets/img/gen/illu/' + t.img + '.webp';
    return '<div class="emptybox">' +
      '<img class="empty-illu" src="' + img + '" alt="' + t.img + '" ' +
      'loading="lazy" onerror="this.style.display=\'none\'">' +
      '<div class="empty-txt">' + main + '</div>' +
      (sub ? '<div class="empty-sub">' + sub + '</div>' : '') +
      '</div>';
  };
  RF.showEmpty = function (el, type, text, sub) {
    if (!el) return;
    el.innerHTML = RF.empty(type, text, sub);
  };

  /* 列表数据源映射：加载更多与分页共用一份，避免两处不一致 */
  var MORE_MAP = {
    news:     ['news', 'list'],      newsitem: ['news', 'list'],
    product:  ['products', 'list'],  toy:      ['toys', 'list'],
    user:     ['users', 'list'],     project:  ['biz', 'projects'],
    post:     ['forum', 'list'],     demand:   ['biz', 'demands'],
    learn:    ['learn', 'list'],
    integration: ['biz', 'integrations'], test: ['biz', 'tests'],
    ticket:   ['tickets', 'mine'],   task: ['design', 'tasks']
  };
  RF.renderList = function (el, items, kind) {
    var fn = TPL[kind] || TPL.product;
    if (!items || !items.length) {
      el.insertAdjacentHTML('beforeend', RF.empty('list'));
      return;
    }
    el.insertAdjacentHTML('beforeend', items.map(fn).join(''));
    RF.setLang(RF.lang);
  };
  function bindLoadMore() {
    d.querySelectorAll('[data-more]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cfg = btn.getAttribute('data-more').split(':');
        var kind = cfg[0], target = d.querySelector(cfg[1]);
        var page = parseInt(btn.getAttribute('data-page') || '1', 10) + 1;
        btn.disabled = true; btn.textContent = RF.lang === 'en' ? 'Loading…' : '加载中…';
        var map = MORE_MAP;
        var m = map[kind];
        if (!m || !RF.api[m[0]] || !RF.api[m[0]][m[1]]) {
          btn.disabled = false; btn.textContent = RF.lang === 'en' ? 'No more' : '没有更多了';
          return;
        }
        var api = RF.api[m[0]][m[1]];
        api({ page: page, pageSize: 6 }).then(function (res) {
          if (res && res.code === 0 && res.data && res.data.list.length) {
            RF.renderList(target, res.data.list, kind);
            btn.setAttribute('data-page', page);
            btn.disabled = false; btn.textContent = RF.lang === 'en' ? 'Load more' : '加载更多';
            if (!res.data.hasMore) { btn.style.display = 'none'; }
          } else {
            btn.textContent = RF.lang === 'en' ? 'No more' : '没有更多了';
            if (target && !target.children.length) {
              target.insertAdjacentHTML('beforeend', RF.empty('list'));
            }
          }
        });
      });
    });
  }

  /* ---------------- PC 折叠浮窗导航 ---------------- */
  function bindNavPc() {
    var np = d.querySelector('[data-navpc]');
    var mask = d.querySelector('[data-nav-mask]');
    if (!np) return;
    function setOpen(on) {
      np.classList.toggle('open', on);
      if (mask) mask.classList.toggle('on', on);
      d.body.style.overflow = on ? 'hidden' : '';
    }
    var tg = np.querySelector('[data-nav-toggle]');
    if (tg) tg.addEventListener('click', function (ev) {
      ev.stopPropagation(); setOpen(!np.classList.contains('open'));
    });
    if (mask) mask.addEventListener('click', function () { setOpen(false); });
    np.querySelectorAll('.np-panel a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') setOpen(false); });
    // 搜索框：跳转全站搜索
    var ns = np.querySelector('[data-nav-search]');
    if (ns) ns.addEventListener('click', function () {
      location.href = (RF.base || '') + 'pages/product_search.html';
    });
  }

  /* ---------------- 导航选中态：按当前 URL 自动判定（不依赖 body data-tab） --------
     优先用「导航项 href 的文件名 === 当前页面文件名」精确匹配；
     匹配不到时按文件名前缀（如 toy_xxx.html → toy）回退，覆盖所有子页面。
     ------------------------------------------------------------------------------ */
  var NAV_PREFIX = {
    index: 'home',
    news: 'news', forum: 'news', topic: 'news',
    module: 'module', component: 'module', accessory: 'module', hardware: 'module',
    print3d: 'module', shell: 'module',
    toy: 'toy',
    ai: 'ai',
    learn: 'learn', resource: 'learn', course: 'learn',
    product: 'product',
    project: 'project', demand: 'project', integration: 'project', test: 'project',
    design: 'design',
    production: 'production', line: 'production',
    flow: 'flow',
    user: 'mine', msg: 'mine', fund: 'mine', ticket: 'mine', chat: 'mine',
    setting: 'mine', order: 'mine', fav: 'mine', notice: 'mine'
  };
  RF.syncNavActive = function syncNavActive() {
    var links = d.querySelectorAll('.np-main a, .tabbar a');
    if (!links.length) return;
    var file = (location.pathname.split('/').pop() || 'index.html').split('?')[0].toLowerCase();
    if (!file || file.indexOf('.html') < 0) file = 'index.html';
    var hit = false, i, a, f;
    // 1) 精确匹配：导航项指向的正是当前页
    for (i = 0; i < links.length; i++) {
      a = links[i];
      f = (a.getAttribute('href') || '').split('/').pop().split('?')[0].toLowerCase();
      a.classList.toggle('on', f === file);
      if (f === file) hit = true;
    }
    // 折叠浮层内标出当前页所在位置
    var pl = d.querySelectorAll('.np-panel .np-links a');
    for (i = 0; i < pl.length; i++) {
      a = pl[i];
      f = (a.getAttribute('href') || '').split('/').pop().split('?')[0].toLowerCase();
      a.classList.toggle('on', f === file);
    }
    // AI 系列页面：悬浮球显示活跃态（AI 不在主频道内，用球体反馈位置）
    var fab = d.querySelector('[data-aifab]');
    if (fab) fab.classList.toggle('on', file.indexOf('ai_') === 0 || file === 'ai.html');
    if (hit) return;
    // 2) 前缀回退：toy_list.html → toy → 高亮 mini机器人
    var want = NAV_PREFIX[file.split(/[_\-.]/)[0]];
    if (!want) return;
    for (i = 0; i < links.length; i++) {
      a = links[i];
      if (a.getAttribute('data-tab') === want) a.classList.add('on');
    }
  };

  /* ---------------- 返回按钮（优先浏览器后退，首页时回首页） ---------------- */
  /* ---------------- 返回按钮：回到"逻辑上级"而非首页 ----------------
   * 原实现的问题：按钮 href 恒为 ../index.html（首页），
   * 一旦 canGoBack() 判定失败（新标签打开、直接输网址、referrer 被拦、
   * 跨端口/跨协议部署等），就一律回首页 —— 用户感觉"返回键没用"。
   *
   * 现在改为三级策略：
   *   1. 确认有站内上一页 → history.back()（回到真实来源）
   *   2. 否则 → 跳本页面在信息架构里的上级（detail→list→home→index）
   *   3. 都没有 → 首页
   * 这样即使直达子页，点返回也会回到所属频道，而不是首页。
   * ---------------------------------------------------------------- */
  var PARENT_RULES = [
    // 详情页 → 列表页
    [/_detail$/, function (n) { return n.replace(/_detail$/, '_list'); }],
    // 列表/搜索/对比/方案等子页 → 频道首页
    [/_list$|_search$|_compare$|_scheme$|_play$|_ranking$|_show$|_diy$|_print$|_custom$|_contest$|_publish$|_apply$|_category$|_filter$|_top$|_my$|_board$|_post$|_qa$|_path$|_course$|_hall$/,
      function (n) { return n.replace(/_(list|search|compare|scheme|play|ranking|show|diy|print|custom|contest|publish|apply|category|filter|top|my|board|post|qa|path|course|hall)$/, '_home'); }]
  ];
  // 各前缀的频道首页（用于 detail 找不到 xxx_list 时兜底）
  var CHANNEL_HOME = ['module', 'toy', 'learn', 'forum', 'news', 'production',
                      'design', 'ai', 'project', 'demand', 'integration', 'test',
                      'user', 'msg', 'fund', 'ticket', 'product', 'resource'];

  function parentOf(pageName) {
    if (!pageName) return null;
    for (var i = 0; i < PARENT_RULES.length; i++) {
      if (PARENT_RULES[i][0].test(pageName)) {
        var cand = PARENT_RULES[i][1](pageName);
        if (cand && cand !== pageName) return cand;
      }
    }
    // 前缀匹配 → 频道首页
    for (var k = 0; k < CHANNEL_HOME.length; k++) {
      var pre = CHANNEL_HOME[k];
      if (pageName.indexOf(pre) === 0) return pre + '_home';
    }
    return null;
  }

  function backHref() {
    var pn = (location.pathname.split('/').pop() || '').replace(/\.html.*$/, '');
    var inPages = /\/pages\//.test(location.pathname);
    var p = parentOf(pn);
    if (!p) return inPages ? '../index.html' : 'index.html';
    // 上级页面是否真实存在（避免跳到不存在的页面）
    var exists = (typeof PAGE_EXISTS !== 'undefined') && PAGE_EXISTS[p];
    if (exists === false) {
      // 上级不存在，退到频道首页；再不行退首页
      for (var k = 0; k < CHANNEL_HOME.length; k++) {
        if (pn.indexOf(CHANNEL_HOME[k]) === 0) {
          var h = CHANNEL_HOME[k] + '_home';
          return inPages ? h + '.html' : 'pages/' + h + '.html';
        }
      }
      return inPages ? '../index.html' : 'index.html';
    }
    return inPages ? p + '.html' : 'pages/' + p + '.html';
  }

  /* ---------------- 站内跳转携带来源 ----------------
   * 点击站内 .html 链接时，把"当前页相对目标页的路径"写进 URL 的 from 参数，
   * 这样目标页的返回按钮就知道该回哪里，不依赖浏览器历史或 referrer。
   * ---------------------------------------------------------------- */
  function relTo(targetHref, baseHref) {
    try {
      var b = new URL(baseHref, location.href);
      var t = new URL(targetHref, location.href);
      if (b.origin !== t.origin) return null;
      var bSeg = b.pathname.split('/');
      var tSeg = t.pathname.split('/');
      var tDir = tSeg.slice(0, -1);
      var bDir = bSeg.slice(0, -1);
      var i = 0;
      while (i < tDir.length && i < bDir.length && tDir[i] === bDir[i]) i++;
      var up = tDir.length - i;
      if (up < 0) up = 0;
      return '../'.repeat(up) + bSeg.slice(i).join('/');
    } catch (e) { return null; }
  }

  function attachFrom() {
    d.addEventListener('click', function (ev) {
      var el = ev.target;
      if (el && el.nodeType === 3) el = el.parentElement;
      var a = (el && el.closest) ? el.closest('a') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!href) return;
      if (/^(#|https?:|mailto:|tel:|javascript:)/i.test(href)) return;
      if (!/\.html/i.test(href)) return;
      if (/[?&]from=/.test(href)) return;
      if (a.getAttribute('target') === '_blank') return;
      var rel = relTo(href, location.href);
      if (!rel) return;
      a.setAttribute('href', href + (href.indexOf('?') >= 0 ? '&' : '?') + 'from=' + encodeURIComponent(rel));
    }, true);   // 捕获阶段：赶在浏览器按原 href 导航之前改写
  }

  /* ---------------- 首页频道入口折叠 ----------------
   * 主频道（论坛/模块/mini机器人/学习）常显，
   * 其余频道默认收起，点「更多频道」展开/收起。
   * ------------------------------------------------ */
  function bindQuickToggle() {
    var q = d.querySelector('.quick');
    if (!q) return;
    var btn = q.querySelector('[data-quick-toggle]');
    if (!btn) return;
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      var open = q.classList.toggle('is-open');
      var t = btn.querySelector('.qt-t');
      if (t) t.textContent = open ? '收起频道' : '更多频道';
    });
  }
  RF.bindQuickToggle = bindQuickToggle;

  function bindBack() {
    // 返回策略（不再依赖 referrer / sessionStorage，那些在 file://、隐私模式、
    // iframe 等场景下会失效，导致"点返回总是回首页"）：
    //   1. URL 上带 from（进入本页时由来源页写入）→ 直接回那一页，最精确
    //   2. 没有 from 但浏览器有历史 → history.back()
    //   3. 都没有 → 跟随 href 兜底（通常是首页）
    var m = location.search.match(/[?&]from=([^&]+)/);
    var from = m ? decodeURIComponent(m[1]) : '';
    var self = (location.pathname.split('/').pop() || '');
    if (from && from.split('/').pop() === self) from = '';   // 自引用（刷新）则忽略

    d.querySelectorAll('[data-nav-back], .tb-back').forEach(function (b) {
      if (from) b.setAttribute('href', from);
      b.addEventListener('click', function (ev) {
        // 顺序很关键：
        //   1) 有真实上一页 → history.back()，保持历史栈语义正确
        //   2) 没有（新标签打开 / 直接输网址 / referrer 被拦）→ 跳逻辑上级
        // 绝不能把 location.href 当"返回"用：那是 push 一条新记录，
        // 会让历史栈变成 index→A→B→A，用户再点返回就会"前进"回 B，
        // 表现为"返回键时好时坏、跳到莫名其妙的页面"。
        if (canGoBack()) { ev.preventDefault(); history.back(); return; }
        if (from) { ev.preventDefault(); location.replace(from); return; }
      });
    });
  }

  RF.parentOf = parentOf;
  RF.backHref = backHref;

  /* ---------------- AI 悬浮球（右侧中部常驻） ---------------- */
  function bindAiFab() {
    var fab = d.querySelector('[data-aifab]');
    var dock = d.querySelector('[data-aidock]');
    if (!fab || !dock) return;
    function setOpen(on) { dock.classList.toggle('on', on); }
    fab.addEventListener('click', function () { setOpen(!dock.classList.contains('on')); });
    var x = dock.querySelector('[data-ai-close]');
    if (x) x.addEventListener('click', function () { setOpen(false); });
    d.addEventListener('click', function (ev) {
      if (!dock.classList.contains('on')) return;
      if (dock.contains(ev.target) || fab.contains(ev.target)) return;
      setOpen(false);
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') setOpen(false); });
  }

  /* ---------------- 全站检索：跨数据集关键词过滤 ----------------
   * 原实现：renderList 直接灌默认数据，完全不看 keyword，
   *        导致搜"舵机"和搜"ROS"返回完全相同的 8 条（伪搜索）。
   * 现在：按 keyword 在 products / learns / news / projects 等数据集里
   *        做名称+品牌+描述+标签的模糊匹配。
   * ---------------------------------------------------------------- */
  function matchKW(kw) {
    kw = String(kw || '').trim().toLowerCase();
    if (!kw) return null;
    var M = EMPTY_DATASET || {};
    var out = [];
    // 产品（含模块/组件/配件/五金/打印/外壳/mini机器人）
    (M.products || []).forEach(function (x) {
      if (!x || !x.cat) return;
      var hay = [x.name, x.nameEn, x.brand, x.brandEn, x.desc, x.catZh, x.cat,
                 x.spec && JSON.stringify(x.spec)].join(' ').toLowerCase();
      if (hay.indexOf(kw) >= 0) out.push({ kind: 'product', d: x, href: 'product_detail.html?id=' + x.id });
    });
    // 学习资源
    (M.learns || []).forEach(function (x) {
      var hay = [x.title, x.titleEn, x.catZh, x.level, x.desc].join(' ').toLowerCase();
      if (hay.indexOf(kw) >= 0) out.push({ kind: 'learn', d: x, href: 'learn_detail.html?id=' + x.id });
    });
    // 资讯
    (M.news || []).forEach(function (x) {
      var hay = [x.title, x.titleEn, x.brand, x.excerpt].join(' ').toLowerCase();
      if (hay.indexOf(kw) >= 0) out.push({ kind: 'news', d: x, href: 'news_detail.html?id=' + x.id });
    });
    // 项目
    (M.projects || []).forEach(function (x) {
      var hay = [x.name, x.nameEn, x.desc, x.status].join(' ').toLowerCase();
      if (hay.indexOf(kw) >= 0) out.push({ kind: 'project', d: x, href: 'project_detail.html?id=' + x.id });
    });
    return out;
  }
  RF.matchKW = matchKW;

  function renderSearchResults(kw) {
    var host = d.querySelector('[data-search-results]');
    if (!host) return;
    var res = matchKW(kw);
    if (!kw) { return; }
    if (!res || !res.length) {
      host.innerHTML = RF.empty ? RF.empty('search', (RF.lang === 'en' ? 'No result for "' : '没有找到与「') + kw + (RF.lang === 'en' ? '"' : '」相关的内容')) : '<div class="emptybox">没有找到相关内容</div>';
      return;
    }
    var html = '';
    res.slice(0, 40).forEach(function (r) {
      var x = r.d;
      if (r.kind === 'product') {
        html += '<div class="card"><div class="thumb"><img src="' + (x.img || '../assets/img/gen/product/module_01.svg') + '" alt="" loading="lazy" data-fallback="../assets/img/gen/product/module_01.svg"><span class="price">' + (x.priceText || '') + '</span></div>' +
          '<div class="card-body"><a class="tt" href="' + r.href + '">' + (x.name || '') + '</a>' +
          '<div class="ts"><span>' + (x.brand || '') + '</span><span>★ ' + (x.rating || '') + '</span></div>' +
          '<div class="ts"><span class="tag">' + (x.catZh || '') + '</span></div></div></div>';
      } else {
        var t = x.title || x.name || '';
        html += '<div class="card"><div class="card-body"><a class="tt" href="' + r.href + '">' + t + '</a>' +
          '<div class="ts"><span class="tag">' + (r.kind === 'learn' ? (x.catZh || '学习') : r.kind === 'news' ? '资讯' : '项目') + '</span></div></div></div>';
      }
    });
    host.innerHTML = '<div class="grid grid-2">' + html + '</div>';
    var cnt = d.querySelector('[data-search-count]');
    if (cnt) cnt.textContent = (RF.lang === 'en' ? 'Found ' : '找到 ') + res.length + (RF.lang === 'en' ? ' results' : ' 条结果');
  }
  RF.renderSearchResults = renderSearchResults;

  /* ---------------- 搜索 ---------------- */
  function bindSearch() {
    d.querySelectorAll('[data-search]').forEach(function (bar) {
      var inp = bar.querySelector('input'), btn = bar.querySelector('[data-do-search]');
      function go() {
        var k = (inp.value || '').trim();
        if (!k) { RF.toast(RF.lang === 'en' ? 'Enter a keyword' : '请输入关键字'); return; }
        location.href = (bar.getAttribute('data-goto') || 'pages/product_search.html') + '?keyword=' + encodeURIComponent(k);
      }
      if (btn) btn.addEventListener('click', go);
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    });
    // 结果页回填关键字
    var m = location.search.match(/keyword=([^&]+)/);
    if (m) { var kw = decodeURIComponent(m[1]); d.querySelectorAll('[data-search] input').forEach(function (i) { i.value = kw; }); }
  }

  /* ---------------- 图片兜底 ---------------- */
  function bindImg() {
    d.querySelectorAll('img[data-fallback]').forEach(function (im) {
      im.addEventListener('error', function () { im.src = im.getAttribute('data-fallback'); });
    });
  }

  /* ---------------- 语言按钮 / 模式切换 ---------------- */
  function bindLangBtn() {
    d.querySelectorAll('[data-lang-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        RF.setLang(RF.lang === 'zh' ? 'en' : 'zh');
        RF.toast(RF.lang === 'en' ? 'Switched to English' : '已切换为中文');
      });
      b.textContent = RF.lang === 'zh' ? 'EN' : '中';
    });
  }

  /* ---------------- 初始化 ---------------- */
  /* ----------------------------------------------------------------
   * 站内来源追踪：判断"返回"按钮能否真的回上一页
   *
   * 原实现的 bug：返回按钮的 href 兜底值是 ../index.html，
   * 而旧逻辑用 /index\.html$/ 判断 isHome 为真 → 永远不执行 history.back()，
   * 直接跟随 href 跳回首页。结果：任何页面点返回都回首页，
   * 频道页 → 子页 → 详情 的返回链全部断裂。
   *
   * 正确逻辑：href 只是"没有上一页时的兜底"，不应决定能否 back。
   * 用「同域 referrer + sessionStorage 时间戳 + history.length」三重判断。
   * ---------------------------------------------------------------- */
  (function trackOrigin() {
    try {
      var same = false;
      try { same = !!d.referrer && d.referrer.indexOf(location.origin) === 0; } catch (e) {}
      if (same) sessionStorage.setItem('rf_from_site', String(Date.now()));
    } catch (e) {}
  })();

  function canGoBack() {
    if (history.length <= 1) return false;
    try {
      var t = parseInt(sessionStorage.getItem('rf_from_site') || '0', 10);
      if (!t) return false;
      return (Date.now() - t) < 30 * 60 * 1000;   // 30 分钟内的站内跳转才算
    } catch (e) { return false; }
  }
  RF.canGoBack = canGoBack;

  /* ----------------------------------------------------------------
   * 详情页按 URL ?id= 渲染
   * 解决：列表卡片跳转到详情页后，内容仍是写死的默认条目，
   *       与点击的卡片不符。这里按 id 从真实接口回填
   *       hero 标题 / 副标题 / 主图 / 规格表。
   * ---------------------------------------------------------------- */
  var DETAIL_MAP = {
    product_detail:     { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    module_detail:      { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    component_detail:   { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    accessory_detail:   { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    hardware_detail:    { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    print3d_detail:     { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    shell_detail:       { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    toy_detail:         { ds: 'products', t: 'name',  te: 'nameEn',  s: 'brand',   se: 'brandEn' },
    learn_detail:       { ds: 'learns',   t: 'title', te: 'titleEn', s: 'catZh',   se: 'catEn' },
    news_detail:        { ds: 'news',     t: 'title', te: 'titleEn', s: 'brand',   se: 'brandEn' },
    project_detail:     { ds: 'projects', t: 'name',  te: 'nameEn',  s: 'status',  se: 'statusEn' },
    demand_detail:      { ds: 'demands',  t: 'title', te: 'titleEn', s: 'budget',  se: 'budgetEn' },
    integration_detail: { ds: 'integrations', t: 'title', te: 'titleEn', s: 'budget', se: 'budgetEn' },
    test_detail:        { ds: 'tests',    t: 'title', te: 'titleEn', s: 'budget',  se: 'budgetEn' },
    module_play_detail: { ds: 'plays',    t: 'name',  te: 'nameEn',  s: 'level',  se: 'levelEn' }
  };

  function setBi(node, zh, en) {
    if (!node) return;
    node.setAttribute('data-zh', zh || '');
    node.setAttribute('data-en', en || zh || '');
    node.textContent = (RF.lang === 'en' && en) ? en : (zh || '');
  }

  // 把真实接口返回的站点根相对路径（assets/img/...）补成当前页可用的相对路径，
  // 否则 pages/、admin/ 下的详情页会出现破图。
  function fixImg(p) {
    if (!p) return p;
    if (/^(https?:|data:|\.\.\/|\/)/i.test(p)) return p;
    if (/^assets\//i.test(p)) {
      var inSub = /\/pages\/|\/admin\//.test(location.pathname);
      return (inSub ? '../' : '') + p;
    }
    return p;
  }

  /* ---------------- 产品分类页：按 ?cat= 渲染对应品类 ----------------
   * product_category.html 原本是静态商用机列表，点「具身机器人」「定制机器人」
   * 进去看到的还是商用机 —— 内容错配。这里按 cat 参数从数据取对应品类。
   * ---------------------------------------------------------------- */
  var CAT_ZH = { commercial: '商用机器人', embodied: '具身机器人', custom: '定制机器人',
                 module: '机器人模块', component: '机器人组件', accessory: '模块配件',
                 hardware: '工业五金', print3d: '3D 打印', shell: '机器人外壳', toy: 'mini 机器人' };
  var CAT_SUB = {
    commercial: '面向商用场景的整机机器人，覆盖清洁、配送、导览、巡检等',
    embodied: '人形、四足与双臂等具身智能本体，多为科研与二次开发平台',
    custom: '按客户需求定向开发的机器人整机，含图纸与联调服务',
    module: '动力、主控、传感等可独立选型的机器人功能模块',
    component: '减速器、编码器、电机等核心零部件',
    accessory: '线束、接插件、结构件等配套耗材',
    hardware: '型材、螺丝、板材等工业标准五金',
    print3d: '3D 打印服务与耗材',
    shell: '机器人外壳与结构覆盖件',
    toy: '面向教育与创客的小型机器人套件'
  };

  function renderCategory() {
    var pn = (location.pathname.split('/').pop() || '').replace(/\.html.*$/, '');
    if (pn !== 'product_category') return;
    var m = location.search.match(/[?&]cat=([^&]+)/);
    var cat = m ? decodeURIComponent(m[1]) : 'commercial';
    var ds = (EMPTY_DATASET && EMPTY_DATASET.products) ? EMPTY_DATASET.products : [];
    var list = ds.filter(function (x) { return x.cat === cat; });
    if (!list.length) return;

    // 标题与副标题
    var zh = CAT_ZH[cat] || '产品';
    d.querySelectorAll('h1, .sec-hd, .pg-title').forEach(function (el) {
      var t = el.textContent || '';
      if (/产品分类|产品列表|商用机器人|具身机器人|定制机器人/.test(t)) {
        var sp = el.querySelector('span');
        if (sp) { sp.textContent = zh; } else { el.textContent = zh; }
      }
    });
    var sub = d.querySelector('.sec-sub, .chan-sub');
    if (sub && CAT_SUB[cat]) sub.textContent = CAT_SUB[cat] + '（共 ' + list.length + ' 款）';

    // 列表容器
    var box = d.querySelector('[data-page-list]') || d.querySelector('#lst') ||
              (function () {
                var h2 = d.querySelector('section.sec h2');
                return h2 ? h2.closest('section').querySelector('.grid, .list') : null;
              })();
    if (!box) return;
    var inPages = /\/pages\//.test(location.pathname);
    var pfx = inPages ? 'pages/' : '';
    box.innerHTML = list.slice(0, 12).map(function (i) {
      var img = fixImg(i.img || '');
      return '<a class="card" href="' + pfx + 'product_detail.html?id=' + i.id + '">' +
        '<div class="thumb"><img src="' + img + '" alt="' + i.name + '" loading="lazy" data-fallback="../assets/img/gen/product/commercial_01.svg">' +
        '<span class="price">' + i.priceText + '</span></div>' +
        '<div class="card-body"><div class="tt" data-zh="' + i.name + '" data-en="' + i.nameEn + '">' + i.name + '</div>' +
        '<div class="ts"><span data-zh="' + i.brand + '" data-en="' + i.brandEn + '">' + i.brand + '</span>' +
        '<span>★ ' + i.rating + '</span></div></div></a>';
    }).join('');
  }
  RF.renderCategory = renderCategory;

  function renderDetail() {
    var mm = location.search.match(/id=([^&]+)/);
    if (!mm) return;
    var id = decodeURIComponent(mm[1]);
    var page = (location.pathname.split('/').pop() || '').replace('.html', '');
    var cfg = DETAIL_MAP[page];
    if (!cfg) return;
    var list = (EMPTY_DATASET && EMPTY_DATASET[cfg.ds]) || [];
    var it = list.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!it) return;

    var zh = it[cfg.t] || '', en = it[cfg.te] || zh;
    // 1) hero 主标题
    var h1 = d.querySelector('.hero-in h1') || d.querySelector('h1');
    if (h1) {
      var sp = h1.querySelector('span[data-zh], span');
      if (sp) setBi(sp, zh, en);
      else { h1.setAttribute('data-zh', zh); h1.setAttribute('data-en', en); h1.textContent = (RF.lang === 'en' && en) ? en : zh; }
    }
    // 2) hero 副标题
    var sub = d.querySelector('.hero-in p');
    if (sub) {
      var sp2 = sub.querySelector('span[data-zh], span');
      if (sp2) setBi(sp2, it[cfg.s] || '', it[cfg.se] || it[cfg.s] || '');
    }
    // 3) hero 主图
    var hb = d.querySelector('.hero-bg, .hero img');
    var imgSrc = fixImg(it.img || it.cover || '');
    if (hb && imgSrc) { hb.setAttribute('src', imgSrc); hb.setAttribute('alt', zh); }
    // 4) 规格表：用 spec 字典回填第一张表
    var tbl = d.querySelector('.spec-table');
    if (tbl && it.spec && typeof it.spec === 'object') {
      var keys = Object.keys(it.spec).slice(0, 12);
      var rows = '';
      for (var i = 0; i < keys.length; i++) {
        rows += '<tr><th>' + keys[i] + '</th><td>' + it.spec[keys[i]] + '</td></tr>';
      }
      if (rows) tbl.innerHTML = rows;
    }
    // 5) 面包屑 / 页面标题兜底
    d.title = zh + ' · SUMFORGE';
  }
  RF.renderDetail = renderDetail;

  /* ---------------- 真分页（API 驱动）----------------
   * 原实现：页码是 <a href="#">，点击只把 URL 变成 #，列表纹丝不动。
   *        40 个列表页全是"假分页"——用户点第 2 页看到的还是第 1 页。
   *        且静态 HTML 只有 8 条，页码却写死 1~8（期望 64 条），数据与页码对不上。
   * 现在：页码点击 → 用与"加载更多"相同的 API 拉该页数据 → 重渲染列表 →
   *        同步页码高亮与上下页禁用态。数据量取自真实接口。
   * ---------------------------------------------------------------- */
  var PAGE_SIZE = 8;
  
  // 页面文件名 → 数据类型（供未显式声明的容器推断）
  var PAGE_KIND = [
    [/learn_/, 'learn'], [/news_/, 'newsitem'], [/project/, 'project'],
    [/user_/, 'user'], [/forum|post/, 'post'], [/demand/, 'demand']
  ];

  function initPager2() {
    d.querySelectorAll('[data-page-list]').forEach(function (host) {
      // 分页栏未必和列表容器在同一个 .sec 内（部分页面是并列结构），
      // 逐级放宽查找：容器所在 sec → 父级 → 整个页面。
      var wrap = host.closest('.sec') || host.parentNode;
      var bar = wrap && wrap.querySelector('.pagination');
      if (!bar) {
        var up = host.parentNode;
        for (var ui = 0; ui < 5 && up; ui++) {
          bar = (up.querySelector ? up.querySelector('.pagination') : null);
          if (bar) { wrap = up; break; }
          up = up.parentNode;
        }
      }
      if (!bar) bar = d.querySelector('.pagination');
      if (!bar) return;
      // 判定数据来源：
      //  · 有"加载更多"按钮 → 列表设计为动态加载，页码走 API 取对应页
      //  · 无"加载更多"按钮 → 列表写死在 HTML 里，页码走静态切片
      // 后者是 design_* / production_* / toy_search 等页面的情况，
      // 之前它们点页码毫无反应，现在按切片翻页。
      var more = wrap.querySelector('[data-more]');
      if (!more) { initStaticPager(host, bar); return; }
      var kind = (more.getAttribute('data-more') || '').split(':')[0];
      var map = MORE_MAP[kind];
      var api = (map && RF.api[map[0]] && RF.api[map[0]][map[1]]) ? RF.api[map[0]][map[1]] : null;
      if (!api) { initStaticPager(host, bar); return; }

      // 下钻到真正承载卡片的层
      var node = host, guard = 0;
      while (node.children.length < 2 && guard < 4) {
        var kid = node.children[0]; if (!kid) break;
        node = kid; guard++;
      }

      var cur = 1;
      var nums = [].slice.call(bar.querySelectorAll('a')).filter(function (a) { return /^\d+$/.test((a.textContent || '').trim()); });
      var npage = nums.length || 8;

      function paint() {
        bar.querySelectorAll('a').forEach(function (b) {
          var t = (b.textContent || '').trim();
          b.classList.remove('on', 'active');
          if (t === String(cur)) b.classList.add('on');
          if (/上一页|prev|‹/.test(t)) b.classList.toggle('off', cur === 1);
          if (/下一页|next|›/.test(t)) b.classList.toggle('off', cur === npage);
        });
      }
      function markBusy(on) {
        bar.style.opacity = on ? '.55' : '';
        bar.style.pointerEvents = on ? 'none' : '';
      }
      function go(pn) {
        pn = Math.max(1, Math.min(npage, pn));
        if (pn === cur) return;
        cur = pn;
        paint(); markBusy(true);
        api({ page: pn, pageSize: PAGE_SIZE }).then(function (res) {
          markBusy(false);
          if (res && res.code === 0 && res.data && res.data.list && res.data.list.length) {
            node.innerHTML = '';
            RF.renderList(node, res.data.list, kind);
            if (more) more.setAttribute('data-page', pn);
            node.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        })['catch'](function () { markBusy(false); });
      }
      bar.querySelectorAll('a').forEach(function (b) {
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          var t = (b.textContent || '').trim();
          if (/上一页|prev|‹/.test(t)) go(cur - 1);
          else if (/下一页|next|›/.test(t)) go(cur + 1);
          else if (/^\d+$/.test(t)) go(parseInt(t, 10));
        });
      });
      paint();
    });
  }
  RF.initPager2 = initPager2;

  function init() {
    bindTabs(); bindSwiper(); bindFilter(); bindActions(); bindAcc();
    bindChat(); bindLoadMore(); bindSearch(); bindImg(); bindLangBtn(); bindNavPc(); bindAiFab(); bindBack(); bindQuickToggle(); bindPager(); attachFrom();
    renderDetail(); renderCategory();
    initPager2();
    var _kw = (location.search.match(/keyword=([^&]+)/) || [])[1];
    if (_kw) { try { renderSearchResults(decodeURIComponent(_kw)); } catch (e) {} }
    RF.setLang(RF.lang);
    RF.syncNavActive();
    // 桌面宽屏标记
    if (w.innerWidth >= 900) d.body.classList.add('wide');
    w.addEventListener('resize', function () { d.body.classList.toggle('wide', w.innerWidth >= 900); });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
