/*
 * KahveFincani — telefonun ana ekranında fiziksel olarak gerçekçi bir fincan kahve.
 * 2B FLIP (PIC/FLIP karışık parçacık-ızgara) sıvı simülasyonu, gerçek ölçek (cm, g = 981 cm/s²).
 * Telefon eğilince kahve önce fincandan tabağa, sonra ekrana dökülür; sallayınca çalkalanır.
 *
 * Kullanım:
 *   const k = new KahveFincani(document.getElementById('kahve'), { cupX: 0.5, baseY: 0.68 });
 *   // iOS: sensör izni bir dokunuşla istenmeli →  dugme.onclick = () => k.requestSensors();
 *   k.refill(); k.clean(); k.destroy();
 */
class KahveFincani {
  constructor(el, opts) {
    this.el = el;
    this.o = Object.assign({
      cupX: 0.5,            // fincan merkezi (kap genişliğine oran)
      baseY: 0.66,          // tabağın alt kenarı (kap yüksekliğine oran, üstten)
      cupWidth: 0,          // fincanın dış genişliği (px); 0 = otomatik
      fill: 0.9,            // doluluk (iç derinliğe oran) — kafede servis edilen fincan gibi
      res: 34,              // fincan içi genişliğindeki hücre sayısı (kalite)
      sensors: true,        // telefonun ivmeölçerini kullan
      wipe: true,           // ekrana dökülen kahve parmakla silinebilir
      tapRefill: true,      // fincana dokununca tazele
      autoRefill: true,     // fincan boşalıp telefon dik ve sakin kalınca kendiliğinden tazele
      flipRatio: 0.93,
      pressureIters: 18,
      maxParticles: 7000,
      maxDpr: 2,
      sensorSign: 0,        // 0 = otomatik (iOS −1, diğerleri +1); gerekirse elle +1 / −1
      manualLoop: false,    // true: kare döngüsünü dışarıdan tick(dt) ile sür
      onState: null         // (durum) => {}   durum: { mode: 'sensor'|'manual', level, spilled }
    }, opts || {});
    this.alive = true;
    this.mode = 'manual';
    this.fx = 0; this.fy = -981;          // akışkanın hissettiği özgül kuvvet (cm/s², y yukarı)
    this.tfx = 0; this.tfy = -981;        // hedef kuvvet
    this.sign = 0;
    this.acc = 0;
    this.frameN = 0;
    this.pour = null;
    this.calmT = 0;
    this.wipes = [];

    const c = this.canvas = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', display: 'block' });
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(c);
    const ca = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };
    this.gl = c.getContext('webgl2', ca) || c.getContext('webgl', ca);
    if (!this.gl) { this.alive = false; console.warn('KahveFincani: WebGL yok'); return; }

    this._frame = this._frame.bind(this);
    this._onMotion = this._onMotion.bind(this);
    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    this._onVis = () => { this.last = performance.now(); };

