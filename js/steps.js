/* 수모형 — 네 연산의 단계 안내, 세로셈, '내가 해 보기' 확인 */
(function () {
  'use strict';
  const NB = window.NB;
  const P = NB.PLACE, B = NB.BLOCK, dg = NB.digit, nd = NB.ndigits;

  // ---- 한국어 조사 ----
  function hasJong(w) {
    if (typeof w === 'number') {
      if (w === 0) return true;                       // 영
      const last = w % 10;
      if (last === 0) return true;                    // 십·백·천
      return [1, 3, 6, 7, 8].indexOf(last) >= 0;      // 일·삼·육·칠·팔
    }
    const s = String(w), c = s.charCodeAt(s.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return false;
    return (c - 0xac00) % 28 !== 0;
  }
  // pair = '받침 있을 때/없을 때' 예: '을/를', '이/가', '은/는', '이에요/예요'
  function pt(w, pair) { const [a, b] = pair.split('/'); return hasJong(w) ? a : b; }

  const N = (n, p) => `<b class="n${p != null ? ' p' + p : ''}">${n}</b>`;
  const BN = p => `<span class="bn p${p}">${B[p]}</span>`;
  const clone = o => JSON.parse(JSON.stringify(o));

  function decomp(n) {
    const out = [];
    for (let p = 3; p >= 0; p--) { const d = dg(n, p); if (d) out.push(`${BN(p)} ${d}개`); }
    return out.length ? out.join(', ') : '모형이 없어요';
  }

  function maker(layout) {
    const sim = new NB.Model();
    NB.zonesOf(layout).forEach(z => sim.addZone(z));
    const steps = [];
    const push = st => {
      if (st.act) st.act(sim);
      sim.clearHints();
      st.snap = sim.snapshot();
      steps.push(st);
    };
    return { sim, steps, push };
  }

  function firstOver(m, id, cols) {
    for (let p = 0; p < Math.min(3, cols - 1); p++) if (m.count(id, p) >= 10) return p;
    return -1;
  }
  const overMsg = p => `${B[p]}${pt(B[p], '이/가')} 10개를 넘었어요. '10개 묶기'를 눌러 ${B[p + 1]}으로 바꿔 보세요.`;
  const TIP = '<span class="sub">모형을 끌어 옮겨요 · 두 번 톡톡 누르면 풀기 · 10개가 모이면 \'10개 묶기\'</span>';

  // ================= 덧셈 =================
  function buildAdd(a, b) {
    const ans = a + b, k = nd(ans);
    const layout = {
      cols: k,
      sections: [{ type: 'rows', header: true, zones: [
        { id: 'a', label: '첫째 수' },
        { id: 'b', label: '둘째 수' },
        { id: 's', label: '두 수의 합', cls: 'result' }
      ] }]
    };
    const { sim, steps, push } = maker(layout);
    const calc = { kind: 'col', k, rows: [{ s: '', n: a }, { s: '+', n: b }], top: {}, strike: {}, res: {} };

    push({ say: `<span class="eq">${a} + ${b}</span>${pt(b, '을/를')} 수모형으로 알아봐요.`, calc: clone(calc) });
    push({ say: `첫째 수 ${N(a)}만큼 놓아요.<span class="sub">${decomp(a)}</span>`, act: m => m.placeNumber('a', a), sound: 'put', calc: clone(calc) });
    push({ say: `둘째 수 ${N(b)}만큼 놓아요.<span class="sub">${decomp(b)}</span>`, act: m => m.placeNumber('b', b), sound: 'put', calc: clone(calc) });
    const practice = steps.length - 1;

    for (let p = 0; p < k; p++) {
      const ca = sim.count('a', p), cb = sim.count('b', p), cs = sim.count('s', p), tot = ca + cb + cs;
      let say;
      if (ca && cb) say = `${P[p]}의 자리끼리 모아요. ${BN(p)} ${ca}개와 ${cb}개를 모으면 ${N(ca + cb, p)}개예요.`;
      else if (ca + cb) say = `${P[p]}의 자리끼리 모아요. ${BN(p)} ${N(ca + cb, p)}개를 아래로 옮겨요.`;
      else if (cs) say = `${P[p]}의 자리에는 받아올린 ${BN(p)} ${N(cs, p)}개가 있어요.`;
      else say = `${P[p]}의 자리에는 모을 모형이 없어요.`;
      if (ca + cb && cs) say += ` 받아올린 ${cs}개까지 모두 ${N(tot, p)}개예요.`;
      if (tot < 10) calc.res[p] = tot;
      push({
        say, focus: p, sound: ca + cb ? 'move' : null, calc: clone(calc),
        act: ca + cb ? m => { m.move('a', p, ca, 's'); m.move('b', p, cb, 's'); } : null
      });
      if (tot >= 10) {
        calc.top[p + 1] = '1';
        calc.res[p] = tot - 10;
        push({
          say: `${BN(p)}${pt(B[p], '이/가')} ${tot}개예요. 10개를 묶어 ${BN(p + 1)} 1개로 바꾸고, ${P[p + 1]}의 자리로 <b>받아올림</b>해요. 남은 ${B[p]}${pt(B[p], '은/는')} ${N(tot - 10, p)}개예요.`,
          act: m => m.group('s', p, 1), focus: p, sound: 'group', calc: clone(calc)
        });
      }
    }
    push({ say: `<span class="eq">${a} + ${b} = ${N(ans)}</span>`, final: true, calc: clone(calc) });

    return {
      layout, steps, practice,
      tryText: `위의 두 수 모형을 아래 '두 수의 합' 칸으로 끌어 모아 보세요. 다 모으면 '확인'을 눌러요.${TIP}`,
      check(m) {
        if (m.total() !== ans) return { ok: false, msg: '모형의 수가 처음과 달라졌어요. \'처음부터\'를 눌러 다시 해 볼까요?' };
        if (m.value('a') + m.value('b') > 0) return { ok: false, msg: '위에 아직 모형이 남아 있어요. 모두 \'두 수의 합\'으로 옮겨 보세요.' };
        const o = firstOver(m, 's', k);
        if (o >= 0) return { ok: false, msg: overMsg(o) };
        return { ok: true, msg: `맞았어요! ${a} + ${b} = ${ans}` };
      }
    };
  }

  // ================= 뺄셈 =================
  function buildSub(a, b) {
    const ans = a - b, k = nd(a);
    const layout = {
      cols: k,
      sections: [{ type: 'rows', header: true, zones: [
        { id: 'a', label: '남은 모형', cls: 'result' },
        { id: 'o', label: '덜어낸 모형', cls: 'out' }
      ] }]
    };
    const { sim, steps, push } = maker(layout);
    const calc = { kind: 'col', k, rows: [{ s: '', n: a }, { s: '−', n: b }], top: {}, strike: {}, res: {} };
    const val = {}, gave = {};
    const setTop = () => {
      calc.top = {}; calc.strike = {};
      Object.keys(val).forEach(x => {
        if (gave[x]) { calc.top[x] = String(val[x]); calc.strike[x] = true; }
        else calc.top[x] = '10';
      });
    };

    push({ say: `<span class="eq">${a} − ${b}</span>${pt(b, '은/는')} ${a}에서 ${b}만큼 덜어내는 거예요.`, calc: clone(calc) });
    push({ say: `${N(a)}만큼 놓아요.<span class="sub">${decomp(a)}</span>`, act: m => m.placeNumber('a', a), sound: 'put', calc: clone(calc) });
    const practice = steps.length - 1;

    for (let p = 0; p < k; p++) {
      const need = dg(b, p);
      let have = sim.count('a', p);
      let pre = `${P[p]}의 자리: `;
      if (need > have) {
        let q = p + 1;
        while (sim.count('a', q) === 0) q++;
        for (let r = q; r > p; r--) {
          let say = '';
          if (r === q) {
            say = `${pre}${BN(p)} ${have}개에서 ${need}개를 덜어낼 수 없어요. `;
            pre = '';
            if (q > p + 1) say += `${B[p + 1]}도 없어서 ${BN(q)}부터 풀어요. `;
          }
          const after = sim.count('a', r - 1) + 10;
          say += `${BN(r)} 1개를 풀어 ${BN(r - 1)} 10개로 바꿔요. 이제 ${B[r - 1]}${pt(B[r - 1], '은/는')} ${N(after, r - 1)}개예요.`;
          val[r] = (val[r] != null ? val[r] : dg(a, r)) - 1;
          val[r - 1] = (val[r - 1] != null ? val[r - 1] : dg(a, r - 1)) + 10;
          gave[r] = true;
          setTop();
          push({ say, act: m => m.ungroup('a', r, 1), focus: r - 1, sound: 'ungroup', calc: clone(calc) });
        }
        have = sim.count('a', p);
      }
      if (need > 0) {
        const left = have - need;
        calc.res[p] = left;
        push({
          say: `${pre}${BN(p)} ${have}개에서 ${need}개를 덜어내요. 남은 ${B[p]}${pt(B[p], '은/는')} ${N(left, p)}개예요.`,
          act: m => m.move('a', p, need, 'o'), focus: p, sound: 'move', calc: clone(calc)
        });
      } else {
        calc.res[p] = have;
        let leading = have === 0 && p > 0;
        for (let q = p + 1; q < 4 && leading; q++) if (sim.count('a', q)) leading = false;
        if (!leading) {
          push({ say: `${pre}덜어낼 ${B[p]}${pt(B[p], '이/가')} 없어요. ${BN(p)} ${N(have, p)}개가 그대로 남아요.`, focus: p, calc: clone(calc) });
        }
      }
    }
    push({ say: `<span class="eq">${a} − ${b} = ${N(ans)}</span>`, final: true, calc: clone(calc) });

    return {
      layout, steps, practice,
      tryText: `${N(b)}만큼 모형을 아래 '덜어낸 모형' 칸으로 끌어 옮겨 보세요. 모자라면 큰 모형을 두 번 톡톡 눌러 풀어요.${TIP}`,
      check(m) {
        if (m.total() !== a) return { ok: false, msg: '모형의 수가 처음과 달라졌어요. \'처음부터\'를 눌러 다시 해 볼까요?' };
        const out = m.value('o');
        if (out < b) return { ok: false, msg: `${b}만큼 덜어내야 해요. 지금은 ${out}만큼 덜어냈어요.` };
        if (out > b) return { ok: false, msg: `너무 많이 덜어냈어요(${out}). ${b}만큼만 덜어내요. 위로 다시 옮겨도 돼요.` };
        const o = firstOver(m, 'a', k);
        if (o >= 0) return { ok: false, msg: `남은 ${overMsg(o)}` };
        return { ok: true, msg: `맞았어요! ${a} − ${b} = ${ans}` };
      }
    };
  }

  // ================= 곱셈 =================
  function buildMul(a, n) {
    const ans = a * n, k = nd(ans);
    const ids = [];
    for (let i = 1; i <= n; i++) ids.push('g' + i);
    const layout = {
      cols: k,
      sections: [
        { type: 'cards', cls: 'groups', zones: ids.map((id, i) => ({ id, label: `묶음 ${i + 1}`, cls: 'grp' })) },
        { type: 'rows', header: true, zones: [{ id: 'r', label: '모두 모은 수', cls: 'result' }] }
      ]
    };
    const { sim, steps, push } = maker(layout);
    const calc = { kind: 'col', k, rows: [{ s: '', n: a }, { s: '×', n }], top: {}, strike: {}, res: {} };

    push({ say: `<span class="eq">${a} × ${n}</span>${pt(n, '은/는')} ${a}${pt(a, '을/를')} ${n}번 더한 것과 같아요.`, calc: clone(calc) });
    push({ say: `${N(a)}만큼씩 ${N(n)}묶음을 놓아요.<span class="sub">한 묶음에 ${decomp(a)}</span>`, act: m => ids.forEach(id => m.placeNumber(id, a)), sound: 'put', calc: clone(calc) });
    const practice = steps.length - 1;

    for (let p = 0; p < k; p++) {
      const per = p < 4 ? dg(a, p) : 0, cr = sim.count('r', p), tot = per * n + cr;
      let say;
      if (per) say = `${P[p]}의 자리: ${BN(p)} ${per}개씩 ${n}묶음을 모으면 ${N(per * n, p)}개예요.`;
      else if (cr) say = `${P[p]}의 자리: 묶음에는 ${B[p]}${pt(B[p], '이/가')} 없고, 받아올린 ${BN(p)} ${N(cr, p)}개가 있어요.`;
      else say = `${P[p]}의 자리에는 모형이 없어요.`;
      if (per && cr) say += ` 받아올린 ${cr}개까지 모두 ${N(tot, p)}개예요.`;
      if (tot < 10) calc.res[p] = tot;
      push({ say, focus: p, sound: per ? 'move' : null, calc: clone(calc), act: per ? m => ids.forEach(id => m.move(id, p, per, 'r')) : null });
      if (tot >= 10) {
        const t = Math.floor(tot / 10);
        calc.top[p + 1] = String(t);
        calc.res[p] = tot % 10;
        push({
          say: `${BN(p)} ${tot}개를 10개씩 묶으면 ${BN(p + 1)} ${N(t, p + 1)}개가 되고 ${B[p]} ${N(tot % 10, p)}개가 남아요. ${B[p + 1]} ${t}개는 ${P[p + 1]}의 자리로 <b>받아올림</b>해요.`,
          act: m => m.group('r', p, t), focus: p, sound: 'group', calc: clone(calc)
        });
      }
    }
    push({ say: `<span class="eq">${a} × ${n} = ${N(ans)}</span>`, final: true, calc: clone(calc) });

    return {
      layout, steps, practice,
      tryText: `묶음의 모형을 모두 아래 '모두 모은 수' 칸으로 끌어 모으고, 10개가 되면 묶어 보세요.${TIP}`,
      check(m) {
        if (m.total() !== ans) return { ok: false, msg: '모형의 수가 처음과 달라졌어요. \'처음부터\'를 눌러 다시 해 볼까요?' };
        if (ids.some(id => m.value(id) > 0)) return { ok: false, msg: '묶음에 아직 모형이 남아 있어요. 모두 \'모두 모은 수\'로 옮겨 보세요.' };
        const o = firstOver(m, 'r', k);
        if (o >= 0) return { ok: false, msg: overMsg(o) };
        return { ok: true, msg: `맞았어요! ${a} × ${n} = ${ans}` };
      }
    };
  }

  // ================= 나눗셈 =================
  function buildDiv(a, n) {
    const Q = Math.floor(a / n), R = a % n, k = nd(a);
    const plates = [];
    for (let i = 1; i <= n; i++) plates.push('c' + i);
    const layout = {
      cols: k,
      sections: [
        { type: 'rows', header: true, zones: [{ id: 'a', label: '나눌 모형' }] },
        { type: 'cards', cls: 'plates', zones: plates.map((id, i) => ({ id, label: `접시 ${i + 1}`, cls: 'plate' })).concat([{ id: 'rest', label: '나머지', cls: 'restzone' }]) }
      ]
    };
    const { sim, steps, push } = maker(layout);
    const calc = { kind: 'div', k, n, a, q: {}, rows: [] };
    const last = () => calc.rows[calc.rows.length - 1];

    push({ say: `<span class="eq">${a} ÷ ${n}</span>${pt(n, '은/는')} ${a}${pt(a, '을/를')} 접시 ${n}개에 똑같이 나누는 거예요.`, calc: clone(calc) });
    push({ say: `${N(a)}만큼 놓고, 접시 ${n}개를 준비해요.<span class="sub">${decomp(a)}</span>`, act: m => m.placeNumber('a', a), sound: 'put', calc: clone(calc) });
    const practice = steps.length - 1;

    let started = false;
    for (let p = k - 1; p >= 0; p--) {
      const i = k - 1 - p;
      const c = sim.count('a', p);
      if (started) { const L = last(); if (L && L.end < i) { L.v = c; L.end = i; } }
      if (c === 0) {
        if (started) {
          calc.q[i] = 0;
          push({ say: `${P[p]}의 자리에는 나눌 ${B[p]}${pt(B[p], '이/가')} 없어요. 몫의 ${P[p]}의 자리는 ${N(0)}이에요.`, focus: p, calc: clone(calc) });
        }
        continue;
      }
      const q = Math.floor(c / n), r = c % n;
      if (q === 0) {
        if (p > 0) {
          const after = sim.count('a', p - 1) + c * 10;
          if (started) { calc.q[i] = 0; const L = last(); if (L) { L.v = after; L.end = i + 1; } }
          push({
            say: `${BN(p)} ${c}개는 접시 ${n}개에 하나씩 나눌 수 없어요.` +
              (started ? ` 몫의 ${P[p]}의 자리는 ${N(0)}이에요.` : '') +
              ` ${BN(p)} ${c}개를 풀어 ${BN(p - 1)} ${c * 10}개로 바꿔요. 이제 ${B[p - 1]}${pt(B[p - 1], '은/는')} ${N(after, p - 1)}개예요.`,
            act: m => m.ungroup('a', p, c), focus: p, sound: 'ungroup', calc: clone(calc)
          });
        } else {
          calc.q[i] = 0;
          started = true;
          push({
            say: `${BN(0)} ${c}개는 접시 ${n}개에 하나씩 나눌 수 없어요. 몫의 일의 자리는 ${N(0)}이고, 낱개 ${N(c, 0)}개는 <b>나머지</b>예요.`,
            act: m => m.move('a', 0, c, 'rest'), focus: 0, sound: 'move', calc: clone(calc)
          });
        }
        continue;
      }
      started = true;
      calc.q[i] = q;
      calc.rows.push({ t: 'prod', v: q * n, end: i, from: i - nd(c) + 1 });
      calc.rows.push({ t: 'num', v: r, end: i });
      push({
        say: `${P[p]}의 자리: ${BN(p)} ${c}개를 접시 ${n}개에 ${N(q, p)}개씩 똑같이 나눠요. ` +
          (r ? `${B[p]} ${N(r, p)}개가 남아요.` : `남는 ${B[p]}${pt(B[p], '이/가')} 없어요.`),
        act: m => m.distribute('a', p, q, plates), focus: p, sound: 'deal', calc: clone(calc)
      });
      if (r) {
        if (p > 0) {
          const after = sim.count('a', p - 1) + r * 10;
          const L = last(); L.v = after; L.end = i + 1;
          push({
            say: `남은 ${BN(p)} ${r}개를 풀어 ${BN(p - 1)} ${r * 10}개로 바꿔요. 이제 ${B[p - 1]}${pt(B[p - 1], '은/는')} ${N(after, p - 1)}개예요.`,
            act: m => m.ungroup('a', p, r), focus: p - 1, sound: 'ungroup', calc: clone(calc)
          });
        } else {
          push({
            say: `남은 ${BN(0)} ${N(r, 0)}개는 접시 ${n}개에 똑같이 나눌 수 없어요. <b>나머지</b>예요.`,
            act: m => m.move('a', 0, r, 'rest'), focus: 0, sound: 'move', calc: clone(calc)
          });
        }
      }
    }
    push({
      say: `<span class="eq">${a} ÷ ${n} = ${N(Q)}${R ? ' … ' + N(R) : ''}</span>` +
        `<span class="sub">한 접시에 ${Q}씩${R ? `, 나머지는 ${R}${pt(R, '이에요/예요')}` : ' 담겨요'}.</span>`,
      final: true, calc: clone(calc)
    });

    return {
      layout, steps, practice,
      tryText: `모형을 접시에 똑같이 나눠 담아 보세요. 접시보다 적은 큰 모형은 두 번 톡톡 눌러 풀고, 남는 낱개는 '나머지'로 옮겨요.${TIP}`,
      check(m) {
        if (m.total() !== a) return { ok: false, msg: '모형의 수가 처음과 달라졌어요. \'처음부터\'를 눌러 다시 해 볼까요?' };
        if (m.value('a') > 0) {
          for (let p = 3; p >= 0; p--) if (m.count('a', p) >= n) return { ok: false, msg: `아직 접시에 나눌 수 있는 ${B[p]}${pt(B[p], '이/가')} 있어요.` };
          for (let p = 3; p >= 1; p--) if (m.count('a', p) > 0) return { ok: false, msg: `${B[p]}${pt(B[p], '이/가')} 접시 수보다 적어요. 두 번 톡톡 눌러 풀어서 나눠 보세요.` };
          return { ok: false, msg: '남은 낱개는 \'나머지\'로 옮겨요.' };
        }
        const vals = plates.map(id => m.value(id));
        if (!vals.every(v => v === vals[0])) return { ok: false, msg: `접시마다 똑같지 않아요(${vals.join(', ')}). 같아지게 옮겨 보세요.` };
        const rest = m.value('rest');
        if (rest >= n) return { ok: false, msg: `나머지 ${rest}${pt(rest, '은/는')} 접시 ${n}개에 더 나눌 수 있어요.` };
        return { ok: true, msg: `맞았어요! ${a} ÷ ${n} = ${Q}${R ? ' … ' + R : ''} — 한 접시에 ${Q}씩${R ? `, 나머지 ${R}` : ''}` };
      }
    };
  }

  // ================= 나눗셈 — 포함제(몇 번 덜어낼 수 있나) =================
  // 큰 자리부터 n개씩 덜어낸다. 십 모형 n개를 한 번 덜면 'n씩 10번', 백 모형 n개면 'n씩 100번'.
  function buildDivM(a, n) {
    const PV = NB.PV;
    const Q = Math.floor(a / n), R = a % n, k = nd(a);
    const qd = [];   // 자리마다 덜어내는 횟수(= 몫의 그 자리 숫자)
    { let c = 0; for (let p = k - 1; p >= 0; p--) { c = c * 10 + dg(a, p); qd[p] = Math.floor(c / n); c %= n; } }
    const takeId = (p, j) => `t${p}_${j}`;
    // 덜어낸 묶음 칸(큰 자리부터)과 나머지 칸을 한 줄에 이어 놓는다
    const zones = [];
    for (let p = k - 1; p >= 0; p--) {
      for (let j = 1; j <= (qd[p] || 0); j++) zones.push({ id: takeId(p, j), label: `${n}씩 <b>${PV[p]}</b>번`, cls: 'take tk' + p });
    }
    zones.push({ id: 'rest', label: '나머지', cls: 'restzone' });
    const sections = [
      { type: 'rows', header: true, zones: [{ id: 'a', label: '나눌 모형' }] },
      { type: 'cards', cls: 'takes', zones }
    ];
    const layout = { cols: k, sections };
    const { sim, steps, push } = maker(layout);
    const calc = { kind: 'div', k, n, a, q: {}, rows: [] };
    const last = () => calc.rows[calc.rows.length - 1];

    push({ say: `<span class="eq">${a} ÷ ${n}</span>${pt(n, '은/는')} ${a}에서 ${n}${pt(n, '을/를')} 몇 번 덜어낼 수 있는지 알아보는 거예요.`, calc: clone(calc) });
    push({ say: `${N(a)}만큼 놓아요.<span class="sub">${decomp(a)}</span>`, act: m => m.placeNumber('a', a), sound: 'put', calc: clone(calc) });
    const practice = steps.length - 1;

    let started = false, T = 0;
    for (let p = k - 1; p >= 0; p--) {
      const i = k - 1 - p;
      const c = sim.count('a', p);
      if (started) { const L = last(); if (L && L.end < i) { L.v = c; L.end = i; } }
      if (c === 0) {
        if (started) {
          calc.q[i] = 0;
          push({ say: `${P[p]}의 자리에는 ${B[p]}${pt(B[p], '이/가')} 없어요. 몫의 ${P[p]}의 자리는 ${N(0)}이에요.`, focus: p, calc: clone(calc) });
        }
        continue;
      }
      const q = qd[p], r = c % n;
      if (q === 0) {
        if (p > 0) {
          const after = sim.count('a', p - 1) + c * 10;
          if (started) { calc.q[i] = 0; const L = last(); if (L) { L.v = after; L.end = i + 1; } }
          push({
            say: `${BN(p)} ${c}개로는 ${n}개씩 덜어낼 수 없어요.` + (started ? ` 몫의 ${P[p]}의 자리는 ${N(0)}이에요.` : '') +
              ` ${BN(p)} ${c}개를 풀어 ${BN(p - 1)} ${c * 10}개로 바꿔요. 이제 ${B[p - 1]}${pt(B[p - 1], '은/는')} ${N(after, p - 1)}개예요.`,
            act: m => m.ungroup('a', p, c), focus: p, sound: 'ungroup', calc: clone(calc)
          });
        } else {
          calc.q[i] = 0;
          started = true;
          push({
            say: `${BN(0)} ${c}개로는 ${n}개씩 덜어낼 수 없어요. 몫의 일의 자리는 ${N(0)}이고, 낱개 ${N(c, 0)}개는 <b>나머지</b>예요.`,
            act: m => m.move('a', 0, c, 'rest'), focus: 0, sound: 'move', calc: clone(calc)
          });
        }
        continue;
      }
      started = true;
      // 첫 번째 덜어내기
      T += PV[p];
      const first = p === 0
        ? `${P[p]}의 자리: ${BN(0)} ${n}개를 덜어내요. ${n}씩 1번이에요.`
        : `${P[p]}의 자리: ${BN(p)} ${n}개를 한 번에 덜어내요. ${B[p]} ${n}개는 ${n * PV[p]}${pt(n * PV[p], '이라서/라서')} ${n}씩 <b>${PV[p]}번</b> 덜어낸 것과 같아요.`;
      const updCalc = () => {
        calc.q[i] = q;
        calc.rows.push({ t: 'prod', v: q * n, end: i, from: i - nd(c) + 1 });
        calc.rows.push({ t: 'num', v: r, end: i });
      };
      if (q === 1) updCalc();
      push({
        say: first + ` 지금까지 <b class="n">${T}번</b>.`,
        act: m => m.move('a', p, n, takeId(p, 1)), focus: p, sound: 'move', calc: clone(calc)
      });
      if (q > 1) {
        T += (q - 1) * PV[p];
        updCalc();
        push({
          say: `같은 방법으로 ${q - 1}번 더 덜어내요. ${B[p]}${pt(B[p], '으로/로')} 모두 ${q}번 덜었으니 ${n}씩 ${N(q * PV[p], p)}번이에요. 지금까지 <b class="n">${T}번</b>.` +
            (r ? ` ${B[p]} ${r}개가 남아요.` : ''),
          act: m => { for (let j = 2; j <= q; j++) m.move('a', p, n, takeId(p, j)); }, focus: p, sound: 'move', calc: clone(calc)
        });
      }
      if (r) {
        if (p > 0) {
          const after = sim.count('a', p - 1) + r * 10;
          const L = last(); L.v = after; L.end = i + 1;
          push({
            say: `남은 ${BN(p)} ${r}개로는 ${n}개씩 덜어낼 수 없어요. 풀어서 ${BN(p - 1)} ${r * 10}개로 바꿔요. 이제 ${B[p - 1]}${pt(B[p - 1], '은/는')} ${N(after, p - 1)}개예요.`,
            act: m => m.ungroup('a', p, r), focus: p - 1, sound: 'ungroup', calc: clone(calc)
          });
        } else {
          push({
            say: `남은 ${BN(0)} ${N(r, 0)}개로는 ${n}개씩 덜어낼 수 없어요. <b>나머지</b>예요.`,
            act: m => m.move('a', 0, r, 'rest'), focus: 0, sound: 'move', calc: clone(calc)
          });
        }
      }
    }
    push({
      say: `<span class="eq">${a} ÷ ${n} = ${N(Q)}${R ? ' … ' + N(R) : ''}</span>` +
        `<span class="sub">${Q ? `${a}에서 ${n}${pt(n, '을/를')} ${Q}번 덜어낼 수 있어요` : `${a}에서는 ${n}${pt(n, '을/를')} 덜어낼 수 없어요`}${R ? `. ${R}${pt(R, '이/가')} 남아요` : ''}.</span>`,
      final: true, calc: clone(calc)
    });

    // ---- '내가 해 보기'용 판: 묶음 칸이 빈 칸 하나에서 시작해, 담을 때마다 늘어난다 ----
    // 칸 이름은 담긴 모형을 보고 정한다(십 모형 n개 → 'n씩 10번'). 몫이 미리 보이지 않게.
    const takes = [];
    for (let p = 3; p >= 0; p--) for (let j = 1; j <= (qd[p] || 0); j++) takes.push(takeId(p, j));
    const dynN = takes.length + 10;   // 낱개로만 덜어내는 등 돌아가는 길도 조금은 받아 준다
    const dynIds = [];
    for (let i = 1; i <= dynN; i++) dynIds.push('d' + i);
    const cardLabel = c => {
      const ps = [0, 1, 2, 3].filter(p => c[p] > 0);
      if (!ps.length) return '새 묶음 <small>여기에 담아요</small>';
      if (ps.length > 1) return '섞였어요';
      const p = ps[0];
      return c[p] === n ? `${n}씩 <b>${PV[p]}</b>번` : `${B[p]} ${c[p]}개`;
    };
    const tryLayout = {
      cols: k,
      sections: [
        { type: 'rows', header: true, zones: [{ id: 'a', label: '나눌 모형' }] },
        { type: 'cards', cls: 'takes', zones: dynIds.map(id => ({ id, label: cardLabel([0, 0, 0, 0]), cls: 'take dyn', dyn: true, labelFn: cardLabel }))
            .concat([{ id: 'rest', label: '나머지', cls: 'restzone' }]) }
      ]
    };
    // 크기 어림용: 같이 보기의 각 단계를 이 판에 옮겨 담은 모습
    const trySnaps = steps.map(st => {
      const s = { a: st.snap.a, rest: st.snap.rest };
      dynIds.forEach((id, i) => { s[id] = takes[i] ? st.snap[takes[i]] : [0, 0, 0, 0]; });
      return s;
    }).slice(practice);

    return {
      layout, steps, practice, tryLayout, trySnaps,
      tryText: `${N(n)}개씩 덜어내어 '새 묶음' 칸에 담아 보세요. 칸이 차면 새 칸이 생기고, 칸 이름에 '${n}씩 몇 번'인지 나와요. 덜어낼 수 없는 큰 모형은 두 번 톡톡 눌러 풀고, 남는 낱개는 '나머지'로 옮겨요.${TIP}`,
      check(m) {
        if (m.total() !== a) return { ok: false, msg: '모형의 수가 처음과 달라졌어요. \'처음부터\'를 눌러 다시 해 볼까요?' };
        let T = 0;
        for (const id of dynIds) {
          const c = m.counts(id), ps = [0, 1, 2, 3].filter(p => c[p] > 0);
          if (!ps.length) continue;
          if (ps.length > 1) return { ok: false, msg: '한 묶음에는 같은 모형만 담아요.' };
          const p = ps[0];
          if (c[p] !== n) return { ok: false, msg: `묶음 하나에는 ${B[p]}${pt(B[p], '을/를')} ${n}개씩 담아요(지금 ${c[p]}개인 칸이 있어요).` };
          T += PV[p];
        }
        if (m.value('a') > 0) {
          for (let p = 3; p >= 0; p--) if (m.count('a', p) >= n) return { ok: false, msg: `아직 ${n}개씩 덜어낼 수 있는 ${B[p]}${pt(B[p], '이/가')} 있어요.` };
          for (let p = 3; p >= 1; p--) if (m.count('a', p) > 0) return { ok: false, msg: `${B[p]}${pt(B[p], '이/가')} ${n}개보다 적어요. 두 번 톡톡 눌러 풀어서 덜어내 보세요.` };
          return { ok: false, msg: '남은 낱개는 \'나머지\'로 옮겨요.' };
        }
        const rest = m.value('rest');
        if (rest >= n) return { ok: false, msg: `나머지 ${rest}에서 ${n}${pt(n, '을/를')} 더 덜어낼 수 있어요.` };
        return { ok: true, msg: `맞았어요! ${a} ÷ ${n} = ${T}${R ? ' … ' + R : ''} — ${n}${pt(n, '을/를')} ${T}번 덜어낼 수 있어요` };
      }
    };
  }

  // ================= 자유 놓기 =================
  function buildFree() {
    return {
      layout: { cols: 4, sections: [{ type: 'rows', header: true, zones: [{ id: 'm', label: '만든 수', cls: 'result' }] }] },
      // 자유 놓기는 무엇을 놓을지 모르니, 칸마다 10개 넘게 놓는다고 보고 칸 너비를 잡는다
      steps: [{ say: '', snap: { m: [14, 12, 12, 3] } }],
      practice: 0
    };
  }

  NB.Steps = {
    build(op, a, b, divMode) {
      if (op === 'add') return buildAdd(a, b);
      if (op === 'sub') return buildSub(a, b);
      if (op === 'mul') return buildMul(a, b);
      if (op === 'div') return divMode === 'measure' ? buildDivM(a, b) : buildDiv(a, b);
      return buildFree();
    },
    pt
  };

  // ================= 세로셈 =================
  function colHTML(c) {
    const k = c.k;
    const cell = (t, cls) => `<span class="${cls}">${t}</span>`;
    let h = `<div class="vc" style="--vc:${k + 1}" role="img" aria-label="세로셈">`;
    h += cell('', 'sg top');
    for (let p = k - 1; p >= 0; p--) h += cell(c.top[p] != null ? c.top[p] : '', 'top');
    c.rows.forEach((r, ri) => {
      const lastRow = ri === c.rows.length - 1;
      const len = nd(r.n);
      h += cell(r.s, 'sg' + (lastRow ? ' ul' : ''));
      for (let p = k - 1; p >= 0; p--) {
        const d = p < len ? dg(r.n, p) : '';
        h += cell(d, `dg p${p}${ri === 0 && c.strike[p] ? ' strike' : ''}${lastRow ? ' ul' : ''}`);
      }
    });
    h += cell('', 'sg');
    let lead = true;
    for (let p = k - 1; p >= 0; p--) {
      let v = c.res[p];
      if (v == null) lead = false;
      else if (v === 0 && lead && p > 0) v = null;
      else lead = false;
      h += cell(v != null ? v : '', 'dg res');
    }
    return h + '</div>';
  }

  function divHTML(c) {
    const k = c.k, s = String(c.a);
    let h = `<div class="vd" style="--vc:${k + 1}" role="img" aria-label="나눗셈 세로셈">`;
    h += '<span></span>';
    for (let i = 0; i < k; i++) h += `<span class="dg q">${c.q[i] != null ? c.q[i] : ''}</span>`;
    h += `<span class="dg dvs">${c.n}</span>`;
    for (let i = 0; i < k; i++) h += `<span class="dg dvd p${k - 1 - i}${i === 0 ? ' first' : ''}">${s[i]}</span>`;
    c.rows.forEach(r => {
      h += '<span></span>';
      const str = String(r.v), start = r.end - str.length + 1;
      for (let i = 0; i < k; i++) {
        const ch = i >= start && i <= r.end ? str[i - start] : '';
        const ul = r.t === 'prod' && i >= Math.min(r.from, start) && i <= r.end;
        h += `<span class="dg${ul ? ' ul' : ''}">${ch}</span>`;
      }
    });
    return h + '</div>';
  }

  NB.Calc = {
    render(c) {
      if (!c) return '';
      return c.kind === 'div' ? divHTML(c) : colHTML(c);
    }
  };
})();
