(function () {
  'use strict';
  var D = window.KTCT_DATA;
  var app = document.getElementById('app');
  var BYID = {};
  Object.keys(D.qs).forEach(function (c) {
    D.qs[c].forEach(function (q) { q.ch = +c; BYID[q.id] = q; });
  });
  var TEST_MIN = 50; // thời gian gợi ý cho đề kiểm tra (phút)

  // ---------- lưu điểm (localStorage, có thể không khả dụng) ----------
  function loadScores() { try { return JSON.parse(localStorage.getItem('ktct_scores') || '{}'); } catch (e) { return {}; } }
  function saveScore(key, right, total) {
    try {
      var s = loadScores(); var prev = s[key];
      if (!prev || right / total >= prev.r / prev.t) s[key] = { r: right, t: total };
      localStorage.setItem('ktct_scores', JSON.stringify(s));
    } catch (e) {}
  }
  function scoreBadge(key) {
    var s = loadScores()[key];
    if (!s) return '';
    var p = s.r / s.t, cls = p >= 0.8 ? 'good' : p >= 0.5 ? 'mid' : 'low';
    return '<span class="score ' + cls + '">Tốt nhất ' + s.r + '/' + s.t + '</span>';
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function chName(c) { return 'Chương ' + c; }

  // ---------- trạng thái bài đang làm ----------
  var S = null; // {key, title, back, ids, ans:{id:[...]}, done, filter, start, timer}

  function startQuiz(key, title, back, ids, timed) {
    if (S && S.timer) clearInterval(S.timer);
    S = { key: key, title: title, back: back, ids: ids, ans: {}, done: false, filter: 'all', start: Date.now(), timed: timed };
    renderQuiz();
    window.scrollTo(0, 0);
  }

  // ---------- màn hình ----------
  function home() {
    var total = 0; Object.keys(D.qs).forEach(function (c) { total += D.qs[c].length; });
    app.innerHTML =
      '<h1>Ôn tập trắc nghiệm Kinh tế chính trị Mác – Lênin</h1>' +
      '<p class="sub">Câu hỏi theo đề cương ôn tập, chia đúng 6 chương. Chọn một chế độ để bắt đầu.</p>' +
      '<div class="modes">' +
        '<a class="mode" href="#/chuong"><div class="ic">≡</div><h2>Ôn tập theo chương</h2><p>Chọn chương, làm từng đề tối đa 25 câu. Nộp bài để xem câu đúng, câu sai và đáp án.</p></a>' +
        '<a class="mode alt" href="#/kiemtra"><div class="ic">✓</div><h2>Làm bài kiểm tra</h2><p>5 đề, mỗi đề 40 câu trộn từ cả 6 chương, tập trung vào chương 4, 5, 6.</p></a>' +
      '</div>' +
      '<div class="stats"><span class="pill"><b>' + total + '</b> câu hỏi</span><span class="pill"><b>6</b> chương</span><span class="pill"><b>5</b> đề kiểm tra</span></div>';
  }

  function chapters() {
    var h = '<a class="crumb" href="#/">← Trang chủ</a><h1>Ôn tập theo chương</h1><p class="sub">Chọn chương muốn ôn.</p><div class="list">';
    for (var c = 1; c <= 6; c++) {
      h += '<a class="row" href="#/chuong/' + c + '"><div class="num">' + c + '</div><div class="body"><div class="t">' + esc(D.titles[c]) + '</div><div class="m">' +
        D.qs[c].length + ' câu · ' + D.chapSets[c].length + ' đề</div></div></a>';
    }
    app.innerHTML = h + '</div>';
  }

  function chapter(c) {
    var sets = D.chapSets[c];
    var h = '<a class="crumb" href="#/chuong">← Danh sách chương</a><h1>' + chName(c) + '</h1><p class="sub">' + esc(D.titles[c]) + '</p><div class="grid2">';
    var from = 1;
    sets.forEach(function (ids, i) {
      var to = from + ids.length - 1;
      h += '<a class="row" href="#/de/' + c + '/' + (i + 1) + '"><div class="num">' + (i + 1) + '</div><div class="body"><div class="t">Đề ' + (i + 1) + '</div><div class="m">Câu ' + from + '–' + to + ' · ' + ids.length + ' câu</div></div>' + scoreBadge('c' + c + '-' + (i + 1)) + '</a>';
      from = to + 1;
    });
    h += '<a class="row random" href="#/ngaunhien/' + c + '"><div class="num">⤮</div><div class="body"><div class="t">Đề ngẫu nhiên</div><div class="m">25 câu bất kỳ trong chương</div></div></a>';
    app.innerHTML = h + '</div>';
  }

  function tests() {
    var h = '<a class="crumb" href="#/">← Trang chủ</a><h1>Làm bài kiểm tra</h1><p class="sub">Mỗi đề 40 câu: chương 1 (2 câu), chương 2 (4), chương 3 (4), chương 4 (10), chương 5 (10), chương 6 (10). Các đề không trùng câu với nhau. Thời gian gợi ý ' + TEST_MIN + ' phút.</p><div class="list">';
    D.tests.forEach(function (ids, i) {
      h += '<a class="row" href="#/kt/' + (i + 1) + '"><div class="num">' + (i + 1) + '</div><div class="body"><div class="t">Đề kiểm tra số ' + (i + 1) + '</div><div class="m">40 câu · 6 chương</div></div>' + scoreBadge('t' + (i + 1)) + '</a>';
    });
    app.innerHTML = h + '</div>';
  }

  // ---------- làm bài ----------
  function isRight(q, a) {
    if (!a || !a.length) return null;
    if (a.length !== q.k.length) return false;
    return q.k.every(function (k) { return a.indexOf(k) >= 0; });
  }

  function renderQuiz() {
    var ids = S.ids, done = S.done, nRight = 0, nWrong = 0, nSkip = 0, perCh = {};
    ids.forEach(function (id) {
      var q = BYID[id], r = isRight(q, S.ans[id]);
      perCh[q.ch] = perCh[q.ch] || [0, 0];
      perCh[q.ch][1]++;
      if (r === true) { nRight++; perCh[q.ch][0]++; } else if (r === false) nWrong++; else nSkip++;
    });

    var h = '<a class="crumb" href="' + S.back + '">← Quay lại</a>';
    h += '<div class="qhead"><div><h1>' + esc(S.title) + '</h1><div class="rmeta">' + ids.length + ' câu' + (S.timed ? ' · gợi ý ' + TEST_MIN + ' phút' : '') + '</div></div></div>';

    if (done) {
      var pct = Math.round(nRight / ids.length * 100);
      var mins = Math.floor(S.elapsed / 60), secs = S.elapsed % 60;
      h += '<div class="result"><div class="rtop"><div class="big">' + nRight + '<small>/' + ids.length + '</small></div><div><div style="font-weight:600">' + pct + '% câu đúng</div>' +
        '<div class="rmeta">Thời gian: ' + mins + ' phút ' + secs + ' giây · Sai ' + nWrong + ' · Bỏ trống ' + nSkip + '</div></div></div>';
      if (S.timed) {
        h += '<div class="bych">';
        Object.keys(perCh).forEach(function (c) { h += '<div>' + chName(c) + '<b>' + perCh[c][0] + '/' + perCh[c][1] + '</b></div>'; });
        h += '</div>';
      }
      h += '<div class="chips">' +
        chip('all', 'Tất cả', ids.length) + chip('bad', 'Câu sai', nWrong) + chip('ok', 'Câu đúng', nRight) + chip('skip', 'Bỏ trống', nSkip) + '</div>';
      h += navGrid() + '</div>';
    } else {
      var answered = ids.length - nSkip;
      h += '<div class="progress"><div class="bar"><i style="width:' + (answered / ids.length * 100) + '%"></i></div><div class="ptext"><span id="pcount">Đã làm ' + answered + '/' + ids.length + '</span><span id="clock"></span></div></div>';
    }

    var shown = 0;
    ids.forEach(function (id, i) {
      var q = BYID[id], a = S.ans[id] || [], r = isRight(q, a);
      var st = r === true ? 'ok' : r === false ? 'bad' : 'skip';
      if (done && S.filter !== 'all' && S.filter !== st) return;
      shown++;
      var multi = q.k.length > 1;
      h += '<div class="q' + (done ? ' done is-' + st : '') + '" id="q' + i + '"><div class="qn">Câu ' + (i + 1) +
        (S.timed || S.key.indexOf('r') === 0 ? '<span class="tag">' + chName(q.ch) + '</span>' : '') +
        (q.s ? '<span class="tag">Bài tập</span>' : '') +
        (done ? '<span class="verdict ' + st + '">' + (st === 'ok' ? 'Đúng' : st === 'bad' ? 'Sai' : 'Chưa làm') + '</span>' : '') +
        '</div><div class="qt">' + esc(q.q) + '</div>';
      if (multi) h += '<div class="hint">Chọn tất cả các phương án đúng.</div>';
      Object.keys(q.o).forEach(function (L) {
        var cls = 'opt' + (multi ? ' multi' : '');
        var picked = a.indexOf(L) >= 0, correct = q.k.indexOf(L) >= 0;
        if (!done && picked) cls += ' sel';
        if (done && correct) cls += ' right';
        if (done && picked && !correct) cls += ' wrong';
        h += '<button type="button" class="' + cls + '" data-id="' + id + '" data-l="' + L + '"' + (done ? ' disabled' : '') + '><span class="L">' + L + '</span><span>' + esc(q.o[L]) + '</span></button>';
      });
      if (done && r !== true) h += '<div class="ex"><b>Đáp án đúng: ' + q.k.join(', ') + '</b>' + (q.e ? '<br>' + esc(q.e) : '') + '</div>';
      else if (done && q.e) h += '<div class="ex">' + esc(q.e) + '</div>';
      h += '</div>';
    });
    if (done && !shown) h += '<div class="empty">Không có câu nào trong mục này.</div>';

    if (!done) {
      h += '<div id="warn"></div><div class="actions"><button class="btn" id="submit">Nộp bài</button></div>';
    } else {
      h += '<div class="actions"><button class="btn" id="redo">Làm lại đề này</button>' +
        (nWrong + nSkip ? '<button class="btn blue" id="redoWrong">Làm lại câu sai và bỏ trống (' + (nWrong + nSkip) + ')</button>' : '') +
        '<a class="btn ghost" href="' + S.back + '" style="text-decoration:none">Chọn đề khác</a></div>';
    }
    app.innerHTML = h;
    bindQuiz();
    if (!done) tick();
  }

  function chip(f, label, n) { return '<button class="chip' + (S.filter === f ? ' on' : '') + '" data-f="' + f + '">' + label + '<span class="c">' + n + '</span></button>'; }
  function navGrid() {
    var h = '<div class="nav">';
    S.ids.forEach(function (id, i) {
      var r = isRight(BYID[id], S.ans[id]);
      h += '<a href="javascript:void(0)" data-go="' + i + '" class="' + (r === true ? 'ok' : r === false ? 'bad' : 'skip') + '">' + (i + 1) + '</a>';
    });
    return h + '</div>';
  }

  function tick() {
    if (S.timer) clearInterval(S.timer);
    var el = document.getElementById('clock');
    function upd() {
      if (!el || !document.body.contains(el)) { clearInterval(S.timer); return; }
      var sec = Math.floor((Date.now() - S.start) / 1000);
      var txt;
      if (S.timed) {
        var left = TEST_MIN * 60 - sec, neg = left < 0; left = Math.abs(left);
        txt = (neg ? 'Quá giờ ' : 'Còn ') + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
        el.style.color = neg ? 'var(--bad)' : '';
      } else {
        txt = Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
      }
      el.textContent = txt;
    }
    upd(); S.timer = setInterval(upd, 1000);
  }

  function bindQuiz() {
    app.querySelectorAll('.opt').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.done) return;
        var id = b.getAttribute('data-id'), L = b.getAttribute('data-l'), q = BYID[id];
        var a = (S.ans[id] || []).slice();
        if (q.k.length > 1) {
          var i = a.indexOf(L); if (i >= 0) a.splice(i, 1); else a.push(L);
        } else a = [L];
        S.ans[id] = a;
        var box = b.parentNode;
        box.querySelectorAll('.opt').forEach(function (o) { o.classList.toggle('sel', a.indexOf(o.getAttribute('data-l')) >= 0); });
        var n = S.ids.filter(function (x) { return S.ans[x] && S.ans[x].length; }).length;
        var pc = document.getElementById('pcount'); if (pc) pc.textContent = 'Đã làm ' + n + '/' + S.ids.length;
        var bar = app.querySelector('.bar>i'); if (bar) bar.style.width = (n / S.ids.length * 100) + '%';
        var w = document.getElementById('warn'); if (w) w.innerHTML = '';
      });
    });
    var sub = document.getElementById('submit');
    if (sub) sub.addEventListener('click', function () {
      var left = S.ids.filter(function (x) { return !(S.ans[x] && S.ans[x].length); }).length;
      if (left && !S.confirmLeft) {
        S.confirmLeft = true;
        document.getElementById('warn').innerHTML = '<div class="warn">Bạn còn ' + left + ' câu chưa làm. Bấm “Nộp bài” lần nữa để nộp luôn.</div>';
        return;
      }
      S.done = true; S.elapsed = Math.floor((Date.now() - S.start) / 1000);
      if (S.timer) clearInterval(S.timer);
      var right = S.ids.filter(function (x) { return isRight(BYID[x], S.ans[x]) === true; }).length;
      if (S.key.indexOf('r') !== 0) saveScore(S.key, right, S.ids.length);
      S.filter = 'all';
      renderQuiz(); window.scrollTo(0, 0);
    });
    app.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () { S.filter = c.getAttribute('data-f'); renderQuiz(); });
    });
    app.querySelectorAll('[data-go]').forEach(function (a) {
      a.addEventListener('click', function () {
        if (S.filter !== 'all') { S.filter = 'all'; renderQuiz(); }
        var el = document.getElementById('q' + a.getAttribute('data-go'));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    var redo = document.getElementById('redo');
    if (redo) redo.addEventListener('click', function () { startQuiz(S.key, S.title, S.back, S.ids, S.timed); });
    var rw = document.getElementById('redoWrong');
    if (rw) rw.addEventListener('click', function () {
      var ids = S.ids.filter(function (x) { return isRight(BYID[x], S.ans[x]) !== true; });
      startQuiz('r-' + S.key, S.title + ' · câu sai', S.back, ids, false);
    });
  }

  // ---------- định tuyến ----------
  function route() {
    var p = (location.hash || '#/').slice(2).split('/');
    if (S && S.timer) clearInterval(S.timer);
    window.scrollTo(0, 0);
    var c;
    if (p[0] === 'chuong' && p[1] && D.qs[p[1]]) return chapter(+p[1]);
    if (p[0] === 'chuong') return chapters();
    if (p[0] === 'kiemtra') return tests();
    if (p[0] === 'de' && D.chapSets[p[1]] && D.chapSets[p[1]][p[2] - 1]) {
      c = +p[1];
      return startQuiz('c' + c + '-' + p[2], chName(c) + ' · Đề ' + p[2], '#/chuong/' + c, D.chapSets[c][p[2] - 1], false);
    }
    if (p[0] === 'ngaunhien' && D.qs[p[1]]) {
      c = +p[1];
      var ids = shuffle(D.qs[c].map(function (q) { return q.id; })).slice(0, 25);
      ids.sort(function (a, b) { return +a.split('-')[1] - +b.split('-')[1]; });
      return startQuiz('r' + c, chName(c) + ' · Đề ngẫu nhiên', '#/chuong/' + c, ids, false);
    }
    if (p[0] === 'kt' && D.tests[p[1] - 1]) {
      return startQuiz('t' + p[1], 'Đề kiểm tra số ' + p[1], '#/kiemtra', D.tests[p[1] - 1], true);
    }
    home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
