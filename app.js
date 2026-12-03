(function () {
  'use strict';

  var BANKS = window.__BANKS__ || {};
  var LET = 'ABCDEFGH';
  var BANKKEY = 'mayuan';
  var QS = [], QID = {}, QORDER = {}, P = null;
  var VIEW = 'home';

  function el(id) { return document.getElementById(id); }
  function blank() { return { answered: 0, correct: 0, wrong: {}, mastered: 0, cur: null }; }
  function storageKey(k) { return k === 'mayuan' ? 'mayuan.pwa.v1' : k + '.pwa.v1'; }

  function load() {
    try {
      var raw = localStorage.getItem(storageKey(BANKKEY));
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return null;
      return o;
    } catch (e) { return null; }
  }

  function save() {
    try { localStorage.setItem(storageKey(BANKKEY), JSON.stringify(P)); } catch (e) { }
  }

  var toastTimer = null;
  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  /* ---------------- 会话 ---------------- */

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function startSession(mode) {
    var ids;
    if (mode === 'wrong') {
      ids = Object.keys(P.wrong).filter(function (id) { return QID[id]; });
      if (!ids.length) { toast('错题集是空的'); return; }
    } else if (mode === 'random') {
      ids = shuffle(QS.map(function (q) { return q.id; }));
    } else {
      ids = QS.map(function (q) { return q.id; });
    }
    P.cur = { mode: mode, ids: ids, idx: 0, picks: [], judged: false, ok: null };
    save();
    showView('quiz');
    renderQuiz(true);
  }

  function curQ() {
    var c = P.cur;
    if (!c || !c.ids.length) return null;
    return QID[c.ids[c.idx]] || null;
  }

  function sameSet(picks, ans) {
    var a = picks.slice().sort().join(',');
    var b = ans.slice().sort().join(',');
    return a === b;
  }

  function bumpWrong(id, ok) {
    if (ok) {
      if (P.wrong[id] != null) {
        P.wrong[id] += 1;
        if (P.wrong[id] >= 3) {
          delete P.wrong[id];
          P.mastered = (P.mastered || 0) + 1;
          toast('已掌握，移出错题集');
        }
      }
    } else {
      P.wrong[id] = 0;
    }
  }

  function commit(picks) {
    var c = P.cur, q = curQ();
    if (!q || c.judged) return;
    var ok = sameSet(picks, q.answer);
    c.picks = picks.slice();
    c.judged = true;
    c.ok = ok;
    P.answered += 1;
    if (ok) P.correct += 1;
    bumpWrong(q.id, ok);
    save();
    renderQuiz();
  }

  /* ---------------- 视图 ---------------- */

  function showView(v) {
    VIEW = v;
    ['home', 'quiz', 'wrong', 'stat'].forEach(function (k) {
      var s = el('view-' + k);
      if (s) s.classList.toggle('active', k === v);
    });
    document.querySelectorAll('.tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === v);
    });
    // 离开刷题界面即保存进度
    save();
    if (v === 'home') renderHome();
    if (v === 'wrong') renderWrong();
    if (v === 'stat') renderStat();
    if (v === 'quiz') renderQuiz();
    try { window.scrollTo(0, 0); } catch (e) { }
  }

  function bankMeta() {
    return (BANKS[BANKKEY] && BANKS[BANKKEY].meta) || { name: '', sub: '', count: QS.length };
  }

  function renderBankChrome() {
    var m = bankMeta();
    var h1 = el('brand-title'), sub = el('brand-sub'), eb = el('hero-eyebrow');
    if (h1) h1.textContent = m.name || '刷题';
    if (sub) sub.textContent = m.sub || '刷题训练 · 智能错题集';
    if (eb) eb.textContent = m.eyebrow || m.name || '';
    document.title = '思政刷题';
    document.querySelectorAll('.bs-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.bank === BANKKEY);
    });
    var desc = el('hero-desc-count');
    if (desc) desc.textContent = QS.length;
  }

  function renderHome() {
    el('hero-total').textContent = QS.length;
    var d2 = el('hero-desc-count');
    if (d2) d2.textContent = QS.length;
    var p = P;
    var acc = p.answered ? Math.round((p.correct / p.answered) * 100) : 0;
    el('stat-answered').textContent = p.answered;
    el('stat-acc').innerHTML = acc + '<small>%</small>';
    el('stat-wrong').textContent = wrongCount();
    el('stat-mastered').textContent = p.mastered || 0;
    el('home-wrong-count').textContent = wrongCount();

    var badge = el('nav-wrong-badge');
    badge.textContent = wrongCount();
    badge.hidden = wrongCount() === 0;

    var c = P.cur, has = !!(c && c.ids && c.ids.length);
    var btn = el('btn-resume-main');
    btn.disabled = !has;
    el('resume-pill').textContent = has ? '第 ' + (c.idx + 1) + ' 题' : '0';
  }

  function wrongCount() { return Object.keys(P.wrong).length; }

  function renderQuiz(scrollTop) {
    var c = P.cur, q = curQ();
    if (!q) {
      el('q-index').textContent = '0 / 0';
      el('q-stem').textContent = '还没有开始刷题';
      el('q-options').innerHTML = '';
      el('q-verdict').hidden = true;
      el('btn-submit').hidden = true;
      return;
    }
    el('q-index').textContent = (c.idx + 1) + ' / ' + c.ids.length;
    el('q-mode').textContent = c.mode === 'wrong' ? '错题重刷' : c.mode === 'random' ? '随机练习' : '顺序练习';
    el('q-progress').style.width = ((c.idx + 1) / c.ids.length * 100).toFixed(2) + '%';

    el('q-type').textContent = q.type === 'multi' ? '多选题' : q.type === 'judge' ? '判断题' : '单选题';
    el('q-no').textContent = '第 ' + (c.idx + 1) + ' 题';

    var ch = el('q-chapter');
    if (q.chapter) { ch.hidden = false; ch.textContent = q.chapter; } else { ch.hidden = true; }

    var mark = el('btn-add-wrong');
    var inWrong = P.wrong[q.id] != null;
    mark.hidden = inWrong;
    mark.classList.remove('on');
    mark.textContent = '加入错题集';

    el('q-stem').textContent = q.stem;

    var box = el('q-options');
    box.innerHTML = '';
    q.options.forEach(function (text, i) {
      var b = document.createElement('button');
      b.className = 'opt';
      b.type = 'button';
      b.disabled = !!c.judged;

      var k = document.createElement('span');
      k.className = 'k';
      k.textContent = LET[i] || String(i + 1);

      var t = document.createElement('span');
      t.className = 't';
      t.textContent = text;

      b.appendChild(k);
      b.appendChild(t);

      if (c.judged) {
        var isAns = q.answer.indexOf(i) >= 0;
        var isPick = c.picks.indexOf(i) >= 0;
        var badgeText = '';
        if (isAns) { b.classList.add('ok'); badgeText = '正确答案'; }
        else if (isPick) { b.classList.add('bad'); badgeText = '你的选择'; }
        if (badgeText) {
          var bd = document.createElement('span');
          bd.className = 'badge';
          bd.textContent = badgeText;
          b.appendChild(bd);
        }
      } else if (c.picks.indexOf(i) >= 0) {
        b.classList.add('picked');
      }

      b.addEventListener('click', function () {
        if (P.cur.judged) return;
        var mc = P.cur;
        if (q.type === 'multi') {
          var pos = mc.picks.indexOf(i);
          if (pos >= 0) mc.picks.splice(pos, 1); else mc.picks.push(i);
          save();
          renderQuiz();
        } else {
          mc.picks = [i];
          commit([i]);
        }
      });

      box.appendChild(b);
    });

    var sub = el('btn-submit');
    if (q.type === 'multi' && !c.judged) {
      sub.hidden = false;
      sub.disabled = c.picks.length === 0;
    } else {
      sub.hidden = true;
    }

    var v = el('q-verdict');
    if (c.judged) {
      v.hidden = false;
      v.className = 'verdict ' + (c.ok ? 'right' : 'wrong');
      var ansTxt = q.answer.map(function (i) { return LET[i] || String(i + 1); }).join('、');
      if (c.ok) {
        v.innerHTML = '<b>回答正确</b><span class="why">答案 ' + ansTxt + '</span>';
      } else {
        var extra = c.picks.filter(function (i) { return q.answer.indexOf(i) < 0; });
        var miss = q.answer.filter(function (i) { return c.picks.indexOf(i) < 0; });
        var eTxt = extra.map(function (i) { return LET[i] || (i + 1); }).join('、');
        var mTxt = miss.map(function (i) { return LET[i] || (i + 1); }).join('、');
        var head = extra.length ? '回答错误' : '作答不完整';
        var tail = '正确答案 ' + ansTxt;
        if (q.answer.length > 1) {
          if (extra.length && miss.length) tail += ' · 错选 ' + eTxt + '，漏选 ' + mTxt;
          else if (extra.length) tail += ' · 错选 ' + eTxt;
          else tail += ' · 漏选 ' + mTxt;
        }
        v.innerHTML = '<b>' + head + '</b><span class="why">' + tail + '</span>';
      }
    } else {
      v.hidden = true;
    }

    el('btn-prev').disabled = c.idx === 0;
    el('btn-next').textContent = c.idx >= c.ids.length - 1 ? '完成本轮' : '下一题';

    if (scrollTop) { try { window.scrollTo(0, 0); } catch (e) { } }
  }

  function renderWrong() {
    var list = el('wrong-list');
    list.innerHTML = '';
    var ids = Object.keys(P.wrong);
    el('wrong-count').textContent = ids.length;
    el('wrong-empty').hidden = ids.length > 0;
    var badge = el('nav-wrong-badge');
    badge.textContent = ids.length;
    badge.hidden = ids.length === 0;

    ids.sort(function (a, b) { return (QORDER[a] || 0) - (QORDER[b] || 0); });
    ids.forEach(function (id) {
      var q = QID[id];
      if (!q) return;
      var item = document.createElement('div');
      item.className = 'wq';

      var top = document.createElement('div');
      top.className = 'wq-top';
      var chip = document.createElement('span');
      chip.className = 'chip';
      var kind = q.type === 'multi' ? '多选题' : q.type === 'judge' ? '判断题' : '单选题';
      chip.textContent = q.chapter ? q.chapter + ' · ' + kind.replace('题', '') : kind;
      top.appendChild(chip);

      var stem = document.createElement('p');
      stem.className = 'wq-stem';
      stem.textContent = q.stem;

      var foot = document.createElement('div');
      foot.className = 'wq-foot';

      var streak = document.createElement('span');
      streak.className = 'streak';
      var dots = document.createElement('span');
      dots.className = 'dots';
      for (var d = 0; d < 3; d++) {
        var dot = document.createElement('i');
        if (d < (P.wrong[id] || 0)) dot.className = 'on';
        dots.appendChild(dot);
      }
      streak.appendChild(dots);
      var st = document.createElement('span');
      st.textContent = '答对 ' + (P.wrong[id] || 0) + '/3 次移出';
      streak.appendChild(st);

      var go = document.createElement('button');
      go.className = 'go';
      go.type = 'button';
      go.textContent = '重做这题';
      go.addEventListener('click', function () {
        P.cur = { mode: 'wrong', ids: [id], idx: 0, picks: [], judged: false, ok: null };
        save();
        showView('quiz');
        renderQuiz(true);
      });

      foot.appendChild(streak);
      foot.appendChild(go);
      item.appendChild(top);
      item.appendChild(stem);
      item.appendChild(foot);
      list.appendChild(item);
    });
  }

  function renderStat() {
    var p = P;
    el('s-answered').textContent = p.answered;
    el('s-correct').textContent = p.correct;
    el('s-wrong').textContent = wrongCount();
    el('s-mastered').textContent = p.mastered || 0;

    var bars = el('chapter-bars');
    bars.innerHTML = '';
    var by = {};
    Object.keys(P.wrong).forEach(function (id) {
      var q = QID[id];
      if (!q) return;
      var c = q.chapter || (q.type === 'multi' ? '多选题' : q.type === 'judge' ? '判断题' : '单选题');
      by[c] = (by[c] || 0) + 1;
    });
    var keys = Object.keys(by).sort();
    if (!keys.length) {
      var none = document.createElement('p');
      none.className = 'hint';
      none.textContent = '暂无错题。';
      bars.appendChild(none);
      return;
    }
    var max = 1;
    keys.forEach(function (k) { if (by[k] > max) max = by[k]; });
    keys.forEach(function (k) {
      var row = document.createElement('div');
      row.className = 'cb-row';
      var name = document.createElement('span');
      name.textContent = k;
      var bar = document.createElement('span');
      bar.className = 'bar';
      var fill = document.createElement('i');
      fill.style.width = (by[k] / max * 100).toFixed(1) + '%';
      bar.appendChild(fill);
      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = by[k];
      row.appendChild(name); row.appendChild(bar); row.appendChild(num);
      bars.appendChild(row);
    });
  }

  /* ---------------- 题库切换 ---------------- */

  function useBank(key, goHome) {
    BANKKEY = key;
    var b = BANKS[key] || { meta: { name: '', count: 0 }, questions: [] };
    QS = b.questions || [];
    QID = {}; QORDER = {};
    QS.forEach(function (q, i) { QID[q.id] = q; QORDER[q.id] = i; });
    var saved = load();
    P = blank();
    if (saved) {
      P.answered = saved.answered || 0;
      P.correct = saved.correct || 0;
      P.wrong = saved.wrong || {};
      P.mastered = saved.mastered || 0;
      P.cur = saved.cur || null;
      if (P.cur && (!P.cur.ids || !P.cur.ids.length)) P.cur = null;
      if (P.cur) {
        // 丢弃题库里已不存在的 id
        P.cur.ids = P.cur.ids.filter(function (id) { return QID[id]; });
        if (!P.cur.ids.length) P.cur = null;
      }
    }
    renderBankChrome();
    renderHome();
    if (goHome) showView('home');
  }

  /* ---------------- 事件 ---------------- */

  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { showView(b.dataset.view); });
  });

  document.querySelectorAll('.bs-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.dataset.bank;
      if (!BANKS[k] || k === BANKKEY) return;
      save();
      useBank(k, true);
      toast(b.textContent + ' 题库已切换');
    });
  });

  el('btn-resume-main').addEventListener('click', function () {
    if (!P.cur || !P.cur.ids.length) { toast('还没有刷题记录'); return; }
    showView('quiz');
    renderQuiz(true);
  });
  el('btn-start-random').addEventListener('click', function () { startSession('random'); });
  el('btn-start-order').addEventListener('click', function () { startSession('order'); });
  el('btn-start-wrong').addEventListener('click', function () { startSession('wrong'); });

  el('btn-submit').addEventListener('click', function () {
    var c = P.cur;
    if (!c || c.judged || !c.picks.length) return;
    commit(c.picks);
  });

  el('btn-prev').addEventListener('click', function () {
    var c = P.cur;
    if (!c) return;
    if (c.idx === 0) return;
    c.idx -= 1;
    c.picks = [];
    c.judged = false;
    c.ok = null;
    save();
    renderQuiz(true);
  });

  el('btn-next').addEventListener('click', function () {
    var c = P.cur;
    if (!c) return;
    if (!c.judged) { toast('先作答再进入下一题'); return; }
    if (c.idx >= c.ids.length - 1) {
      toast('本轮已完成');
      showView('home');
      return;
    }
    c.idx += 1;
    c.picks = [];
    c.judged = false;
    c.ok = null;
    save();
    renderQuiz(true);
  });

  el('btn-end').addEventListener('click', function () {
    save();
    showView('home');
    toast('已保存进度');
  });

  el('btn-add-wrong').addEventListener('click', function () {
    var q = curQ();
    if (!q) return;
    if (P.wrong[q.id] != null) { toast('已在错题集'); return; }
    P.wrong[q.id] = 0;
    save();
    renderQuiz();
    toast('已加入错题集');
  });

  el('btn-wrong-clear').addEventListener('click', function () {
    if (!wrongCount()) { toast('错题集是空的'); return; }
    if (!confirm('清空错题集？已掌握的记录不受影响。')) return;
    P.wrong = {};
    save();
    showView('wrong');
    toast('错题集已清空');
  });

  el('btn-reset').addEventListener('click', function () {
    if (!confirm('清空当前题库的全部答题进度？此操作不可恢复。')) return;
    P = blank();
    save();
    showView('home');
    toast('进度已清空');
  });

  document.addEventListener('visibilitychange', function () { save(); });
  window.addEventListener('pagehide', function () { save(); });

  /* ---------------- 启动 ---------------- */

  useBank(BANKKEY, false);
  showView('home');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { });
    });
  }

  /* 维护/自测入口：不改动界面，只用于定位题目与读取状态 */
  window.__MAYUAN__ = {
    state: function () {
      return {
        bank: BANKKEY, total: QS.length,
        answered: P.answered, correct: P.correct,
        wrong: Object.keys(P.wrong).length, mastered: P.mastered,
        cur: P.cur ? { mode: P.cur.mode, idx: P.cur.idx, len: P.cur.ids.length } : null
      };
    },
    banks: function () { return Object.keys(BANKS); },
    use: function (k) { useBank(k, true); },
    findIndex: function (type) {
      for (var i = 0; i < QS.length; i++) if (QS[i].type === type) return i;
      return -1;
    },
    goTo: function (id, mode) {
      P.cur = { mode: mode || 'order', ids: [id], idx: 0, picks: [], judged: false, ok: null };
      save(); showView('quiz'); renderQuiz(true);
    }
  };
})();
