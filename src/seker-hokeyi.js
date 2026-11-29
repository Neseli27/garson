// Şeker Hokeyi — aynı masadaki iki kişi için tek telefonda karşılıklı oyun. Sanal Garson v5.9
// Telefon masanın ortasında yatar. Alt yarı mavi oyuncunun (0), üst yarı kırmızı oyuncunun (1).
// Herkes kendi tabağını parmağıyla sürükler; kesme şekeri karşıdaki fincana sokan sayı alır. 5 olan kazanır.
// Bu dosya yalnızca çizim, fizik ve ses yapar. Yazılar ve düğmeler React tarafında: App.jsx → HokeyOyunu.
//
// Kullanım: const oyun = new SekerHokeyi(kap, { onState, ses });  …  oyun.destroy();
//   kap     : oyunun çizileceği öğe (boyutu CSS verir, tuval onu kaplar)
//   onState : durum değişince çağrılır → { faz, onceki, skor, hazir, sayac, kazanan, yatay, metinH, metinUst }
//             Skor tuvale, her oyuncunun kendi sol alt köşesine masanın üstüne çizilir (şeker üstünden geçer).
//             metinH: orta çizgiyle başlangıç halkası arasındaki boşluk (px) — React başlık yazısını buraya sığdırır
//             metinUst: yazı orta çizgiden en az bu kadar aşağıda başlar (orta daire ve şeker kapanmasın)
//   ses     : AudioContext ya da null. iPhone sesi yalnızca bir dokunuşun içinde açar; bağlamı düğmeye basılırken kurun.
// Fazlar: hazir (iki oyuncunun da kendi yarısına dokunması beklenir) → geri (3-2-1) → oyun ⇄ gol → bitti
//         durdu: menü düğmesi, sekme değişimi ya da telefon yan döndüğünde. devam() kaldığı yerden sürdürür.

const KAZANMA_SAYISI = 5;
const RENK = ["#2f6db5", "#c0392b"];
const ESNEKLIK = { duvar: 0.86, tabak: 0.9 }; // çarpmadan sonra hızın korunan payı
const SURTUNME = 0.45;                         // şekerin yavaşlaması (1/sn)
const SAYAC_ADIM = 0.75;                       // 3-2-1 sayacının her adımı (sn)
const GOL_SURE = 0.95;                         // şekerin fincana düşme gösterisi (sn)
const OYUN_FAZLARI = ["geri", "oyun", "gol"];
const TAM = Math.PI * 2;

const kis = (v, a, b) => Math.max(a, Math.min(b, v));
const sus = p => { if (p && typeof p.catch === "function") p.catch(() => {}); };

export default class SekerHokeyi {
  constructor(kap, { onState, ses } = {}) {
    this.kap = kap;
    this.onState = typeof onState === "function" ? onState : () => {};
    this.ses = ses || null;
    this.olu = false;
    this.cv = document.createElement("canvas");
    this.cv.setAttribute("aria-hidden", "true");
    this.cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
    this.ctx = this.cv.getContext("2d");
    this.alive = !!this.ctx;
    if (!this.alive) return;
    kap.appendChild(this.cv);

    this.skor = [0, 0];
    this.hazir = [false, false];
    this.faz = "hazir";
    this.onceki = null;
    this.sayac = 0;
    this.sayT = 0;
    this.kazanan = null;
    this.yatay = false;
    this.parmak = [null, null];       // her yarıda tabağı tutan parmağın kimliği
    this.tabak = [0, 1].map(() => ({ x: 0, y: 0, tx: 0, ty: 0, ox: 0, oy: 0, vx: 0, vy: 0 }));
    this.seker = { x: 0, y: 0, vx: 0, vy: 0, a: 0.2, w: 0, gizli: false };
    this.iz = [];
    this.gol = null;
    this.konfeti = [];
    this.sonSes = {};
    this.puanT = [-9, -9];            // son sayının zamanı: skor rozeti kısa süre büyür
    const st = getComputedStyle(kap);  // tuvaldeki yazılar uygulamanın yazı tipleriyle
    this.yaziAile = st.fontFamily || "serif";
    this.baslikAile = (st.getPropertyValue("--fh") || "").trim() || "Georgia, serif";
    this.raf = 0;
    this.son = 0;
    this.zaman = 0;

    this._kareB = t => this._kare(t);
    this._basB = e => this._bas(e);
    this._kayB = e => this._kay(e);
    this._birakB = e => this._birak(e);
    this._engelB = e => e.preventDefault();
    this._boyutB = () => this._olc(false);
    this._gorunumB = () => { if (document.hidden && OYUN_FAZLARI.includes(this.faz)) this.durdur(); };

    const cv = this.cv;
    cv.addEventListener("pointerdown", this._basB);
    cv.addEventListener("pointermove", this._kayB);
    cv.addEventListener("pointerup", this._birakB);
    cv.addEventListener("pointercancel", this._birakB);
    cv.addEventListener("lostpointercapture", this._birakB);
    cv.addEventListener("contextmenu", this._engelB);
    cv.addEventListener("touchstart", this._engelB, { passive: false }); // iPhone: büyüteç ve çift dokunma yakınlaştırması olmasın
    window.addEventListener("resize", this._boyutB);
    document.addEventListener("visibilitychange", this._gorunumB);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(this._boyutB); this.ro.observe(kap); }

