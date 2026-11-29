// Şeker Hokeyi — aynı masadaki iki kişi için tek telefonda karşılıklı oyun. Sanal Garson v6.1 (kaşıklı sürüm, bekletme kuralı)
// Telefon masanın ortasında yatar. Alt yarı mavi oyuncunun (0), üst yarı kırmızı oyuncunun (1).
// Parmak kaşığın sapının ucunu tutar; şekere oval kısımla vurulur. Kaşık hızlı çekilince savrulur.
// Şeker karşıdaki fincana düşerse o fincanın önündeki 5 parçalı yayın bir parçası dolar (sayı yok).
// Fincanın sahibi kendi fincanına dokunup kaşığı sağa sola sürükleyerek şekeri eritir; 5 gidiş gelişte bir şeker erir
// ve yaydaki parça eski rengine döner. Kaşık kahvedeyken şekere çarpmaz: kale boş kalır.
// Fincanında 5 şeker biriken (yayı dolan) kaybeder.
// Bekletme kuralı: şeker 10 saniye bir oyuncunun yarısından çıkmazsa (tutulsa da beklese de) rakibin yarısına geçer.
// Son 3 saniyede şekerin çevresinde o yarının renginde boşalan bir halka ve her saniye kısa bir "tık" var.
// Şeker kendi yarısında durmuşken (ya da çok yavaşken) fincanındaki şekeri eritmeye giden oyuncu şekeri hemen rakibe verir.
// Bu dosya yalnızca çizim, fizik ve ses yapar. Yazılar ve düğmeler React tarafında: App.jsx → HokeyOyunu.
//
// Kullanım: const oyun = new SekerHokeyi(kap, { onState, ses });  …  oyun.destroy();
//   kap     : oyunun çizileceği öğe (boyutu CSS verir, tuval onu kaplar)
//   onState : durum değişince çağrılır → { faz, onceki, seker, hazir, sayac, kazanan, yatay, metinH, metinUst }
//             seker   : [alttakinin, üsttekinin] fincanındaki şeker sayısı (eriyen şeker bitene dek sayılır)
//             metinH  : orta çizgiyle başlangıçtaki kaşığın ucu arasındaki boşluk (px) — React başlık yazısını buraya sığdırır
//             metinUst: yazı orta çizgiden en az bu kadar aşağıda başlar (orta daire ve şeker kapanmasın)
//   ses     : AudioContext ya da null. iPhone sesi yalnızca bir dokunuşun içinde açar; bağlamı düğmeye basılırken kurun.
// Fazlar: hazir (iki oyuncunun da kendi yarısına dokunması beklenir) → geri (3-2-1) → oyun ⇄ gol → bitti
//         durdu: menü düğmesi, sekme değişimi ya da telefon yan döndüğünde. devam() kaldığı yerden sürdürür.

const SINIR = 5;                                  // fincanında bu kadar şeker biriken kaybeder (yay 5 parça)
const GIDIS_GELIS = 5;                            // bir şekeri eritmek için kaşığı kahvede kaç kez gidip getirmek gerekir
const RENK = ["#2f6db5", "#c0392b"];
const ESNEKLIK = { duvar: 0.86, kasik: 0.9 };     // çarpmadan sonra hızın korunan payı
const SURTUNME = 0.45;                            // şekerin yavaşlaması (1/sn)
const SAYAC_ADIM = 0.75;                          // 3-2-1 sayacının her adımı (sn)
const GOL_SURE = 0.95;                            // şekerin fincana düşme gösterisi (sn)
const GECIS = 0.15;                               // kaşığın kahveye dalıp çıkma süresi (yalnız görüntü)
const BEKLEME = 10;                               // şeker bir oyuncunun yarısında bu kadar saniye kalırsa rakibin yarısına geçer
const UYARI = 3;                                  // son bu kadar saniyede şekerin çevresinde geri sayım halkası ve "tık"
const AKTARIM_SURE = 0.6;                         // şekerin rakibe geçme gösterisi (sn)
const DURGUN = 0.03;                              // şeker bu hızın altında "durmuş" sayılır: en yüksek hızın %3'ü (375 genişlikte ≈ 44 px/sn)
// Savrulma: kaşık, parmağın yana hızına göre geride kalır (yay gibi), durunca öne fırlar
const SALINIM = { yay: 260, sonum: 14, kazanc: 0.0009, en: 0.75 };
const TABAN = [0, Math.PI];                       // kaşığın dinlenme yönü: alttaki yukarı, üstteki aşağı bakar
const OYUN_FAZLARI = ["geri", "oyun", "gol"];
const TAM = Math.PI * 2;
// fincandaki şekerlerin yeri (kahvenin görünen yarısında; ölçeklenir) ve duruş açıları
const KUP = [[-17, -22], [12, -28], [-2, -8], [25, -11], [-29, -6]];
const KUP_ACI = [0.2, -0.35, 0.6, -0.14, 0.38];

