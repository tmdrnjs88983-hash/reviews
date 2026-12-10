/* 자체 리뷰 위젯 (셀렉오너리/과각리페어수 공용)
 * 사용법: 스킨에 <div data-rv="mini|best|page"></div> 를 두고
 *   <script src=".../rv.js" data-mall="889" defer></script> 한 줄을 넣는다.
 * 데이터: {이 파일 위치}/{mall}/p{상품번호}.json
 */
(function () {
  'use strict';
  if (window.__RV_LOADED__) return;
  window.__RV_LOADED__ = true;

  var script = document.currentScript;
  var CFG = {
    base: '', mall: '', color: '#4BA4F8', perPage: 5, showDate: true,
    title: '리뷰', bestTitle: '복용후기', miniTitle: '베스트 포토리뷰', photoTitle: '고객님들의 포토 리뷰',
    writeUrl: '/board/product/write.html?board_no=4&product_no={no}&cate_no=0&display_group=0',
    boardUrl: '/board/product/list.html?board_no=4'
  };
  var user = window.RV_CONFIG || {};
  Object.keys(user).forEach(function (k) { CFG[k] = user[k]; });
  if (script) {
    if (!CFG.mall && script.getAttribute('data-mall')) CFG.mall = script.getAttribute('data-mall');
    if (script.getAttribute('data-color')) CFG.color = script.getAttribute('data-color');
    if (script.getAttribute('data-date') === 'off') CFG.showDate = false;
    [['data-title', 'title'], ['data-title-best', 'bestTitle'], ['data-title-mini', 'miniTitle'], ['data-title-photo', 'photoTitle']].forEach(function (p) {
      if (script.getAttribute(p[0])) CFG[p[1]] = script.getAttribute(p[0]);
    });
    if (!CFG.base && script.src) CFG.base = script.src.replace(/[^\/]*(\?.*)?$/, '');
  }

  var RT = { 5: '최고예요', 4: '좋아요', 3: '보통이에요', 2: '별로예요', 1: '아쉬워요' };

  /* ---------- 도우미 ---------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function safeImg(u) { return /^https:\/\//.test(u || '') ? u : ''; }
  function fmtDate(d) { return (d || '').replace(/-/g, '.'); }
  function who(r) { return CFG.showDate ? r.w + ' 님이 작성 | ' + fmtDate(r.d) : r.w; }
  function srcLabel(s) { return /후기$/.test(s) ? s : s + ' 구매 후기'; }
  /* 리뷰의 영상과 사진을 한 줄로: {v:영상주소, t:대표그림} 또는 {i:사진주소} */
  function media(r) {
    var m = [];
    (r.v || []).forEach(function (x) { if (safeImg(x.u)) m.push({ v: x.u, t: safeImg(x.t) }); });
    (r.f || []).forEach(function (u) { if (safeImg(u)) m.push({ i: u }); });
    return m;
  }
  function hasMedia(r) { return !!((r.f && r.f.length) || (r.v && r.v.length)); }
  function pic(m) {
    if (m.i || m.t) return h('img', { src: m.i || m.t, loading: 'lazy', alt: '' });
    return h('video', { src: m.v + '#t=0.1', preload: 'metadata', muted: 'muted', playsinline: 'playsinline' });
  }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  var STAR = 'M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.1 1.2-6.6L2.5 9.5l6.6-.9z';
  function stars(value, size) {
    var wrap = h('span', { class: 'stars', style: 'width:' + (size * 5) + 'px;height:' + size + 'px', 'aria-label': '별점 ' + value + '점' });
    function row(cls) {
      var r = h('span', { class: cls });
      for (var i = 0; i < 5; i++) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size);
        var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', STAR);
        svg.appendChild(p); r.appendChild(svg);
      }
      return r;
    }
    var on = row('s-on'); on.style.width = Math.max(0, Math.min(100, value / 5 * 100)) + '%';
    wrap.appendChild(row('s-off')); wrap.appendChild(on);
    return wrap;
  }

  /* ---------- 데이터 ---------- */
  var cache = {};
  var HAS_ADDED = false; // 쇼핑몰이 직접 옮겨 등록한 후기가 있는지
  function load(no) {
    if (!cache[no]) {
      var bucket = Math.floor(Date.now() / 600000); // 10분 단위 캐시
      cache[no] = fetch(CFG.base + (CFG.mall ? CFG.mall + '/' : '') + 'p' + no + '.json?t=' + bucket)
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
          var hide = {}; (d.hidden || []).forEach(function (n) { hide[n] = 1; });
          d.reviews = (d.reviews || []).filter(function (r) { return !hide[r.n]; });
          if (d.reviews.some(function (r) { return r.x; })) HAS_ADDED = true;
          return d;
        });
    }
    return cache[no];
  }
  function productNo(el) {
    var v = el.getAttribute('data-product');
    if (v) return v;
    if (typeof window.iProductNo !== 'undefined' && window.iProductNo) return String(window.iProductNo);
    var m = location.search.match(/[?&]product_no=(\d+)/) || location.pathname.match(/\/product\/[^\/]*\/(\d+)(\/|$)/);
    return m ? m[1] : '';
  }
  function byDate(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.n - a.n; }
  function sorted(list, mode, photoFirst) {
    var arr = list.slice(), cmp;
    if (mode === 'date') cmp = byDate;
    else if (mode === 'rating') cmp = function (a, b) { return (b.r - a.r) || byDate(a, b); };
    else cmp = function (a, b) {
      var pa = a.p || 1e9, pb = b.p || 1e9; if (pa !== pb) return pa - pb;
      var fa = hasMedia(a) ? 1 : 0, fb = hasMedia(b) ? 1 : 0; if (fa !== fb) return fb - fa;
      var va = a.v ? 1 : 0, vb = b.v ? 1 : 0; if (va !== vb) return vb - va;
      var la = a.c.length >= 30 ? 1 : 0, lb = b.c.length >= 30 ? 1 : 0; if (la !== lb) return lb - la;
      return byDate(a, b);
    };
    arr.sort(cmp);
    if (photoFirst) {
      var isTop = function (r) { return mode !== 'date' && mode !== 'rating' && r.p; }; // 상단 고정은 추천순에서 항상 맨 위
      arr = arr.filter(isTop).concat(arr.filter(function (r) { return !isTop(r) && hasMedia(r); }), arr.filter(function (r) { return !isTop(r) && !hasMedia(r); }));
    }
    return arr;
  }
  function photoReviews(d) { return sorted(d.reviews.filter(hasMedia), 'rec'); }
  /* '베스트' 자리에 쓸 사진 후기: 직접 고정·지정한 것과 별점 4점 이상 */
  function bestPhotos(d) {
    var all = photoReviews(d), top = all.filter(function (r) { return r.p || r.b || r.r >= 4; });
    return top.length ? top : all;
  }

  /* ---------- 스타일 ---------- */
  var CSS = [
    ':host{all:initial;display:block;font-family:inherit;color:#111;--c:' + CFG.color + '}',
    '*{box-sizing:border-box;margin:0;padding:0;font-family:Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}',
    'button{background:none;border:0;cursor:pointer;font:inherit;color:inherit}',
    'a{color:inherit;text-decoration:none}',
    '.wrap{max-width:1060px;margin:0 auto;padding:20px 16px;font-size:14px;line-height:1.5}',
    '.stars{position:relative;display:inline-block;vertical-align:middle;flex:none}',
    '.stars span{position:absolute;left:0;top:0;height:100%;white-space:nowrap;overflow:hidden;display:block}',
    '.stars .s-off{width:100%}.stars svg{display:inline-block;vertical-align:top}',
    '.s-off path{fill:#e3e3e3}.s-on path{fill:var(--c)}',
    '.policy{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#8a8a8a}',
    '.policy:before{content:"i";display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border:1px solid #8a8a8a;border-radius:50%;font-size:10px;font-style:normal}',
    /* mini */
    '.mini{padding:8px 0}.mini h3{font-size:14px;font-weight:700;margin-bottom:6px}',
    '.mini .sum{display:flex;align-items:center;gap:6px;font-size:16px;font-weight:600;margin-bottom:8px}',
    '.strip{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:4px}',
    '.strip::-webkit-scrollbar{display:none}',
    '.thumb{flex:none;position:relative;border-radius:8px;overflow:hidden;background:#f3f3f3;cursor:pointer;display:block}',
    '.thumb img,.thumb video{width:100%;height:100%;object-fit:cover;display:block}',
    '.play{position:absolute;right:6px;top:6px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.55);display:block}',
    '.play:after{content:"";position:absolute;left:8px;top:6px;border-left:8px solid #fff;border-top:5px solid transparent;border-bottom:5px solid transparent}',
    '.card .ph{position:relative}.card .ph video{width:100%;height:100%;object-fit:cover;display:block}',
    '.mini .thumb{width:80px;height:80px}.mini .policy{margin-top:8px}',
    '.more-n{position:absolute;right:4px;bottom:4px;background:rgba(0,0,0,.6);color:#fff;font-size:11px;border-radius:10px;padding:1px 6px}',
    /* best */
    '.best h3{text-align:center;font-size:20px;font-weight:700;margin-bottom:4px}',
    '.best .top{display:flex;justify-content:flex-end;margin-bottom:8px}.best .all{font-size:12px;color:#777;font-weight:600}',
    '.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}',
    '.card{border:1px solid #e8e8e8;border-radius:6px;overflow:hidden;background:#fff;cursor:pointer;text-align:left;display:block;width:100%}',
    '.card .ph{aspect-ratio:1/1;background:#f6f6f6}.card .ph img{width:100%;height:100%;object-fit:cover;display:block}',
    '.card .bd{padding:10px 12px 12px}.card .pn{font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:6px}',
    '.card .rt{display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700;margin-bottom:6px}',
    '.card .tx{font-size:12px;color:#333;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px;white-space:pre-line}',
    '.pager{display:flex;justify-content:center;align-items:center;gap:4px;margin:22px 0 10px}',
    '.pager button{min-width:32px;height:32px;border-radius:4px;font-size:15px;color:#888}',
    '.pager button.on{color:var(--c);font-weight:700}.pager button:disabled{opacity:.3;cursor:default}',
    '.foot{display:flex;justify-content:space-between;align-items:center}',
    /* page */
    '.page h2{font-size:18px;font-weight:700;padding-bottom:14px;border-bottom:1px solid #e8e8e8;margin-bottom:12px}',
    '.summary{display:flex;gap:32px;align-items:center;padding:18px 0;border-bottom:1px solid #f0f0f0;margin-top:10px}',
    '.summary .avg{text-align:center;min-width:150px}.summary .avg b{display:block;font-size:34px;line-height:1.2}',
    '.summary .avg small{display:block;color:#777;font-size:12px;margin-top:4px}',
    '.bars{flex:1;max-width:420px}.bar{display:flex;align-items:center;gap:8px;font-size:12px;color:#666;margin:3px 0}',
    '.bar i{flex:1;height:6px;border-radius:3px;background:#f0f0f0;overflow:hidden;display:block}.bar i b{display:block;height:100%;background:var(--c)}',
    '.bar span{width:36px}.bar em{width:44px;text-align:right;font-style:normal}',
    '.write{margin-left:auto;border:1px solid #111;border-radius:4px;padding:10px 18px;font-size:13px;font-weight:600;white-space:nowrap}',
    '.sorts{display:flex;justify-content:flex-end;gap:18px;margin:18px 0 8px}',
    '.sorts button{font-size:13px;color:#bbb;font-weight:600}.sorts button.on{color:#111}',
    '.sec{display:flex;justify-content:space-between;align-items:center;margin:8px 0 10px;font-size:15px;font-weight:700}',
    '.sec button{font-size:13px;font-weight:500}',
    '.page .strip .thumb{width:120px;height:160px}',
    '.thumb .cap{position:absolute;left:0;right:0;bottom:0;padding:26px 10px 8px;background:linear-gradient(transparent,rgba(0,0,0,.72));color:#fff;font-size:12px;text-align:left}',
    '.thumb .cap .rt{display:flex;align-items:center;gap:3px;font-weight:700;margin-bottom:3px}',
    '.thumb .cap p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.thumb .cap .s-off path{fill:rgba(255,255,255,.35)}',
    '.listhead{display:flex;justify-content:space-between;align-items:center;margin:26px 0 6px;font-size:15px;font-weight:700}',
    '.toggle{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#999}',
    '.toggle:before{content:"\\2713";display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid currentColor;border-radius:50%;font-size:10px}',
    '.toggle.on{color:var(--c)}',
    '.item{padding:22px 0;border-bottom:1px solid #f0f0f0}',
    '.badge{display:inline-block;border:1px solid var(--c);color:var(--c);border-radius:4px;font-size:12px;font-weight:600;padding:2px 8px;margin-bottom:10px}',
    '.item .hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.item .hd b{font-size:14px}',
    '.item .meta{margin-left:auto;font-size:12px;color:#999}',
    '.item .opt{font-size:12px;color:#999;margin-top:6px}',
    '.item .tx{margin-top:10px;font-size:14px;color:#222;white-space:pre-line;word-break:break-word}',
    '.item .tx.clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
    '.item .morebtn{font-size:13px;font-weight:600;margin-top:4px;color:#444}',
    '.item .pics{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}.item .pics .thumb{width:120px;height:120px}',
    '.np{display:inline-block;margin-top:10px;font-size:11px;color:#03a94d;background:#eefaf2;border-radius:3px;padding:2px 6px}',
    '.reply{margin-top:14px;background:#f7f8fa;border-radius:6px;padding:12px 14px;font-size:13px;color:#333;white-space:pre-line}',
    '.reply b{display:block;font-size:12px;color:#666;margin-bottom:4px}',
    '.empty{padding:40px 0;text-align:center;color:#888}',
    '@media (max-width:768px){.cards{grid-template-columns:repeat(2,1fr);gap:10px}.summary{flex-wrap:wrap;gap:14px}.summary .avg{min-width:110px}.write{margin-left:0;width:100%;text-align:center}.page .strip .thumb{width:104px;height:138px}.item .pics .thumb{width:80px;height:80px}.item .meta{width:100%;margin-left:0}.best h3{font-size:17px}.mini .thumb{width:70px;height:70px}}'
  ].join('');

  var MCSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;margin:0;padding:0;font-family:Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}',
    'button{background:none;border:0;cursor:pointer;font:inherit;color:inherit}',
    '.ov{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;--c:' + CFG.color + '}',
    '.box{background:#fff;border-radius:10px;max-width:920px;width:100%;max-height:90vh;overflow:hidden;display:flex;position:relative;color:#111;font-size:14px;line-height:1.55}',
    '.x{position:absolute;right:8px;top:6px;width:36px;height:36px;font-size:24px;z-index:3;background:rgba(255,255,255,.85);border-radius:50%}',
    '.left{flex:1.1;background:#111;position:relative;min-height:320px;display:flex;align-items:center;justify-content:center}',
    '.left img,.left video{max-width:100%;max-height:90vh;object-fit:contain;display:block}',
    '.nav{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.85);font-size:18px}',
    '.nav.p{left:8px}.nav.n{right:8px}.cnt{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);color:#fff;font-size:12px;background:rgba(0,0,0,.5);border-radius:10px;padding:1px 8px}',
    '.right{flex:1;padding:44px 20px 20px;overflow-y:auto;max-height:90vh}',
    '.right .rt{display:flex;align-items:center;gap:8px;font-weight:700}.right .meta{font-size:12px;color:#999;margin:6px 0 12px}',
    '.right .tx{white-space:pre-line;word-break:break-word}.right .reply{margin-top:14px;background:#f7f8fa;border-radius:6px;padding:12px 14px;font-size:13px;white-space:pre-line}',
    '.right .reply b{display:block;font-size:12px;color:#666;margin-bottom:4px}',
    '.stars{position:relative;display:inline-block;vertical-align:middle;flex:none}',
    '.stars span{position:absolute;left:0;top:0;height:100%;white-space:nowrap;overflow:hidden;display:block}.stars .s-off{width:100%}.stars svg{display:inline-block;vertical-align:top}',
    '.s-off path{fill:#e3e3e3}.s-on path{fill:var(--c)}',
    '.grid{padding:48px 16px 16px;overflow-y:auto;max-height:90vh;width:100%}.grid h4{font-size:16px;margin-bottom:12px}',
    '.grid .g{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.grid .g button{aspect-ratio:1/1;border-radius:6px;overflow:hidden;background:#f3f3f3}',
    '.grid img,.grid video{width:100%;height:100%;object-fit:cover;display:block}.grid .g button{position:relative}',
    '.play{position:absolute;right:6px;top:6px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.55);display:block}',
    '.play:after{content:"";position:absolute;left:8px;top:6px;border-left:8px solid #fff;border-top:5px solid transparent;border-bottom:5px solid transparent}',
    '.txt{padding:48px 22px 22px;overflow-y:auto;max-height:90vh}.txt h4{font-size:16px;margin-bottom:10px}.txt p{margin-bottom:10px;color:#333;font-size:13px}',
    '@media (max-width:768px){.box{flex-direction:column;overflow-y:auto}.left{min-height:0}.left img{max-height:52vh}.right{max-height:none;padding:16px}.grid .g{grid-template-columns:repeat(3,1fr)}}'
  ].join('');

  /* ---------- 모달 ---------- */
  var modalHost, modalRoot;
  function closeModal() { if (modalRoot) { modalRoot.querySelectorAll('.ov').forEach(function (n) { n.remove(); }); } document.removeEventListener('keydown', onKey); }
  function onKey(e) { if (e.key === 'Escape') closeModal(); }
  function openModal(node) {
    if (!modalHost) {
      modalHost = document.createElement('div'); modalHost.setAttribute('data-rv-modal', '');
      document.body.appendChild(modalHost);
      modalRoot = modalHost.attachShadow({ mode: 'open' });
      modalRoot.appendChild(h('style', { text: MCSS }));
    }
    closeModal();
    var box = h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true' }, [h('button', { class: 'x', 'aria-label': '닫기', text: '\u00d7', onclick: closeModal }), node]);
    var ov = h('div', { class: 'ov', onclick: function (e) { if (e.target === ov) closeModal(); } }, [box]);
    modalRoot.appendChild(ov);
    document.addEventListener('keydown', onKey);
  }
  function reviewBody(r) {
    return h('div', { class: 'right' }, [
      h('div', { class: 'rt' }, [stars(r.r, 18), h('span', { text: RT[r.r] || '' })]),
      h('div', { class: 'meta', text: who(r) }),
      h('div', { class: 'tx', text: r.c }),
      r.re ? h('div', { class: 'reply' }, [h('b', { text: '판매자 답글' }), r.re]) : null
    ]);
  }
  function openReview(r, idx) {
    var pics = media(r), i = idx || 0;
    var frag = document.createDocumentFragment();
    if (pics.length) {
      var stage = h('span', { style: 'display:contents' });
      var cnt = h('span', { class: 'cnt', text: (i + 1) + ' / ' + pics.length });
      var show = function () {
        var m = pics[i]; stage.textContent = '';
        stage.appendChild(m.v ? h('video', { src: m.v, poster: m.t || null, controls: 'controls', playsinline: 'playsinline', autoplay: 'autoplay' }) : h('img', { src: m.i, alt: '리뷰 사진' }));
        cnt.textContent = (i + 1) + ' / ' + pics.length;
      };
      var go = function (d) { i = (i + d + pics.length) % pics.length; show(); };
      show();
      frag.appendChild(h('div', { class: 'left' }, [stage,
        pics.length > 1 ? h('button', { class: 'nav p', 'aria-label': '이전 사진', text: '\u2039', onclick: function () { go(-1); } }) : null,
        pics.length > 1 ? h('button', { class: 'nav n', 'aria-label': '다음 사진', text: '\u203a', onclick: function () { go(1); } }) : null,
        pics.length > 1 ? cnt : null]));
    }
    frag.appendChild(reviewBody(r));
    openModal(frag);
  }
  function openGrid(d) {
    var g = h('div', { class: 'g' });
    photoReviews(d).forEach(function (r) {
      media(r).forEach(function (m, i) {
        g.appendChild(h('button', { 'aria-label': '리뷰 사진 보기', onclick: function () { openReview(r, i); } }, [pic(m), m.v ? h('span', { class: 'play' }) : null]));
      });
    });
    openModal(h('div', { class: 'grid' }, [h('h4', { text: CFG.photoTitle + ' (' + num(d.photo_count) + ')' }), g]));
  }
  function openPolicy() {
    openModal(h('div', { class: 'txt' }, [
      h('h4', { text: '리뷰 게시·운영 정책 안내' }),
      h('p', { text: '수집: 쇼핑몰 상품 사용후기 게시판에 등록된 리뷰와 네이버페이 구매평을 함께 보여 드립니다.' }),
      HAS_ADDED ? h('p', { text: '쇼핑몰 등록 후기: 일부 후기는 쇼핑몰 운영자가 다른 경로로 받은 후기를 직접 옮겨 등록한 것입니다.' }) : null,
      h('p', { text: '정렬 기준: 추천순은 쇼핑몰이 고른 베스트리뷰, 사진이 있는 리뷰, 내용이 충실한 리뷰, 최근 작성 순으로 정렬합니다. 최신순은 작성일 순, 평점순은 별점이 높은 순입니다. "포토 리뷰 먼저 보기"를 켜면 사진이 있는 리뷰가 먼저 나옵니다.' }),
      h('p', { text: '비공개 및 삭제 기준: 욕설·비방, 광고성 내용, 상품과 무관한 내용, 허위·비방·조작된 내용, 음란·불법 정보, 타인의 권리를 침해하는 내용이 리뷰에 포함된 경우, 그리고 쇼핑몰의 리뷰 운영 정책 위반 시 사전 통보 없이 비공개 또는 삭제 처리될 수 있습니다.' })
    ]));
  }
  function policyBtn() { return h('button', { class: 'policy', text: '리뷰 게시·운영 정책 안내', onclick: openPolicy }); }
  function thumb(r, i, withCap) {
    var m = media(r)[i || 0]; if (!m) return null;
    return h('button', { class: 'thumb', 'aria-label': m.v ? '리뷰 영상 보기' : '리뷰 사진 보기', onclick: function () { openReview(r, i || 0); } }, [
      pic(m), m.v ? h('span', { class: 'play' }) : null,
      withCap ? h('span', { class: 'cap' }, [h('span', { class: 'rt' }, [stars(r.r, 12), String(r.r)]), h('p', { text: r.c })]) : null
    ]);
  }

  /* ---------- 위젯: 미니 포토 ---------- */
  function renderMini(root, d) {
    var pr = bestPhotos(d);
    var strip = h('div', { class: 'strip' });
    pr.slice(0, 12).forEach(function (r) { strip.appendChild(thumb(r, 0)); });
    root.appendChild(h('div', { class: 'mini' }, [
      h('h3', { text: CFG.miniTitle }),
      h('div', { class: 'sum' }, [stars(d.avg, 18), h('span', { text: d.avg.toFixed(1) + ' (' + num(d.count) + '건)' })]),
      pr.length ? strip : null,
      policyBtn()
    ]));
  }

  /* ---------- 위젯: 베스트 리뷰 ---------- */
  function renderBest(root, d, el) {
    var list = d.reviews.filter(function (r) { return r.b && hasMedia(r); }).sort(function (a, b) { return a.b - b.b; });
    if (list.length < 4) list = list.concat(bestPhotos(d).filter(function (r) { return list.indexOf(r) < 0; })).slice(0, 40);
    if (!list.length) return;
    var per = window.matchMedia('(max-width:768px)').matches ? 4 : 4, page = 1, pages = Math.ceil(list.length / per);
    var cards = h('div', { class: 'cards' }), pager = h('div', { class: 'pager' });
    function draw() {
      cards.textContent = ''; pager.textContent = '';
      list.slice((page - 1) * per, page * per).forEach(function (r) {
        cards.appendChild(h('button', { class: 'card', onclick: function () { openReview(r, 0); } }, [
          h('div', { class: 'ph' }, [pic(media(r)[0]), media(r)[0].v ? h('span', { class: 'play' }) : null]),
          h('div', { class: 'bd' }, [h('div', { class: 'pn', text: d.name }), h('div', { class: 'rt' }, [stars(r.r, 13), String(r.r)]), h('div', { class: 'tx', text: r.c })])
        ]));
      });
      for (var i = 1; i <= pages; i++) (function (i) {
        pager.appendChild(h('button', { class: i === page ? 'on' : '', text: String(i), onclick: function () { page = i; draw(); } }));
      })(i);
    }
    draw();
    var target = el.getAttribute('data-more') || '';
    root.appendChild(h('div', { class: 'best wrap' }, [
      h('h3', { text: el.getAttribute('data-title') || CFG.bestTitle }),
      h('div', { class: 'top' }, [h('a', { class: 'all', href: target || '#prdReview', text: '전체보기' })]),
      cards, pages > 1 ? pager : null,
      h('div', { class: 'foot' }, [policyBtn()])
    ]));
  }

  /* ---------- 위젯: 리뷰 목록 ---------- */
  function renderPage(root, d, el) {
    var st = { sort: 'rec', photoFirst: true, page: 1 };
    var no = d.product_no, total = d.count || 1;
    var bars = h('div', { class: 'bars' });
    [5, 4, 3, 2, 1].forEach(function (s) {
      var n = (d.dist && d.dist[s]) || 0, fill = h('b'); fill.style.width = (n / total * 100) + '%';
      bars.appendChild(h('div', { class: 'bar' }, [h('span', { text: s + '점' }), h('i', null, [fill]), h('em', { text: num(n) })]));
    });
    var sorts = h('div', { class: 'sorts' }), listBox = h('div'), pager = h('div', { class: 'pager' });
    var toggle = h('button', { class: 'toggle on', text: '포토 리뷰 먼저 보기', onclick: function () { st.photoFirst = !st.photoFirst; st.page = 1; draw(); } });
    [['date', '최신순'], ['rec', '추천순'], ['rating', '평점순']].forEach(function (s) {
      sorts.appendChild(h('button', { 'data-s': s[0], text: s[1], onclick: function () { st.sort = s[0]; st.page = 1; draw(); } }));
    });
    function item(r) {
      var tx = h('div', { class: 'tx', text: r.c });
      var long = r.c.length > 60 || (r.c.match(/\n/g) || []).length > 2, more = null;
      if (long) {
        tx.classList.add('clamp');
        more = h('button', { class: 'morebtn', text: '더보기', onclick: function () { var c = tx.classList.toggle('clamp'); more.textContent = c ? '더보기' : '접기'; } });
        requestAnimationFrame(function () { if (tx.scrollHeight <= tx.clientHeight + 2) { tx.classList.remove('clamp'); more.remove(); } });
      }
      var pics = null;
      if (hasMedia(r)) { pics = h('div', { class: 'pics' }); media(r).forEach(function (m, i) { var t = thumb(r, i); if (t) pics.appendChild(t); }); }
      return h('div', { class: 'item' }, [
        r.p ? h('span', { class: 'badge', text: '베스트리뷰' }) : null,
        h('div', { class: 'hd' }, [stars(r.r, 18), h('b', { text: RT[r.r] || '' }), h('span', { class: 'meta', text: who(r) })]),
        r.o ? h('div', { class: 'opt', text: '구매 옵션: ' + r.o }) : null,
        tx, more, pics,
        r.np ? h('span', { class: 'np', text: '네이버페이 구매평' }) : null,
        r.src ? h('span', { class: 'np', text: srcLabel(r.src) }) : null,
        r.re ? h('div', { class: 'reply' }, [h('b', { text: '판매자 답글' }), r.re]) : null
      ]);
    }
    function draw(scroll) {
      sorts.querySelectorAll('button').forEach(function (b) { b.className = b.getAttribute('data-s') === st.sort ? 'on' : ''; });
      toggle.className = 'toggle' + (st.photoFirst ? ' on' : '');
      var arr = sorted(d.reviews, st.sort, st.photoFirst), pages = Math.max(1, Math.ceil(arr.length / CFG.perPage));
      listBox.textContent = ''; pager.textContent = '';
      if (!arr.length) listBox.appendChild(h('div', { class: 'empty', text: '아직 등록된 리뷰가 없습니다. 첫 번째 리뷰를 남겨 주세요.' }));
      arr.slice((st.page - 1) * CFG.perPage, st.page * CFG.perPage).forEach(function (r) { listBox.appendChild(item(r)); });
      var from = Math.floor((st.page - 1) / 5) * 5 + 1, to = Math.min(pages, from + 4);
      var mk = function (label, p, cls, dis) { return h('button', { class: cls || '', text: label, disabled: dis ? 'disabled' : null, 'aria-label': label === '\u2039' ? '이전' : label === '\u203a' ? '다음' : null, onclick: function () { st.page = p; draw(true); } }); };
      if (pages > 1) {
        pager.appendChild(mk('\u2039', Math.max(1, from - 1), '', from === 1));
        for (var i = from; i <= to; i++) pager.appendChild(mk(String(i), i, i === st.page ? 'on' : ''));
        pager.appendChild(mk('\u203a', Math.min(pages, to + 1), '', to === pages));
      }
      if (scroll) { var y = head.getBoundingClientRect().top + window.pageYOffset - 120; window.scrollTo({ top: y, behavior: 'smooth' }); }
    }
    var pr = photoReviews(d), strip = h('div', { class: 'strip' });
    pr.slice(0, 20).forEach(function (r) { strip.appendChild(thumb(r, 0, true)); });
    var head = h('div', { class: 'listhead' }, [h('span', { text: '리뷰 ' + num(d.count) + '건' }), toggle]);
    root.appendChild(h('div', { class: 'page wrap' }, [
      h('h2', { text: el.getAttribute('data-title') || CFG.title }),
      policyBtn(),
      h('div', { class: 'summary' }, [
        h('div', { class: 'avg' }, [h('b', { text: d.avg.toFixed(1) }), stars(d.avg, 20), h('small', { text: '리뷰 ' + num(d.count) + '건' })]),
        bars,
        h('a', { class: 'write', href: CFG.writeUrl.replace('{no}', no), text: '리뷰 작성하기' })
      ]),
      sorts,
      pr.length ? h('div', { class: 'sec' }, [h('span', { text: CFG.photoTitle + ' (' + num(d.photo_count) + ')' }), h('button', { text: '전체보기', onclick: function () { openGrid(d); } })]) : null,
      pr.length ? strip : null,
      head, listBox, pager
    ]));
    draw();
  }

  /* ---------- 시작 ---------- */
  var RENDER = { mini: renderMini, best: renderBest, page: renderPage };
  function mount(el) {
    if (el.__rv) return; el.__rv = true;
    var type = el.getAttribute('data-rv'), no = productNo(el);
    if (!RENDER[type] || !no) return;
    var root = el.attachShadow ? el.attachShadow({ mode: 'open' }) : el;
    root.appendChild(h('style', { text: CSS }));
    load(no).then(function (d) { RENDER[type](root, d, el); el.setAttribute('data-rv-ready', '1'); })
      .catch(function (e) { el.setAttribute('data-rv-error', String(e && e.message || e)); });
  }
  /* 스킨 안의 숫자 자리: <span data-rv-count></span>, <span data-rv-avg></span> */
  function fillStats() {
    document.querySelectorAll('[data-rv-count],[data-rv-avg]').forEach(function (el) {
      if (el.__rv) return; el.__rv = true;
      var no = productNo(el); if (!no) return;
      load(no).then(function (d) { el.textContent = el.hasAttribute('data-rv-count') ? num(d.count) : d.avg.toFixed(1); }).catch(function () {});
    });
  }
  function init() { document.querySelectorAll('[data-rv]').forEach(mount); fillStats(); }
  window.RV = { init: init, config: CFG };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