    this._onLost = e => { e.preventDefault(); this.glLost = true; };
    this._onRestored = () => {
      // mobilde arka plana alınınca GL bağlamı kaybolabilir: kaynakları yeniden kur, sıvı aynen kalır
      if (!this.alive) return;
      try {
        for (const k of ['tDen', 'tStain', 'tBack', 'tFront', 'fDen', 'fStain']) this[k] = null;
        this._initGL(); this._sizeGL(); this._drawGlass();
        this.glLost = false; this._wake = true;
      } catch (e) { console.warn('KahveFincani: GL geri yüklenemedi', e); }
    };
    try {
      this._initGL();
      this._build();
      this._fillCup(this.o.fill);
    } catch (e) {
      // ör. gölgelendirici derlenemedi: sayfayı bozma, katmanı sessizce kapat
      this.alive = false; c.remove(); console.warn('KahveFincani başlatılamadı', e); return;
    }
    c.addEventListener('webglcontextlost', this._onLost);
    c.addEventListener('webglcontextrestored', this._onRestored);
    this.ro = new ResizeObserver(() => { clearTimeout(this._rz); this._rz = setTimeout(() => this._resize(), 150); });
    this.ro.observe(el);
    if (this.o.sensors) this._listenSensors();
    addEventListener('pointerdown', this._onDown, { passive: true });
    addEventListener('pointermove', this._onMove, { passive: true });
    addEventListener('pointerup', this._onUp, { passive: true });
    addEventListener('pointercancel', this._onUp, { passive: true });
    document.addEventListener('visibilitychange', this._onVis);
    this.last = performance.now();
    if (!this.o.manualLoop) requestAnimationFrame(this._frame);
  }

  /* ================= genel API ================= */
  setForce(fx, fy) { if (this.mode !== 'sensor') { this.tfx = fx; this.tfy = fy; } }          // manuel mod: cm/s², ekran ekseninde (y yukarı)
  refill() {
    this._wake = true;
    if (!this.alive) return;
    const left = Math.max(0, this.target - this._cupCount());
    // parçacık bütçesi dolmasın: yer gerekiyorsa ekrandaki en eski kahve "kurur" (izi kalır)
    let over = this.np + left + 40 - this.o.maxParticles;
    if (over > 0) {
      let j = 0;
      for (let i = 0; i < this.np; i++) { if (over > 0 && this.gls[i]) { over--; continue; } this._copyP(i, j++); }
      this.np = j;
    }
    this.pour = { left };
  }
  clean() {
    this._wake = true;
    if (!this.alive) return;
    let j = 0;
    for (let i = 0; i < this.np; i++) if (this._inSystem(i)) this._copyP(i, j++);
    this.np = j;
    this._clearStain = true;
  }
  async requestSensors() {
    if (!this.alive) return false;
    try {
      const DM = window.DeviceMotionEvent;
      if (DM && typeof DM.requestPermission === 'function') {
        const r = await DM.requestPermission();
        if (r !== 'granted') return false;
      }
      if (!this.alive) return false;              // izin penceresi açıkken bileşen kaldırılmış olabilir
      this._listenSensors();
      return true;
    } catch (e) { return false; }
  }
  needsPermission() { const DM = window.DeviceMotionEvent; return !!(DM && typeof DM.requestPermission === 'function'); }
  destroy() {
    if (this._dead) return;
    this._dead = true;
    this.alive = false;
    clearTimeout(this._rz);
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    removeEventListener('devicemotion', this._onMotion);
    removeEventListener('pointerdown', this._onDown);
    removeEventListener('pointermove', this._onMove);
    removeEventListener('pointerup', this._onUp);
    removeEventListener('pointercancel', this._onUp);
    document.removeEventListener('visibilitychange', this._onVis);
    if (this.ro) this.ro.disconnect();
    const ext = this.gl && this.gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    this.canvas.remove();
  }

  /* ================= sensör ================= */
  _listenSensors() {
    if (this._listening) return;
    this._listening = true;
    addEventListener('devicemotion', this._onMotion);
  }
  _onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!this.alive || !a || a.x == null || a.y == null) return;
    const ax = a.x, ay = a.y, az = a.z || 0;
    if (!this.sign) {
      // Spesifikasyona göre dik telefon y = +9.8 okur (Android); iOS/WebKit işareti ters verir.
      // İlk okumadan tahmin etmek, telefon baş aşağı / yüzü yere dönükken yanlış kilitleniyordu → platforma göre seç.
      const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      this.sign = this.o.sensorSign || (ios ? -1 : 1);
    }
    // akışkanın hissettiği özgül kuvvet = −(ivme − yerçekimi) → cihaz ekseninde
    let fx = -this.sign * ax * 100, fy = -this.sign * ay * 100;
    const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
    if (ang) { const c = Math.cos(ang), s = Math.sin(ang); const x = fx * c - fy * s; fy = fx * s + fy * c; fx = x; }
    this.tfx = fx; this.tfy = fy; this.tfz = -this.sign * az * 100;
    if (this.mode !== 'sensor') { this.mode = 'sensor'; this._emit(); }
  }

  /* ================= dokunma: sil / tazele ================= */
  _local(e) {
    const r = this.canvas.getBoundingClientRect(), k = r.width / this.wpx || 1;   // ölçeklenmiş kaplarda da doğru
    return { x: this.h + (e.clientX - r.left) / k / this.ppc, y: this.h + (r.bottom - e.clientY) / k / this.ppc, r };
  }
  _onDown(e) {
    if (!this.alive || !this.geo) return;
    const p = this._local(e);
    this._down = { x: p.x, y: p.y, t: performance.now(), moved: 0, id: e.pointerId };
    if (this.o.wipe) this.wipes.push(p);
  }
  _onMove(e) {
    if (!this._down || e.pointerId !== this._down.id) return;
    const p = this._local(e);
    this._down.moved = Math.max(this._down.moved, Math.hypot(p.x - this._down.x, p.y - this._down.y));
    if (this.o.wipe) this.wipes.push(p);
  }
  _onUp(e) {
    const d = this._down; this._down = null;
    if (!d || !this.o.tapRefill || e.type !== 'pointerup') return;
    const G = this.geo;
    if (performance.now() - d.t < 350 && d.moved < 0.6 &&
        Math.abs(d.x - G.cx) < G.wTop + 0.6 && d.y > G.ys - 0.2 && d.y < G.rimY + 1) this.refill();
  }

  /* ================= kurulum ================= */
  _resize() {
    if (!this.alive) return;
    if (Math.abs(this.el.clientWidth - this.wpx) < 1 && Math.abs(this.el.clientHeight - this.hpx) < 1) return;
    this._wake = true;
    // ızgara aralığı (cm) sabit olduğundan sıvı aynen korunur: parçacıklar fincanla birlikte kaydırılır
    // (mobil tarayıcıda adres çubuğu gizlenince / ekran dönünce kahve sıfırlanmasın)
    const G0 = this.geo, np = this.np, pos = this.pos, vel = this.vel, gls = this.gls, rd = this.restDen;
    this._build();
    const dx = this.geo.cx - G0.cx, dy = this.geo.yb - G0.yb;
    for (let i = 0; i < np; i++) { pos[2 * i] += dx; pos[2 * i + 1] += dy; }
    this.pos.set(pos); this.vel.set(vel); this.gls.set(gls);
    this.np = np; this.restDen = rd;
    for (let i = 0; i < np; i++) this._collide(i);
    this._clearStain = true;
  }

  _build() {
    const o = this.o;
    const wpx = Math.max(60, this.el.clientWidth), hpx = Math.max(60, this.el.clientHeight);
    this.wpx = wpx; this.hpx = hpx;
    const cupW = o.cupWidth || Math.min(wpx * 0.46, hpx * 0.3, 280);
    const D = 7.0;                                   // iç çap ≈ 7 cm (gerçek fincan)
    const ppc = this.ppc = cupW * 0.86 / D;          // px / cm
    const h = this.h = D / o.res;
    const Wc = wpx / ppc, Hc = hpx / ppc;
    const nx = this.nx = Math.ceil(Wc / h) + 2, ny = this.ny = Math.ceil(Hc / h) + 2;
    const n = this.nCells = nx * ny;
    this.inv = 1 / h;
    for (const k of ['u', 'v', 'du', 'dv', 'pu', 'pv', 'pr', 's', 'den']) this[k] = new Float32Array(n);
    this.type = new Uint8Array(n);
    const P = o.maxParticles;
    this.pos = new Float32Array(2 * P); this.vel = new Float32Array(2 * P); this.gls = new Uint8Array(P);
    this.np = 0;
    this.r = 0.3 * h;
    this.pInv = 1 / (2.2 * this.r);
    this.pnx = Math.floor(nx * h * this.pInv) + 1; this.pny = Math.floor(ny * h * this.pInv) + 1;
    this.cnt = new Int32Array(this.pnx * this.pny); this.first = new Int32Array(this.pnx * this.pny + 1); this.ids = new Int32Array(P);
    this.driftK = 0.2; this.driftTol = 1.05;
    this.restDen = 0;
    this.flist = null; this.prevPos = null;
    this.drawBuf = new Float32Array(3 * P);

    // ---- geometri (ızgara koordinatı, cm; görünür alan (h,h)'den başlar) ----
    const cx = h + Wc * o.cupX, yb = h + Hc * (1 - o.baseY);
    const prims = [];
    const cap = (x1, y1, x2, y2, rr) => prims.push([0, x1, y1, x2, y2, rr]);
    const box = (x, y, hx, hy, rr) => prims.push([1, x, y, hx, hy, rr]);
    // tabak: ayak + profil
    box(cx, yb + 0.18, 3.0, 0.18, 0.12);
    const prof = [[-7.6, 1.62], [-7.3, 1.3], [-6.6, 0.98], [-5.4, 0.7], [-3.6, 0.52], [3.6, 0.52], [5.4, 0.7], [6.6, 0.98], [7.3, 1.3], [7.6, 1.62]];
    for (let k = 0; k < prof.length - 1; k++) cap(cx + prof[k][0], yb + prof[k][1], cx + prof[k + 1][0], yb + prof[k + 1][1], 0.16);
    const ys = yb + 0.68;                            // tabağın üst yüzü (fincanın oturduğu yer)
    // fincan: kalın cam taban + duvarlar + kulp
    box(cx, ys + 0.42, 3.25, 0.42, 0.3);
    const yIn = ys + 0.84, rimY = ys + 7.1, wy0 = ys + 0.45;
    cap(cx - 3.17, wy0, cx - 3.66, rimY, 0.15);
    cap(cx + 3.17, wy0, cx + 3.66, rimY, 0.15);
    const hb = [[3.5, 5.6], [6.0, 6.1], [6.0, 2.2], [3.3, 2.7]], hp = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14, u = 1 - t;
      hp.push([cx + u * u * u * hb[0][0] + 3 * u * u * t * hb[1][0] + 3 * u * t * t * hb[2][0] + t * t * t * hb[3][0],
               ys + u * u * u * hb[0][1] + 3 * u * u * t * hb[1][1] + 3 * u * t * t * hb[2][1] + t * t * t * hb[3][1]]);
    }
    for (let k = 0; k < hp.length - 1; k++) cap(hp[k][0], hp[k][1], hp[k + 1][0], hp[k + 1][1], 0.24);
    this.geo = { cx, yb, ys, yIn, rimY, wy0, prof, hp, prims,
      wBot: 3.17 - 0.15, wTop: 3.66 - 0.15,
      bx0: cx - 8.2, bx1: cx + 8.2, by0: yb - 0.4, by1: rimY + 0.6 };

    // ---- işaretli mesafe alanı (SDF), h/2 aralıklı düğümlerde ----
    const hs = this.hs = h / 2, sInv = this.sInv = 1 / hs;
    const snx = this.snx = 2 * nx + 1, sny = this.sny = 2 * ny + 1;
    const sdf = this.sdf = new Float32Array(snx * sny).fill(10);
    const G = this.geo;
    const a0 = Math.max(0, Math.floor((G.bx0 - 0.5) * sInv)), a1 = Math.min(snx - 1, Math.ceil((G.bx1 + 0.5) * sInv));
    const b0 = Math.max(0, Math.floor((G.by0 - 0.5) * sInv)), b1 = Math.min(sny - 1, Math.ceil((G.by1 + 0.5) * sInv));
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const x = a * hs, y = b * hs;
      let d = 10;
      for (let k = 0; k < prims.length; k++) {
        const q = prims[k];
        let dd;
        if (q[0] === 0) {
          const ex = q[3] - q[1], ey = q[4] - q[2], px = x - q[1], py = y - q[2];
          const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
          dd = Math.hypot(px - ex * t, py - ey * t) - q[5];
        } else {
          const qx = Math.abs(x - q[1]) - (q[3] - q[5]), qy = Math.abs(y - q[2]) - (q[4] - q[5]);
          dd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - q[5];
        }
        if (dd < d) d = dd;
      }
      sdf[a * sny + b] = d;
    }
    // katı hücreler: kenarlar ve SDF < 0
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const edge = i === 0 || j === 0 || i === nx - 1 || j === ny - 1;
      this.s[i * ny + j] = edge || this._sdf((i + 0.5) * h, (j + 0.5) * h) < 0 ? 0 : 1;
    }
    this.yGlass = yb - 0.25;                          // tabağın altına inen kahve artık ekran camında
    this._sizeGL();
    this._drawGlass();
    this._emit();
  }

  _sdf(x, y) {
    const fx = x * this.sInv, fy = y * this.sInv;
    const a = Math.floor(fx), b = Math.floor(fy);
    if (a < 0 || b < 0 || a >= this.snx - 1 || b >= this.sny - 1) return 10;
    const tx = fx - a, ty = fy - b, ny = this.sny, i = a * ny + b, s = this.sdf;
    return (s[i] * (1 - tx) + s[i + ny] * tx) * (1 - ty) + (s[i + 1] * (1 - tx) + s[i + ny + 1] * tx) * ty;
  }

  _cupInner(x, y) {
    const G = this.geo;
    if (y < G.yIn || y > G.rimY) return false;
    const w = G.wBot + (G.wTop - G.wBot) * (y - G.wy0) / (G.rimY - G.wy0);
    return Math.abs(x - G.cx) < w;
  }
  _fillCup(frac) {
    const G = this.geo, r = this.r, dx = 2 * r, dy = Math.sqrt(3) / 2 * dx;
    const top = G.yIn + (G.rimY - G.yIn) * frac;
    let k = 0;
    this.np = 0;
    for (let y = G.yIn + r * 1.1; y < top; y += dy, k++) {
      for (let x = G.cx - G.wTop + (k % 2 ? r : 0); x < G.cx + G.wTop; x += dx) {
        if (!this._cupInner(x, y) || this._sdf(x, y) < r * 1.05 || this.np >= this.o.maxParticles) continue;
        this.pos[2 * this.np] = x; this.pos[2 * this.np + 1] = y;
        this.vel[2 * this.np] = 0; this.vel[2 * this.np + 1] = 0; this.gls[this.np] = 0;
        this.np++;
      }
    }
    if (!this.target || frac >= this.o.fill * 0.99) this.target = this.np;
    this.restDen = 0;
    this._clearStain = true;
  }
  _cupCount() {
    let c = 0;
    for (let i = 0; i < this.np; i++) if (this._cupInner(this.pos[2 * i], this.pos[2 * i + 1])) c++;
    return c;
  }
  _inSystem(i) { return !this.gls[i]; }
  _copyP(i, j) {
    if (i === j) return;
    this.pos[2 * j] = this.pos[2 * i]; this.pos[2 * j + 1] = this.pos[2 * i + 1];
    this.vel[2 * j] = this.vel[2 * i]; this.vel[2 * j + 1] = this.vel[2 * i + 1];
    this.gls[j] = this.gls[i];
  }
  _emit() {
    if (typeof this.o.onState === 'function') {
      try { this.o.onState({ mode: this.mode, level: this.target ? this._cupCount() / this.target : 0, spilled: this._spilled || 0 }); } catch (e) {}
    }
  }

  /* ================= FLIP adımı ================= */
  _step(dt) {
    // Sıra: P2G → ızgarada yerçekimi → basınç izdüşümü → G2P → izdüşümlü hızla taşıma.
    // (Önce taşıyıp sonra izdüşürmek, gerçek ölçekte her adımda g·dt² ≈ 0.07 cm çökme bırakıyordu.)
    this._emitPour(dt);
    this._pushApart(this.paIters || 1);
    this._p2g();
    this.pu.set(this.u); this.pv.set(this.v);          // FLIP farkının tabanı (yerçekimi + basınç)
    this._gravity(dt);
    this._density();
    this._pressure(dt);
    this._g2p();
    this._advect(dt);
    this._post(dt);
  }

  _gravity(dt) {
    const n = this.ny, nx = this.nx, ny = this.ny, u = this.u, v = this.v, s = this.s;
    const ax = this.fx * dt, ay = this.fy * dt;
    for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) {
      const c = i * n + j;
      if (s[c] === 0) continue;
      if (s[c - n] !== 0) u[c] += ax;
      if (s[c - 1] !== 0) v[c] += ay;
    }
  }

  _emitPour(dt) {
    const p = this.pour;
    if (!p) return;
    const G = this.geo, r = this.r;
    const up = Math.hypot(this.fx, this.fy);
    if (up < 400 || this.fy > -0.85 * up) return;     // yalnızca telefon aşağı yukarı dikken dök
    if (p.left <= 0 || this.np > this.o.maxParticles - 20) { this.pour = null; return; }
    const y0 = Math.min(G.rimY + 5.5, (this.ny - 1.5) * this.h);
    const v0 = 45, sp = 1.25 * r;                     // sık yayılan ince, kesintisiz akıntı
    p.dist = (p.dist || 0) + v0 * dt;
    while (p.dist > sp && p.left > 0) {
      p.dist -= sp;
      for (let k = 0; k < 2 && p.left > 0; k++) {
        const i = this.np++;
        this.pos[2 * i] = G.cx - 0.6 + (k - 0.5) * 1.6 * r + (Math.random() - 0.5) * 0.02;
        this.pos[2 * i + 1] = y0 - p.dist;
        this.vel[2 * i] = 0; this.vel[2 * i + 1] = -v0; this.gls[i] = 0;
        p.left--;
      }
    }
  }

  _advect(dt) {
    const pos = this.pos, vel = this.vel, np = this.np, gx = 0, gy = 0;
    // İnce cam duvarı (0.3 cm) delip geçmemek için konum alt-adımları: parçacık başına, her biri ≤ 0.1 cm.
    // (Tek bir hızlı damla bütün parçacıklara 8 alt-adım yaptırmasın.) Sert sallamada hız üst sınırı:
    // 16 alt-adımda adım başına en çok 0.15 cm → duvarın orta çizgisi aşılamaz.
    const MAXSUB = 16, vmax = MAXSUB * 0.15 / dt, vmax2 = vmax * vmax;
    for (let i = 0; i < np; i++) {
      let vx = vel[2 * i] + gx * dt, vy = vel[2 * i + 1] + gy * dt;
      let v2 = vx * vx + vy * vy;
      if (v2 > vmax2) { const k = vmax / Math.sqrt(v2); vx *= k; vy *= k; v2 = vmax2; }
      vel[2 * i] = vx; vel[2 * i + 1] = vy;
      const sub = v2 * dt * dt > 0.01 ? Math.min(MAXSUB, Math.ceil(Math.sqrt(v2) * dt * 10)) : 1;
      const sdt = dt / sub;
      for (let s = 0; s < sub; s++) {
        pos[2 * i] += vel[2 * i] * sdt; pos[2 * i + 1] += vel[2 * i + 1] * sdt;
        this._collide(i);
      }
    }
  }

  _collide(i) {
    const pos = this.pos, vel = this.vel, r = this.r, G = this.geo, h = this.h;
    let x = pos[2 * i], y = pos[2 * i + 1];
    if (x > G.bx0 && x < G.bx1 && y > G.by0 && y < G.by1) {
      const d = this._sdf(x, y);
      if (d < r) {
        const e = this.hs * 0.5;
        let gx = this._sdf(x + e, y) - this._sdf(x - e, y), gy = this._sdf(x, y + e) - this._sdf(x, y - e);
        const l = Math.hypot(gx, gy) || 1e-9; gx /= l; gy /= l;
        x += gx * (r - d); y += gy * (r - d);
        const vn = vel[2 * i] * gx + vel[2 * i + 1] * gy;
        if (vn < 0) { vel[2 * i] -= vn * gx; vel[2 * i + 1] -= vn * gy; }
      }
    }
    const minX = h + r, maxX = (this.nx - 1) * h - r, minY = h + r, maxY = (this.ny - 1) * h - r;
    if (x < minX) { x = minX; vel[2 * i] = 0; }
    if (x > maxX) { x = maxX; vel[2 * i] = 0; }
    if (y < minY) { y = minY; vel[2 * i + 1] = 0; }
    if (y > maxY) { y = maxY; vel[2 * i + 1] = 0; }
    pos[2 * i] = x; pos[2 * i + 1] = y;
  }

  _pushApart(iters) {
    const pos = this.pos, np = this.np, inv = this.pInv, pnx = this.pnx, pny = this.pny;
    const cnt = this.cnt, first = this.first, ids = this.ids;
    const prev = this.prevPos || (this.prevPos = new Float32Array(pos.length));
    prev.set(pos.subarray(0, 2 * np));
    cnt.fill(0);
    for (let i = 0; i < np; i++) {
      const xi = Math.min(pnx - 1, Math.max(0, Math.floor(pos[2 * i] * inv)));
      const yi = Math.min(pny - 1, Math.max(0, Math.floor(pos[2 * i + 1] * inv)));
      cnt[xi * pny + yi]++;
    }
    let f = 0;
    for (let i = 0; i < pnx * pny; i++) { f += cnt[i]; first[i] = f; }
    first[pnx * pny] = f;
    for (let i = 0; i < np; i++) {
      const xi = Math.min(pnx - 1, Math.max(0, Math.floor(pos[2 * i] * inv)));
      const yi = Math.min(pny - 1, Math.max(0, Math.floor(pos[2 * i + 1] * inv)));
      const c = xi * pny + yi;
      first[c]--; ids[first[c]] = i;
    }
    const md = 2 * this.r, md2 = md * md;
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < np; i++) {
        const px = pos[2 * i], py = pos[2 * i + 1];
        const pxi = Math.floor(px * inv), pyi = Math.floor(py * inv);
        const x0 = Math.max(pxi - 1, 0), y0 = Math.max(pyi - 1, 0), x1 = Math.min(pxi + 1, pnx - 1), y1 = Math.min(pyi + 1, pny - 1);
        for (let xi = x0; xi <= x1; xi++) for (let yi = y0; yi <= y1; yi++) {
          const c = xi * pny + yi;
          for (let j = first[c], e = first[c + 1]; j < e; j++) {
            const id = ids[j];
            if (id === i) continue;
            let dx = pos[2 * id] - pos[2 * i], dy = pos[2 * id + 1] - pos[2 * i + 1];
            const d2 = dx * dx + dy * dy;
            if (d2 > md2 || d2 === 0) continue;
            const d = Math.sqrt(d2), s = 0.5 * (md - d) / d;
            dx *= s; dy *= s;
            pos[2 * i] -= dx; pos[2 * i + 1] -= dy; pos[2 * id] += dx; pos[2 * id + 1] += dy;
          }
        }
      }
    }
    // itme ince cam duvarı aşacak kadar büyük olmasın (duvar 0.3 cm)
    const lim = this.r, lim2 = lim * lim;
    for (let i = 0; i < np; i++) {
      const dx = pos[2 * i] - prev[2 * i], dy = pos[2 * i + 1] - prev[2 * i + 1], d2 = dx * dx + dy * dy;
      if (d2 > lim2) { const k = lim / Math.sqrt(d2); pos[2 * i] = prev[2 * i] + dx * k; pos[2 * i + 1] = prev[2 * i + 1] + dy * k; }
      this._collide(i);
    }
  }

  _p2g() { this._transfer(true); }
  _g2p() { this._transfer(false); }

  _transfer(toGrid) {
    const n = this.ny, h = this.h, h1 = this.inv, h2 = 0.5 * h, nx = this.nx, ny = this.ny;
    const pos = this.pos, vel = this.vel, np = this.np, type = this.type, s = this.s;
    const SOLID = 2, AIR = 1, FLUID = 0;
    if (toGrid) {
      this.pu.set(this.u); this.pv.set(this.v);
      this.du.fill(0); this.dv.fill(0); this.u.fill(0); this.v.fill(0);
      for (let i = 0; i < this.nCells; i++) type[i] = s[i] === 0 ? SOLID : AIR;
      for (let i = 0; i < np; i++) {
        const xi = Math.min(nx - 1, Math.max(0, Math.floor(pos[2 * i] * h1)));
        const yi = Math.min(ny - 1, Math.max(0, Math.floor(pos[2 * i + 1] * h1)));
        const c = xi * n + yi;
        if (type[c] === AIR) type[c] = FLUID;
      }
    }
    const flip = this.o.flipRatio;
    for (let comp = 0; comp < 2; comp++) {
      const dx = comp === 0 ? 0 : h2, dy = comp === 0 ? h2 : 0;
      const f = comp === 0 ? this.u : this.v, pf = comp === 0 ? this.pu : this.pv, d = comp === 0 ? this.du : this.dv;
      for (let i = 0; i < np; i++) {
        let x = Math.min(Math.max(pos[2 * i], h), (nx - 1) * h);
        let y = Math.min(Math.max(pos[2 * i + 1], h), (ny - 1) * h);
        const x0 = Math.min(Math.floor((x - dx) * h1), nx - 2), tx = ((x - dx) - x0 * h) * h1, x1 = Math.min(x0 + 1, nx - 2);
        const y0 = Math.min(Math.floor((y - dy) * h1), ny - 2), ty = ((y - dy) - y0 * h) * h1, y1 = Math.min(y0 + 1, ny - 2);
        const sx = 1 - tx, sy = 1 - ty;
        const d0 = sx * sy, d1 = tx * sy, d2 = tx * ty, d3 = sx * ty;
        const n0 = x0 * n + y0, n1 = x1 * n + y0, n2 = x1 * n + y1, n3 = x0 * n + y1;
        if (toGrid) {
          const pv = vel[2 * i + comp];
          f[n0] += pv * d0; d[n0] += d0; f[n1] += pv * d1; d[n1] += d1;
          f[n2] += pv * d2; d[n2] += d2; f[n3] += pv * d3; d[n3] += d3;
        } else {
          const off = comp === 0 ? n : 1;
          const v0 = type[n0] !== AIR || type[n0 - off] !== AIR ? 1 : 0;
          const v1 = type[n1] !== AIR || type[n1 - off] !== AIR ? 1 : 0;
          const v2 = type[n2] !== AIR || type[n2 - off] !== AIR ? 1 : 0;
          const v3 = type[n3] !== AIR || type[n3 - off] !== AIR ? 1 : 0;
          const ds = v0 * d0 + v1 * d1 + v2 * d2 + v3 * d3;
          if (ds > 0) {
            const pic = (v0 * d0 * f[n0] + v1 * d1 * f[n1] + v2 * d2 * f[n2] + v3 * d3 * f[n3]) / ds;
            const corr = (v0 * d0 * (f[n0] - pf[n0]) + v1 * d1 * (f[n1] - pf[n1]) + v2 * d2 * (f[n2] - pf[n2]) + v3 * d3 * (f[n3] - pf[n3])) / ds;
            vel[2 * i + comp] = (1 - flip) * pic + flip * (vel[2 * i + comp] + corr);
          }
        }
      }
      if (toGrid) {
        for (let i = 0; i < f.length; i++) if (d[i] > 0) f[i] /= d[i];
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const c = i * n + j, solid = type[c] === SOLID;
          if (solid || (i > 0 && type[c - n] === SOLID)) this.u[c] = this.pu[c];
          if (solid || (j > 0 && type[c - 1] === SOLID)) this.v[c] = this.pv[c];
        }
      }
    }
  }

  _density() {
    const n = this.ny, h = this.h, h1 = this.inv, h2 = 0.5 * h, nx = this.nx, ny = this.ny;
    const d = this.den, pos = this.pos;
    d.fill(0);
    for (let i = 0; i < this.np; i++) {
      const x = Math.min(Math.max(pos[2 * i], h), (nx - 1) * h), y = Math.min(Math.max(pos[2 * i + 1], h), (ny - 1) * h);
      const x0 = Math.floor((x - h2) * h1), tx = ((x - h2) - x0 * h) * h1, x1 = Math.min(x0 + 1, nx - 2);
      const y0 = Math.floor((y - h2) * h1), ty = ((y - h2) - y0 * h) * h1, y1 = Math.min(y0 + 1, ny - 2);
      const sx = 1 - tx, sy = 1 - ty;
      d[x0 * n + y0] += sx * sy; d[x1 * n + y0] += tx * sy; d[x1 * n + y1] += tx * ty; d[x0 * n + y1] += sx * ty;
    }
    if (this.restDen === 0) {
      let sum = 0, c = 0;
      for (let i = 0; i < this.nCells; i++) if (this.type[i] === 0) { sum += d[i]; c++; }
      if (c > 0) this.restDen = sum / c;
    }
  }

  _pressure(dt) {
    // Basınç potansiyeli φ (hız birimi) için Gauss–Seidel/SOR; önceki adımın φ'si ile ısıtılmış başlangıç.
    // Durgun kahvede hidrostatik basınç her adımda aynıdır → çözüm birkaç yinelemede oturur, sıvı çökmez ve kıpırdamaz.
    const n = this.ny, nx = this.nx, ny = this.ny, u = this.u, v = this.v, s = this.s, type = this.type, den = this.den, rd = this.restDen;
    const N = this.nCells;
    if (!this.phi || this.phi.length !== N) { this.phi = new Float32Array(N); this.div0 = new Float32Array(N); }
    const phi = this.phi, d0 = this.div0;
    const list = this.flist || (this.flist = new Int32Array(N));
    let nf = 0;
    for (let c = 0; c < N; c++) if (type[c] !== 0) phi[c] = 0;
    for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
      const c = i * n + j;
      if (type[c] !== 0) continue;
      list[nf++] = c;
      let div = u[c + n] - u[c] + v[c + 1] - v[c];
      if (rd > 0 && this.driftK > 0) { const comp = den[c] - rd * this.driftTol; if (comp > 0) div -= comp * this.driftK; }
      d0[c] = div;
    }
    const iters = this.o.pressureIters, om = 1.7;
    for (let it = 0; it < iters; it++) {
      for (let q = 0; q < nf; q++) {
        const c = list[q];
        const sl = s[c - n], sr = s[c + n], sb = s[c - 1], st = s[c + 1], ss = sl + sr + sb + st;
        if (ss === 0) continue;
        const g = (sl * phi[c - n] + sr * phi[c + n] + sb * phi[c - 1] + st * phi[c + 1] - d0[c]) / ss;
        phi[c] += om * (g - phi[c]);
      }
    }
    for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) {
      const c = i * n + j;
      if (s[c] === 0) continue;
      if (s[c - n] !== 0) u[c] -= phi[c] - phi[c - n];
      if (s[c - 1] !== 0) v[c] -= phi[c] - phi[c - 1];
    }
  }


  _post(dt) {
    const pos = this.pos, vel = this.vel, gls = this.gls, yG = this.yGlass;
    const drag = Math.exp(-dt * 42);                // ekran camında akan ince kahve filmi: sürtünme
    // telefon masaya yatırılınca ekran düzlemindeki yerçekimi ~0 olur: kahve süzülüp kaçmasın,
    // ekrana bastıran dik bileşen sürtünme gibi davranıp sıvıyı yerinde tutsun
    const inPlane = Math.hypot(this.fx, this.fy);
    const flat = Math.min(1, Math.max(0, (440 - inPlane) / 320));
    const hold = Math.exp(-dt * 20 * flat * flat * (3 - 2 * flat));
    let spilled = 0, vm = 0, vs = 0;
    for (let i = 0; i < this.np; i++) {
      if (!gls[i] && pos[2 * i + 1] < yG) gls[i] = 1;
      if (gls[i]) { vel[2 * i] *= drag; vel[2 * i + 1] *= drag; spilled++; }
      else if (flat > 0) { vel[2 * i] *= hold; vel[2 * i + 1] *= hold; }
      const v2 = vel[2 * i] * vel[2 * i] + vel[2 * i + 1] * vel[2 * i + 1];
      if (v2 > vm) vm = v2;
      vs += Math.sqrt(v2);
    }
    this._spilled = spilled;
    this.vmax = Math.sqrt(vm);
    this.vmean = this.np ? vs / this.np : 0;
    // parmakla silme (yalnızca ekrandaki kahve)
    if (this.wipes.length) {
      const R = 26 / this.ppc, R2 = R * R;
      let j = 0;
      for (let i = 0; i < this.np; i++) {
        let keep = true;
        if (gls[i]) for (const w of this.wipes) { const dx = pos[2 * i] - w.x, dy = pos[2 * i + 1] - w.y; if (dx * dx + dy * dy < R2) { keep = false; break; } }
        if (keep) this._copyP(i, j++);
      }
      this.np = j;
      this.wipeMarks = this.wipes.slice(0, 16);
      this.wipes.length = 0;
    }
  }

  /* ================= kare döngüsü ================= */
  _frame(now) {
    if (!this.alive) return;
    requestAnimationFrame(this._frame);
    if (document.hidden) { this.last = now; return; }
    const dt = Math.min(0.034, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.tick(dt, true);
  }

  tick(dt, draw) {
    if (!this.alive) return;
    // uyku: kahve durgun ve telefon kıpırdamıyorsa hesap ve çizim yapma (pil)
    if (this.sleeping) {
      const df = Math.abs(this.tfx - this.sleepF[0]) + Math.abs(this.tfy - this.sleepF[1]);
      if (df < 25 && !this.pour && !this.wipes.length && !this._wake) return;
      this.sleeping = false; this._wake = false; this.stillT = 0; this.acc = 0;
    }
    // kuvvet: sensör gürültüsüne karşı hafif süzgeç
    const k = 1 - Math.exp(-dt / 0.025);
    // Telefon masaya yatırılınca ekran düzlemindeki yerçekimi neredeyse sıfırlanır; 2B kesitte kahve
    // ağırlıksız kalıp fincandan taşardı. En az ~0.5 g'lik "aşağı" bileşen bırak: kahve fincanında dursun.
    let tx = this.tfx, ty = this.tfy;
    const m = Math.hypot(tx, ty), gmin = 500;
    if (m < gmin) ty -= gmin - m;
    this.fx += (tx - this.fx) * k; this.fy += (ty - this.fy) * k;
    const st = 1 / 120;
    this.acc += dt;
    let n = 0;
    // yavaş cihazda kare süresini aşma: bütçe dolunca kalan adımları bırak (ağır çekim, takılma yerine)
    const t0 = this.o.manualLoop ? 0 : performance.now();
    while (this.acc >= st && n < 4) {
      this._step(st); this.acc -= st; n++;
      if (t0 && performance.now() - t0 > 10) { this.acc = 0; break; }
    }
    if (n === 4) this.acc = 0;
    this.frameN++;
    this.fadeT = (this.fadeT || 0) + dt;
    if (this.frameN % 20 === 0) this._autoRefill(dt * 20);
    if (draw) this._render();
    this.stillT = (this.vmean < 0.5 && this.vmax < 40 && !this.pour && !this._spillMoving()) ? (this.stillT || 0) + dt : 0;
    if (this.stillT > 1.5 && !this.o.manualLoop) { this.sleeping = true; this.sleepF = [this.tfx, this.tfy]; }
  }
  _spillMoving() { return false; }

  _autoRefill(dt) {
    if (!this.o.autoRefill || this.pour) return;
    const up = Math.hypot(this.fx, this.fy);
    const calm = this.fy < -0.9 * up && up > 400;   // dik ya da hafif arkaya yatık tutuluyor
    this.calmT = calm ? this.calmT + dt : 0;
    const lvl = this._cupCount() / (this.target || 1);
    if (this.calmT > 2.5 && lvl < 0.45) { this.refill(); this.calmT = 0; }
    this._emit();
  }

  /* ================= çizim ================= */
  _initGL() {
    const gl = this.gl;
    const VS_P = `attribute vec3 aP; uniform vec4 uMap; uniform float uSize; varying float vG;
      void main(){ vG = aP.z; gl_Position = vec4((aP.xy - uMap.xy)*uMap.zw - 1., 0., 1.); gl_PointSize = uSize; }`;
    const FS_P = `precision mediump float; varying float vG; uniform vec3 uAmp;
      void main(){ vec2 q = gl_PointCoord*2. - 1.; float r2 = dot(q,q); if (r2 > 1.) discard;
        float w = 1. - r2; w *= w; gl_FragColor = vec4(w*(uAmp.x + uAmp.y*vG), w*uAmp.z*vG, 0., 0.); }`;
    const VS_Q = `attribute vec2 aP; varying vec2 vUv; void main(){ vUv = aP*0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
    const FS_FADE = `precision mediump float; uniform vec4 uC; void main(){ gl_FragColor = uC; }`;
    const FS_C = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec2 vUv;
      uniform sampler2D uDen, uStain, uBack, uFront;
      uniform vec2 uTex, uUp;
      uniform vec4 uCup, uCup2;
      uniform float uT;
      float D(vec2 p){ return texture2D(uDen, p).r; }
      float hsh(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3. - 2.*f);
        return mix(mix(hsh(i), hsh(i + vec2(1.,0.)), u.x), mix(hsh(i + vec2(0.,1.)), hsh(i + vec2(1.,1.)), u.x), u.y); }
      void main(){
        vec4 c0 = texture2D(uDen, vUv);
        float dl = D(vUv - vec2(uTex.x, 0.)), dr = D(vUv + vec2(uTex.x, 0.)), db = D(vUv - vec2(0., uTex.y)), dt = D(vUv + vec2(0., uTex.y));
        float d = c0.r*0.4 + 0.15*(dl + dr + db + dt);
        // fincanın iç duvarına kadar ıslatsın (parçacık yarıçapı kadar boşluk kalmasın)
        float wy = clamp((vUv.y - uCup2.z)/(uCup.z - uCup2.z), 0., 1.);
        float wIn = mix(uCup2.x, uCup2.y, wy);
        float inner = step(abs(vUv.x - uCup.x), wIn)*step(uCup.w, vUv.y)*step(vUv.y, uCup.z);
        float a = mix(smoothstep(0.17, 0.3, d), smoothstep(0.05, 0.14, d), inner);
        float gl = clamp(c0.g/max(c0.r, 1e-3), 0., 1.);
        vec2 g = vec2(dr - dl, dt - db);
        float edge = 1. - smoothstep(0.26, 0.6, d);
        vec3 N = normalize(vec3(-g*7.*edge, 1.));
        // kalınlık: fincanın içinde silindir kirişi, dışarıda ince akıntı
        float xr = (vUv.x - uCup.x)/uCup.y;
        float inCup = step(abs(xr), 1.)*step(uCup.w, vUv.y)*step(vUv.y, uCup.z);
        float th = mix(clamp((d - 0.15)*1.1, 0.06, 0.55), sqrt(max(1. - xr*xr, 0.03)), inCup);
        th *= mix(1., 0.55, gl);
        vec3 body = vec3(1.0, 0.82, 0.62)*exp(-vec3(1.55, 2.9, 5.0)*th*1.7);
        // köpük (krema): serbest yüzeyin hemen altı
        float dUp = D(vUv + uUp);
        float cr = (1. - smoothstep(0.1, 0.26, dUp))*smoothstep(0.22, 0.36, d)*(1. - gl);
        float bub = vn(vUv*vec2(260., 260.*uTex.x/uTex.y) + vec2(uT*0.05, 0.)) ;
        vec3 cremaC = vec3(0.80, 0.57, 0.34)*(0.82 + 0.3*bub);
        vec3 col = mix(body, cremaC, cr*0.92);
        vec3 L = normalize(vec3(-0.45, 0.65, 0.62));
        float sp = pow(max(dot(reflect(-L, N), vec3(0., 0., 1.)), 0.), 28.);
        col += sp*0.55*(0.6 + 0.4*(1. - cr));
        col *= mix(1., 0.72, 1. - smoothstep(0.17, 0.3, d));   // smoothstep(kenar0 > kenar1) GLSL'de tanımsız
        float al = a*mix(0.98, 0.9, gl);
        vec4 st = texture2D(uStain, vUv);
        float sa = min(st.r*0.75, 0.5);
        vec4 o = texture2D(uBack, vUv);
        o = vec4(vec3(0.42, 0.25, 0.12)*sa, sa) + o*(1. - sa);
        o = vec4(col*al, al) + o*(1. - al);
        vec4 fr = texture2D(uFront, vUv);
        gl_FragColor = fr + o*(1. - fr.a);
      }`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      p.u = n => { p._u = p._u || {}; if (!(n in p._u)) p._u[n] = gl.getUniformLocation(p, n); return p._u[n]; }; return p; };
    this.pP = prog(VS_P, FS_P);
    this.pC = prog(VS_Q, FS_C);
    this.pF = prog(VS_Q, FS_FADE);
    this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.pb = gl.createBuffer();
    this.backCv = document.createElement('canvas'); this.frontCv = document.createElement('canvas');
  }

  _tex(w, h, src) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (src) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  _fbo(t) {
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return f;
  }
  _sizeGL() {
    const gl = this.gl;
    const dpr = this.dpr = Math.min(this.o.maxDpr, window.devicePixelRatio || 1);
    this.cw = Math.max(1, Math.round(this.wpx * dpr)); this.ch = Math.max(1, Math.round(this.hpx * dpr));
    this.canvas.width = this.cw; this.canvas.height = this.ch;
    this.dw = Math.max(1, Math.round(this.cw * 0.5)); this.dh = Math.max(1, Math.round(this.ch * 0.5));
    for (const k of ['tDen', 'tStain', 'tBack', 'tFront']) if (this[k]) gl.deleteTexture(this[k]);
    for (const k of ['fDen', 'fStain']) if (this[k]) gl.deleteFramebuffer(this[k]);
    this.tDen = this._tex(this.dw, this.dh); this.fDen = this._fbo(this.tDen);
    this.tStain = this._tex(this.dw, this.dh); this.fStain = this._fbo(this.tStain);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _drawGlass() {
    const G = this.geo, dpr = this.dpr, ppc = this.ppc, h = this.h, hpx = this.hpx;
    const X = x => (x - h) * ppc * dpr, Y = y => (hpx - (y - h) * ppc) * dpr, S = v => v * ppc * dpr;
    const W = this.cw, H = this.ch;
    const cx = G.cx, ys = G.ys, yb = G.yb, rimY = G.rimY;
    const wall = (c, side) => {
      // fincan duvarının orta hattı
      c.beginPath(); c.moveTo(X(cx + side * 3.17), Y(G.wy0)); c.lineTo(X(cx + side * 3.66), Y(rimY));
    };
    const ell = (c, x, y, rx, ry, a0, a1) => { c.beginPath(); c.ellipse(X(x), Y(y), S(rx), S(ry), 0, a0, a1); };
    // ---------- arka katman ----------
    const b = this.backCv; b.width = W; b.height = H;
    let c = b.getContext('2d');
    // gölge
    c.save();
    const sg = c.createRadialGradient(X(cx), Y(yb), 0, X(cx), Y(yb), S(8.6));
    sg.addColorStop(0, 'rgba(40,22,10,0.30)'); sg.addColorStop(0.7, 'rgba(40,22,10,0.12)'); sg.addColorStop(1, 'rgba(40,22,10,0)');
    c.translate(X(cx), Y(yb)); c.scale(1, 0.12); c.translate(-X(cx), -Y(yb));
    c.fillStyle = sg; c.beginPath(); c.arc(X(cx), Y(yb), S(8.6), 0, Math.PI * 2); c.fill();
    c.restore();
    // fincan içi (arka cam duvar)
    c.beginPath(); c.moveTo(X(cx - 3.02), Y(G.yIn)); c.lineTo(X(cx - 3.51), Y(rimY)); c.lineTo(X(cx + 3.51), Y(rimY)); c.lineTo(X(cx + 3.02), Y(G.yIn)); c.closePath();
    let lg = c.createLinearGradient(X(cx - 3.6), 0, X(cx + 3.6), 0);
    lg.addColorStop(0, 'rgba(255,255,255,0.10)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.03)'); lg.addColorStop(1, 'rgba(255,255,255,0.08)');
    c.fillStyle = lg; c.fill();
    // ağız ve tabak kenarının arka yarıları
    c.lineWidth = Math.max(1, S(0.07)); c.strokeStyle = 'rgba(110,140,140,0.4)';
    ell(c, cx, rimY, 3.66, 0.42, Math.PI, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(110,140,140,0.32)';
    ell(c, cx, yb + 1.62, 7.6, 0.75, Math.PI, Math.PI * 2); c.stroke();
    ell(c, cx, G.yIn, 3.0, 0.3, Math.PI, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();

    // ---------- ön katman ----------
    const f = this.frontCv; f.width = W; f.height = H;
    c = f.getContext('2d');
    c.lineCap = 'round'; c.lineJoin = 'round';
    // tabak gövdesi
    c.beginPath();
    G.prof.forEach((p, k) => { const x = X(cx + p[0]), y = Y(yb + p[1]); k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.lineWidth = S(0.32); c.strokeStyle = 'rgba(120,152,152,0.34)'; c.stroke();
    c.lineWidth = Math.max(1, S(0.06)); c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    G.prof.forEach((p, k) => { const x = X(cx + p[0]), y = Y(yb + p[1] + 0.1); k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
    // tabak ayağı
    c.fillStyle = 'rgba(130,160,160,0.28)';
    c.beginPath(); c.roundRect ? c.roundRect(X(cx - 3.0), Y(yb + 0.36), S(6.0), S(0.36), S(0.12)) : c.rect(X(cx - 3.0), Y(yb + 0.36), S(6.0), S(0.36)); c.fill();
    // tabak ağzının ön yarısı
    c.lineWidth = Math.max(1, S(0.1)); c.strokeStyle = 'rgba(110,140,140,0.45)';
    ell(c, cx, yb + 1.62, 7.6, 0.75, 0, Math.PI); c.stroke();
    c.lineWidth = Math.max(1, S(0.04)); c.strokeStyle = 'rgba(255,255,255,0.8)';
    ell(c, cx, yb + 1.60, 7.5, 0.72, 0.1 * Math.PI, 0.45 * Math.PI); c.stroke();
    // fincan tabanı (kalın cam)
    c.beginPath(); c.roundRect ? c.roundRect(X(cx - 3.25), Y(ys + 0.84), S(6.5), S(0.84), S(0.3)) : c.rect(X(cx - 3.25), Y(ys + 0.84), S(6.5), S(0.84));
    lg = c.createLinearGradient(0, Y(ys + 0.84), 0, Y(ys));
    lg.addColorStop(0, 'rgba(150,178,178,0.40)'); lg.addColorStop(0.5, 'rgba(190,214,214,0.24)'); lg.addColorStop(1, 'rgba(140,170,170,0.42)');
    c.fillStyle = lg; c.fill();
    c.lineWidth = Math.max(1, S(0.05)); c.strokeStyle = 'rgba(95,125,125,0.45)'; c.stroke();
    // gövde yansımaları (dikey parlak şeritler)
    c.save();
    c.beginPath(); c.moveTo(X(cx - 3.32), Y(G.wy0)); c.lineTo(X(cx - 3.81), Y(rimY)); c.lineTo(X(cx + 3.81), Y(rimY)); c.lineTo(X(cx + 3.32), Y(G.wy0)); c.closePath(); c.clip();
    const strip = (x0, x1, a) => {
      const g2 = c.createLinearGradient(X(cx + x0), 0, X(cx + x1), 0);
      g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.45, `rgba(255,255,255,${a})`); g2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g2; c.fillRect(X(cx + x0), Y(rimY + 0.5), X(cx + x1) - X(cx + x0), Y(G.wy0) - Y(rimY + 0.5));
    };
    strip(-2.95, -2.15, 0.30); strip(-1.9, -1.55, 0.12); strip(2.25, 2.75, 0.16);
    c.restore();
    // duvarlar
    for (const sd of [-1, 1]) {
      wall(c, sd); c.lineWidth = S(0.3); c.strokeStyle = 'rgba(125,158,158,0.36)'; c.stroke();
      c.beginPath(); c.moveTo(X(cx + sd * 3.05), Y(G.wy0 + 0.3)); c.lineTo(X(cx + sd * 3.53), Y(rimY - 0.1));
      c.lineWidth = Math.max(1, S(0.05)); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();
      c.beginPath(); c.moveTo(X(cx + sd * 3.3), Y(G.wy0)); c.lineTo(X(cx + sd * 3.8), Y(rimY));
      c.lineWidth = Math.max(1, S(0.04)); c.strokeStyle = 'rgba(40,65,65,0.45)'; c.stroke();
    }
    // ağzın ön yarısı
    c.lineWidth = Math.max(1.2, S(0.12)); c.strokeStyle = 'rgba(105,138,138,0.6)';
    ell(c, cx, rimY, 3.66, 0.42, 0, Math.PI); c.stroke();
    c.lineWidth = Math.max(1, S(0.04)); c.strokeStyle = 'rgba(255,255,255,0.95)';
    ell(c, cx, rimY - 0.04, 3.6, 0.38, 0.15 * Math.PI, 0.6 * Math.PI); c.stroke();
    // kulp
    c.beginPath(); G.hp.forEach((p, k) => k ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])));
    c.lineWidth = S(0.48); c.strokeStyle = 'rgba(125,158,158,0.40)'; c.stroke();
    c.lineWidth = Math.max(1, S(0.07)); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();

    const gl = this.gl;
    if (this.tBack) gl.deleteTexture(this.tBack);
    if (this.tFront) gl.deleteTexture(this.tFront);
    this.tBack = this._tex(0, 0, b); this.tFront = this._tex(0, 0, f);
  }

  _render() {
    if (this.glLost) return;
    const gl = this.gl, np = this.np, buf = this.drawBuf;
    for (let i = 0; i < np; i++) { buf[3 * i] = this.pos[2 * i]; buf[3 * i + 1] = this.pos[2 * i + 1]; buf[3 * i + 2] = this.gls[i]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pb);
    gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, 3 * Math.max(np, 1)), gl.DYNAMIC_DRAW);
    const mapX = 2 * this.ppc / this.wpx, mapY = 2 * this.ppc / this.hpx;
    const spacingPx = 2 * this.r * this.ppc * this.dpr * (this.dw / this.cw);
    gl.disable(gl.DEPTH_TEST);

    // 1) yoğunluk
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fDen); gl.viewport(0, 0, this.dw, this.dh);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
    const pP = this.pP;
    gl.useProgram(pP);
    gl.uniform4f(pP.u('uMap'), this.h, this.h, mapX, mapY);
    gl.uniform1f(pP.u('uSize'), Math.max(3, spacingPx * 5.4));
    gl.uniform3f(pP.u('uAmp'), 0.067, 0, 0.067);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    if (np) gl.drawArrays(gl.POINTS, 0, np);

    // 2) ekran camında iz (yavaşça kaybolur)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fStain); gl.viewport(0, 0, this.dw, this.dh);
    if (this._clearStain) { gl.clear(gl.COLOR_BUFFER_BIT); this._clearStain = false; }
    if (this.fadeT >= 0.0999) {                     // kare hızından bağımsız (120 Hz ekranda iki kat hızlı solmasın)
      this.fadeT = 0;
      gl.useProgram(this.pF); gl.uniform4f(this.pF.u('uC'), 1 / 255, 0, 0, 0);
      gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendEquation(gl.FUNC_ADD);
    }
    if (this._spilled) {
      gl.useProgram(pP);
      gl.uniform3f(pP.u('uAmp'), 0, 0.012, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, np);
    }
    if (this.wipeMarks && this.wipeMarks.length) {
      // silinen yerde iz de silinir
      const wb = new Float32Array(this.wipeMarks.length * 3);
      this.wipeMarks.forEach((w, k) => { wb[3 * k] = w.x; wb[3 * k + 1] = w.y; wb[3 * k + 2] = 1; });
      gl.useProgram(pP);
      gl.uniform1f(pP.u('uSize'), 52 * this.dpr * (this.dw / this.cw));
      gl.uniform3f(pP.u('uAmp'), 1, 0, 0);
      gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
      const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, wb, gl.STREAM_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, this.wipeMarks.length);
      gl.deleteBuffer(tb);
      gl.blendEquation(gl.FUNC_ADD);
      this.wipeMarks = null;
    }
    gl.disable(gl.BLEND);

    // 3) birleştir
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cw, this.ch);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const pC = this.pC, G = this.geo;
    gl.useProgram(pC);
    const tex = (n, u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(pC.u(n), u); };
    tex('uDen', 0, this.tDen); tex('uStain', 1, this.tStain); tex('uBack', 2, this.tBack); tex('uFront', 3, this.tFront);
    gl.uniform2f(pC.u('uTex'), 1 / this.dw, 1 / this.dh);
    const fl = Math.hypot(this.fx, this.fy) || 1, crema = 0.42 * this.ppc;
    gl.uniform2f(pC.u('uUp'), -this.fx / fl * crema / this.wpx, -this.fy / fl * crema / this.hpx);
    const wMid = (G.wBot + G.wTop) / 2;
    gl.uniform4f(pC.u('uCup'), (G.cx - this.h) * this.ppc / this.wpx, wMid * this.ppc / this.wpx, (G.rimY + 0.2 - this.h) * this.ppc / this.hpx, (G.yIn - this.h) * this.ppc / this.hpx);
    const sx = this.ppc / this.wpx, sy = this.ppc / this.hpx;
    gl.uniform4f(pC.u('uCup2'), (G.wBot + (G.wTop - G.wBot) * (G.yIn - G.wy0) / (G.rimY - G.wy0)) * sx, G.wTop * sx, (G.yIn - this.h) * sy, 0);
    gl.uniform1f(pC.u('uT'), performance.now() / 1000);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

export default KahveFincani;