const kis = (v, a, b) => Math.max(a, Math.min(b, v));
const sus = p => { if (p && typeof p.catch === "function") p.catch(() => {}); };
const yeniTuval = (w, h) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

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

    this.dolu = [0, 0];               // her oyuncunun fincanındaki şeker; karıştırdıkça kesirli azalır
    this.dolT = [-9, -9];             // yaydaki parçanın son dolduğu an (kısa parlama)
    this.hazir = [false, false];
    this.faz = "hazir";
    this.onceki = null;
    this.sayac = 0;
    this.sayT = 0;
    this.kazanan = null;
    this.yatay = false;
    this.parmak = [null, null];       // her yarıda kaşığı tutan parmağın kimliği
    // x, y: sapın ucu (parmağın tuttuğu yer); th: kaşığın yönü; fi, w: savrulma açısı ve hızı
    this.kasik = [0, 1].map(i => ({
      x: 0, y: 0, tx: 0, ty: 0, ox: 0, oy: 0, vx: 0, vy: 0, th: TABAN[i], oth: TABAN[i], fi: 0, w: 0,
      karistir: false, kx: 0, ky: 0, yon: 0, kosu: 0, karT: -9, gecis: null,
    }));
    this.seker = { x: 0, y: 0, vx: 0, vy: 0, a: 0.2, w: 0, gizli: false };
    this.iz = [];
    this.gol = null;
    this.bekle = { taraf: -1, t: 0, uyari: 0 }; // şeker hangi yarıda (0 alt, 1 üst, -1 tam ortada) ve kaç saniyedir orada
    this.aktarim = null;                         // süre dolunca şekerin rakibe geçme gösterisi
    this.konfeti = [];
    this.sonSes = {};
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
    this.dolu = [0, 0];
    this.dolT = [-9, -9];
    this.hazir = [false, false];
    this.kazanan = null;
    this.faz = "hazir";
    this.onceki = null;
    this.sayac = 0;
    this.gol = null;
    this.konfeti = [];
    this.aktarim = null;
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
    this.fR = kis(k * 0.144, 36, 67);  // fincanın dış yarıçapı (29 Kasım: %10 küçük — gol çok kolaydı)
    this.rc = this.fR * 0.84;          // kahvenin yarıçapı: şeker buraya girerse fincana düşer
    this.sR = kis(k * 0.035, 9, 16);   // şeker (çarpışma yarıçapı)
    // Kaşık (375 × 667'de: boy 99 px, oval kısım 31 × 38 px). 29 Kasım: Murat'ın isteğiyle boy %15 uzun, kepçe %10 geniş
    const q = kis(k / 373.5, 0.8, 1.35);
    this.q = q;
    this.kb = 79.9 * q;                // sapın ucundan oval kısmın ortasına (boy 86 → 98.9)
    this.kw = 15.4 * q;                // oval kısmın yarı eni (14 → 15.4)
    this.kl = 19 * q;                  // oval kısmın yarı boyu
    this.kTop = this.kb + this.kl;     // kaşığın boyu
    // çarpışma: [başlangıç, bitiş (sap ucundan uzaklık), kalınlık] — sap ve oval kısım
    this.kParca = [[0, this.kb - this.kl, 4.5 * q], [this.kb - (this.kl - this.kw), this.kb + (this.kl - this.kw), this.kw]];
    this.x0 = 12; this.x1 = W - 12;
    // Masa ekranın kenarına kadar uzanır; fincanın dış kısmı ekran kenarında kesilir, kale (kahve) aynı kalır
    this.y0 = 12; this.y1 = H - this.y0;
    this.cx = W / 2; this.mid = H / 2;
    this.yari = this.y1 - this.mid;
    this.kR = Math.max(16, this.sR * 1.8);               // tepsinin köşe yuvarlaklığı
    const alanH = this.y1 - this.y0;
    this.vMax = alanH * 2.3;                              // şekerin en yüksek hızı (px/sn)
    this.vTabak = alanH * 5;                              // kaşığın parmağa yetişme hızı (px/sn)
    this.evY = kis(this.yari - this.fR - 22 * q, this.kTop + 4, this.yari); // başlangıçta sap ucunun orta çizgiye uzaklığı
    this.halkaR = 20 * q;
    this.metinH = Math.max(0, this.evY - this.kTop - 10);
    this.metinUst = Math.round(this.fR * 0.8 + 8);         // yazı orta daireden (ve şekerden) aşağıda başlar
    // bir şekeri eritmek: oval kısım kahvede neredeyse uçtan uca 5 kez gidip gelmeli
    this.erimeYol = GIDIS_GELIS * 2 * (2 * this.rc * 0.7) * 0.85;

    if (!ilk && eskiW && eskiH) {
      const sx = W / eskiW, sy = H / eskiH;
      for (const t of this.kasik) { t.x *= sx; t.y *= sy; t.tx *= sx; t.ty *= sy; t.ox = t.x; t.oy = t.y; t.kx *= sx; t.ky *= sy; t.gecis = null; }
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

  _fincanY(i) { return i === 0 ? this.y1 : this.y0; }

  _yerlestir() {
    this.kasik.forEach((k, i) => {
      const y = this.mid + (i === 0 ? 1 : -1) * this.evY;
      Object.assign(k, { x: this.cx, tx: this.cx, ox: this.cx, y, ty: y, oy: y, vx: 0, vy: 0,
        th: TABAN[i], oth: TABAN[i], fi: 0, w: 0, karistir: false, yon: 0, kosu: 0, karT: -9, gecis: null });
    });
    Object.assign(this.seker, { x: this.cx, y: this.mid, vx: 0, vy: 0, w: 0 });
    this.bekle = { taraf: -1, t: 0, uyari: 0 };
    this.iz = [];
  }

  // Sap ucu kendi yarısında kalır; oval kısım orta çizgiyi geçemesin diye ucu orta çizgiden en az kaşık boyu uzakta
  _sinirla(i, x, y) {
    x = kis(x, this.x0 + 4, this.x1 - 4);
    const ic = this.mid + this.kTop * 0.95, dis = this.H - 6;
    y = i === 0 ? kis(y, ic, dis) : kis(y, this.H - dis, this.H - ic);
    return [x, y];
  }

  _bildir() {
    this.onState({
      faz: this.faz, onceki: this.onceki, seker: this.dolu.map(d => Math.ceil(d - 1e-6)), hazir: this.hazir.slice(),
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
    // maç bittiyse: konfeti uçarken, biri kaşığını oynatırken ya da kaşık henüz parmağa yetişmemişken
    return this.konfeti.length > 0 || this.parmak[0] !== null || this.parmak[1] !== null
      || this.kasik.some((k, i) => {
        if (k.karistir || k.gecis) return !!k.gecis;
        const [hx, hy] = this._sinirla(i, k.tx, k.ty);
        return Math.abs(hx - k.x) + Math.abs(hy - k.y) > 0.5 || Math.abs(k.fi) > 0.01;
      });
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

    // Kaşıklar: parmak kendi fincanının üstündeyse kaşık kahveye dalar (karıştırma), değilse sapın ucu parmağı izler
    const adim = this.vTabak * dt;
    this.kasik.forEach((k, i) => {
      k.ox = k.x; k.oy = k.y; k.oth = k.th;
      const fy = this._fincanY(i);
      if (Math.hypot(k.tx - this.cx, k.ty - fy) < this.fR) this._karistir(k, i, fy);
      else {
        if (k.karistir) {
          k.karistir = false;
          k.gecis = { t: 0, x: k.x, y: k.y, th: k.th };
          k.fi = 0; k.w = 0; k.th = TABAN[i]; k.oth = k.th;
        }
        const [hx, hy] = this._sinirla(i, k.tx, k.ty);
        const dx = hx - k.x, dy = hy - k.y, d = Math.hypot(dx, dy);
        if (d > adim) { k.x += dx / d * adim; k.y += dy / d * adim; } else { k.x = hx; k.y = hy; }
        k.vx = dt > 0 ? (k.x - k.ox) / dt : 0;
        k.vy = dt > 0 ? (k.y - k.oy) / dt : 0;
        // savrulma: yana hızlı gidince oval kısım geride kalır, durunca yay gibi öne fırlar
        const yana = k.vx * (i === 0 ? 1 : -1);
        const hedef = kis(-yana * SALINIM.kazanc, -SALINIM.en, SALINIM.en);
        k.w += (-SALINIM.yay * (k.fi - hedef) - SALINIM.sonum * k.w) * dt;
        k.fi = kis(k.fi + k.w * dt, -1.1, 1.1);
        k.th = TABAN[i] + k.fi;
      }
      if (k.gecis) { k.gecis.t += dt; if (k.gecis.t >= GECIS) k.gecis = null; }
    });

    if (this.faz === "oyun") { this._sekerAdim(dt); if (this.faz === "oyun") this._bekleme(dt); }
    else if (this.faz === "gol") { this.gol.t += dt; if (this.gol.t >= GOL_SURE) this._golBitti(); }
    if (this.aktarim) { this.aktarim.t += dt; if (this.aktarim.t >= AKTARIM_SURE) this.aktarim = null; }
    if (this.faz !== "oyun" && this.faz !== "gol") this.kasik.forEach((k, i) => this._kasikCek(k, i)); // şeker dururken kaşık onu itemez

    if (this.konfeti.length) {
      const f = Math.exp(-2.4 * dt);
      for (const b of this.konfeti) { b.t += dt; b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; }
      this.konfeti = this.konfeti.filter(b => b.t < 1.9);
    }
  }

  // Kaşık kahvede: oval kısım parmağın olduğu yerde (kahvenin içinde kalır), sap fincanın kenarından masaya uzanır.
  // Oval kısmın sağa sola her hareketi şekeri eritir; yön değiştirince kaşık fincana değer ("çın").
  _karistir(k, i, fy) {
    const rmax = this.rc * 0.7;
    let bx = k.tx - this.cx, by = k.ty - fy;
    const bd = Math.hypot(bx, by);
    if (bd > rmax) { bx *= rmax / bd; by *= rmax / bd; }
    by = i === 0 ? Math.min(by, 4) : Math.max(by, -4); // kahvenin görünen yarısında
    const kx = this.cx + bx, ky = fy + by;
    if (!k.karistir) {
      k.karistir = true;
      k.gecis = { t: 0, x: k.x, y: k.y, th: k.th };
      k.kx = kx; k.ky = ky; k.yon = 0; k.kosu = 0;
    }
    const dx = kx - k.kx;
    k.kx = kx; k.ky = ky;
    k.th = TABAN[i] + Math.PI + 0.45 + (bx / this.rc) * 0.35;
    k.oth = k.th;
    k.x = kx - this.kb * Math.sin(k.th);
    k.y = ky + this.kb * Math.cos(k.th);
    k.ox = k.x; k.oy = k.y; k.vx = 0; k.vy = 0; k.fi = 0; k.w = 0;
    if (Math.abs(dx) < 0.3) return;
    k.karT = this.zaman;
    const yon = Math.sign(dx);
    if (yon !== k.yon) {
      if (k.kosu >= 8 * this.q) this._sesCal("cin");
      k.yon = yon; k.kosu = 0;
    }
    k.kosu += Math.abs(dx);
    if (this.dolu[i] > 0 && OYUN_FAZLARI.includes(this.faz) && !(this.gol && this.gol.son)) {
      const once = Math.ceil(this.dolu[i] - 1e-6);
      this.dolu[i] = Math.max(0, this.dolu[i] - Math.abs(dx) / this.erimeYol);
      if (Math.ceil(this.dolu[i] - 1e-6) < once) { this._sesCal("eridi"); this._bildir(); }
    }
  }

  // Hızlı şeker kaşığın içinden geçmesin diye kare küçük adımlara bölünür
  _sekerAdim(dt) {
    const s = this.seker;
    let yol = Math.hypot(s.vx, s.vy) * dt;
    for (const k of this.kasik) yol = Math.max(yol, Math.hypot(k.x - k.ox, k.y - k.oy) + Math.abs(k.th - k.oth) * this.kTop);
    const n = Math.min(16, Math.max(1, Math.ceil(yol / (this.sR * 0.5))));
    const h = dt / n, sur = Math.exp(-SURTUNME * h), don = Math.exp(-1.6 * h);
    for (let a = 1; a <= n; a++) {
      s.x += s.vx * h; s.y += s.vy * h;
      s.vx *= sur; s.vy *= sur;
      s.a += s.w * h; s.w *= don;
      const f = a / n;
      this.kasik.forEach((k, i) => {
        if (k.karistir) return; // kaşık kahvede: şekere çarpmaz, kale boş
        this._kasikCarp(s, k, i, k.ox + (k.x - k.ox) * f, k.oy + (k.y - k.oy) * f, k.oth + (k.th - k.oth) * f);
      });
      if (this._kaleMi()) return;
      this._duvar(s);
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v < 4) { s.vx = 0; s.vy = 0; }
    if (v > this.vMax * 0.45) this.iz.push({ x: s.x, y: s.y, a: s.a }); else if (this.iz.length) this.iz.shift();
    if (this.iz.length > 4) this.iz.shift();
    this.kasik.forEach((k, i) => this._kasikCek(k, i));
  }

  // Şeker ile kaşığın bir parçası (sap ya da oval kısım: kalın bir çizgi) çarpışır.
  // Kaşık dönerken uçtaki nokta daha hızlı gider: değdiği noktanın hızı = sapın hızı + dönüş × uzaklık
  _kasikCarp(s, k, i, px, py, th) {
    const dx = Math.sin(th), dy = -Math.cos(th);
    for (const [s1, s2, r] of this.kParca) {
      const ax = px + dx * s1, ay = py + dy * s1;
      const t = kis((s.x - ax) * dx + (s.y - ay) * dy, 0, s2 - s1);
      const qx = ax + dx * t, qy = ay + dy * t, uz = s1 + t;
      let nx = s.x - qx, ny = s.y - qy;
      const d = Math.hypot(nx, ny), en = this.sR + r;
      if (d >= en) continue;
      if (d > 1e-6) { nx /= d; ny /= d; } else { nx = Math.cos(th); ny = Math.sin(th); }
      s.x = qx + nx * en; s.y = qy + ny * en;
      const cvx = k.vx + uz * k.w * Math.cos(th), cvy = k.vy + uz * k.w * Math.sin(th);
      const rvx = s.vx - cvx, rvy = s.vy - cvy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        s.vx -= (1 + ESNEKLIK.kasik) * vn * nx;
        s.vy -= (1 + ESNEKLIK.kasik) * vn * ny;
        s.w += (rvy * nx - rvx * ny) / this.sR * 0.12;
        this._sesCal("vurus", -vn / this.vMax);
      }
    }
    const v = Math.hypot(s.vx, s.vy);
    if (v > this.vMax) { s.vx *= this.vMax / v; s.vy *= this.vMax / v; }
  }

  // Şeker duvara sıkışıp kaşığın altında kalırsa kaşık geri çekilir
  _kasikCek(k, i) {
    const s = this.seker;
    if (s.gizli || k.karistir) return;
    const dx = Math.sin(k.th), dy = -Math.cos(k.th);
    for (const [s1, s2, r] of this.kParca) {
      const ax = k.x + dx * s1, ay = k.y + dy * s1;
      const t = kis((s.x - ax) * dx + (s.y - ay) * dy, 0, s2 - s1);
      const qx = ax + dx * t, qy = ay + dy * t;
      let nx = s.x - qx, ny = s.y - qy;
      const d = Math.hypot(nx, ny), en = this.sR + r;
      if (d >= en) continue;
      if (d > 1e-6) { nx /= d; ny /= d; } else { nx = 0; ny = i === 0 ? -1 : 1; }
      [k.x, k.y] = this._sinirla(i, k.x - nx * (en - d), k.y - ny * (en - d));
    }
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

  _kaleMi() {
    const s = this.seker, esik = this.rc - this.sR * 0.2;
    if (Math.hypot(s.x - this.cx, s.y - this.y0) < esik) { this._golOldu(0, this.y0); return true; } // üstteki fincana: kırmızının fincanı doldu
    if (Math.hypot(s.x - this.cx, s.y - this.y1) < esik) { this._golOldu(1, this.y1); return true; } // alttaki fincana: mavinin fincanı doldu
    return false;
  }

  _golOldu(atan, fy) {
    const s = this.seker, sahip = 1 - atan;
    this.gol = { t: 0, atan, sahip, x: s.x, y: s.y, fx: this.cx, fy, a: s.a, son: false };
    this.faz = "gol";
    this.dolu[sahip] = Math.min(SINIR, this.dolu[sahip] + 1);
    this.dolT[sahip] = this.zaman;
    if (this.dolu[sahip] >= SINIR - 1e-6) this.gol.son = true; // yay doldu: bu şeker maçı bitirir
    s.vx = 0; s.vy = 0; s.w = 0;
    this.iz = [];
    this.bekle = { taraf: -1, t: 0, uyari: 0 }; // yeni şeker kimin yarısına konursa onun süresi sıfırdan başlar
    this._sesCal("plop");
    try { if (navigator.vibrate) navigator.vibrate(70); } catch (e) { /* iPhone titreşimi desteklemez */ }
    this._bildir();
  }

  _golBitti() {
    const { atan, sahip, son } = this.gol;
    this.gol = null;
    if (son) {
      this.faz = "bitti";
      this.kazanan = atan;
      this.seker.gizli = true;
      this._konfetiSac(atan);
      this._sesCal("zafer");
    } else {
      // fincanına şeker düşen, yeni şekeri kendi yarısında alır
      Object.assign(this.seker, { x: this.cx, y: this.mid + (sahip === 0 ? 1 : -1) * this.yari * 0.32, vx: 0, vy: 0, w: 0 });
      this.faz = "oyun";
    }
    this._bildir();
  }

  // Bekletme kuralı (gerçek hava hokeyindeki gibi): şeker orta çizgiyi geçmeden 10 saniye bir yarıda kalırsa rakibe geçer.
  // Süre yalnızca şeker orta çizgiyi geçince sıfırlanır; kendi yarında vurmak süreyi durdurmaz.
  _bekleme(dt) {
    const s = this.seker, b = this.bekle;
    const taraf = s.y > this.mid ? 0 : s.y < this.mid ? 1 : -1;
    if (taraf !== b.taraf) { b.taraf = taraf; b.t = 0; b.uyari = 0; return; }
    if (taraf < 0) return;
    // Şeker kendi yarında dururken kaşığını fincana sokup şekerini eritmeye gidersen şeker hemen rakibe geçer.
    // İkisi birden eritiyorsa şeker gidip gelmesin: o zaman yalnızca 10 sn kuralı işler.
    const eritiyor = j => this.kasik[j].karistir && this.dolu[j] > 0;
    if (eritiyor(taraf) && !eritiyor(1 - taraf) && Math.hypot(s.vx, s.vy) < this.vMax * DURGUN) { this._aktar(taraf); return; }
    b.t += dt;
    const kalan = BEKLEME - b.t;
    if (kalan <= 0) { this._aktar(taraf); return; }
    const n = Math.ceil(kalan);
    if (n <= UYARI && n !== b.uyari) { b.uyari = n; this._sesCal("uyari"); }
  }

  // Süre doldu ya da oyuncu şekeri bekletip eritmeye gitti: şeker, gol sonrasındaki gibi rakibin yarısında durgun başlar
  _aktar(taraf) {
    const s = this.seker, rakip = 1 - taraf;
    this.aktarim = { t: 0, x: s.x, y: s.y, a: s.a };
    Object.assign(s, { x: this.cx, y: this.mid + (rakip === 0 ? 1 : -1) * this.yari * 0.32, vx: 0, vy: 0, w: 0 });
    this.iz = [];
    this.bekle = { taraf: rakip, t: 0, uyari: 0 };
    this._sesCal("aktar");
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

  /* ── Dokunuş: her yarıda bir parmak; parmak karşı yarıya kaysa da kaşık kendi yarısında kalır ── */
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
    this.kasik[i].tx = x; this.kasik[i].ty = y;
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
    this.kasik[i].tx = x; this.kasik[i].ty = y;
    this._uyan();
  }

  _birak(e) {
    const i = this.parmak.indexOf(e.pointerId);
    if (i >= 0) this.parmak[i] = null;
  }

  /* ── Ses: kısa, alçak sesli (kafede kimseyi rahatsız etmesin) ── */
  _sesCal(tur, guc = 1) {
    const a = this.ses;
    if (!a || a.state === "closed") return;
    const simdi = a.currentTime;
    if (tur === "vurus" || tur === "duvar" || tur === "cin") {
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
      // vurus: metal kaşık şekere değer — ince, kısa "tık"
      if (tur === "vurus") { ton(2300, 2200, 0.05, 0.05 + 0.12 * g); ton(3450, 3300, 0.035, 0.025 + 0.06 * g, "sine", 0.002); }
      else if (tur === "duvar") ton(320, 220, 0.05, 0.03 + 0.07 * g);
      // cin: karıştırırken kaşık fincanın kenarına değer (çay bardağı sesi)
      else if (tur === "cin") { ton(2950, 2900, 0.11, 0.07); ton(4400, 4350, 0.07, 0.03, "sine", 0.003); }
      // eridi: şeker bitti — yumuşak, yükselen iki kabarcık
      else if (tur === "eridi") { ton(420, 900, 0.07, 0.09, "sine", 0, 0.12); ton(700, 1300, 0.05, 0.05, "sine", 0.07, 0.08); }
      else if (tur === "plop") {
        // Sıvıya düşen cisim: kısa boğuk çarpma, ardından perdesi YUKARI kayan "blop" (içeri hapsolan hava kabarcığı)
        // ve küçük bir damla sesi. Perdenin yükselmesi sesi "plop" yapan şeydir; inen perde "piyu" gibi duyulur.
        gurultu(0.03, 0.1, 900);
        ton(240, 760, 0.06, 0.42, "sine", 0.004, 0.16);
        ton(650, 1350, 0.035, 0.1, "sine", 0.095, 0.07);
      }
      // uyari: şekerin rakibe geçmesine 3-2-1 saniye — yumuşak "tık"
      else if (tur === "uyari") ton(1180, 1180, 0.05, 0.06);
      // aktar: süre doldu, şeker rakibin yarısına geçti — yükselen kısa ses
      else if (tur === "aktar") { ton(430, 980, 0.12, 0.08, "sine", 0, 0.18); ton(980, 980, 0.06, 0.04, "sine", 0.12); }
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

    // fincanın önündeki alan (üstündeki 5 parçalı yay her karede çizilir: _gostergeCiz)
    const yay = fR * 1.6;
    [[y0, 0, Math.PI], [y1, Math.PI, TAM]].forEach(([y, b, s]) => {
      g.beginPath(); g.arc(cx, y, yay, b, s);
      g.fillStyle = "rgba(74,46,26,.16)"; g.fill();
    });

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

  // Kaşık ve şeker bir kez çizilir; her karede yalnızca kopyalanır.
  // Kaşık resmi yukarı bakar; sapın ucu (parmağın tuttuğu yer) resmin içinde (ox, oy) noktasındadır.
  _kasikSekli(g, renk, golge) {
    const { q, kb, kw, kl } = this;
    const sap = () => {
      g.beginPath();
      g.moveTo(-5.2 * q, 3 * q);
      g.bezierCurveTo(-5.8 * q, -8 * q, -4.4 * q, -16 * q, -3.3 * q, -22 * q);
      g.lineTo(3.3 * q, -22 * q);
      g.bezierCurveTo(4.4 * q, -16 * q, 5.8 * q, -8 * q, 5.2 * q, 3 * q);
      g.bezierCurveTo(3 * q, 7 * q, -3 * q, 7 * q, -5.2 * q, 3 * q);
      g.closePath();
    };
    const boyun = () => {
      g.beginPath();
      g.moveTo(-3.3 * q, -21 * q); g.lineTo(-2 * q, -(kb - kl * 0.9)); g.lineTo(2 * q, -(kb - kl * 0.9)); g.lineTo(3.3 * q, -21 * q);
      g.closePath();
    };
    const kase = () => { g.beginPath(); g.ellipse(0, -kb, kw, kl, 0, 0, TAM); };
    if (golge) { g.fillStyle = "#000"; sap(); g.fill(); boyun(); g.fill(); kase(); g.fill(); return; }
    const celik = g.createLinearGradient(-3.3 * q, 0, 3.3 * q, 0);
    celik.addColorStop(0, "#8a949c"); celik.addColorStop(0.45, "#eef1f4"); celik.addColorStop(1, "#a3acb4");
    boyun(); g.fillStyle = celik; g.fill();
    const dis = g.createRadialGradient(-kw * 0.3, -kb - kl * 0.35, 0, 0, -kb, kl * 1.15);
    dis.addColorStop(0, "#f7f9fb"); dis.addColorStop(0.6, "#c9d0d6"); dis.addColorStop(1, "#8f99a2");
    kase(); g.fillStyle = dis; g.fill(); g.strokeStyle = "#88929b"; g.lineWidth = 0.8; g.stroke();
    const ic = g.createRadialGradient(kw * 0.25, -kb + kl * 0.3, 0, 0, -kb, kl);
    ic.addColorStop(0, "#eef1f4"); ic.addColorStop(0.65, "#aab3bb"); ic.addColorStop(1, "#7e8890");
    g.beginPath(); g.ellipse(0, -kb + 1.5 * q, kw * 0.74, kl * 0.78, 0, 0, TAM); g.fillStyle = ic; g.fill();
    g.beginPath(); g.ellipse(-kw * 0.3, -kb - kl * 0.3, 2.2 * q, 5 * q, 0, 0, TAM); g.fillStyle = "rgba(255,255,255,.75)"; g.fill();
    sap(); g.fillStyle = renk; g.fill();
    g.beginPath(); g.moveTo(-2.6 * q, 0); g.bezierCurveTo(-3 * q, -8 * q, -2.4 * q, -14 * q, -1.8 * q, -19 * q);
    g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 1.4 * q; g.lineCap = "round"; g.stroke();
  }

  _resimHazirla() {
    const { dpr, sR, q } = this;
    const pad = 10, w = 2 * (this.kw + pad), h = this.kTop + 7 * q + 2 * pad, ox = w / 2, oy = pad + this.kTop;
    this.kasikR = RENK.map(renk => {
      const c = yeniTuval(w * dpr, h * dpr), g = c.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(ox, oy);
      this._kasikSekli(g, renk, false);
      // gölge ayrı: kaşık dönerken gölgesi hep aşağı düşsün
      const gc = yeniTuval(w * dpr, h * dpr), gg = gc.getContext("2d");
      gg.setTransform(dpr, 0, 0, dpr, 0, 0); gg.translate(ox - 1000, oy);
      gg.shadowColor = "rgba(42,29,22,.4)"; gg.shadowBlur = 5 * dpr; gg.shadowOffsetX = 1000 * dpr;
      this._kasikSekli(gg, renk, true);
      return { c, g: gc, w, h, ox, oy };
    });

    const a = sR * 1.7, s = Math.ceil(a * 1.45 + 16);
    const seker = yeniTuval(s * dpr, s * dpr);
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
    const golge = yeniTuval(s * dpr, s * dpr);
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

  // Kaşığın ekranda çizileceği duruş: kahveye dalıp çıkarken kısa bir geçişle
  _poz(k) {
    if (!k.gecis) return { x: k.x, y: k.y, th: k.th };
    const p = kis(k.gecis.t / GECIS, 0, 1), e = 1 - (1 - p) * (1 - p);
    let d = k.th - k.gecis.th;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return { x: k.gecis.x + (k.x - k.gecis.x) * e, y: k.gecis.y + (k.y - k.gecis.y) * e, th: k.gecis.th + d * e };
  }

  _kasikCiz(k, i) {
    const c = this.ctx, R = this.kasikR[i], p = this._poz(k);
    c.save(); c.translate(p.x, p.y + 3 * this.q); c.rotate(p.th); c.drawImage(R.g, -R.ox, -R.oy, R.w, R.h); c.restore();
    c.save(); c.translate(p.x, p.y); c.rotate(p.th); c.drawImage(R.c, -R.ox, -R.oy, R.w, R.h); c.restore();
  }

  // Fincanın önündeki 5 parçalı yay: fincana düşen her şeker bir parçayı rakibin rengiyle doldurur,
  // karıştırdıkça son parça yavaş yavaş eski rengine döner
  _gostergeCiz(i) {
    const c = this.ctx, fy = this._fincanY(i), r = this.fR * 1.6, dol = this.dolu[i];
    const bas = i === 0 ? Math.PI : 0, parca = Math.PI / SINIR, ara = 0.052;
    const parla = Math.max(0, 1 - (this.zaman - this.dolT[i]) / 0.5), sonParca = Math.ceil(dol - 1e-6) - 1;
    c.lineCap = "butt";
    for (let j = 0; j < SINIR; j++) {
      const a1 = bas + j * parca + ara, a2 = bas + (j + 1) * parca - ara;
      c.beginPath(); c.arc(this.cx, fy, r, a1, a2);
      c.strokeStyle = "rgba(42,29,22,.3)"; c.lineWidth = 10; c.stroke();
      c.strokeStyle = "rgba(246,232,212,.6)"; c.lineWidth = 3; c.stroke();
      const fr = kis(dol - j, 0, 1);
      if (fr > 0) {
        c.beginPath(); c.arc(this.cx, fy, r, a1, a1 + (a2 - a1) * fr);
        c.strokeStyle = RENK[1 - i]; c.lineWidth = 7 + (j === sonParca ? parla * 5 : 0); c.stroke();
      }
    }
  }

  // Fincandaki şekerler: eriyen (son) şeker küçülür
  _kupCiz(i) {
    const dol = this.dolu[i], toplam = Math.ceil(dol - 1e-6);
    let n = toplam;
    if (n <= 0) return;
    if (this.gol && this.gol.sahip === i && this.gol.t < 0.33) n--; // yeni şeker henüz düşüyor
    const fy = this._fincanY(i), yon = i === 0 ? 1 : -1, q = this.q;
    for (let j = 0; j < n; j++) {
      const kesir = j === toplam - 1 ? kis(dol - j, 0, 1) : 1;
      const x = this.cx + KUP[j][0] * q * yon, y = fy + KUP[j][1] * q * yon;
      this._sekerCiz(x, y, KUP_ACI[j], 0.62 * (0.35 + 0.65 * kesir), 0.95);
    }
  }

  // Kaşık kahvedeyken: kahvenin içinde kalan kısmı kahve rengine bürünür, şekerler üstte yüzer, girdap döner
  _kahveCiz(k, i) {
    const c = this.ctx, fy = this._fincanY(i), rc = this.rc;
    c.save();
    c.beginPath(); c.arc(this.cx, fy, rc, 0, TAM); c.clip();
    c.fillStyle = "rgba(92,53,32,.42)"; c.fillRect(this.cx - rc, fy - rc, rc * 2, rc * 2);
    const canli = kis(1 - (this.zaman - k.karT) / 0.6, 0, 1);
    if (canli > 0) {
      const don = this.zaman * 4 * (k.yon || 1);
      c.lineWidth = 1.6; c.lineCap = "round";
      c.strokeStyle = `rgba(232,201,154,${(0.55 * canli).toFixed(3)})`;
      c.beginPath(); c.arc(this.cx, fy, rc * 0.55, don, don + 1.4); c.stroke();
      c.strokeStyle = `rgba(232,201,154,${(0.4 * canli).toFixed(3)})`;
      c.beginPath(); c.arc(this.cx, fy, rc * 0.82, -don + 1, -don + 2.2); c.stroke();
    }
    c.restore();
  }

  // Bekletme süresi: son 3 saniyede şekerin çevresinde, yarının sahibinin renginde boşalan halka
  _sureCiz() {
    const b = this.bekle, kalan = BEKLEME - b.t;
    if (this.faz !== "oyun" || b.taraf < 0 || kalan >= UYARI) return;
    const c = this.ctx, s = this.seker, r = this.sR * 1.95;
    const bas = b.taraf === 0 ? -Math.PI / 2 : Math.PI / 2; // halka oyuncunun kendi gördüğü üst noktadan başlar
    const atim = 1 + 0.3 * Math.max(0, 1 - (Math.ceil(kalan) - kalan) / 0.25); // her saniyenin başında kısa kalınlaşma
    c.save();
    c.beginPath(); c.arc(s.x, s.y, r, 0, TAM);
    c.fillStyle = "rgba(251,243,230,.2)"; c.fill();
    c.lineWidth = 6; c.strokeStyle = "rgba(42,29,22,.28)"; c.stroke();
    c.beginPath(); c.arc(s.x, s.y, r, bas, bas + TAM * kis(kalan / UYARI, 0, 1));
    c.lineWidth = 4 * atim; c.lineCap = "round"; c.strokeStyle = RENK[b.taraf]; c.stroke();
    c.restore();
  }

  // Süre dolunca: şeker eski yerinde söner, yeni yerinde halkalar açılır
  _aktarimCiz() {
    const ak = this.aktarim;
    if (!ak) return;
    const c = this.ctx, s = this.seker, g = 1 - ak.t / 0.35;
    if (g > 0) this._sekerCiz(ak.x, ak.y, ak.a, 0.6 + 0.4 * g, 0.55 * g);
    [0, 0.15].forEach(gec => {
      const q = (ak.t - gec) / 0.45;
      if (q <= 0 || q >= 1) return;
      c.beginPath(); c.arc(s.x, s.y, this.sR * (1.3 + 1.7 * q), 0, TAM);
      c.lineWidth = 2.5; c.strokeStyle = `rgba(251,243,230,${(0.85 * (1 - q)).toFixed(3)})`; c.stroke();
    });
  }

  _ciz() {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.drawImage(this.arka, 0, 0, this.W, this.H);

    for (let i = 0; i < 2; i++) this._gostergeCiz(i);
    this.kasik.forEach((k, i) => { if (!k.karistir) this._kupCiz(i); });

    const baslangic = this.faz === "hazir" || (this.faz === "durdu" && this.onceki === "hazir");
    this.kasik.forEach((k, i) => {
      if (k.karistir) return;
      const p = this._poz(k);
      if (baslangic) {
        c.beginPath();
        if (this.hazir[i]) {
          c.arc(p.x, p.y, this.halkaR, 0, TAM);
          c.fillStyle = i ? "rgba(192,57,43,.2)" : "rgba(47,109,181,.22)"; c.fill();
          c.lineWidth = 4; c.strokeStyle = RENK[i]; c.stroke();
        } else {
          c.arc(p.x, p.y, this.halkaR + Math.sin(this.zaman * 4) * 2, 0, TAM);
          c.fillStyle = "rgba(251,243,230,.1)"; c.fill();
          c.setLineDash([6, 6]); c.lineDashOffset = -this.zaman * 18;
          c.lineWidth = 3.5; c.strokeStyle = "rgba(251,243,230,.95)"; c.stroke();
          c.setLineDash([]);
        }
      } else if (this.parmak[i] !== null) {
        c.beginPath(); c.arc(p.x, p.y, this.halkaR * 0.85, 0, TAM);
        c.fillStyle = i ? "rgba(192,57,43,.2)" : "rgba(47,109,181,.22)"; c.fill();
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
      this._aktarimCiz();
      this._sureCiz();
      this.iz.forEach((p, k) => this._sekerCiz(p.x, p.y, p.a, 0.75 + k * 0.05, 0.1 + k * 0.07));
      this._sekerCiz(s.x, s.y, s.a, 1, 1);
    }

    this.kasik.forEach((k, i) => { if (!k.karistir) this._kasikCiz(k, i); });
    this.kasik.forEach((k, i) => {
      if (!k.karistir) return;
      this._kasikCiz(k, i);
      this._kahveCiz(k, i);
      this._kupCiz(i);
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
