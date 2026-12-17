/* 수모형 — 모형 자료(모델)와 모형 그림
   모델은 화면과 따로 움직인다(단계 안내를 미리 돌려 보는 데도 쓴다). */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});

  const PV = [1, 10, 100, 1000];
  NB.PV = PV;
  NB.PLACE = ['일', '십', '백', '천'];
  NB.BLOCK = ['낱개', '십 모형', '백 모형', '천 모형'];
  NB.digit = (n, p) => Math.floor(n / PV[p]) % 10;
  NB.ndigits = n => String(Math.max(0, Math.floor(n))).length;
  NB.zonesOf = layout => layout.sections.reduce((all, s) => all.concat(s.zones), []);

  class Model {
    constructor() {
      this.zones = [];
      this.byId = Object.create(null);
      this.uid = 0;
      this.clearHints();
    }
    // 움직임 힌트: 화면이 "어디서 와서 어디로 가는지" 알 수 있게 남긴다
    clearHints() {
      this.hints = { from: {}, to: {}, order: {}, fromRect: {}, srcRect: {}, pop: {} };
      this.seq = 0;
    }
    addZone(def) {
      const z = Object.assign({}, def, { places: [[], [], [], []] });
      this.zones.push(z);
      this.byId[z.id] = z;
      return z;
    }
    zone(id) { return this.byId[id]; }
    count(id, p) { return this.byId[id].places[p].length; }
    counts(id) { return this.byId[id].places.map(a => a.length); }
    value(id) { return this.byId[id].places.reduce((s, a, p) => s + a.length * PV[p], 0); }
    total() { return this.zones.reduce((s, z) => s + this.value(z.id), 0); }
    nb(p) { return { id: 'k' + (++this.uid), place: p }; }

    add(id, p, n) {
      const z = this.byId[id], out = [];
      for (let i = 0; i < n; i++) {
        const b = this.nb(p);
        z.places[p].push(b);
        this.hints.order[b.id] = this.seq++;
        out.push(b);
      }
      return out;
    }
    placeNumber(id, n) {
      for (let p = 3; p >= 0; p--) this.add(id, p, NB.digit(n, p));
    }
    move(from, p, n, to) {
      if (!n) return;
      const src = this.byId[from].places[p], dst = this.byId[to].places[p];
      const moved = src.splice(src.length - n, n);
      moved.forEach(b => { dst.push(b); this.hints.order[b.id] = this.seq++; });
    }
    // 접시에 하나씩 돌려 담기(카드 나누듯)
    distribute(from, p, each, toIds) {
      const src = this.byId[from].places[p];
      for (let r = 0; r < each; r++) {
        for (const to of toIds) {
          const b = src.pop();
          this.byId[to].places[p].push(b);
          this.hints.order[b.id] = this.seq++;
        }
      }
    }
    // 10개 묶어 윗자리 모형 1개로
    group(id, p, times) {
      const z = this.byId[id];
      for (let t = 0; t < (times || 1); t++) {
        const removed = z.places[p].splice(z.places[p].length - 10, 10);
        const b = this.nb(p + 1);
        z.places[p + 1].push(b);
        const o = this.seq++;
        removed.forEach((r, i) => { this.hints.to[r.id] = { target: b.id, i, order: o }; });
        this.hints.pop[b.id] = o;
      }
    }
    groupOne(id, p) {
      if (p >= 3 || this.count(id, p) < 10) return false;
      this.group(id, p, 1);
      return true;
    }
    // 모형 1개를 풀어 아랫자리 모형 10개로
    ungroup(id, p, times) {
      const z = this.byId[id];
      for (let t = 0; t < (times || 1); t++) this._split(z.places[p].pop(), z);
    }
    _split(b, z) {
      const o = this.seq++;
      for (let i = 0; i < 10; i++) {
        const c = this.nb(b.place - 1);
        z.places[b.place - 1].push(c);
        this.hints.from[c.id] = { src: b.id, i, order: o };
      }
    }
    find(bid) {
      for (const z of this.zones) {
        for (let p = 0; p < 4; p++) {
          const i = z.places[p].findIndex(b => b.id === bid);
          if (i >= 0) return { z, p, i, b: z.places[p][i] };
        }
      }
      return null;
    }
    take(bid) {
      const f = this.find(bid);
      if (f) f.z.places[f.p].splice(f.i, 1);
      return f;
    }
    moveBlock(bid, to) {
      const f = this.take(bid);
      if (!f) return;
      this.byId[to].places[f.p].push(f.b);
    }
    splitBlock(bid, to) {
      const f = this.find(bid);
      if (!f || f.p === 0) return false;
      this.take(bid);
      this._split(f.b, this.byId[to || f.z.id]);
      return true;
    }
    remove(bid) { return !!this.take(bid); }
    snapshot() {
      const s = {};
      this.zones.forEach(z => { s[z.id] = this.counts(z.id); });
      return s;
    }
  }
  NB.Model = Model;

  // ---- 모형 그림 ----
  // 백 모형 한 장의 두께(비스듬히 보이는 깊이, u 단위). 천 모형 = 백 모형 10장이라 깊이 10배.
  // 모든 모형을 같은 비스듬한 그림법으로 그린다: 한 칸 두께가 K만큼 깊어 보인다.
  // 낱개 = 1×1(두께 1칸), 십 = 1×10(두께 1칸), 백 = 10×10(두께 1칸), 천 = 10×10(두께 10칸)
  NB.K = 0.5;
  NB.FRONT = [[1, 1], [1, 10], [10, 10], [10, 10]];   // 앞면 [가로, 세로]
  NB.DEPTH = [NB.K, NB.K, NB.K, 10 * NB.K];
  NB.boxW = p => NB.FRONT[p][0] + NB.DEPTH[p];          // 그림 전체 너비(u)
  NB.boxH = p => NB.FRONT[p][1] + NB.DEPTH[p];          // 그림 전체 높이(u)
  NB.SLAB = NB.boxW(2);
  NB.CUBE = NB.boxW(3);
  const SYM = ['nb-one', 'nb-ten', 'nb-slab', 'nb-cube'];

  NB.blockEl = function (place, id) {
    const el = document.createElement('div');
    el.className = 'block b' + place;
    if (id) el.dataset.id = id;
    el.innerHTML = `<svg viewBox="0 0 ${NB.boxW(place)} ${NB.boxH(place)}" aria-hidden="true" focusable="false"><use href="#${SYM[place]}"></use></svg>`;
    return el;
  };

  // 앞면 w×h 칸 + 윗면·옆면(깊이 d, 층 수 layers)인 입체 그림
  function boxSymbol(id, w, h, d, layers, c) {
    const f = x => Math.round(x * 1000) / 1000;
    const k = d / layers, W = w + d, H = h + d;
    let grid = '';
    for (let i = 1; i < w; i++) {
      grid += `M${i} ${f(d)}V${f(H)}`;                    // 앞면 세로
      grid += `M${i} ${f(d)}L${f(i + d)} 0`;              // 윗면 깊이 방향
    }
    for (let i = 1; i < h; i++) {
      grid += `M0 ${f(d + i)}H${w}`;                      // 앞면 가로
      grid += `M${w} ${f(d + i)}L${f(W)} ${i}`;           // 옆면 깊이 방향
    }
    let layer = '';
    for (let j = 1; j < layers; j++) {
      layer += `M${f(j * k)} ${f(d - j * k)}H${f(w + j * k)}`;      // 윗면 층 줄
      layer += `M${f(w + j * k)} ${f(d - j * k)}V${f(H - j * k)}`; // 옆면 층 줄
    }
    return `<symbol id="${id}" viewBox="0 0 ${f(W)} ${f(H)}">` +
      `<polygon points="0,${f(d)} ${f(d)},0 ${f(W)},0 ${w},${f(d)}" fill="${c.top}"/>` +
      `<polygon points="${w},${f(d)} ${f(W)},0 ${f(W)},${h} ${w},${f(H)}" fill="${c.side}"/>` +
      `<rect x="0" y="${f(d)}" width="${w}" height="${h}" fill="${c.front}"/>` +
      (grid ? `<path d="${grid}" stroke="rgba(0,0,0,.28)" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"/>` : '') +
      (layer ? `<path d="${layer}" stroke="rgba(0,0,0,.45)" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"/>` : '') +
      `<path d="M0 ${f(d)}L${f(d)} 0H${f(W)}V${h}L${w} ${f(H)}H0Z M0 ${f(d)}H${w}L${f(W)} 0 M${w} ${f(d)}V${f(H)}" stroke="${c.edge}" stroke-width="1.2" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/>` +
      '</symbol>';
  }

  // 네 가지 모형 그림을 한 번만 만들어 두고 <use>로 쓴다
  NB.injectSprite = function () {
    if (document.getElementById('nb-cube')) return;
    const K = NB.K;
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      boxSymbol('nb-one', 1, 1, K, 1, { top: '#ffd166', side: '#c47a00', front: '#f59f00', edge: '#7a4a00' }) +
      boxSymbol('nb-ten', 1, 10, K, 1, { top: '#86d996', side: '#23863a', front: '#37b24d', edge: '#14572a' }) +
      boxSymbol('nb-slab', 10, 10, K, 1, { top: '#7db8f0', side: '#1559a3', front: '#1c7ed6', edge: '#0d3f7a' }) +
      boxSymbol('nb-cube', 10, 10, 10 * K, 10, { top: '#a08cf5', side: '#5134c2', front: '#7048e8', edge: '#35208f' }) +
      '</defs></svg>';
    document.body.insertAdjacentHTML('afterbegin', svg);
  };
})();