    this._olc(true);
    this._yerlestir();
    this._bildir();
    this._uyan();
  }

  /* ── Dışarıdan çağrılanlar ── */
  durdur() {
    if (this.olu || this.faz === "durdu" || this.faz === "bitti") return;
    this.onceki = this.faz;
    this.faz = "durdu";
    this.parmak = [null, null];
    this._bildir();
    this._uyan(); // durmuş hâli bir kez çiz
  }

  devam() {
    if (this.olu || this.faz !== "durdu" || this.yatay) return;
    this.faz = this.onceki || "hazir";
    this.onceki = null;
    this._bildir();
    this._uyan();
  }

  yeniden() {
    if (this.olu) return;
    this.skor = [0, 0];
    this.hazir = [false, false];
    this.kazanan = null;
    this.faz = "hazir";
    this.onceki = null;
    this.sayac = 0;
    this.gol = null;
    this.konfeti = [];
    this.seker.gizli = false;
    this._yerlestir();
    this._bildir();
    this._uyan();
  }

  destroy() {
    if (this.olu) return;
    this.olu = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const cv = this.cv;
    cv.removeEventListener("pointerdown", this._basB);
    cv.removeEventListener("pointermove", this._kayB);
    cv.removeEventListener("pointerup", this._birakB);
    cv.removeEventListener("pointercancel", this._birakB);
    cv.removeEventListener("lostpointercapture", this._birakB);
    cv.removeEventListener("contextmenu", this._engelB);
    cv.removeEventListener("touchstart", this._engelB);
    window.removeEventListener("resize", this._boyutB);
    document.removeEventListener("visibilitychange", this._gorunumB);
    if (this.ro) this.ro.disconnect();
    cv.remove();
  }

  /* ── Ölçüler: her şey ekranın genişliğine göre ölçeklenir ── */
  _olc(ilk) {
    const r = this.kap.getBoundingClientRect();
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    if (!ilk && W === this.W && H === this.H) return;
    const eskiW = this.W, eskiH = this.H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = W; this.H = H; this.dpr = dpr;
    this.cv.width = Math.round(W * dpr);
    this.cv.height = Math.round(H * dpr);

    const k = Math.min(W, H * 0.56);
    this.fR = kis(k * 0.144, 36, 67);  // fincanın dış yarıçapı (29 Kasım: Murat'ın isteğiyle %10 küçük — gol çok kolaydı)
    this.rc = this.fR * 0.84;          // kahvenin yarıçapı: şeker buraya girerse sayı
    this.pR = kis(k * 0.066, 19.8, 33); // tabak (29 Kasım: Murat'ın isteğiyle %10 büyük)
    this.sR = kis(k * 0.035, 9, 16);   // şeker (çarpışma yarıçapı)
    this.x0 = 12; this.x1 = W - 12;
    // Masa ekranın kenarına kadar uzanır; fincanın dış kısmı ekran kenarında kesilir, kale (kahve) aynı kalır (29 Kasım)
    this.y0 = 12; this.y1 = H - this.y0;
    this.cx = W / 2; this.mid = H / 2;
    this.yari = this.y1 - this.mid;
    this.kR = Math.max(16, this.sR * 1.8);               // tepsinin köşe yuvarlaklığı
    const alanH = this.y1 - this.y0;
    this.vMax = alanH * 2.3;                              // şekerin en yüksek hızı (px/sn)
    this.vTabak = alanH * 5;                              // tabağın parmağa yetişme hızı (px/sn)
    this.evY = Math.min(this.yari * 0.64, this.yari - (this.rc + this.pR * 0.9)); // başlangıçta tabağın orta çizgiye uzaklığı
    this.halkaR = this.pR + 9;
    this.metinH = Math.max(0, this.evY - this.halkaR - 10);
    this.metinUst = Math.round(this.fR * 0.8 + 8);         // yazı orta daireden (ve şekerden) aşağıda başlar

    if (!ilk && eskiW && eskiH) {
      const sx = W / eskiW, sy = H / eskiH;
      for (const t of this.tabak) { t.x *= sx; t.y *= sy; t.tx *= sx; t.ty *= sy; t.ox = t.x; t.oy = t.y; }
      this.seker.x *= sx; this.seker.y *= sy;
      this.iz = [];
    }
    this._arkaHazirla();
    this._resimHazirla();

    const yatay = W > H;
    if (yatay !== this.yatay) {
      this.yatay = yatay;
      if (yatay && OYUN_FAZLARI.includes(this.faz)) this.durdur();
    }
    if (!ilk) { this._bildir(); this._uyan(); }
  }

  _yerlestir() {
    this.tabak.forEach((t, i) => {
      const y = this.mid + (i === 0 ? 1 : -1) * this.evY;
      t.x = t.tx = t.ox = this.cx;
      t.y = t.ty = t.oy = y;
      t.vx = t.vy = 0;
    });
    Object.assign(this.seker, { x: this.cx, y: this.mid, vx: 0, vy: 0, w: 0 });
    this.iz = [];
  }

  // Tabak kendi yarısında kalır ve kendi fincanının üstüne oturamaz (kaleyi tamamen kapatmasın)
  _sinirla(i, x, y) {
    const pR = this.pR;
    x = kis(x, this.x0 + pR, this.x1 - pR);
    y = i === 0 ? kis(y, this.mid + pR, this.y1 - pR) : kis(y, this.y0 + pR, this.mid - pR);
    const fy = i === 0 ? this.y1 : this.y0, en = this.rc + pR * 0.3;
    let dx = x - this.cx, dy = y - fy, d = Math.hypot(dx, dy);
    if (d < en) {
      if (d < 0.01) { dx = 0; dy = i === 0 ? -1 : 1; d = 1; }
      x = kis(this.cx + dx / d * en, this.x0 + pR, this.x1 - pR);
      y = fy + dy / d * en;
    }
    return [x, y];
  }

  _bildir() {
    this.onState({
      faz: this.faz, onceki: this.onceki, skor: this.skor.slice(), hazir: this.hazir.slice(),
      sayac: this.sayac, kazanan: this.kazanan, yatay: this.yatay,
      metinH: Math.round(this.metinH), metinUst: this.metinUst,
    });
  }

  /* ── Döngü: oyun sürerken her karede; durunca kendiliğinden uyur ── */
  _uyan() {
    if (this.olu || this.raf) return;
    this.son = performance.now();
    this.raf = requestAnimationFrame(this._kareB);
  }

  _kare(t) {
    this.raf = 0;
    if (this.olu) return;
    const dt = Math.min(0.033, Math.max(0, (t - this.son) / 1000));
    this.son = t;
    this.zaman += dt;
    if (!this.yatay && this.faz !== "durdu") this._adim(dt);
    this._ciz();
    if (this._canli()) this.raf = requestAnimationFrame(this._kareB);
  }

  _canli() {
    if (this.yatay || this.faz === "durdu") return false;
    if (this.faz !== "bitti") return true;
    // maç bittiyse: konfeti uçarken ya da biri tabağını oynatırken
    return this.konfeti.length > 0 || this.parmak[0] !== null || this.parmak[1] !== null
      || this.tabak.some(t => Math.abs(t.tx - t.x) + Math.abs(t.ty - t.y) > 0.5);
  }

  _adim(dt) {
    if (this.faz === "geri") {
      this.sayT += dt;
      if (this.sayT >= SAYAC_ADIM) {
        this.sayT -= SAYAC_ADIM;
        this.sayac--;
        if (this.sayac <= 0) { this.faz = "oyun"; this._sesCal("basla"); } else this._sesCal("sayac");
        this._bildir();
      }
    }

    // Tabaklar parmağı izler; hızları sınırlı, parmak sıçrasa da tabak ışınlanmaz
    const adim = this.vTabak * dt;
    this.tabak.forEach((t, i) => {
      t.ox = t.x; t.oy = t.y;
      const [hx, hy] = this._sinirla(i, t.tx, t.ty);
      const dx = hx - t.x, dy = hy - t.y, d = Math.hypot(dx, dy);
      if (d > adim) { t.x += dx / d * adim; t.y += dy / d * adim; } else { t.x = hx; t.y = hy; }
      t.vx = dt > 0 ? (t.x - t.ox) / dt : 0;
      t.vy = dt > 0 ? (t.y - t.oy) / dt : 0;
    });

    if (this.faz === "oyun") this._sekerAdim(dt);
    else if (this.faz === "gol") { this.gol.t += dt; if (this.gol.t >= GOL_SURE) this._golBitti(); }
    if (this.faz !== "oyun" && this.faz !== "gol") this.tabak.forEach((t, i) => this._tabakCek(t, i)); // şeker dururken tabak onu itemez

    if (this.konfeti.length) {
      const f = Math.exp(-2.4 * dt);
      for (const b of this.konfeti) { b.t += dt; b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; }
      this.konfeti = this.konfeti.filter(b => b.t < 1.9);
    }
  }

  // Hızlı şeker tabağın içinden geçmesin diye kare küçük adımlara bölünür
  _sekerAdim(dt) {
    const s = this.seker;
    let yol = Math.hypot(s.vx, s.vy) * dt;
    for (const t of this.tabak) yol = Math.max(yol, Math.hypot(t.x - t.ox, t.y - t.oy));
    const n = Math.min(14, Math.max(1, Math.ceil(yol / (this.sR * 0.5))));
    const h = dt / n, sur = Math.exp(-SURTUNME * h), don = Math.exp(-1.6 * h);
    for (let k = 1; k <= n; k++) {
      s.x += s.vx * h; s.y += s.vy * h;
      s.vx *= sur; s.vy *= sur;
      s.a += s.w * h; s.w *= don;
      const f = k / n;
      this.tabak.forEach((t, i) => this._carp(s, t.ox + (t.x - t.ox) * f, t.oy + (t.y - t.oy) * f, t.vx, t.vy, i));
      if (this._kaleMi()) return;
      this._duvar(s);
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v < 4) { s.vx = 0; s.vy = 0; }
    if (v > this.vMax * 0.45) this.iz.push({ x: s.x, y: s.y, a: s.a }); else if (this.iz.length) this.iz.shift();
    if (this.iz.length > 4) this.iz.shift();
    this.tabak.forEach((t, i) => this._tabakCek(t, i));
  }

  _carp(s, px, py, pvx, pvy, i) {
    const dx = s.x - px, dy = s.y - py, en = this.sR + this.pR, d2 = dx * dx + dy * dy;
    if (d2 >= en * en) return;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : (i === 0 ? -1 : 1);
    s.x = px + nx * en; s.y = py + ny * en;
    const rvx = s.vx - pvx, rvy = s.vy - pvy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      s.vx -= (1 + ESNEKLIK.tabak) * vn * nx;
      s.vy -= (1 + ESNEKLIK.tabak) * vn * ny;
      s.w += (rvy * nx - rvx * ny) / this.sR * 0.12;
      this._sesCal("vurus", -vn / this.vMax);
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v > this.vMax) { s.vx *= this.vMax / v; s.vy *= this.vMax / v; }
  }

  _duvar(s) {
    const { x0, x1, y0, y1, sR, kR } = this, e = ESNEKLIK.duvar;
    let vur = 0;
    if (s.x < x0 + sR) { s.x = x0 + sR; if (s.vx < 0) { vur = -s.vx; s.vx = -s.vx * e; } }
    else if (s.x > x1 - sR) { s.x = x1 - sR; if (s.vx > 0) { vur = s.vx; s.vx = -s.vx * e; } }
    if (s.y < y0 + sR) { s.y = y0 + sR; if (s.vy < 0) { vur = Math.max(vur, -s.vy); s.vy = -s.vy * e; } }
    else if (s.y > y1 - sR) { s.y = y1 - sR; if (s.vy > 0) { vur = Math.max(vur, s.vy); s.vy = -s.vy * e; } }
    // yuvarlak köşeler
    const kx = s.x < x0 + kR ? x0 + kR : s.x > x1 - kR ? x1 - kR : null;
    const ky = s.y < y0 + kR ? y0 + kR : s.y > y1 - kR ? y1 - kR : null;
    if (kx !== null && ky !== null) {
      const dx = s.x - kx, dy = s.y - ky, d = Math.hypot(dx, dy), en = kR - sR;
      if (d > en && d > 0) {
        const nx = dx / d, ny = dy / d;
        s.x = kx + nx * en; s.y = ky + ny * en;
        const vn = s.vx * nx + s.vy * ny;
        if (vn > 0) { s.vx -= (1 + e) * vn * nx; s.vy -= (1 + e) * vn * ny; vur = Math.max(vur, vn); }
      }
    }
    if (vur > 0) this._sesCal("duvar", vur / this.vMax);
  }

  // Şeker duvara sıkışırsa tabak geri çekilir (şeker tabağın altına girmesin)
  _tabakCek(t, i) {
    const s = this.seker;
    if (s.gizli) return;
    const dx = t.x - s.x, dy = t.y - s.y, en = this.sR + this.pR, d = Math.hypot(dx, dy);
    if (d >= en) return;
    const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : (i === 0 ? 1 : -1);
    [t.x, t.y] = this._sinirla(i, s.x + nx * en, s.y + ny * en);
  }

  _kaleMi() {
    const s = this.seker, esik = this.rc - this.sR * 0.2;
    if (Math.hypot(s.x - this.cx, s.y - this.y0) < esik) { this._golOldu(0, this.y0); return true; } // üstteki fincan: mavinin sayısı
    if (Math.hypot(s.x - this.cx, s.y - this.y1) < esik) { this._golOldu(1, this.y1); return true; } // alttaki fincan: kırmızının sayısı
    return false;
  }

  _golOldu(atan, fy) {
    const s = this.seker;
    this.gol = { t: 0, atan, x: s.x, y: s.y, fx: this.cx, fy, a: s.a };
    this.faz = "gol";
    this.skor[atan]++;
    this.puanT[atan] = this.zaman;
    s.vx = 0; s.vy = 0; s.w = 0;
    this.iz = [];
    this._sesCal("plop");
    try { if (navigator.vibrate) navigator.vibrate(70); } catch (e) { /* iPhone titreşimi desteklemez */ }
    this._bildir();
  }

  _golBitti() {
    const atan = this.gol.atan;
    this.gol = null;
    if (this.skor[atan] >= KAZANMA_SAYISI) {
      this.faz = "bitti";
      this.kazanan = atan;
      this.seker.gizli = true;
      this._konfetiSac(atan);
      this._sesCal("zafer");
    } else {
      // sayı yiyen oyuncu şekeri kendi yarısında alır
      const yiyen = 1 - atan;
      Object.assign(this.seker, { x: this.cx, y: this.mid + (yiyen === 0 ? 1 : -1) * this.yari * 0.32, vx: 0, vy: 0, w: 0 });
      this.faz = "oyun";
    }
    this._bildir();
  }

  _konfetiSac(i) {
    const y = this.mid + (i === 0 ? 1 : -1) * this.yari * 0.5;
    for (let k = 0; k < 18; k++) {
      const aci = Math.random() * TAM, hiz = 160 + Math.random() * 380;
      this.konfeti.push({
        x: this.cx + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 30,
        vx: Math.cos(aci) * hiz, vy: Math.sin(aci) * hiz, a: Math.random() * TAM, w: (Math.random() - 0.5) * 10, t: 0,
      });
    }
  }

  /* ── Dokunuş: her yarıda bir parmak; parmak karşı yarıya kaysa da tabak kendi yarısında kalır ── */
  _yer(e) {
    const r = this.cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  _bas(e) {
    if (this.olu || this.yatay || this.faz === "durdu") return;
    e.preventDefault();
    const [x, y] = this._yer(e), i = y >= this.mid ? 0 : 1;
    if (this.parmak[i] !== null) return;
    this.parmak[i] = e.pointerId;
    try { this.cv.setPointerCapture(e.pointerId); } catch (err) { /* eski tarayıcı */ }
    this.tabak[i].tx = x; this.tabak[i].ty = y;
    if (this.ses && this.ses.state === "suspended") sus(this.ses.resume());
    if (this.faz === "hazir" && !this.hazir[i]) {
      this.hazir[i] = true;
      if (this.hazir[0] && this.hazir[1]) {
        this.faz = "geri"; this.sayac = 3; this.sayT = 0;
        this._sesCal("sayac");
      } else this._sesCal("hazir");
      this._bildir();
    }
    this._uyan();
  }

  _kay(e) {
    const i = this.parmak.indexOf(e.pointerId);
    if (i < 0) return;
    const [x, y] = this._yer(e);
    this.tabak[i].tx = x; this.tabak[i].ty = y;
    this._uyan();
  }

  _birak(e) {
    const i = this.parmak.indexOf(e.pointerId);
    if (i >= 0) this.parmak[i] = null;
  }

  /* ── Ses: kısa, alçak sesli tıkırtılar (kafede kimseyi rahatsız etmesin) ── */
  _sesCal(tur, guc = 1) {
    const a = this.ses;
    if (!a || a.state === "closed") return;
    const simdi = a.currentTime;
    if (tur === "vurus" || tur === "duvar") {
      if (guc < 0.04 || simdi - (this.sonSes[tur] || 0) < 0.06) return;
    }
    this.sonSes[tur] = simdi;
    const g = Math.min(1, guc);
    try {
      // ton: f1 → f2 frekansa "sure" içinde kayar; ses "sonum" içinde söner (verilmezse sure).
      // sonum > sure ise ses kayarken güçlü kalır (yarıya iner), sonra söner — yoksa kayan kısım duyulmaz.
      const ton = (f1, f2, sure, siddet, tip = "sine", gecikme = 0, sonum = sure) => {
        const o = a.createOscillator(), kazanc = a.createGain(), t = simdi + gecikme;
        o.type = tip;
        o.frequency.setValueAtTime(f1, t);
        if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + sure);
        kazanc.gain.setValueAtTime(0.0001, t);
        kazanc.gain.exponentialRampToValueAtTime(siddet, t + 0.005);
        if (sonum > sure) kazanc.gain.exponentialRampToValueAtTime(siddet * 0.55, t + sure);
        kazanc.gain.exponentialRampToValueAtTime(0.0001, t + sonum);
        o.connect(kazanc); kazanc.connect(a.destination);
        o.start(t); o.stop(t + Math.max(sure, sonum) + 0.02);
      };
      // gurultu: kısa, boğuk hışırtı (şekerin sıvıya çarpması)
      const gurultu = (sure, siddet, frekans, gecikme = 0) => {
        const t = simdi + gecikme, n = Math.ceil(a.sampleRate * sure);
        const b = a.createBuffer(1, n, a.sampleRate), v = b.getChannelData(0);
        for (let i = 0; i < n; i++) v[i] = Math.random() * 2 - 1;
        const k = a.createBufferSource(), f = a.createBiquadFilter(), kazanc = a.createGain();
        k.buffer = b; f.type = "lowpass"; f.frequency.value = frekans;
        kazanc.gain.setValueAtTime(siddet, t);
        kazanc.gain.exponentialRampToValueAtTime(0.0001, t + sure);
        k.connect(f); f.connect(kazanc); kazanc.connect(a.destination);
        k.start(t); k.stop(t + sure + 0.01);
      };
      if (tur === "vurus") ton(760, 380, 0.07, 0.05 + 0.17 * g, "triangle");
      else if (tur === "duvar") ton(320, 220, 0.05, 0.03 + 0.07 * g);
      else if (tur === "plop") {
        // Sıvıya düşen cisim: kısa boğuk çarpma, ardından perdesi YUKARI kayan "blop" (içeri hapsolan hava kabarcığı)
        // ve küçük bir damla sesi. Perdenin yükselmesi sesi "plop" yapan şeydir; inen perde "piyu" gibi duyulur.
        gurultu(0.03, 0.1, 900);
        ton(240, 760, 0.06, 0.42, "sine", 0.004, 0.16);
        ton(650, 1350, 0.035, 0.1, "sine", 0.095, 0.07);
      }
      else if (tur === "hazir") ton(520, 520, 0.09, 0.1);
      else if (tur === "sayac") ton(660, 660, 0.1, 0.12);
      else if (tur === "basla") ton(990, 990, 0.18, 0.14);
      else if (tur === "zafer") [523, 659, 784, 1047].forEach((f, k) => ton(f, f, 0.16, 0.13, "triangle", k * 0.12));
    } catch (err) { /* ses çalınamazsa oyun sessiz sürer */ }
  }

  /* ── Çizim ── */
  _yol(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // Değişmeyen zemin (tepsi, çizgiler, fincanlar) bir kez çizilip saklanır
  _arkaHazirla() {
    const { W, H, dpr, x0, x1, y0, y1, kR, cx, mid, fR } = this;
    const c = this.arka || (this.arka = document.createElement("canvas"));
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const z = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.8);
    z.addColorStop(0, "#fbf8f3"); z.addColorStop(0.6, "#f1ebe2"); z.addColorStop(1, "#e6ddd1");
    g.fillStyle = z; g.fillRect(0, 0, W, H);

    // tepsinin kenarı oyun alanının dışında kalır
    this._yol(g, x0 - 5, y0 - 5, x1 - x0 + 10, y1 - y0 + 10, kR + 5);
    g.fillStyle = "#6e4a2c"; g.fill();
    this._yol(g, x0, y0, x1 - x0, y1 - y0, kR);
    const a = g.createLinearGradient(x0, y0, x1, y1);
    a.addColorStop(0, "#c39567"); a.addColorStop(0.5, "#a9784b"); a.addColorStop(1, "#b98b5d");
    g.fillStyle = a; g.fill();
    g.save();
    g.clip();
    g.strokeStyle = "rgba(246,227,200,.14)"; g.lineWidth = 2;
    const gen = x1 - x0, boy = y1 - y0;
    [0.12, 0.31, 0.52, 0.71, 0.9].forEach((p, k) => {
      const x = x0 + gen * p, s = (k % 2 ? 1 : -1) * gen * 0.025;
      g.beginPath(); g.moveTo(x, y0);
      g.bezierCurveTo(x + s, y0 + boy * 0.3, x - s, y0 + boy * 0.6, x + s * 0.5, y1);
      g.stroke();
    });
    g.restore();

    g.strokeStyle = "rgba(246,232,212,.55)"; g.lineWidth = 3; g.setLineDash([10, 9]);
    g.beginPath(); g.moveTo(x0 + 6, mid); g.lineTo(x1 - 6, mid); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = "rgba(246,232,212,.45)";
    g.beginPath(); g.arc(cx, mid, fR * 0.8, 0, TAM); g.stroke();

    const yay = fR * 1.6;
    g.setLineDash([8, 7]);
    [[y0, 0, Math.PI], [y1, Math.PI, TAM]].forEach(([y, b, s]) => {
      g.beginPath(); g.arc(cx, y, yay, b, s);
      g.fillStyle = "rgba(74,46,26,.16)"; g.fill();
      g.strokeStyle = "rgba(246,232,212,.5)"; g.stroke();
    });
    g.setLineDash([]);

    this._fincan(g, cx, y0, true);
    this._fincan(g, cx, y1, false);
  }

  _fincan(g, x, y, ters) {
    const R = this.fR, rc = this.rc, dpr = this.dpr;
    g.save();
    g.translate(x, y);
    if (ters) g.rotate(Math.PI);
    const p = g.createRadialGradient(-R * 0.25, -R * 0.3, 0, 0, 0, R * 1.25);
    p.addColorStop(0, "#ffffff"); p.addColorStop(1, "#e4ddd3");
    g.shadowColor = "rgba(42,29,22,.38)"; g.shadowBlur = 7 * dpr; g.shadowOffsetY = 3 * dpr;
    g.fillStyle = p; g.strokeStyle = "#d3c9bb"; g.lineWidth = 1.5;
    this._yol(g, R * 0.8, -R * 0.21, R * 0.64, R * 0.42, R * 0.21); // kulp
    g.fill();
    g.shadowColor = "transparent";
    g.stroke();
    g.shadowColor = "rgba(42,29,22,.38)";
    g.beginPath(); g.arc(0, 0, R, 0, TAM); g.fill();
    g.shadowColor = "transparent";
    g.stroke();
    const k = g.createRadialGradient(-rc * 0.1, -rc * 0.16, 0, 0, 0, rc);
    k.addColorStop(0, "#d8a86e"); k.addColorStop(0.55, "#a8713f"); k.addColorStop(1, "#5c3520");
    g.fillStyle = k;
    g.beginPath(); g.arc(0, 0, rc, 0, TAM); g.fill();
    g.strokeStyle = "rgba(243,217,176,.55)"; g.lineWidth = 3; g.lineCap = "round";
    g.beginPath(); g.arc(0, 0, rc * 0.72, Math.PI * 1.05, Math.PI * 1.4); g.stroke();
    g.restore();
  }

  // Tabaklar ve şeker de bir kez çizilir; her karede yalnızca kopyalanır
  _resimHazirla() {
    const { dpr, pR, sR } = this;
    this.tabakR = RENK.map(renk => {
      const s = (pR + 10) * 2, c = document.createElement("canvas");
      c.width = c.height = Math.ceil(s * dpr);
      const g = c.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.translate(s / 2, s / 2);
      const p = g.createRadialGradient(-pR * 0.3, -pR * 0.35, 0, 0, 0, pR * 1.2);
      p.addColorStop(0, "#ffffff"); p.addColorStop(1, "#e7e1d8");
      g.shadowColor = "rgba(42,29,22,.4)"; g.shadowBlur = 7 * dpr; g.shadowOffsetY = 3 * dpr;
      g.fillStyle = p; g.beginPath(); g.arc(0, 0, pR, 0, TAM); g.fill();
      g.shadowColor = "transparent";
      g.strokeStyle = "#cfc6b9"; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = renk; g.lineWidth = pR * 0.15;
      g.beginPath(); g.arc(0, 0, pR * 0.82, 0, TAM); g.stroke();
      g.fillStyle = "#f6f2ec"; g.strokeStyle = "#d6cec2"; g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, 0, pR * 0.48, 0, TAM); g.fill(); g.stroke();
      g.fillStyle = renk;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        g.beginPath(); g.arc(Math.cos(a) * pR * 0.65, Math.sin(a) * pR * 0.65, pR * 0.065, 0, TAM); g.fill();
      }
      g.beginPath(); g.arc(0, 0, pR * 0.14, 0, TAM); g.fill();
      return { c, s };
    });

    const a = sR * 1.7, s = Math.ceil(a * 1.45 + 16);
    const seker = document.createElement("canvas");
    seker.width = seker.height = Math.ceil(s * dpr);
    let g = seker.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(s / 2, s / 2);
    const lg = g.createLinearGradient(-a / 2, -a / 2, a / 2, a / 2);
    lg.addColorStop(0, "#ffffff"); lg.addColorStop(1, "#e3ddd1");
    this._yol(g, -a / 2, -a / 2, a, a, a * 0.2);
    g.fillStyle = lg; g.fill();
    g.strokeStyle = "#d4ccbe"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "#ffffff";
    this._yol(g, -a * 0.34, -a * 0.34, a * 0.38, a * 0.16, a * 0.08); g.fill();
    g.fillStyle = "rgba(160,150,135,.55)";
    [[0.17, 0.12], [-0.12, 0.25], [0.25, -0.2], [-0.25, -0.04], [0.04, -0.08], [0.28, 0.28], [-0.3, 0.3]].forEach(([u, v]) => {
      g.beginPath(); g.arc(u * a, v * a, Math.max(0.7, a * 0.035), 0, TAM); g.fill();
    });
    // gölge ayrı: şeker dönerken gölgesi hep aşağı düşsün
    const golge = document.createElement("canvas");
    golge.width = golge.height = Math.ceil(s * dpr);
    g = golge.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(s / 2, s / 2);
    g.shadowColor = "rgba(42,29,22,.42)"; g.shadowBlur = 6 * dpr; g.shadowOffsetX = 1000 * dpr;
    g.fillStyle = "#000";
    this._yol(g, -a / 2 - 1000, -a / 2, a, a, a * 0.2); g.fill();
    this.sekerR = { c: seker, g: golge, s };
  }

  _sekerCiz(x, y, aci, olcek, alfa) {
    const c = this.ctx, R = this.sekerR, s = R.s * olcek;
    c.save(); c.globalAlpha = alfa; c.translate(x, y + 2.5 * olcek); c.rotate(aci); c.drawImage(R.g, -s / 2, -s / 2, s, s); c.restore();
    c.save(); c.globalAlpha = alfa; c.translate(x, y); c.rotate(aci); c.drawImage(R.c, -s / 2, -s / 2, s, s); c.restore();
  }

  // Her oyuncunun kendi sol alt köşesi: alttaki için ekranın sol altı, üstteki için (180° dönük) sağ üstü
  _skorCiz(i) {
    const c = this.ctx, r = 21;
    const b = 1 + 0.35 * Math.max(0, 1 - (this.zaman - this.puanT[i]) / 0.45);
    c.save();
    if (i === 1) { c.translate(this.W, this.H); c.rotate(Math.PI); }
    c.translate(this.x0 + 31, this.y1 - 31);
    c.save();
    c.scale(b, b);
    c.globalAlpha = 0.92; c.fillStyle = RENK[i];
    c.beginPath(); c.arc(0, 0, r, 0, TAM); c.fill();
    c.globalAlpha = 1; c.fillStyle = "#fff";
    c.font = `700 25px ${this.baslikAile}`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(String(this.skor[i]), 0, 1.5);
    c.restore();
    c.font = `700 15px ${this.yaziAile}`; c.textAlign = "left"; c.textBaseline = "middle";
    c.shadowColor = "rgba(42,29,22,.55)"; c.shadowBlur = 3 * this.dpr;
    c.fillStyle = "#fbf3e6";
    c.fillText("Siz", r + 8, 1);
    c.restore();
  }

  _ciz() {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.drawImage(this.arka, 0, 0, this.W, this.H);

    // skor masanın üstüne işli: şeker ve tabaklar üstünden geçer
    if (OYUN_FAZLARI.includes(this.faz) || (this.faz === "durdu" && this.onceki !== "hazir")) {
      this._skorCiz(0); this._skorCiz(1);
    }

    const baslangic = this.faz === "hazir" || (this.faz === "durdu" && this.onceki === "hazir");
    this.tabak.forEach((t, i) => {
      if (baslangic) {
        c.beginPath();
        if (this.hazir[i]) {
          c.arc(t.x, t.y, this.halkaR, 0, TAM);
          c.fillStyle = i ? "rgba(192,57,43,.2)" : "rgba(47,109,181,.22)"; c.fill();
          c.lineWidth = 5; c.strokeStyle = RENK[i]; c.stroke();
        } else {
          c.arc(t.x, t.y, this.halkaR + Math.sin(this.zaman * 4) * 2, 0, TAM);
          c.fillStyle = "rgba(251,243,230,.1)"; c.fill();
          c.setLineDash([7, 7]); c.lineDashOffset = -this.zaman * 18;
          c.lineWidth = 4; c.strokeStyle = "rgba(251,243,230,.95)"; c.stroke();
          c.setLineDash([]);
        }
      } else if (this.parmak[i] !== null) {
        c.beginPath(); c.arc(t.x, t.y, this.pR + 11, 0, TAM);
        c.fillStyle = i ? "rgba(192,57,43,.18)" : "rgba(47,109,181,.2)"; c.fill();
      }
    });

    const s = this.seker;
    if (this.gol) {
      const gl = this.gol, k = Math.min(1, gl.t / 0.35), e = 1 - (1 - k) * (1 - k);
      [0, 0.16].forEach(gec => {
        const q = (gl.t - 0.18 - gec) / 0.6;
        if (q <= 0 || q >= 1) return;
        c.beginPath(); c.arc(gl.fx, gl.fy, this.rc * (0.25 + 0.65 * q), 0, TAM);
        c.lineWidth = 2; c.strokeStyle = `rgba(243,217,176,${(0.75 * (1 - q)).toFixed(3)})`; c.stroke();
      });
      const alfa = gl.t < 0.3 ? 1 : Math.max(0, 1 - (gl.t - 0.3) / 0.35);
      if (alfa > 0) this._sekerCiz(gl.x + (gl.fx - gl.x) * e, gl.y + (gl.fy - gl.y) * e, gl.a + k * 1.2, 1 - 0.45 * e, alfa);
    } else if (!s.gizli) {
      this.iz.forEach((p, k) => this._sekerCiz(p.x, p.y, p.a, 0.75 + k * 0.05, 0.1 + k * 0.07));
      this._sekerCiz(s.x, s.y, s.a, 1, 1);
    }

    this.tabak.forEach((t, i) => {
      const T = this.tabakR[i];
      c.drawImage(T.c, t.x - T.s / 2, t.y - T.s / 2, T.s, T.s);
    });

    if (this.konfeti.length) {
      const r = this.sR;
      for (const b of this.konfeti) {
        c.save();
        c.globalAlpha = b.t < 1.3 ? 1 : Math.max(0, 1 - (b.t - 1.3) / 0.6);
        c.translate(b.x, b.y); c.rotate(b.a);
        c.fillStyle = "#6b3f22";
        c.beginPath(); c.ellipse(0, 0, r * 0.5, r * 0.72, 0, 0, TAM); c.fill();
        c.strokeStyle = "#3d2415"; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(0, -r * 0.6); c.bezierCurveTo(-r * 0.25, -r * 0.2, r * 0.25, r * 0.2, 0, r * 0.6); c.stroke();
        c.restore();
      }
    }
  }
}
