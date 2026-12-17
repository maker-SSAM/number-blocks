/* 수모형 — 조작판: 판 만들기, 크기 맞추기, 그리기(움직임), 끌어다 놓기 */
(function () {
  'use strict';
  const NB = window.NB;
  const DUR = 520;
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---- 모형을 쌓는 규칙(u 단위) ----
  // 10개가 모이면 윗자리 모형 1개와 비슷한 모양이 되게 쌓는다.
  //  낱개: 세로로 10개가 한 줄(= 십 모형 모양), 11번째는 오른쪽 줄 맨 위부터
  //  십 모형: 가로로 10개가 한 줄(= 백 모형 모양), 11번째는 아래 줄로
  //  백 모형: 왼쪽 아래로 비스듬히 10장(= 천 모형 모양), 11번째는 옆 더미로
  //  천 모형: 옆으로 늘어놓고, 자리가 모자라면 아래 줄로
  // W = 쓸 수 있는 너비(u). 위치는 left/top으로 바로 놓으므로 그림과 크기 어림이 늘 같다.
  const K = NB.K, SLAB = NB.SLAB, CUBE = NB.CUBE, B1 = 1 + K;
  // 낱개·십 모형 사이 간격(가로·세로 같게), 줄 사이, 더미 사이
  const GO = 0.3, GT = 0.3, GR = 0.8, GP = 1;
  const HS = 2 * K;                    // 백 모형 더미에서 한 장씩 비켜 놓는 거리(두께의 2배)
  const PILE = SLAB + 9 * HS;          // 백 모형 10장 더미의 크기
  function layoutStack(p, c, W) {
    const pos = [];
    let w = 0, h = 0;
    if (!c) return { pos, w, h };
    if (W == null || !isFinite(W)) W = 1e9;
    if (p === 0) {
      const colH = 9 * (1 + GO) + B1;
      const per = Math.max(1, Math.min(10, Math.floor((W - K + GT) / (1 + GT))));
      for (let i = 0; i < c; i++) {
        const col = Math.floor(i / 10), band = Math.floor(col / per), row = i % 10;
        const x = (col % per) * (1 + GT), y = band * (colH + GR) + row * (1 + GO);
        // 위에 있는 낱개가 아래 낱개의 윗면을 덮고, 오른쪽 줄이 왼쪽 줄의 옆면을 덮게
        pos.push([x, y, col * 20 + (10 - row)]);
        w = Math.max(w, x + B1); h = Math.max(h, y + B1);
      }
    } else if (p === 1) {
      for (let i = 0; i < c; i++) {
        const x = (i % 10) * (1 + GT), y = Math.floor(i / 10) * (10 + K + GR);
        pos.push([x, y]);
        w = Math.max(w, x + B1); h = Math.max(h, y + 10 + K);
      }
    } else if (p === 2) {
      // 칸이 더미 하나보다 좁으면(휴대폰 등) 비켜 놓는 거리를 칸에 맞게 줄인다(최소 두께만큼)
      const step = Math.max(K, Math.min(HS, (W - SLAB) / 9));
      const pileW = SLAB + 9 * step;
      const per = Math.max(1, Math.floor((W + GP) / (pileW + GP)));
      for (let i = 0; i < c; i++) {
        const pile = Math.floor(i / 10), l = i % 10;
        const x = (pile % per) * (pileW + GP) + (9 - l) * step;
        const y = Math.floor(pile / per) * (pileW + GP) + l * step;
        pos.push([x, y]);
      }
      // 한 더미뿐이면 빈 왼쪽을 당긴다
      const minX = Math.min.apply(null, pos.map(q => q[0]));
      pos.forEach(q => { q[0] -= minX; w = Math.max(w, q[0] + SLAB); h = Math.max(h, q[1] + SLAB); });
    } else {
      const per = Math.max(1, Math.min(5, Math.floor((W + GP) / (CUBE + GP))));
      for (let i = 0; i < c; i++) {
        const x = (i % per) * (CUBE + GP), y = Math.floor(i / per) * (CUBE + GP);
        pos.push([x, y]);
        w = Math.max(w, x + CUBE); h = Math.max(h, y + CUBE);
      }
    }
    return { pos, w, h };
  }
  const stackH = (p, c, W) => layoutStack(p, c, W).h;
  const stackW = (p, c, W) => layoutStack(p, c, W).w;
  const r2 = x => Math.round(x * 1000) / 1000;
  function placeStack(st, p, W, n) {
    const kids = st.children, L = layoutStack(p, n, W);
    st.style.width = `calc(var(--u) * ${r2(L.w)})`;
    st.style.height = `calc(var(--u) * ${r2(L.h)})`;
    for (let i = 0; i < n; i++) {
      kids[i].style.left = `calc(var(--u) * ${r2(L.pos[i][0])})`;
      kids[i].style.top = `calc(var(--u) * ${r2(L.pos[i][1])})`;
      kids[i].style.zIndex = L.pos[i][2] != null ? L.pos[i][2] : '';
    }
  }
  NB.stackH = stackH;
  NB.layoutStack = layoutStack;

  // 풀 때·묶을 때 모형이 큰 모형의 어느 쪽에서 나오고 들어가는지
  function spread(r, i, bigPlace) {
    if (bigPlace === 1) return { left: r.left, top: r.top + (r.height * i) / 10.5 };
    if (bigPlace === 2) {
      const f = 10 / SLAB;   // 앞면 기준
      return { left: r.left + (r.width * f * i) / 10, top: r.top + r.height * (K / SLAB) };
    }
    const s = r.width / CUBE;  // 천 → 백: 뒤쪽 판부터 앞으로
    return { left: r.left + (9 - i) * K * s, top: r.top + i * K * s };
  }

  function div(cls) { const d = document.createElement('div'); d.className = cls; return d; }

  class Board {
    constructor(el, overlay) {
      this.el = el;
      this.ov = overlay;
      this.els = new Map();
      this.zoneEls = {};
      this.interactive = false;
      this.cb = {};
      this.u = 10;
      this._bind();
    }

    build(layout, snaps) {
      this.layout = layout;
      this.els.clear();
      this.el.innerHTML = '';
      this.zoneEls = {};
      this.cardW = {};
      const cols = layout.cols;
      const places = [];
      for (let p = cols - 1; p >= 0; p--) places.push(p);
      // 자리 칸 너비: 그 자리 모형이 가장 많을 때 필요한 너비에 맞춘 비율
      // wide: 더미·천 모형을 옆으로 늘어놓는 너비(가로 화면), compact: 한 더미씩 아래로 쌓는 너비(좁은 화면)
      const wide = [6, 7, 7, 7], compact = [6, 7, 7, 7];
      (snaps || []).forEach(sn => {
        layout.sections.forEach(sec => {
          if (sec.type !== 'rows') return;
          sec.zones.forEach(z => {
            const c = sn[z.id] || [0, 0, 0, 0];
            for (let p = 0; p < 4; p++) {
              compact[p] = Math.max(compact[p], stackW(p, c[p], CUBE + 1) + 0.6);
              wide[p] = Math.max(wide[p], stackW(p, c[p]) + 0.6);
            }
          });
        });
      });
      this.places = places;
      this.needs = [wide, compact];
      this._useNeed(wide);

      for (const sec of layout.sections) {
        const s = div('sec sec-' + sec.type + (sec.cls ? ' ' + sec.cls : ''));
        if (sec.type === 'rows') {
          if (sec.header) {
            const h = div('colhead');
            places.forEach(p => {
              h.insertAdjacentHTML('beforeend', `<div class="ch p${p}"><b>${NB.PLACE[p]}</b><small>의 자리</small></div>`);
            });
            s.appendChild(h);
          }
          for (const z of sec.zones) {
            const ze = div('zone rowzone' + (z.cls ? ' ' + z.cls : ''));
            ze.dataset.zone = z.id;
            ze.innerHTML = `<div class="zcap"><span class="zl">${z.label}</span><span class="zv"></span></div>`;
            const grid = div('zcols');
            const stacks = {}, colEls = {};
            places.forEach(p => {
              const c = div('col p' + p);
              c.dataset.place = p;
              c.innerHTML = '<span class="badge"></span>';
              const st = div('stack p' + p);
              c.appendChild(st);
              if (p < 3 && p + 1 < cols) {
                const g = document.createElement('button');
                g.type = 'button';
                g.className = 'gbtn';
                g.textContent = '10개 묶기';
                g.dataset.zone = z.id;
                g.dataset.place = p;
                c.appendChild(g);
              }
              grid.appendChild(c);
              stacks[p] = st;
              colEls[p] = c;
            });
            ze.appendChild(grid);
            s.appendChild(ze);
            this.zoneEls[z.id] = { el: ze, stacks, cols: colEls, kind: 'row' };
          }
        } else {
          // 카드(접시·묶음): 내용이 가장 많을 때에 맞춘 같은 너비
          let w = 8;
          (snaps || []).forEach(sn => {
            sec.zones.forEach(z => {
              const c = sn[z.id] || [0, 0, 0, 0];
              let inner = 0, n = 0;
              for (let p = 0; p < 4; p++) if (c[p]) { inner += stackW(p, c[p]); n++; }
              w = Math.max(w, inner + Math.max(0, n - 1));
            });
          });
          sec.cardW = Math.ceil(w * 10) / 10;
          s.style.setProperty('--cardw', sec.cardW);
          for (const z of sec.zones) {
            const ze = div('zone cardzone' + (z.cls ? ' ' + z.cls : ''));
            ze.dataset.zone = z.id;
            this.cardW[z.id] = sec.cardW;
            ze.innerHTML = `<div class="zcap"><span class="zl">${z.label}</span></div>`;
            const cs = div('cstacks');
            const stacks = {};
            [3, 2, 1, 0].filter(p => p < cols).forEach(p => {
              const st = div('stack p' + p);
              cs.appendChild(st);
              stacks[p] = st;
            });
            ze.appendChild(cs);
            ze.insertAdjacentHTML('beforeend', '<div class="zv"></div>');
            s.appendChild(ze);
            this.zoneEls[z.id] = { el: ze, stacks, kind: 'card' };
          }
        }
        this.el.appendChild(s);
      }
    }

    zoneKind(id) { return this.zoneEls[id] ? this.zoneEls[id].kind : null; }

    _useNeed(need) {
      this.need = need;
      this.colUnits = this.places.reduce((s, p) => s + need[p], 0);
      this.el.style.setProperty('--tpl', this.places.map(p => `minmax(0, ${need[p].toFixed(1)}fr)`).join(' '));
    }

    // 판 크기에 맞춰 모형 한 칸(u)의 크기를 정한다: 모든 단계가 한 화면에 들어가게
    fit(snaps, availH) {
      const L = this.layout;
      if (!L) return;
      const big = document.documentElement.classList.contains('big');
      const f = big ? 1.3 : 1;
      const cs = getComputedStyle(this.el);
      const bw = this.el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      // 두 가지 칸 너비 중 모형이 더 크게 보이는 쪽을 고른다
      let best = null;
      for (const need of this.needs) {
        this._useNeed(need);
        let uMax = Math.floor((bw - 4 - L.cols * 12) / this.colUnits);
        L.sections.forEach(sec => {
          if (sec.type === 'cards') uMax = Math.min(uMax, Math.floor((bw - 30) / sec.cardW));
        });
        uMax = Math.max(4, Math.min(big ? 34 : 24, uMax));
        let u = uMax;
        if (snaps && snaps.length && availH) {
          while (u > 5 && this._height(snaps, u, bw, f) > availH) u--;
        }
        if (!best || u > best.u) best = { u, need };
      }
      this._useNeed(best.need);
      const u = best.u;
      this.u = u;
      document.documentElement.style.setProperty('--u', u + 'px');
    }

    _height(snaps, u, bw, f) {
      const GAP = 10, HEAD = 36 * f, ZCAP = 30 * f, COLPAD = 34, CARDTXT = 52 * f, CARDPAD = 18;
      const W = [0, 1, 2, 3].map(p => p < this.layout.cols ? ((bw - 4) * this.need[p] / this.colUnits - 10) / u : 0);
      let worst = 0;
      for (const sn of snaps) {
        let h = 0;
        for (const sec of this.layout.sections) {
          if (sec.type === 'rows') {
            if (sec.header) h += HEAD;
            for (const z of sec.zones) {
              const c = sn[z.id];
              let m = 8;
              for (let p = 0; p < 4; p++) m = Math.max(m, stackH(p, c[p], W[p]));
              h += ZCAP + COLPAD + m * u + GAP;
            }
          } else {
            const w = sec.cardW * u + 30;
            const per = Math.max(1, Math.floor((bw - 40 + GAP) / (w + GAP)));
            let m = 5;
            for (const z of sec.zones) {
              const c = sn[z.id];
              for (let p = 0; p < 4; p++) m = Math.max(m, stackH(p, c[p], sec.cardW));
            }
            // 늘어나는 칸은 담긴 칸 + 빈 칸 하나만 보인다
            const used = z => (sn[z.id] || [0, 0, 0, 0]).some(x => x > 0);
            const shown = sec.zones.filter(z => !z.dyn || used(z)).length + (sec.zones.some(z => z.dyn && !used(z)) ? 1 : 0);
            const rows = Math.ceil(shown / per);
            h += rows * (CARDTXT + CARDPAD + m * u) + rows * GAP;
          }
        }
        worst = Math.max(worst, h);
      }
      return worst;
    }

    // 어림이 빗나갈 수 있으니, 모든 단계(모형 수 기록)를 실제로 그려 재 보고 u를 줄인다(문제 하나에 몇 ms)
    refine(snaps, availH) {
      const models = snaps.map(sn => {
        const m = new NB.Model();
        NB.zonesOf(this.layout).forEach(z => m.addZone(z));
        Object.keys(sn).forEach(id => { if (m.zone(id)) sn[id].forEach((c, p) => m.add(id, p, c)); });
        m.clearHints();
        return m;
      });
      for (let t = 0; t < 12 && this.u > 5; t++) {
        let maxH = 0;
        models.forEach(m => { this.render(m, { animate: false }); maxH = Math.max(maxH, this.el.offsetHeight); });
        if (maxH <= availH + 24) break;
        this.u = Math.max(5, this.u - (maxH > availH * 1.25 ? 2 : 1));
        document.documentElement.style.setProperty('--u', this.u + 'px');
      }
      // 재 보려고 그린 모형은 지운다(진짜 모형과 번호가 겹치지 않게)
      this.els.forEach(el => el.remove());
      this.els.clear();
    }

    setFocus(p) { this.el.dataset.focus = p == null ? '' : String(p); }

    // 모델을 화면에 그린다. 같은 id의 모형은 원래 자리에서 새 자리로 미끄러진다(FLIP).
    render(model, opt) {
      const animate = !(opt && opt.animate === false) && !reduceMotion;
      const old = new Map();
      if (animate) this.els.forEach((el, id) => old.set(id, el.getBoundingClientRect()));
      this.els.forEach(el => { if (el.getAnimations) el.getAnimations().forEach(a => a.cancel()); });
      this.ov.querySelectorAll('.ghost').forEach(g => g.remove());

      const alive = new Set();
      for (const z of model.zones) {
        const ze = this.zoneEls[z.id];
        if (!ze) continue;
        for (let p = 0; p < 4; p++) {
          const st = ze.stacks[p];
          if (!st) continue;
          z.places[p].forEach((b, i) => {
            let el = this.els.get(b.id);
            // 같은 번호라도 자리가 다르면(다른 모형에서 온 번호) 그림을 새로 만든다
            if (el && el.dataset.place !== String(b.place)) { el.remove(); el = null; }
            if (!el) { el = NB.blockEl(b.place, b.id); el.dataset.place = b.place; this.els.set(b.id, el); }
            alive.add(b.id);
            if (st.children[i] !== el) st.insertBefore(el, st.children[i] || null);
          });
          placeStack(st, p, ze.kind === 'row' ? (st.parentElement.clientWidth - 8) / this.u : this.cardW[z.id], z.places[p].length);
        }
      }
      const removed = [];
      this.els.forEach((el, id) => { if (!alive.has(id)) removed.push([id, el]); });
      removed.forEach(([id, el]) => { el.remove(); this.els.delete(id); });
      this.updateMeta(model);

      const H = model.hints;
      const n = model.seq;
      model.clearHints();
      if (!animate) return;
      const stg = Math.min(45, 900 / Math.max(1, n));
      const ease = 'cubic-bezier(.3,.7,.3,1)';

      this.els.forEach((el, id) => {
        if (H.pop[id] != null) {
          el.animate(
            [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }],
            { duration: 280, delay: H.pop[id] * stg + DUR * 0.8, easing: 'ease-out', fill: 'backwards' }
          );
          return;
        }
        const nr = el.getBoundingClientRect();
        let start = null, delay = 0;
        if (H.fromRect[id]) start = H.fromRect[id];
        else if (H.from[id]) {
          const fr = H.from[id];
          const sr = H.srcRect[fr.src] || old.get(fr.src);
          if (sr) start = spread(sr, fr.i, +el.className.match(/b(\d)/)[1] + 1);
          delay = fr.order * stg + fr.i * 14;
        } else if (old.has(id)) start = old.get(id);
        if (H.order[id] != null) delay = H.order[id] * stg;
        if (start) {
          const dx = start.left - nr.left, dy = start.top - nr.top;
          if (Math.abs(dx) + Math.abs(dy) > 0.5) {
            el.animate(
              [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }],
              { duration: DUR, delay, easing: ease, fill: 'backwards' }
            );
          }
        } else {
          el.animate(
            [{ opacity: 0, transform: 'translateY(-14px) scale(.85)' }, { opacity: 1, transform: 'none' }],
            { duration: 320, delay, easing: 'ease-out', fill: 'backwards' }
          );
        }
      });

      removed.forEach(([id, g]) => {
        const r = H.fromRect[id] || old.get(id);
        if (!r) return;
        g.classList.add('ghost');
        g.classList.remove('dragging');
        g.style.left = r.left + 'px';
        g.style.top = r.top + 'px';
        this.ov.appendChild(g);
        const to = H.to[id];
        let tr = null;
        if (to) {
          const tel = this.els.get(to.target);
          if (tel) tr = spread(tel.getBoundingClientRect(), to.i, +tel.className.match(/b(\d)/)[1]);
        }
        let a;
        if (tr) {
          const t = `translate(${tr.left - r.left}px,${tr.top - r.top}px)`;
          a = g.animate(
            [{ transform: 'none', opacity: 1 }, { transform: t, opacity: 1, offset: 0.85 }, { transform: t, opacity: 0 }],
            { duration: DUR, delay: to.order * stg, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' }
          );
        } else {
          a = g.animate(
            [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }],
            { duration: 260, fill: 'both' }
          );
        }
        a.onfinish = () => g.remove();
      });
    }

    updateMeta(model) {
      let emptyShown = false;
      for (const z of model.zones) {
        const ze = this.zoneEls[z.id];
        if (!ze) continue;
        const zv = ze.el.querySelector('.zv');
        if (zv) zv.textContent = model.value(z.id);
        // 늘어나는 칸: 담긴 칸은 모두, 빈 칸은 첫 번째 하나만 보인다. 이름은 담긴 모형을 보고 정한다.
        if (z.dyn) {
          const v = model.value(z.id);
          const show = v > 0 || !emptyShown;
          if (!v && show) emptyShown = true;
          ze.el.hidden = !show;
          ze.el.classList.toggle('empty', !v);
          if (z.labelFn) {
            const html = z.labelFn(model.counts(z.id));
            const zl = ze.el.querySelector('.zl');
            if (zl.innerHTML !== html) zl.innerHTML = html;
          }
        }
        if (ze.kind !== 'row') continue;
        Object.keys(ze.cols).forEach(k => {
          const p = +k, c = z.places[p].length, col = ze.cols[p];
          col.querySelector('.badge').textContent = c ? c : '';
          col.classList.toggle('over', c >= 10 && p < 3);
          col.classList.toggle('can-group', this.interactive && c >= 10 && p + 1 < this.layout.cols);
        });
      }
    }

    // ---- 끌어다 놓기(터치·펜·마우스 같은 방식) ----
    _bind() {
      document.addEventListener('pointerdown', e => this._down(e));
      this.el.addEventListener('click', e => {
        const g = e.target.closest('.gbtn');
        if (g && this.cb.group) this.cb.group(g.dataset.zone, +g.dataset.place);
      });
    }

    _down(e) {
      if (this.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const tray = e.target.closest('.tray-item');
      const blk = tray ? null : e.target.closest('.block');
      if (!tray && !(blk && this.interactive && this.el.contains(blk))) return;
      e.preventDefault();
      const d = (this.drag = {
        tray: tray ? +tray.dataset.place : null,
        id: blk ? blk.dataset.id : null,
        el: blk || tray,
        x0: e.clientX, y0: e.clientY, pid: e.pointerId,
        started: false, ghost: null, ox: 0, oy: 0, hover: null
      });
      if (blk) {
        const r = blk.getBoundingClientRect();
        d.ox = e.clientX - r.left;
        d.oy = e.clientY - r.top;
      }
      const mv = ev => { if (ev.pointerId === d.pid) this._move(ev); };
      const up = ev => {
        if (ev.pointerId !== d.pid) return;
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        this._up(ev, ev.type === 'pointercancel');
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    }

    _move(e) {
      const d = this.drag;
      if (!d) return;
      if (!d.started) {
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
        d.started = true;
        const g = d.tray != null ? NB.blockEl(d.tray) : d.el.cloneNode(true);
        g.classList.add('drag-ghost');
        g.removeAttribute('data-id');
        g.style.left = '0';
        g.style.top = '0';
        this.ov.appendChild(g);
        d.ghost = g;
        if (d.tray != null) {
          const r = g.getBoundingClientRect();
          d.ox = r.width / 2;
          d.oy = r.height / 2;
        }
        if (d.id) d.el.classList.add('dragging');
        document.body.classList.add('is-dragging');
      }
      d.ghost.style.transform = `translate(${e.clientX - d.ox}px,${e.clientY - d.oy}px)`;
      const h = this._hit(e.clientX, e.clientY);
      const hel = h ? h.el : null;
      if (d.hover !== hel) {
        if (d.hover) d.hover.classList.remove('drop-hover');
        if (hel) hel.classList.add('drop-hover');
        d.hover = hel;
      }
    }

    _hit(x, y) {
      const t = document.elementFromPoint(x, y);
      if (!t) return null;
      const zone = t.closest('#board .zone');
      if (zone) {
        const col = t.closest('.col');
        return { zone: zone.dataset.zone, place: col ? +col.dataset.place : null, el: col || zone };
      }
      if (t.closest('.tray')) return { tray: true, el: null };
      return null;
    }

    _up(e, cancel) {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      if (d.hover) d.hover.classList.remove('drop-hover');
      document.body.classList.remove('is-dragging');
      if (!d.started) {
        if (cancel) return;
        if (d.tray != null) { if (this.cb.trayTap) this.cb.trayTap(d.tray); return; }
        const now = performance.now();
        if (this.lastTap && this.lastTap.id === d.id && now - this.lastTap.t < 450) {
          this.lastTap = null;
          if (this.cb.split) this.cb.split(d.id);
        } else {
          this.lastTap = { id: d.id, t: now };
        }
        return;
      }
      const rect = d.ghost.getBoundingClientRect();
      d.ghost.remove();
      if (d.id) d.el.classList.remove('dragging');
      if (this.cb.drop) {
        this.cb.drop({ id: d.id, tray: d.tray, hit: cancel ? null : this._hit(e.clientX, e.clientY), rect, cancel });
      }
    }
  }

  NB.Board = Board;
})();
