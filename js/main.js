/* 수모형 — 화면 연결(탭, 문제 입력, 같이 보기/내가 해 보기, 자유 놓기) */
(function () {
  'use strict';
  const NB = window.NB;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* 저장 못 해도 괜찮다 */ } }
  };

  const SIGN = { add: '+', sub: '−', mul: '×', div: '÷' };
  const EX = {
    add: [[23, 45, '받아올림 없음'], [38, 47, '받아올림 1번'], [347, 285, '받아올림 2번'], [1568, 2765, '네 자리']],
    sub: [[58, 23, '받아내림 없음'], [52, 27, '받아내림 1번'], [532, 178, '받아내림 2번'], [403, 158, '0이 있는 수']],
    mul: [[23, 3, '올림 없음'], [16, 4, '올림 1번'], [234, 3, '세 자리'], [125, 8, '여러 번 올림']],
    div: [[84, 4, '나머지 없음'], [57, 4, '나머지 있음'], [156, 4, '풀어서 나누기'], [412, 4, '몫에 0']]
  };
  const START_EX = 2;
  const FREE_MAX = 20;
  const ICON_ON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

  const S = { op: 'add', mode: 'watch', built: null, idx: 0, model: null, solved: false };
  let board;

  // ---------- 시작 ----------
  function init() {
    NB.injectSprite();
    board = NB.board = new NB.Board($('#board'), $('#overlay'));
    NB.state = S;
    board.cb = { drop: onDrop, split: onSplit, group: onGroup, trayTap: onTrayTap };
    buildTray();

    NB.Sound.on = store.get('nb.sound') !== '0';
    setSoundBtn();
    if (store.get('nb.big') === '1') document.documentElement.classList.add('big');
    $('#bigBtn').setAttribute('aria-pressed', String(document.documentElement.classList.contains('big')));

    $$('.tab').forEach(t => t.addEventListener('click', () => setOp(t.dataset.op)));
    $('#pform').addEventListener('submit', e => { e.preventDefault(); submit(); });
    $('#examples').addEventListener('click', e => {
      const b = e.target.closest('.ex');
      if (!b) return;
      const ex = EX[S.op][+b.dataset.i];
      $('#inA').value = ex[0];
      $('#inB').value = ex[1];
      load(ex[0], ex[1]);
    });
    $$('.modes button').forEach(b => b.addEventListener('click', () => { S.mode = b.dataset.mode; applyMode(); }));
    // 나눗셈: 똑같이 나누기(등분제) / 몇 번 덜어내기(포함제)
    S.divMode = store.get('nb.divmode') === 'measure' ? 'measure' : 'share';
    const setDivBtns = () => $$('.divmode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dm === S.divMode)));
    setDivBtns();
    $$('.divmode button').forEach(b => b.addEventListener('click', () => {
      S.divMode = b.dataset.dm;
      store.set('nb.divmode', S.divMode);
      setDivBtns();
      if (S.op === 'div' && S.a != null) load(S.a, S.b);
    }));
    $('#btnFirst').addEventListener('click', () => go(0));
    $('#btnPrev').addEventListener('click', () => go(S.idx - 1));
    $('#btnNext').addEventListener('click', () => go(S.idx + 1));
    $('#btnRetry').addEventListener('click', () => applyMode());
    $('#btnCheck').addEventListener('click', () => {
      const r = S.built.check(S.model);
      showFb(r.msg, r.ok ? 'ok' : 'hint');
      NB.Sound.play(r.ok ? 'good' : 'hint');
    });
    $('#clearBtn').addEventListener('click', () => { startFree(0); });
    S.auto = store.get('nb.auto') === '1';
    setAutoBtn();
    $('#autoBtn').addEventListener('click', () => {
      S.auto = !S.auto;
      store.set('nb.auto', S.auto ? '1' : '0');
      setAutoBtn();
      // 켜는 순간 이미 10개 넘은 칸이 있으면 바로 받아올린다
      if (S.op === 'free' && autoCarry('m', 0)) { NB.Sound.play('group'); after(); }
    });
    $('#soundBtn').addEventListener('click', () => {
      NB.Sound.on = !NB.Sound.on;
      store.set('nb.sound', NB.Sound.on ? '1' : '0');
      setSoundBtn();
      NB.Sound.play('put');
    });
    $('#bigBtn').addEventListener('click', () => {
      const on = document.documentElement.classList.toggle('big');
      $('#bigBtn').setAttribute('aria-pressed', String(on));
      store.set('nb.big', on ? '1' : '0');
      relayout();
    });
    document.addEventListener('pointerdown', () => NB.Sound.unlock(), { once: true });
    document.addEventListener('keydown', onKey);
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 150); });

    setOp('add');
  }

  function setAutoBtn() {
    const b = $('#autoBtn');
    b.setAttribute('aria-pressed', String(!!S.auto));
    b.querySelector('b').textContent = S.auto ? '켬' : '끔';
  }

  // 자유 놓기에서 '자동 받아올림'이 켜져 있으면, 모형을 놓아 10개가 된 칸을 묶어 윗자리로 올린다(천까지 이어서).
  // 두 번 톡톡 풀기에는 쓰지 않는다(풀자마자 다시 묶이면 안 되므로).
  function autoCarry(zone, p) {
    if (S.op !== 'free' || !S.auto) return false;
    let did = false;
    for (let q = p; q < 3; q++) {
      while (S.model.count(zone, q) >= 10) { S.model.group(zone, q, 1); did = true; }
    }
    return did;
  }

  function setSoundBtn() {
    const b = $('#soundBtn');
    b.innerHTML = NB.Sound.on ? ICON_ON : ICON_OFF;
    b.setAttribute('aria-pressed', String(NB.Sound.on));
    b.setAttribute('aria-label', NB.Sound.on ? '소리 끄기' : '소리 켜기');
    b.title = NB.Sound.on ? '소리 끄기' : '소리 켜기';
  }

  function buildTray() {
    const t = $('#tray');
    t.innerHTML = '<p class="trayhead">모형 상자</p>';
    [3, 2, 1, 0].forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tray-item';
      b.dataset.place = p;
      b.setAttribute('aria-label', `${NB.BLOCK[p]} 놓기`);
      b.appendChild(NB.blockEl(p));
      b.insertAdjacentHTML('beforeend', `<span>${NB.BLOCK[p]}</span>`);
      // 키보드(Enter·Space)로 누르면 하나 놓기
      b.addEventListener('click', e => { if (e.detail === 0) onTrayTap(p); });
      t.appendChild(b);
    });
  }

  // ---------- 연산 고르기 ----------
  function setOp(op) {
    S.op = op;
    document.body.dataset.op = op;
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.op === op)));
    showMsg('');
    const free = op === 'free';
    $('#opSign').textContent = SIGN[op] || '';
    $('#goBtn').textContent = free ? '놓기' : '시작';
    $('#inA').setAttribute('aria-label', free ? '놓을 수' : (op === 'div' ? '나눌 수' : '첫째 수'));
    $('#inB').setAttribute('aria-label', op === 'mul' ? '곱하는 수' : op === 'div' ? '나누는 수' : '둘째 수');
    $('#inB').maxLength = op === 'mul' || op === 'div' ? 1 : 4;
    $('#examples').innerHTML = free ? '' : EX[op].map((e, i) =>
      `<button type="button" class="ex" data-i="${i}"><b>${e[0]} ${SIGN[op]} ${e[1]}</b><small>${e[2]}</small></button>`).join('');
    if (free) {
      $('#inA').value = '';
      startFree(0);
    } else {
      const ex = EX[op][START_EX];
      $('#inA').value = ex[0];
      $('#inB').value = ex[1];
      load(ex[0], ex[1]);
    }
  }

  function num(v) {
    v = String(v).trim();
    return /^\d{1,4}$/.test(v) ? parseInt(v, 10) : NaN;
  }

  function submit() {
    const a = num($('#inA').value), b = num($('#inB').value);
    if (S.op === 'free') {
      if (isNaN(a)) { showMsg('0부터 9999까지의 수를 넣어 주세요.'); return; }
      showMsg('');
      startFree(a);
      return;
    }
    load(a, b);
  }

  function validate(op, a, b) {
    if (isNaN(a) || isNaN(b)) return '두 수를 모두 넣어 주세요(숫자만, 네 자리까지).';
    if (a < 1) return '앞의 수는 1보다 큰 수로 넣어 주세요.';
    if (op === 'add' && a + b > 9999) return '두 수의 합이 9999보다 커요. 천 모형까지만 있어서 더 작은 수로 해 주세요.';
    if (op === 'sub' && b > a) return '빼는 수가 더 크면 덜어낼 수 없어요. 앞의 수를 더 크게 넣어 주세요.';
    if (op === 'mul') {
      if (b < 1 || b > 9) return '곱하는 수는 1부터 9까지 한 자리 수로 넣어 주세요.';
      if (a * b > 9999) return '곱이 9999보다 커요. 천 모형까지만 있어서 더 작은 수로 해 주세요.';
    }
    if (op === 'div' && (b < 1 || b > 9)) return '나누는 수는 1부터 9까지 한 자리 수로 넣어 주세요.';
    return '';
  }

  function load(a, b) {
    const err = validate(S.op, a, b);
    showMsg(err);
    if (err) return;
    S.a = a;
    S.b = b;
    S.built = NB.Steps.build(S.op, a, b, S.divMode);
    S.layout = null;   // applyMode가 보기 방법에 맞는 판을 새로 만든다
    applyMode();
  }

  function startFree(n) {
    S.built = NB.Steps.build('free');
    S.layout = null;
    applyMode();
    if (n) {
      S.model.placeNumber('m', n);
      board.render(S.model);
      NB.Sound.play('put');
      updateGuide();
    }
  }

  // ---------- 같이 보기 / 내가 해 보기 ----------
  function applyMode() {
    const free = S.op === 'free';
    const watch = !free && S.mode === 'watch';
    document.body.dataset.mode = free ? 'free' : S.mode;
    $$('.modes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
    board.interactive = !watch;
    $('#board').classList.toggle('interactive', !watch);
    // 판 구성: '내가 해 보기'에 따로 정한 판이 있으면(포함제: 늘어나는 묶음 칸) 그것을 쓴다
    const useTry = !watch && !!S.built.tryLayout;
    const layout = useTry ? S.built.tryLayout : S.built.layout;
    if (S.layout !== layout) {
      S.layout = layout;
      S.snaps = useTry ? S.built.trySnaps : S.built.steps.map(s => s.snap);
      board.build(layout, S.snaps);
    }
    S.idx = watch ? 0 : S.built.practice;
    S.model = modelAt(S.idx);
    S.solved = false;
    showFb('');
    updateGuide();
    refit();
    board.setFocus(watch ? S.built.steps[S.idx].focus : null);
    board.render(S.model, { animate: false });
  }

  function modelAt(idx) {
    const m = new NB.Model();
    NB.zonesOf(S.layout).forEach(z => m.addZone(z));
    for (let i = 0; i <= idx; i++) {
      const st = S.built.steps[i];
      if (st.act) st.act(m);
    }
    m.clearHints();
    return m;
  }

  function go(idx) {
    if (S.op === 'free' || S.mode !== 'watch') return;
    const steps = S.built.steps;
    idx = Math.max(0, Math.min(steps.length - 1, idx));
    if (idx === S.idx) return;
    if (idx === S.idx + 1) {
      const st = steps[idx];
      if (st.act) st.act(S.model);
      NB.Sound.play(st.final ? 'good' : st.sound);
    } else {
      S.model = modelAt(idx);
    }
    S.idx = idx;
    board.setFocus(steps[idx].focus);
    board.render(S.model);
    updateGuide();
  }

  function onKey(e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (S.op === 'free' || S.mode !== 'watch') return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || ((k === ' ' || k === 'Enter') && !e.target.closest('button'))) {
      e.preventDefault();
      go(S.idx + 1);
    } else if (k === 'ArrowLeft' || k === 'PageUp') {
      e.preventDefault();
      go(S.idx - 1);
    } else if (k === 'Home') {
      e.preventDefault();
      go(0);
    }
  }

  // ---------- 안내 띠 ----------
  function updateGuide(idx) {
    const B = S.built;
    if (S.op === 'free') { freeGuide(); return; }
    if (S.mode === 'watch') {
      const i = idx == null ? S.idx : idx;
      const st = B.steps[i], lastI = B.steps.length - 1;
      $('#say').innerHTML = st.say;
      $('#calc').innerHTML = NB.Calc.render(st.calc);
      $('#stepNo').textContent = i === 0 ? '' : `${i} / ${lastI}`;
      $('#btnFirst').disabled = i === 0;
      $('#btnPrev').disabled = i === 0;
      $('#btnNext').disabled = i === lastI;
      $('#btnNext').textContent = i === 0 ? '시작 ▶' : i === lastI ? '끝' : '다음 단계 ▶';
    } else {
      $('#say').innerHTML = B.tryText;
      $('#calc').innerHTML = NB.Calc.render(B.steps[B.practice].calc);
    }
  }

  function freeGuide() {
    const m = S.model, c = m.counts('m'), v = m.value('m');
    const parts = [], terms = [];
    for (let p = 3; p >= 0; p--) {
      if (!c[p]) continue;
      parts.push(`<span class="bn p${p}">${NB.BLOCK[p]}</span> ${c[p]}개`);
      terms.push(`<b class="n p${p}">${c[p] * NB.PV[p]}</b>`);
    }
    $('#say').innerHTML = v
      ? `<span class="eq">${v}</span><span class="sub">${parts.join(' · ')}</span>`
      : '상자의 모형을 끌어다 놓거나 눌러서 수를 만들어 보세요.<span class="sub">두 번 톡톡 누르면 풀기 · 판 밖으로 끌어내면 치우기 · 10개가 모이면 \'10개 묶기\'</span>';
    $('#calc').innerHTML = terms.length > 1 ? `<div class="expand">${terms.join(' + ')} = ${v}</div>` : '';
    let over = -1;
    for (let p = 0; p < 3; p++) if (c[p] >= 10) { over = p; break; }
    if (over >= 0) showFb(`${NB.BLOCK[over]} 10개를 묶어 ${NB.BLOCK[over + 1]} 1개로 바꿀 수 있어요.`, 'hint');
    else if (!$('#fb').classList.contains('warn')) showFb('');
  }

  function showFb(msg, kind) {
    const fb = $('#fb');
    fb.textContent = msg || '';
    fb.className = 'fb' + (kind ? ' ' + kind : '');
  }
  function showMsg(msg) { $('#msg').textContent = msg || ''; }

  // ---------- 크기 맞추기 ----------
  function refit() {
    if (!S.built) return;
    // 넓은 화면에서는 세로셈을 판 오른쪽에 두어 아래 띠를 낮게 한다
    const calc = $('#calc'), wide = window.innerWidth >= 1000 && S.op !== 'free';
    const home = wide ? $('.stage') : $('#guide');
    if (calc.parentElement !== home) {
      if (wide) home.appendChild(calc);
      else home.insertBefore(calc, home.querySelector('.nav'));
    }
    const g = $('#guide');
    let gh = g.offsetHeight;
    if (S.op !== 'free' && S.mode === 'watch') {
      // 안내 띠가 가장 높아지는 단계에 맞춘다(문장 길이·세로셈 줄 수가 단계마다 다름)
      for (let i = 0; i < S.built.steps.length; i++) {
        updateGuide(i);
        gh = Math.max(gh, g.offsetHeight);
      }
      updateGuide();
    }
    const top = $('#board').getBoundingClientRect().top + window.scrollY;
    const avail = Math.max(240, window.innerHeight - top - gh - 30);
    board.fit(S.snaps, avail);
    if (S.op !== 'free') board.refine(S.snaps, avail);
  }

  function relayout() {
    if (!S.model) return;
    refit();
    board.render(S.model, { animate: false });
  }

  // ---------- 손으로 옮기기 ----------
  function after() {
    board.render(S.model);
    if (S.op === 'free') { freeGuide(); return; }
    const r = S.built.check(S.model);
    if (r.ok) {
      showFb(r.msg, 'ok');
      if (!S.solved) NB.Sound.play('good');
      S.solved = true;
    } else {
      S.solved = false;
      showFb('');
    }
  }

  function onDrop(d) {
    const m = S.model;
    if (d.tray != null) {
      if (S.op !== 'free' || !d.hit || !d.hit.zone) return;
      if (m.count(d.hit.zone, d.tray) >= FREE_MAX) { full(); return; }
      const nb = m.add(d.hit.zone, d.tray, 1)[0];
      m.hints.fromRect[nb.id] = d.rect;
      delete m.hints.order[nb.id];
      NB.Sound.play(autoCarry(d.hit.zone, d.tray) ? 'group' : 'put');
      after();
      return;
    }
    const f = m.find(d.id);
    if (!f) return;
    if (d.cancel || !d.hit || !d.hit.zone) {
      m.hints.fromRect[d.id] = d.rect;
      if (S.op === 'free' && !d.cancel) {
        m.remove(d.id);
        NB.Sound.play('remove');
      }
      after();
      return;
    }
    const z = d.hit.zone, cp = d.hit.place;
    if (cp != null && cp === f.p - 1 && board.zoneKind(z) === 'row') {
      // 바로 아랫자리 칸에 놓으면 풀기
      m.hints.srcRect[d.id] = d.rect;
      m.splitBlock(d.id, z);
      NB.Sound.play('ungroup');
    } else {
      m.moveBlock(d.id, z);
      m.hints.fromRect[d.id] = d.rect;
      NB.Sound.play('put');
    }
    after();
  }

  function onSplit(id) {
    const f = S.model.find(id);
    if (!f || f.p === 0) return;
    S.model.splitBlock(id);
    NB.Sound.play('ungroup');
    after();
  }

  function onGroup(zone, p) {
    if (S.model.groupOne(zone, p)) {
      NB.Sound.play('group');
      after();
    }
  }

  function onTrayTap(p) {
    if (S.op !== 'free') return;
    if (S.model.count('m', p) >= FREE_MAX) { full(); return; }
    S.model.add('m', p, 1);
    NB.Sound.play(autoCarry('m', p) ? 'group' : 'put');
    after();
  }

  function full() {
    showFb(`한 칸에는 ${FREE_MAX}개까지 놓을 수 있어요. 10개를 묶어 보세요.`, 'hint');
    NB.Sound.play('hint');
  }

  init();
})();
