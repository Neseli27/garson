import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { Toaster, toast } from "sonner";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import {
  IconReceipt, IconArmchair, IconBell, IconSettings, IconBuildingStore, IconDeviceMobile, IconDeviceDesktop,
  IconLogout, IconUser, IconUsers, IconUserPlus, IconShieldCheck, IconBriefcase, IconChefHat, IconCashRegister,
  IconChartBar, IconBook, IconQrcode, IconPalette, IconInfoCircle, IconKey, IconCalendar, IconNote,
  IconPlayerPause, IconPlayerPlay, IconPencil, IconTrash, IconPlus, IconLock, IconCircleCheck, IconLink,
  IconCash, IconCreditCard, IconTrophy, IconPhoto, IconEye, IconSparkles, IconToolsKitchen2, IconCategory,
  IconChevronLeft, IconChevronRight, IconCoffee, IconPlayerPauseFilled,
} from "@tabler/icons-react";

// Personel paneli simgeleri (Tabler, çizgi stil). Renk yazıdan gelir.
const Ik = ({ i: I, s = 18, st = 1.8, style }) => <I size={s} stroke={st} className="sg-ik" aria-hidden="true" style={style} />;
const ROL_IK = { superadmin: IconShieldCheck, isletmeci: IconBriefcase, garson: IconUser, mutfak: IconChefHat, kasa: IconCashRegister };
// Küçük bölüm etiketi (BÜYÜK HARF) — simgeyle birlikte
const ETIKET = { fontSize: 13, fontWeight: 700, letterSpacing: .6, color: "var(--muted)", display: "flex", alignItems: "center", gap: 7 };
// v5.5 — Yönetim açılışındaki kartlar (koyu kahve tasarım). Karta basınca o bölüm açılır.
const YONETIM_KARTLARI = [
  { id: "ozet",     ad: "Özet",           ik: IconChartBar, aciklama: "Bugünkü ciro ve sipariş sayısı, açık masalar, en çok satanlar, kasadan alınan nakit ve kart toplamı. Müşterinin gördüğü açılış ve teşekkür görselleri de burada." },
  { id: "personel", ad: "Personel",       ik: IconUsers,    aciklama: "Garson, mutfak ve kasa hesapları açın, geçici şifre verin, masaları garsonlara atayın. Her personel kendi telefonu ve şifresiyle girer." },
  { id: "menu",     ad: "Menü",           ik: IconBook,     aciklama: "Kategoriler ve ürünler: fiyat, hazırlanma süresi, açıklama ve fotoğraf. Satışı durdurulan ürün müşteriye görünmez." },
  { id: "qr",       ad: "QR kodları",     ik: IconQrcode,   aciklama: "Masa QR kartlarını tasarlayın, tek tek ya da toplu indirin. Kart rengi, yazısı ve kenarlığı işletmenize göre ayarlanır." },
  { id: "marka",    ad: "Marka",          ik: IconPalette,  aciklama: "Müşterinin QR ekranında gördüğü renkler ve logo. Hazır temalardan birini seçebilir ya da kendi renklerinizi girebilirsiniz." },
  { id: "hesap",    ad: "Hesap ve şifre", ik: IconLock,     aciklama: "Kendi giriş şifrenizi değiştirin, lisansınızın bitiş tarihini görün." },
];

const API = import.meta.env.VITE_API_BASE || "https://garson.testokulu.com/garson-api";

// Yapay zekâ: müşteri ekranındaki Garson sohbeti ve kahve falı, sipariş hazırlanıyor/hazır
// mesajları ile memnuniyet sorusu (chat.php → Claude API), personeldeki "Mekan Hakkında" metni.
// Murat'ın kararı (16 Kasım 2026): şimdilik kapalı. Kod duruyor; açmak için true yapın.
const YAPAY_ZEKA = false;

/* ── v5.6 — Onay ve giriş pencereleri (Base UI) ─────────────────────────
   Tarayıcının gri window.confirm / window.prompt kutuları yerine, panel temasına
   uyan pencere. Odak pencerede kalır, Esc ve "Vazgeç" kapatır.
     if (!(await sor({ baslik, metin, vurgu, evet, hayir, tehlike }))) return;
     const v = await iste({ baslik, metin, yer, varsayilan, evet, dogrula, sayi });  // vazgeçilirse null
   KutuKatmani App'te bir kez çizilir; yoksa (beklenmedik durum) tarayıcı kutusuna düşer. */
let _kutuAc = null;
const sor  = o => new Promise(res => _kutuAc ? _kutuAc({ ...o, tur: "onay", res }) : res(window.confirm([o.baslik, o.vurgu, o.metin].filter(Boolean).join("\n"))));
const iste = o => new Promise(res => {
  if (_kutuAc) return _kutuAc({ ...o, tur: "girdi", res });
  const v = window.prompt([o.baslik, o.metin].filter(Boolean).join("\n"), o.varsayilan || "");
  res(v === null ? null : v.trim());
});

const KutuKatmani = () => {
  const [k, setK]         = useState(null);   // açık (ya da kapanmakta olan) kutu
  const [acik, setAcik]   = useState(false);
  const [deger, setDeger] = useState("");
  const [hata, setHata]   = useState("");
  const kRef = useRef(null);
  const girdiRef = useRef(null);

  const bitir = sonuc => {
    const x = kRef.current;
    if (!x || x.bitti) return;
    x.bitti = true; x.res(sonuc); setAcik(false);
  };
  useEffect(() => {
    _kutuAc = o => {
      const eski = kRef.current;
      if (eski && !eski.bitti) { eski.bitti = true; eski.res(eski.tur === "onay" ? false : null); }
      kRef.current = o; setK(o); setDeger(o.varsayilan || ""); setHata(""); setAcik(true);
    };
    return () => { _kutuAc = null; };
  }, []);

  if (!k) return null;
  const onayla = () => {
    if (k.tur !== "girdi") return bitir(true);
    const v = deger.trim();
    const h = k.dogrula ? k.dogrula(v) : (v ? "" : "Bir değer girin.");
    if (h) { setHata(h); girdiRef.current?.focus(); return; }
    bitir(v);
  };
  const K = k.tur === "onay" ? AlertDialog : Dialog;
  return (
    <K.Root open={acik}
      onOpenChange={o => { if (!o) bitir(k.tur === "onay" ? false : null); }}
      onOpenChangeComplete={o => { if (!o && kRef.current === k) setK(null); }}>
      <K.Portal>
        <K.Backdrop className="sg-kutu-arka" />
        <K.Viewport className="sg-kutu-ortam">
          <K.Popup className={"sg-kutu" + (k.tehlike ? " tehlike" : "")} initialFocus={k.tur === "girdi" ? girdiRef : undefined}>
            <K.Title className="sg-kutu-baslik">{k.baslik}</K.Title>
            {k.vurgu && <div className="sg-kutu-vurgu">{k.vurgu}</div>}
            {k.metin && <K.Description className="sg-kutu-metin">{k.metin}</K.Description>}
            {k.tur === "girdi" && <>
              <input ref={girdiRef} className="sg-kutu-girdi" value={deger} placeholder={k.yer || ""}
                inputMode={k.sayi ? "numeric" : undefined} autoComplete="off"
                onChange={e => { setDeger(e.target.value); setHata(""); }}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); onayla(); } }} />
              {hata && <div className="sg-kutu-hata" role="alert">{hata}</div>}
            </>}
            <div className="sg-kutu-dugmeler">
              <K.Close className="sg-dugme sg-dugme-ikincil">{k.hayir || "Vazgeç"}</K.Close>
              <button type="button" className={"sg-dugme " + (k.tehlike ? "sg-dugme-tehlike" : "sg-dugme-ana")} onClick={onayla}>{k.evet || "Tamam"}</button>
            </div>
          </K.Popup>
        </K.Viewport>
      </K.Portal>
    </K.Root>
  );
};

/* ── v5.7 — Pencere çerçeveleri (Base UI) ─────────────────────────────
   Elle yazılmış <div> pencerelerin yerine. İçerik aynı, yalnızca çerçeve:
   - AltPanel: alttan açılan panel (Drawer). Aşağı kaydırma, dışına dokunma ve Esc kapatır.
   - OrtaPencere: ortada pencere (Dialog). Dışına dokunma ve Esc kapatır.
   İkisinde de odak pencerede kalır. Pencereler koşullu çizildiği için kapanınca hemen kalkar. */
const AltPanel = ({ kapat, baslik, genislik = 525, children }) => (
  <Drawer.Root open onOpenChange={o => { if (!o) kapat(); }}>
    <Drawer.Portal>
      <Drawer.Backdrop className="sg-panel-arka" />
      <Drawer.Viewport className="sg-panel-ortam">
        <Drawer.Popup className="sg-panel" style={{ maxWidth: genislik }} aria-label={baslik}>
          <div className="sg-panel-tutamak" aria-hidden="true" />
          <Drawer.Content className="sg-panel-icerik">{children}</Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  </Drawer.Root>
);
const OrtaPencere = ({ kapat, baslik, genislik = 420, children }) => (
  <Dialog.Root open onOpenChange={o => { if (!o) kapat(); }}>
    <Dialog.Portal>
      <Dialog.Backdrop className="sg-kutu-arka" />
      <Dialog.Viewport className="sg-kutu-ortam">
        <Dialog.Popup className="sg-pencere" style={{ maxWidth: genislik }} aria-label={baslik}>{children}</Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  </Dialog.Root>
);

/* ══════════════════════════════════════════════════════════
   v5.8 — KAHVE FİNCANI OYUNU (müşteri beklerken)
   Fincan motoru src/kahve-fincani.js (WebGL sıvı benzetimi); yalnızca düğmeye basılınca yüklenir.
   Pencere #root içine açılır: sipariş bildirimleri (Sonner) oyunun üstünde görünsün.
══════════════════════════════════════════════════════════ */
let _kahveMotoru = null;
const kahveMotoru = () => {
  if (!_kahveMotoru) _kahveMotoru = import("./kahve-fincani.js").then(m => m.default).catch(e => { _kahveMotoru = null; throw e; });
  return _kahveMotoru;
};

const KahveIcerik = ({ izin }) => {
  const sahne = useRef(null);
  const motor = useRef(null);
  const [durum, setDurum]     = useState("yukleniyor"); // yukleniyor | hazir | hata
  const [sensor, setSensor]   = useState(false);        // telefonun hareket sensöründen veri geliyor
  const [elle, setElle]       = useState(false);        // sensör yoksa kaydırma çubuğu
  const [izinYok, setIzinYok] = useState(false);
  const [aci, setAci]         = useState(0);

  useEffect(() => {
    let bitti = false, k = null;
    const t = setTimeout(() => setElle(true), 1800);
    if (izin) izin.then(r => { if (!bitti && r !== "granted") { setIzinYok(true); setElle(true); } });
    kahveMotoru().then(Motor => {
      if (bitti || !sahne.current) return;
      k = new Motor(sahne.current, { baseY: 0.66, onState: s => { if (s.mode === "sensor") setSensor(true); } });
      if (!k.alive) { k.destroy(); k = null; setDurum("hata"); return; }
      motor.current = k;
      setDurum("hazir");
    }).catch(() => { if (!bitti) setDurum("hata"); });
    return () => { bitti = true; clearTimeout(t); if (k) k.destroy(); motor.current = null; };
  }, [izin]);

  // Sensör yoksa: çubuk sağa → fincan sağa eğilir (yerçekimi telefon ekseninde döner)
  const eg = a => {
    setAci(a);
    const r = a * Math.PI / 180;
    if (motor.current) motor.current.setForce(981 * Math.sin(r), -981 * Math.cos(r));
  };
  const cubuk = elle && !sensor && durum === "hazir";
  const metin = durum === "hata" ? "Bu cihazda fincan gösterilemiyor. Siparişiniz yine de hazırlanıyor."
    : durum === "yukleniyor" ? "Fincan hazırlanıyor…"
    : cubuk ? (izinYok ? "Hareket izni verilmedi. Alttaki çubuğu kaydırarak fincanı eğebilirsiniz." : "Bu cihazda hareket sensörü yok. Alttaki çubuğu kaydırarak fincanı eğin.")
    : "Telefonu sağa sola eğin, kahve dökülsün. Dökülen kahveyi parmağınızla silin; fincana dokununca yeniden dolar.";

  return (
    <>
      <div ref={sahne} className="sg-kahve-sahne" aria-hidden="true" />
      <div className="sg-kahve-ust">
        <Dialog.Title className="sg-kahve-baslik">Beklerken bir kahve</Dialog.Title>
        <Dialog.Description className="sg-kahve-metin">{metin}</Dialog.Description>
      </div>
      <div className="sg-kahve-alt">
        {cubuk && (
          <label className="sg-kahve-cubuk">
            <span>Fincanı eğ</span>
            <input type="range" min={-70} max={70} step={1} value={aci} onChange={e => eg(+e.target.value)} />
          </label>
        )}
        <div className="sg-kahve-dugmeler">
          <button type="button" onClick={() => motor.current && motor.current.refill()} disabled={durum !== "hazir"}>Tazele</button>
          <button type="button" onClick={() => motor.current && motor.current.clean()} disabled={durum !== "hazir"}>Ekranı sil</button>
          <Dialog.Close className="sg-kahve-kapat">Kapat</Dialog.Close>
        </div>
      </div>
    </>
  );
};

const KahveOyunu = ({ kapat, izin }) => (
  <Dialog.Root open onOpenChange={o => { if (!o) kapat(); }} modal="trap-focus" disablePointerDismissal>
    <Dialog.Portal container={document.getElementById("root")}>
      <Dialog.Popup className="sg-kahve">
        <KahveIcerik izin={izin} />
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
);

// Müşteri ekranlarındaki "Beklerken kahveyle oynayın" düğmesi
const KahveDugmesi = ({ metin = "Beklerken kahveyle oynayın", style }) => {
  const [izin, setIzin] = useState(null); // açıkken: hareket izni sorusunun sonucu (Promise)
  const ac = () => {
    // iPhone hareket iznini yalnızca bir dokunuşun içinde sorar: soruyu burada, beklemeden başlat
    const DM = window.DeviceMotionEvent;
    const p = DM && typeof DM.requestPermission === "function"
      ? DM.requestPermission().catch(() => "denied")
      : Promise.resolve("granted");
    kahveMotoru().catch(() => {}); // motoru önden yüklemeye başla
    setIzin(p);
  };
  return (
    <>
      <button type="button" className="sg-kahve-ac" style={style} onClick={ac}>
        <Ik i={IconCoffee} s={21} /> {metin}
      </button>
      {izin && <KahveOyunu kapat={() => setIzin(null)} izin={izin} />}
    </>
  );
};

/* ══════════════════════════════════════════════════════════
   v5.9 — ŞEKER HOKEYİ (aynı masadaki iki kişi, tek telefon). 2 Aralık: yine tabakla oynanır, kaşık fincanda sabit
   Motor src/seker-hokeyi.js (tuval, fizik, ses); yalnızca düğmeye basılınca yüklenir.
   Telefon masada yatar: alt yarı mavi oyuncunun, üst yarı kırmızı oyuncunun. Üst yarının yazıları 180° döner.
   Pencere #root içine açılır: sipariş bildirimleri (Sonner) oyunun üstünde görünsün.
══════════════════════════════════════════════════════════ */
let _hokeyMotoru = null;
const hokeyMotoru = () => {
  if (!_hokeyMotoru) _hokeyMotoru = import("./seker-hokeyi.js").then(m => m.default).catch(e => { _hokeyMotoru = null; throw e; });
  return _hokeyMotoru;
};

// Bir oyuncunun yarısındaki yazılar ve düğmeler. ben: 0 alttaki (mavi), 1 üstteki (kırmızı)
const HokeyYari = ({ ben, d, onDevam, onRovans }) => {
  const n = d.seker[ben];
  const { faz } = d;
  return (
    <div className={"sg-hokey-yari " + (ben ? "sg-hokey-ust" : "sg-hokey-alt")}>
      {faz === "hazir" && (
        <div className="sg-hokey-giris" style={{ top: d.metinUst, height: Math.max(0, d.metinH - d.metinUst) }}>
          <div className="sg-hokey-ad">Şeker Hokeyi</div>
          {d.metinH - d.metinUst >= 118 && <div className="sg-hokey-kural">Şekeri karşı fincana sokun; kendi fincanınızdakini karıştırıp eritin.</div>}
          <div className={"sg-hokey-durum" + (d.hazir[ben] ? " tamam" : "")}>
            {d.hazir[ben] ? "✓ Hazırsınız, rakip bekleniyor" : "Başlamak için tabağa dokunun"}
          </div>
        </div>
      )}
      {faz === "geri" && <div className="sg-hokey-sayac" key={d.sayac}>{d.sayac}</div>}
      {faz === "durdu" && (
        <div className="sg-hokey-panel">
          <div className="sg-hokey-panel-baslik">{d.onceki === "hazir" ? "Şeker Hokeyi" : "Oyun durdu"}</div>
          {d.onceki !== "hazir" && <div className="sg-hokey-panel-alt">{n ? `Fincanınızda ${n} şeker var` : "Fincanınız temiz"}</div>}
          <div className="sg-hokey-panel-dugmeler">
            <button type="button" className="birincil" onClick={onDevam}>Devam</button>
            <Dialog.Close>Kapat</Dialog.Close>
          </div>
        </div>
      )}
      {faz === "bitti" && (
        <div className="sg-hokey-panel">
          <div className={"sg-hokey-panel-baslik" + (d.kazanan === ben ? "" : " uzun")}>{d.kazanan === ben ? "Kazandınız!" : "Kahveniz şerbet oldu!"}</div>
          <div className="sg-hokey-panel-alt">{d.kazanan === ben ? "Rakibin fincanı şekerle doldu" : "Fincanınızda 5 şeker birikti"}</div>
          <div className="sg-hokey-panel-dugmeler">
            <button type="button" className="birincil" onClick={onRovans}>Rövanş</button>
            <Dialog.Close>Kapat</Dialog.Close>
          </div>
        </div>
      )}
    </div>
  );
};

const HokeyIcerik = ({ ses }) => {
  const sahne = useRef(null);
  const motor = useRef(null);
  const [yuk, setYuk] = useState("yukleniyor"); // yukleniyor | hazir | hata
  const [d, setD] = useState({ faz: "hazir", onceki: null, seker: [0, 0], hazir: [false, false], sayac: 0, kazanan: null, yatay: false, metinH: 0, metinUst: 0 });

  useEffect(() => {
    let bitti = false, k = null;
    hokeyMotoru().then(Motor => {
      if (bitti || !sahne.current) return;
      k = new Motor(sahne.current, { ses, onState: s => { if (!bitti) setD(s); } });
      if (!k.alive) { k.destroy(); k = null; setYuk("hata"); return; }
      motor.current = k;
      setYuk("hazir");
    }).catch(() => { if (!bitti) setYuk("hata"); });
    return () => { bitti = true; if (k) k.destroy(); motor.current = null; };
  }, [ses]);

  const cagir = ad => () => { if (motor.current) motor.current[ad](); };
  const bilgi = yuk === "yukleniyor" ? "Oyun hazırlanıyor…"
    : yuk === "hata" ? "Bu cihazda oyun açılamadı. Siparişiniz yine de hazırlanıyor."
    : d.yatay ? "Oyun için telefonu dik tutun." : null;

  return (
    <>
      <Dialog.Title className="sg-hokey-gizli">Şeker Hokeyi</Dialog.Title>
      <Dialog.Description className="sg-hokey-gizli">
        İki kişilik oyun. Telefonu masaya koyun; herkes kendi yarısında fincan tabağını sürükler ve şekeri karşıdaki fincana sokmaya çalışır. Kaşık fincanın içinde durur, şekere engel olmaz. Fincanınıza düşen şekeri, fincanınıza dokunup parmağınızı sağa sola sürükleyerek kaşıkla eritirsiniz. Her oyuncunun yarısında tek parmak sayılır: karıştırırken tabağınız olduğu yerde bekler. Şeker 10 saniye bir oyuncunun yarısından çıkmazsa rakibin yarısına geçer; şeker sizin yarınızda dururken fincanınızdaki şekeri eritmeye başlarsanız hemen geçer. Fincanında 5 şeker biriken kaybeder.
      </Dialog.Description>
      <div className="sg-hokey-alan">
        <div ref={sahne} className="sg-hokey-sahne" />
        {yuk === "hazir" && !d.yatay && [1, 0].map(ben => (
          <HokeyYari key={ben} ben={ben} d={d} onDevam={cagir("devam")} onRovans={cagir("yeniden")} />
        ))}
        {/* tek durdur düğmesi orta çizginin sağ ucunda; fincanlardaki şeker tuvalde, fincanların önündeki yaylarda */}
        {yuk === "hazir" && !d.yatay && d.faz !== "durdu" && d.faz !== "bitti" && (
          <button type="button" className="sg-hokey-menu" onClick={cagir("durdur")} aria-label="Oyunu durdur">
            <Ik i={IconPlayerPauseFilled} s={20} />
          </button>
        )}
        <div className="sg-hokey-gizli" aria-live="polite">
          {d.faz === "oyun" || d.faz === "gol" ? `Mavinin fincanında ${d.seker[0]}, kırmızınınkinde ${d.seker[1]} şeker` : ""}
        </div>
      </div>
      {bilgi && (
        <div className="sg-hokey-bilgi">
          <p>{bilgi}</p>
          {yuk !== "yukleniyor" && <Dialog.Close className="sg-hokey-kapat">Kapat</Dialog.Close>}
        </div>
      )}
    </>
  );
};

const HokeyOyunu = ({ kapat, ses }) => (
  <Dialog.Root open onOpenChange={o => { if (!o) kapat(); }} modal="trap-focus" disablePointerDismissal>
    <Dialog.Portal container={document.getElementById("root")}>
      <Dialog.Popup className="sg-hokey">
        <HokeyIcerik ses={ses} />
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
);

// Müşteri ekranlarındaki "İki kişilik oyun: Şeker Hokeyi" düğmesi
const HokeyDugmesi = ({ style }) => {
  const [acik, setAcik] = useState(null); // açıkken: { ses: AudioContext | null }
  useEffect(() => {
    const a = acik && acik.ses;
    return () => { try { if (a) a.close().catch(() => {}); } catch (e) { /* eski tarayıcı */ } };
  }, [acik]);
  const ac = () => {
    // iPhone sesi yalnızca bir dokunuşun içinde açar: ses bağlamını burada kur
    let ses = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { ses = new AC(); const p = ses.resume && ses.resume(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) { ses = null; }
    hokeyMotoru().catch(() => {}); // motoru önden yüklemeye başla
    setAcik({ ses });
  };
  return (
    <>
      <button type="button" className="sg-kahve-ac" style={style} onClick={ac}>
        <Ik i={IconUsers} s={21} /> İki kişilik oyun: Şeker Hokeyi
      </button>
      {acik && <HokeyOyunu kapat={() => setAcik(null)} ses={acik.ses} />}
    </>
  );
};

/* ── API ─────────────────────────────────────────────────── */
// 401 logout flag — paralel request'lerde tek sefer tetiklensin
let _authFailed = false;
const req = async (path, opts = {}) => {
  const token = localStorage.getItem("sg_token");
  const res = await fetch(`${API}/${path}`, {
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...opts,
  });
  // 401 Unauthorized — token geçersiz (başka cihazda giriş yapılmış veya oturum silinmiş)
  // Login endpoint'i hariç (orada 401 "yanlış şifre" demektir)
  if (res.status === 401 && !path.startsWith("auth.php") && !_authFailed) {
    const hadToken = !!localStorage.getItem("sg_token");
    if (hadToken) {
      _authFailed = true; // paralel 401'lerde tek sefer
      localStorage.removeItem("sg_token");
      localStorage.removeItem("sg_staff");
      // Bilerek alert: hemen ardından sayfa yenileniyor, toast görünmeden kaybolurdu
      alert("Oturumunuz sonlandırıldı. Başka bir cihazdan giriş yapılmış olabilir. Lütfen tekrar giriş yapın.");
      window.location.reload();
    }
  }
  // v5: işletme askıya alınmış / lisansı dolmuş → mesajı göster, oturumu kapat
  if (res.status === 403 && !path.startsWith("auth.php") && localStorage.getItem("sg_token")) {
    const data = await res.json();
    if (["ASKIDA", "LISANS", "YOK"].includes(data.code) && !_authFailed) {
      _authFailed = true;
      localStorage.removeItem("sg_token");
      localStorage.removeItem("sg_staff");
      alert(data.error || "İşletme hesabı kullanıma kapalı.");
      window.location.reload();
    }
    return data;
  }
  return res.json();
};
// GET: Authorization header bazı hostinglerde (Apache + CGI/FastCGI) PHP'ye iletilmez,
// bu yüzden _token'ı query string'de de gönderiyoruz (backend body/query/header üçünü de okuyabilir)
const get = path => {
  const token = localStorage.getItem("sg_token");
  if (!token) return req(path);
  const sep = path.includes("?") ? "&" : "?";
  return req(`${path}${sep}_token=${encodeURIComponent(token)}`);
};
const post = (path, data) => req(path, { method: "POST", body: JSON.stringify({ ...data, _token: localStorage.getItem("sg_token") }) });


/* ── HELPERS ─────────────────────────────────────────────── */
const ts = () => new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
// Özel ada gelen yönelme eki (ses uyumuyla): "CANCAN KAFE" → 'ye, "Yasemin Kafe" → 'ye, "Bulvar" → 'a, "Köşk" → 'e
const yonelmeEki = ad => {
  const harf = String(ad || "").toLocaleLowerCase("tr-TR").replace(/[^a-zçğıöşüâîû]/g, "");
  const sesli = harf.match(/[aeıioöuüâîû]/g);
  const son = sesli ? sesli[sesli.length - 1] : "e";
  return "'" + (/[aeıioöuüâîû]$/.test(harf) ? "y" : "") + ("eiöüî".includes(son) ? "e" : "a");
};
const uid = () => Math.random().toString(36).slice(2, 9);

const parseOrder = t => {
  const m = t.match(/###SIPARIS###\s*([\s\S]*?)\s*###BITIS###/);
  if (!m) return null; try { return JSON.parse(m[1]); } catch { return null; }
};
const cleanText = t => t.replace(/###SIPARIS###[\s\S]*?###BITIS###/g, "").trim();
const cleanTTS  = t => cleanText(t).replace(/(\d+)\s*₺/g, (_, n) => `${n} lira`).replace(/[₺*#•→←_]/g, " ").replace(/\s{2,}/g, " ").trim();

const playBeep = (f = 880, d = 0.3, n = 1) => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = "sine"; o.frequency.value = f;
      const t = ctx.currentTime + i * (d + 0.1);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.start(t); o.stop(t + d + 0.01);
    }
  } catch {}
};

const qrUrl = (url) => `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}&bgcolor=0b0704&color=e8b86d`;

// Tema uygula — runtime'da CSS değişkenlerini günceller
const applyTheme = (theme) => {
  if (!theme) return;
  const root = document.documentElement;
  const p  = theme.tema_primary   || '#c9913a';
  const s  = theme.tema_secondary || '#e8b86d';
  const bg = theme.tema_bg        || '#0b0704';

  // Ana renkler
  root.style.setProperty('--gold',  p);
  root.style.setProperty('--gsoft', s);
  root.style.setProperty('--bg',    bg);

  // Türetilmiş renkler (arka plan yüzey katmanları)
  // bg'yi biraz açarak surf ve surf2 türet
  const lighten = (hex, amt) => {
    const h = hex.replace('#','');
    if (h.length < 6) return hex;
    const r = Math.min(255, parseInt(h.slice(0,2),16) + amt);
    const g = Math.min(255, parseInt(h.slice(2,4),16) + amt);
    const b = Math.min(255, parseInt(h.slice(4,6),16) + amt);
    return '#' + [r,g,b].map(x => x.toString(16).padStart(2,'0')).join('');
  };
  root.style.setProperty('--surf',  lighten(bg, 11));
  root.style.setProperty('--surf2', lighten(bg, 22));

  // Primary'nin rgb'si (gdim, bord için)
  const hexToRgb = (hex) => {
    const h = hex.replace('#','');
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  };
  const [pr, pg, pb] = hexToRgb(p);
  root.style.setProperty('--bord', `rgba(${pr},${pg},${pb},0.15)`);
  root.style.setProperty('--gdim', `rgba(${pr},${pg},${pb},0.22)`);
};

/* ── SMALL UI ────────────────────────────────────────────── */
const Wave = ({ active }) => (
  <div style={{ display: "flex", gap: 3, alignItems: "center", height: 20 }}>
    {[0, .1, .2, .3, .4].map((d, i) => (
      <div key={i} style={{ width: 3, height: "100%", background: "#fff", borderRadius: 2, transformOrigin: "center", animation: active ? `waveBar .8s ease-in-out ${d}s infinite` : "none", transform: active ? undefined : "scaleY(.3)" }} />
    ))}
  </div>
);

const Dots = () => (
  <span style={{ display: "inline-flex", gap: 4, alignItems: "center", marginLeft: 4 }}>
    {[0, .2, .4].map((d, i) => <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--gold)", display: "block", animation: `glow 1s ease-in-out ${d}s infinite` }} />)}
  </span>
);

const Badge = ({ status }) => {
  const m = { bekliyor: ["Bekliyor", "#6aaae0", "rgba(58,106,154,.2)"], aktif: ["Aktif", "#3aaa6a", "rgba(58,138,92,.2)"], askida: ["Askıda", "var(--gsoft)", "rgba(201,145,58,.2)"] };
  const [l, c, bg] = m[status] || m.bekliyor;
  return <span style={{ fontSize: 12, padding: "3px 12px", borderRadius: 20, background: bg, color: c, fontWeight: 600 }}>{l}</span>;
};

const Inp = ({ label, value, onChange, type = "text", placeholder, autoFocus }) => (
  <div style={{ marginBottom: 14 }}>
    {label && <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 5, letterSpacing: .8, fontFamily: "var(--fh)" }}>{label}</div>}
    <input autoFocus={autoFocus} type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: "100%", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 12, padding: "13px 16px", color: "var(--cream)", fontSize: 16, outline: "none" }}
      onFocus={e => e.target.style.borderColor = "var(--gdim)"} onBlur={e => e.target.style.borderColor = "var(--bord)"}
    />
  </div>
);

const Btn = ({ label, onClick, gold, disabled, small }) => (
  <button onClick={onClick} disabled={disabled} style={{
    width: "100%", padding: small ? "10px" : "14px",
    background: disabled ? "var(--surf2)" : gold ? "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)" : "var(--surf2)",
    border: gold ? "none" : "1px solid var(--bord)", borderRadius: 12,
    color: disabled ? "var(--muted)" : gold ? "#0b0704" : "var(--cream)",
    cursor: disabled ? "not-allowed" : "pointer", fontFamily: "var(--fh)", fontSize: small ? 14 : 16, fontWeight: 600,
    boxShadow: gold && !disabled ? "0 4px 16px rgba(201,145,58,.3)" : "none", transition: "all .2s",
  }}>{label}</button>
);

const Spin = () => <div style={{ width: 20, height: 20, borderRadius: "50%", border: "2px solid rgba(201,145,58,.3)", borderTopColor: "var(--gold)", animation: "spin .8s linear infinite" }} />;

/* ══════════════════════════════════════════════════════════
   STAFF LOGIN
══════════════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════════════
   v5 — AÇILIŞ İNTROSU
   Müşteride mekânın adı, logosu ve açılış görseliyle; personelde uygulama adıyla.
   Sekme başına bir kez oynar, dokununca geçilir.
══════════════════════════════════════════════════════════ */
const Intro = ({ title, sub, logo, gorsel, ready = true, onDone }) => {
  const [minOk, setMinOk] = useState(false);
  const [out, setOut]     = useState(false);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setOut(true);
    setTimeout(onDone, 420);
  }, [onDone]);
  useEffect(() => {
    const a = setTimeout(() => setMinOk(true), 2100); // en az bu kadar görünür
    const b = setTimeout(finish, 4500);               // veri gelmese de en geç burada kapanır
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [finish]);
  useEffect(() => { if (minOk && ready) finish(); }, [minOk, ready, finish]);

  return (
    <div className="sg-intro" data-out={out ? "1" : "0"} onClick={finish} role="presentation">
      {gorsel && <div className="sg-intro-bg" style={{ backgroundImage: `url(${gorsel})` }} />}
      <div className="sg-intro-glow" />
      <div className="sg-intro-mark">
        <div className="sg-intro-ring" />
        <div className="sg-intro-logo">
          {logo ? <img src={logo} alt="" onError={e => { e.target.style.display = "none"; }} /> : <span>🍽️</span>}
        </div>
      </div>
      <div className="sg-intro-title">{title}</div>
      {sub && <div className="sg-intro-sub">{sub}</div>}
      <div className="sg-intro-bar"><span /></div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — PWA: "Uygulamayı Yükle"
══════════════════════════════════════════════════════════ */
let _installEvt = null;
const _installSubs = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); _installEvt = e; _installSubs.forEach(f => f(true)); });
  window.addEventListener("appinstalled", () => { _installEvt = null; _installSubs.forEach(f => f(false)); });
}
const InstallButton = () => {
  const [can, setCan] = useState(!!_installEvt);
  useEffect(() => { _installSubs.add(setCan); return () => { _installSubs.delete(setCan); }; }, []);
  const standalone = typeof window !== "undefined" && ((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone);
  if (standalone) return null;
  if (can) return (
    <button onClick={async () => { const e = _installEvt; if (!e) return; e.prompt(); try { await e.userChoice; } catch {} _installEvt = null; setCan(false); }}
      style={{ width: "100%", marginTop: 12, padding: "12px", background: "none", border: "1px solid var(--gdim)", borderRadius: 12, color: "var(--gsoft)", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 14 }}>
      📲 Uygulamayı Yükle
    </button>
  );
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return (
    <div style={{ marginTop: 14, fontSize: 12.5, color: "var(--muted)", textAlign: "center", lineHeight: 1.5 }}>📲 Uygulama olarak eklemek için: Safari'de <strong>Paylaş</strong> → <strong>Ana Ekrana Ekle</strong></div>
  );
  return null;
};

const StaffLogin = ({ onLogin }) => {
  const [tel, setTel]     = useState("");
  const [pass, setPass]   = useState("");
  const [err, setErr]     = useState("");
  const [loading, setLoading] = useState(false);

  const login = async () => {
    if (!tel || !pass) return setErr("Telefon ve şifre gerekli.");
    setLoading(true); setErr("");
    const r = await post("auth.php", { tel, sifre: pass });
    if (r.error) { setErr(r.error); setLoading(false); return; }
    localStorage.setItem("sg_token", r.token);
    localStorage.setItem("sg_staff", JSON.stringify(r));
    onLogin(r);
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg)", padding: 28 }}>
      <div style={{ position: "fixed", inset: 0, background: "radial-gradient(ellipse 70% 50% at 50% 30%, rgba(201,145,58,.06) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ width: 68, height: 68, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#6b3d10 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, marginBottom: 18, boxShadow: "0 0 32px rgba(201,145,58,.3)", animation: "float 4s ease-in-out infinite", position: "relative", zIndex: 1, color: "#fff" }}><Ik i={IconToolsKitchen2} s={34} st={1.6} /></div>
      <div style={{ fontFamily: "var(--fh)", fontSize: 24, color: "var(--cream)", marginBottom: 4, position: "relative", zIndex: 1 }}>Personel Girişi</div>
      <div style={{ fontSize: 14, color: "var(--muted)", fontStyle: "italic", marginBottom: 28, position: "relative", zIndex: 1 }}>Telefon ve şifrenizle giriş yapın</div>
      <div style={{ width: "100%", maxWidth: 340, position: "relative", zIndex: 1 }}>
        <Inp label="TELEFON" value={tel} onChange={setTel} type="tel" placeholder="05xx xxx xx xx" autoFocus />
        <Inp label="ŞİFRE" value={pass} onChange={setPass} type="password" placeholder="••••••" />
        {err && <div style={{ padding: "10px 14px", background: "rgba(192,64,64,.15)", border: "1px solid rgba(192,64,64,.35)", borderRadius: 10, fontSize: 14, color: "var(--c-red)", marginBottom: 14 }}>⚠️ {err}</div>}
        <button onClick={login} disabled={loading} style={{ width: "100%", padding: "14px", background: loading ? "var(--surf2)" : "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 12, color: loading ? "var(--muted)" : "#0b0704", cursor: loading ? "not-allowed" : "pointer", fontFamily: "var(--fh)", fontSize: 17, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
          {loading ? <Spin /> : "Giriş Yap →"}
        </button>
        <InstallButton />

      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — SİPARİŞ AKIŞI (ortak)
   yeni → mutfakta → hazırlanıyor → hazır → teslim   (+ iptal)
══════════════════════════════════════════════════════════ */
const OS = {
  "yeni":         { kisa: "Teyit bekliyor",   musteri: "Garson onayı bekleniyor",        ikon: "⏳", rgb: "192,64,64",  renk: "var(--c-red)" },
  "mutfakta":     { kisa: "Mutfağa iletildi", musteri: "Onaylandı, mutfağa iletildi",    ikon: "📨", rgb: "58,106,154", renk: "var(--c-blue)" },
  "hazırlanıyor": { kisa: "Hazırlanıyor",     musteri: "Mutfak onayladı, hazırlanıyor",  ikon: "🔥", rgb: "201,145,58", renk: "var(--gsoft)" },
  "hazır":        { kisa: "Hazır",            musteri: "Hazır, garsonunuz getiriyor",    ikon: "✅", rgb: "58,138,92",  renk: "var(--c-green)" },
  "teslim":       { kisa: "Teslim edildi",    musteri: "Teslim edildi",                  ikon: "🍽️", rgb: "122,100,72", renk: "var(--muted)" },
  "iptal":        { kisa: "İptal",            musteri: "İptal edildi",                   ikon: "✕",  rgb: "122,100,72", renk: "var(--muted)" },
};
// Personel panelinde (koyu kahve) yazı renkleri: koyu tonlar zeminde kaybolur, aynı rengin açık tonu kullanılır.
// Zemin ve kenar renkleri (rgba ... .14 / .4) olduğu gibi kalır.
const TON = { "58,138,92": "120,211,160", "58,170,106": "120,211,160", "58,106,154": "147,189,238", "106,170,224": "147,189,238", "192,64,64": "242,146,139", "224,96,96": "242,146,139", "201,145,58": "233,189,125", "232,184,109": "233,189,125", "224,150,60": "240,178,102", "122,100,72": "192,174,149" };
const ton = rgb => TON[String(rgb).replace(/\s/g, "")] || rgb;
const osOf = st => OS[st] || OS.yeni;
const canliOrders = list => (list || []).filter(o => o.status !== "iptal");
const sumOrders   = list => canliOrders(list).reduce((a, o) => a + (o.toplam || 0), 0);
const fmtSure = sn => sn < 60 ? `${Math.max(0, sn)} sn` : sn < 3600 ? `${Math.floor(sn / 60)} dk` : `${Math.floor(sn / 3600)} sa ${Math.floor((sn % 3600) / 60)} dk`;
const GECIKME_SN = 180; // garson teyidi bu süreyi aşarsa uyarı
const ROL_AD = { superadmin: "Süper Admin", isletmeci: "İşletmeci", garson: "Garson", mutfak: "Mutfak", kasa: "Kasa" };
const ROL_IKON = { superadmin: "🔴", isletmeci: "👔", garson: "🛎", mutfak: "👨‍🍳", kasa: "💰" };
const ODEME_AD = { nakit: "💵 Nakit", kart: "💳 Kart" };

const OrderBadge = ({ status, musteri, size = 11 }) => {
  const d = osOf(status);
  return (
    <span style={{ fontSize: size, padding: "2px 9px", borderRadius: 20, fontWeight: 600, whiteSpace: "nowrap", background: `rgba(${d.rgb},.18)`, color: d.renk, textDecoration: status === "iptal" ? "line-through" : "none" }}>
      {d.ikon} {musteri ? d.musteri : d.kisa}
    </span>
  );
};

/* ══════════════════════════════════════════════════════════
   CUSTOMER: WAITING
══════════════════════════════════════════════════════════ */
const WaitingScreen = ({ venueAd, masaNo, gorsel }) => (
  <div style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:"var(--bg)", padding:28, textAlign:"center" }}>

    {/* İşletmenin açılış görseli */}
    {gorsel ? (
      <div style={{ width:"100%", maxWidth:360, marginBottom:24, borderRadius:22, overflow:"hidden", border:"2px solid var(--gold)", boxShadow:"0 0 40px rgba(201,145,58,.25)", animation:"fadeIn .6s ease-out" }}>
        <img src={gorsel} alt={venueAd} style={{ width:"100%", display:"block", maxHeight:260, objectFit:"cover" }} />
      </div>
    ) : (
      <div style={{ position:"relative", width:90, height:90, marginBottom:24 }}>
        {[0,1,2].map(i=><div key={i} style={{ position:"absolute", inset:0, borderRadius:"50%", border:"2px solid rgba(201,145,58,.4)", animation:`spin ${2+i*.5}s linear infinite`, transform:`scale(${1+i*.2})` }} />)}
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:34 }}>⏳</div>
      </div>
    )}

    <div style={{ fontFamily:"var(--fh)", fontSize:22, color:"var(--cream)", marginBottom:8 }}>
      {venueAd ? `${venueAd}${yonelmeEki(venueAd)} Hoş Geldiniz!` : "Hoş Geldiniz!"}
    </div>
    <div style={{ fontSize:14, color:"var(--muted)", fontStyle:"italic", lineHeight:1.7, marginBottom:24 }}>
      Garsonumuz sizi onaylayacak.
    </div>
    <div style={{ padding:"14px 32px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:16 }}>
      <div style={{ fontSize:11, color:"var(--muted)", marginBottom:4 }}>MASA</div>
      <div style={{ fontFamily:"var(--fh)", fontSize:36, color:"var(--gsoft)" }}>{masaNo}</div>
    </div>
    <div style={{ marginTop:20, display:"flex", alignItems:"center", gap:8, color:"var(--muted)", fontSize:13, fontStyle:"italic", animation:"blink 2s ease-in-out infinite" }}>
      <div style={{ width:7, height:7, borderRadius:"50%", background:"#6aaae0" }} />
      Garsonunuz geliyor...
    </div>
    <div style={{ marginTop:26, width:"100%", maxWidth:320, display:"flex", flexDirection:"column", gap:10 }}><KahveDugmesi /><HokeyDugmesi /></div>
  </div>
);

/* ══════════════════════════════════════════════════════════
   CUSTOMER: THANK YOU
══════════════════════════════════════════════════════════ */
const ThankYouScreen = ({ venueAd, gorsel }) => (
  <div style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:"var(--bg)", padding:28, textAlign:"center" }}>

    {gorsel ? (
      <div style={{ width:"100%", maxWidth:360, marginBottom:24, borderRadius:22, overflow:"hidden", border:"2px solid var(--gold)", boxShadow:"0 0 40px rgba(201,145,58,.25)", animation:"fadeIn .6s ease-out" }}>
        <img src={gorsel} alt="Teşekkürler" style={{ width:"100%", display:"block", maxHeight:300, objectFit:"cover" }} />
      </div>
    ) : (
      <div style={{ fontSize:64, marginBottom:16, animation:"bounce .6s ease-out" }}>🙏</div>
    )}

    <div style={{ fontFamily:"var(--fh)", fontSize:24, color:"var(--cream)", marginBottom:10 }}>Teşekkürler!</div>
    <div style={{ fontSize:15, color:"var(--muted)", lineHeight:1.8, maxWidth:280 }}>
      Hesabınız kapatıldı.<br />
      {venueAd && <><span style={{color:"var(--gsoft)"}}>{venueAd}</span>{yonelmeEki(venueAd)} tekrar bekleriz.</>}
    </div>
    <div style={{ marginTop:28, fontSize:13, color:"var(--muted)", fontStyle:"italic", animation:"blink 3s ease-in-out infinite" }}>
      Afiyet olsun 🌟
    </div>
  </div>
);

/* ══════════════════════════════════════════════════════════
   CUSTOMER: MENU VIEW (with cart)
══════════════════════════════════════════════════════════ */
const MenuView = ({ menu, specials, cart, onAdd, onRemove, onOrder, orderLoading, note, onNote }) => {
  const [open, setOpen] = useState(Object.keys(menu)[0] || "");
  // Menü sonradan yüklenir: ilk kategori kendiliğinden açılsın (müşteri ürünleri hemen görsün)
  useEffect(() => { if (open === "" && Object.keys(menu).length) setOpen(Object.keys(menu)[0]); }, [menu]);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const PlusBtn = ({ item }) => {
    const qty = cart.find(c => c.id === item.id)?.qty || 0;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, marginLeft: 10 }}>
        {qty > 0 && <>
          <button onClick={() => onRemove(item)} style={{ width: 26, height: 26, borderRadius: "50%", background: "var(--surf)", border: "1px solid var(--bord)", color: "var(--muted)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
          <span style={{ fontFamily: "var(--fh)", fontSize: 14, color: "var(--cream)", minWidth: 16, textAlign: "center" }}>{qty}</span>
        </>}
        <button onClick={() => onAdd(item)} style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", color: "#0b0704", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>+</button>
      </div>
    );
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {cartCount > 0 && (
        <div style={{ padding: "10px 14px", background: "linear-gradient(135deg,rgba(201,145,58,.18) 0%,rgba(139,94,42,.1) 100%)", borderBottom: "1px solid rgba(201,145,58,.3)", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <div style={{ flex: 1 }}>
            <span style={{ fontFamily: "var(--fh)", color: "var(--gsoft)", fontSize: 14 }}>{cartCount} ürün</span>
            <span style={{ color: "var(--muted)", fontSize: 13, marginLeft: 8 }}>· {cartTotal}₺</span>
          </div>
          <button onClick={onOrder} disabled={orderLoading} style={{ padding: "8px 18px", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 12, color: "#0b0704", cursor: orderLoading ? "not-allowed" : "pointer", fontFamily: "var(--fh)", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
            {orderLoading ? <Spin /> : "🛎 Sipariş Ver"}
          </button>
        </div>
      )}
      {/* v5: siparişe özel not — garsona ve mutfağa iletilir */}
      {cartCount > 0 && onNote && (
        <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--bord)", background: "rgba(22,14,8,.6)", flexShrink: 0 }}>
          <input value={note || ""} onChange={e => onNote(e.target.value)} maxLength={200} placeholder="📝 Sipariş notu (ör. az şekerli, soğansız, alerji…)"
            style={{ width: "100%", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 10, padding: "9px 12px", color: "var(--cream)", fontSize: 14, outline: "none" }} />
        </div>
      )}
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
        {specials.length > 0 && (
          <div style={{ marginBottom: 14, padding: "13px 15px", background: "linear-gradient(135deg,rgba(201,145,58,.18) 0%,rgba(139,94,42,.08) 100%)", border: "1px solid rgba(201,145,58,.4)", borderRadius: 14 }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 14, color: "var(--gsoft)", marginBottom: 9 }}>⭐ Günün Özel Menüsü</div>
            {specials.map((s, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: i < specials.length - 1 ? "1px solid var(--bord)" : "none" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, color: "var(--cream)" }}>{s.name}</div>
                  <div style={{ fontSize: 11.5, color: "var(--muted)", fontStyle: "italic" }}>{s.desc}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ fontFamily: "var(--fh)", color: "var(--gsoft)", fontSize: 15 }}>{s.price}₺</div>
                  <PlusBtn item={{ id: `sp_${i}`, name: s.name, price: s.price, wait: 5 }} />
                </div>
              </div>
            ))}
          </div>
        )}
        {Object.entries(menu).filter(([, items]) => items.length > 0).map(([cat, items]) => (
          <div key={cat} style={{ marginBottom: 9 }}>
            <button onClick={() => setOpen(open === cat ? null : cat)} style={{ width: "100%", background: open === cat ? "var(--gdim)" : "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 10, padding: "11px 15px", color: "var(--cream)", cursor: "pointer", display: "flex", justifyContent: "space-between", fontFamily: "var(--fh)", fontSize: 14, transition: "all .2s" }}>
              <span>{cat}</span><span style={{ color: "var(--gold)", fontSize: 11 }}>{open === cat ? "▲" : "▼"}</span>
            </button>
            {open === cat && items.map((item, i) => (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", borderBottom: i < items.length - 1 ? "1px solid var(--bord)" : "none", background: cart.find(c => c.id === item.id) ? "rgba(201,145,58,.05)" : "transparent", transition: "background .2s" }}>
                <div style={{ flex: 1 }}>
                  {item.img && <img src={item.img} alt={item.name} style={{ width: "100%", borderRadius: 8, marginBottom: 6, maxHeight: 120, objectFit: "cover" }} />}
                  <div style={{ fontSize: 14.5, color: "var(--cream)" }}>{item.name}</div>
                  {item.desc && <div style={{ fontSize: 12, color: "var(--muted)", fontStyle: "italic", marginTop: 2 }}>{item.desc}</div>}
                  <div style={{ fontSize: 11, color: "var(--gold)", marginTop: 2 }}>⏱ ~{item.wait} dk</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ fontFamily: "var(--fh)", fontSize: 15, color: "var(--gsoft)", fontWeight: 600 }}>{item.price}₺</div>
                  <PlusBtn item={item} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   CUSTOMER: HESAP VIEW
══════════════════════════════════════════════════════════ */
const hesapCache = {}; // sekme değişince "hesap istendi" bilgisi kaybolmasın
const HesapView = ({ session, tableOrders, venueId, onCallWaiter }) => {
  const [payModal, setPayModal] = useState(false);
  const [pay, setPay]           = useState(null);
  const [sent, setSentRaw]       = useState(hesapCache[session.id]?.sent ?? !!Number(session.hesap_istendi));
  const [sentPay, setSentPayRaw] = useState(hesapCache[session.id]?.pay ?? (session.odeme_tip || null));
  const setSent    = v => { hesapCache[session.id] = { ...(hesapCache[session.id] || {}), sent: v }; setSentRaw(v); };
  const setSentPay = v => { hesapCache[session.id] = { ...(hesapCache[session.id] || {}), pay: v }; setSentPayRaw(v); };
  const [busy, setBusy]         = useState(false);

  // İptal edilen siparişler hesaba girmez
  const canli    = canliOrders(tableOrders);
  const allItems = canli.flatMap(o => o.urunler || []);
  const total    = sumOrders(tableOrders);
  const teyitsiz = canli.filter(o => o.status === "yeni").length;
  const grouped  = allItems.reduce((acc, u) => {
    const ex = acc.find(i => i.ad === u.ad && i.fiyat === u.fiyat);
    if (ex) ex.adet += u.adet; else acc.push({ ...u });
    return acc;
  }, []);

  const requestBill = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`${API}/panel.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "notify", venue_id: venueId, session_id: session.id, masa_no: session.masa_no, type: "hesap", payment: pay }),
      });
      const r = await res.json();
      if (r.error) { toast.error(r.error); }
      else { setSent(true); setSentPay(pay); setPayModal(false); playBeep(550, .35, 2); }
    } catch { toast.error("Bağlantı hatası, tekrar deneyin."); }
    setBusy(false);
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
        <div style={{ padding: "12px 15px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 14, marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 15, color: "var(--cream)" }}>Masa {session.masa_no}</div>
          <Badge status={session.durum} />
        </div>
        <button onClick={onCallWaiter} style={{ width: "100%", padding: "13px 18px", marginBottom: 14, background: "rgba(58,106,154,.15)", border: "1px solid rgba(58,106,154,.45)", borderRadius: 14, color: "#6aaae0", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 15 }}>🔔 Garson Çağır</button>
        {grouped.length > 0 && <KahveDugmesi style={{ marginBottom: 14 }} />}
        {grouped.length > 0 && <HokeyDugmesi style={{ marginBottom: 14 }} />}

        {sent && (
          <div style={{ padding: "12px 15px", background: "rgba(58,138,92,.13)", border: "1px solid rgba(58,138,92,.4)", borderRadius: 12, marginBottom: 14, textAlign: "center" }}>
            <div style={{ color: "#3aaa6a", fontFamily: "var(--fh)", fontSize: 14 }}>✅ Hesap isteğiniz iletildi{sentPay ? ` · ${ODEME_AD[sentPay] || sentPay}` : ""}</div>
            <div style={{ color: "var(--muted)", fontSize: 12.5, marginTop: 4, lineHeight: 1.5 }}>Ödemenizi garsonumuza ya da kasaya yapabilirsiniz. Ödemeniz onaylanınca hesabınız kapanır.</div>
            <button onClick={() => { setPay(sentPay); setPayModal(true); }} style={{ marginTop: 8, background: "none", border: "none", color: "var(--muted)", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>Ödeme şeklini değiştir</button>
          </div>
        )}

        {grouped.length === 0
          ? <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 50 }}><div style={{ fontSize: 40 }}>🍽️</div><div style={{ marginTop: 12, fontSize: 14, fontStyle: "italic" }}>Henüz sipariş verilmedi</div></div>
          : <>
            <div style={{ background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 14, overflow: "hidden", marginBottom: 12 }}>
              <div style={{ padding: "11px 15px", borderBottom: "1px solid var(--bord)", fontFamily: "var(--fh)", fontSize: 12, color: "var(--muted)", letterSpacing: .8 }}>SİPARİŞLERİNİZ</div>
              {grouped.map((u, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 15px", borderBottom: i < grouped.length - 1 ? "1px solid var(--bord)" : "none" }}>
                  <div>
                    <div style={{ fontSize: 15, color: "var(--cream)" }}>{u.ad}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 1 }}>{u.adet} adet × {u.fiyat}₺</div>
                  </div>
                  <div style={{ fontFamily: "var(--fh)", fontSize: 15, color: "var(--gsoft)", fontWeight: 600 }}>{u.adet * u.fiyat}₺</div>
                </div>
              ))}
            </div>
            {tableOrders.map(o => (
              <div key={o.id} style={{ padding: "8px 12px", marginBottom: 5, background: "var(--surf)", borderRadius: 10, border: `1px solid rgba(${osOf(o.status).rgb},.3)`, opacity: o.status === "iptal" ? .6 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>🕐 {o.created_at?.slice(11, 16) || ""}</span>
                  <OrderBadge status={o.status} musteri size={12} />
                </div>
                <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>{(o.urunler || []).map(u => `${u.adet}× ${u.ad}`).join(", ")}</div>
                {o.notlar && o.notlar.replace("[Garson]", "").trim() && <div style={{ fontSize: 12.5, color: "#6aaae0", marginTop: 3, fontStyle: "italic" }}>📝 {o.notlar.replace("[Garson]", "").trim()}</div>}
              </div>
            ))}
          </>
        }
      </div>

      {grouped.length > 0 && !sent && teyitsiz > 0 && (
        <div style={{ padding: "8px 14px", fontSize: 12.5, color: "var(--muted)", textAlign: "center", flexShrink: 0 }}>⏳ {teyitsiz} siparişiniz garson onayı bekliyor</div>
      )}
      {grouped.length > 0 && (
        <div style={{ padding: "12px 14px 20px", borderTop: "1px solid var(--bord)", background: "rgba(22,14,8,.95)", flexShrink: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: sent ? 0 : 12 }}>
            <span style={{ fontFamily: "var(--fh)", color: "var(--cream)", fontSize: 16 }}>Toplam</span>
            <span style={{ fontFamily: "var(--fh)", color: "var(--gsoft)", fontSize: 26 }}>{total}₺</span>
          </div>
          {!sent && <button onClick={() => setPayModal(true)} style={{ width: "100%", padding: "14px", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 14, color: "#0b0704", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 17, fontWeight: 600 }}>💳 Hesap İstiyorum</button>}
        </div>
      )}

      {payModal && (
        <AltPanel kapat={() => setPayModal(false)} baslik="Ödeme yöntemi">
          <div style={{ width: "100%", maxWidth: 525, background: "var(--surf)", borderRadius: "22px 22px 0 0", padding: "22px 18px 38px" }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 19, color: "var(--cream)", marginBottom: 16 }}>Ödeme Yöntemi</div>
            {[{ id: "nakit", icon: "💵", label: "Nakit" }, { id: "kart", icon: "💳", label: "Kredi / Banka Kartı (POS)" }].map(p => (
              <button key={p.id} onClick={() => setPay(p.id)} style={{ width: "100%", padding: "12px 17px", marginBottom: 9, background: pay === p.id ? "var(--gdim)" : "var(--surf2)", border: `1px solid ${pay === p.id ? "var(--gold)" : "var(--bord)"}`, borderRadius: 13, color: "var(--cream)", cursor: "pointer", display: "flex", alignItems: "center", gap: 13, fontSize: 15, transition: "all .2s" }}>
                <span style={{ fontSize: 22 }}>{p.icon}</span><span>{p.label}</span>
                {pay === p.id && <span style={{ marginLeft: "auto", color: "var(--gold)" }}>✓</span>}
              </button>
            ))}
            <div style={{ display: "flex", gap: 9, marginTop: 7 }}>
              <button onClick={() => setPayModal(false)} style={{ flex: 1, padding: "11px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 12, color: "var(--muted)", cursor: "pointer", fontSize: 14 }}>Vazgeç</button>
              <button disabled={!pay} onClick={requestBill} style={{ flex: 2, padding: "11px", background: pay ? "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)" : "var(--surf2)", border: "none", borderRadius: 12, color: pay ? "#0b0704" : "var(--muted)", cursor: pay ? "pointer" : "not-allowed", fontFamily: "var(--fh)", fontSize: 15, fontWeight: 600 }}>Hesabı İste ✓</button>
            </div>
          </div>
        </AltPanel>
      )}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   CUSTOMER: CHAT
══════════════════════════════════════════════════════════ */
const CustomerChat = ({ session, venueAd }) => {
  const [menu, setMenu]           = useState({});
  const [specials, setSpecials]   = useState([]);
  const [tableOrders, setTableOrders] = useState([]);
  const [msgs, setMsgs]           = useState([{ role: "assistant", content: `${venueAd}${yonelmeEki(venueAd)} hoş geldiniz! Masa ${session.masa_no}. Ne arzu edersiniz?`, id: 1, time: ts() }]);
  const [input, setInput]         = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading]     = useState(false);
  const [speaking, setSpeaking]   = useState(false);
  const [tab, setTab]             = useState("menu"); // v5: müşteri önce menüyü görür
  const [cart, setCart]           = useState([]);
  const [cartNote, setCartNote]   = useState("");
  const [orderLoading, setOrderLoading] = useState(false);
  const [gorselGiris, setGorselGiris]       = useState("");
  const [gorselTesekkur, setGorselTesekkur] = useState("");
  const [falMode, setFalMode]                 = useState(false);   // kahve falı modu
  const [falPhotos, setFalPhotos] = useState([]);       // [{data, type}]
  const [falLoading, setFalLoading] = useState(false);
  const falFileRef = useRef(null);
  const endRef  = useRef(null);
  const recRef  = useRef(null);
  const taRef   = useRef(null);
  const convRef = useRef([]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  useEffect(() => {
    get(`panel.php?type=menu&session_id=${session.id}`).then(r => {
      if (r.menu)             setMenu(r.menu);
      if (r.specials)         setSpecials(r.specials);
      if (r.gorsel_giris)     setGorselGiris(r.gorsel_giris);
      if (r.gorsel_tesekkur)  setGorselTesekkur(r.gorsel_tesekkur);
    });
  }, []);

  const prevStatusRef = useRef({});
  const checkinTimer  = useRef(null);

  useEffect(() => {
    const poll = async () => {
      const r = await get(`order.php?session_id=${session.id}`);
      if (!r.orders) return;
      const orders = r.orders.map(o => ({
        ...o, urunler: typeof o.urunler==="string" ? JSON.parse(o.urunler) : (o.urunler||[])
      }));
      setTableOrders(orders);

      // Durum değişimi → bildirim
      for (const o of orders) {
        const prev = prevStatusRef.current[o.id];
        // v5: garson teyidi / teslim / iptal — yapay zekâ çağrısı olmadan kısa bilgi
        if (prev && prev !== o.status && ["mutfakta", "teslim", "iptal"].includes(o.status)) {
          const ad = (o.urunler || []).map(u => `${u.adet}× ${u.ad}`).join(", ");
          const text = o.status === "mutfakta" ? `Garsonumuz siparişinizi onayladı ve mutfağa iletti: ${ad}`
                     : o.status === "teslim"   ? "Siparişiniz teslim edildi. Afiyet olsun!"
                     : `Siparişiniz iptal edildi: ${ad}`;
          setMsgs(p => [...p, { role: "assistant", content: text, id: Date.now() + Math.random(), time: ts(), auto: true }]);
          // v5.8: durum ekranda da görünsün (kahve oyunu açıkken bile; bildirimler oyunun üstünde)
          (o.status === "iptal" ? toast.error : toast.success)(text);
          playBeep(o.status === "iptal" ? 330 : 660, .25, o.status === "iptal" ? 1 : 2);
        }
        // Yapay zekâ kapalıyken: sipariş hazır olunca yalnızca sesli uyarı (durum Siparişim'de görünür)
        if (!YAPAY_ZEKA && prev && prev !== o.status && o.status === "hazır") playBeep(880, .25, 2);
        if (YAPAY_ZEKA && prev && prev !== o.status && (o.status==="hazırlanıyor" || o.status==="hazır")) {
          try {
            const res = await post("chat.php", { session_id:session.id, mode:"status_notify", status:o.status, urunler:o.urunler, messages:[] });
            const text = res.content?.[0]?.text;
            if (text) { setMsgs(p=>[...p,{role:"assistant",content:text,id:Date.now(),time:ts(),auto:true}]); speak(text); playBeep(o.status==="hazır"?880:660,.25,2); }
          } catch {}
          // Hazır → 7dk sonra check-in
          if (o.status==="hazır") {
            if (checkinTimer.current) clearTimeout(checkinTimer.current);
            checkinTimer.current = setTimeout(async () => {
              try {
                const res = await post("chat.php", { session_id:session.id, mode:"checkin", urunler:o.urunler, messages:[] });
                const text = res.content?.[0]?.text;
                if (text) { setMsgs(p=>[...p,{role:"assistant",content:text,id:Date.now(),time:ts(),auto:true}]); speak(text); }
              } catch {}
            }, 7*60*1000);
          }
        }
        prevStatusRef.current[o.id] = o.status;
      }
    };
    poll();
    const i = setInterval(poll, 4000);
    return () => { clearInterval(i); if(checkinTimer.current) clearTimeout(checkinTimer.current); };
  }, [session.id]);

  const speak = useCallback(text => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(cleanTTS(text));
    u.lang = "tr-TR"; u.rate = 1.05;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, []);

  const send = useCallback(async text => {
    if (!text.trim() || loading) return;
    setMsgs(p => [...p, { role: "user", content: text, id: Date.now(), time: ts() }]);
    setInput(""); if (taRef.current) taRef.current.style.height = "auto";
    setLoading(true);
    convRef.current = [...convRef.current, { role: "user", content: text }];
    try {
      const r = await post("chat.php", { session_id: session.id, messages: convRef.current });
      if (r.error === "INACTIVE") { setMsgs(p => [...p, { role: "assistant", content: "Oturumunuz sona erdi.", id: Date.now(), time: ts() }]); setLoading(false); return; }
      const reply = r.content?.[0]?.text || "Bir sorun oluştu.";
      convRef.current = [...convRef.current, { role: "assistant", content: reply }];
      setMsgs(p => [...p, { role: "assistant", content: reply, id: Date.now(), time: ts() }]);
      // Sipariş chat.php tarafında DB'ye kaydedildi — burada tekrar kaydetme
      if (parseOrder(reply)) playBeep(880, .3, 2);
      speak(reply);
    } catch { setMsgs(p => [...p, { role: "assistant", content: "Bağlantı sorunu, tekrar deneyin.", id: Date.now(), time: ts() }]); }
    setLoading(false);
  }, [loading, session, speak]);

  const toggleListen = useCallback(() => {
    if (listening) { recRef.current?.stop(); return; }
    if (speaking) { window.speechSynthesis?.cancel(); setSpeaking(false); }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast.error("Sesli komut için Chrome kullanın."); return; }
    const r = new SR(); r.lang = "tr-TR"; r.continuous = false; r.interimResults = false;
    r.onstart = () => setListening(true);
    r.onresult = e => { setListening(false); send(e.results[0][0].transcript); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recRef.current = r; r.start();
  }, [listening, speaking, send]);

  const addToCart = item => setCart(p => { const ex = p.find(c => c.id === item.id); return ex ? p.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c) : [...p, { ...item, qty: 1 }]; });
  const removeFromCart = item => setCart(p => { const ex = p.find(c => c.id === item.id); return (!ex || ex.qty <= 1) ? p.filter(c => c.id !== item.id) : p.map(c => c.id === item.id ? { ...c, qty: c.qty - 1 } : c); });

  const submitCart = async () => {
    if (!cart.length || orderLoading) return;
    setOrderLoading(true);
    const urunler = cart.map(c => ({ ad: c.name, adet: c.qty, fiyat: c.price, bekleme: c.wait || 5 }));
    const toplam  = cart.reduce((s, c) => s + c.price * c.qty, 0);
    try {
      const r = await post("order.php", { action: "create", session_id: session.id, venue_id: session.venue_id, masa_no: session.masa_no, urunler, toplam, not: cartNote.trim() });
      if (r.error || !r.order) {
        toast.error(r.code === "INACTIVE" ? "Oturumunuz sona ermiş. Lütfen QR kodu yeniden okutun." : (r.error || "Sipariş gönderilemedi, tekrar deneyin."));
        setOrderLoading(false);
        return;
      }
      playBeep(660, .25, 2);
      setCart([]); setCartNote("");
      // Kesin liste ve tutar sunucudan gelir (fiyatlar menüden hesaplanır)
      const kesin = r.order.urunler || urunler;
      const summary = kesin.map(u => `${u.adet}× ${u.ad}`).join(", ");
      setMsgs(p => [...p, { role: "assistant", content: `✅ Siparişiniz garsonumuza iletildi: ${summary} (${r.order.toplam ?? toplam}₺). Garsonumuz onaylayınca mutfağa gönderilecek.`, id: Date.now(), time: ts() }]);
      toast.success(`Siparişiniz garsona iletildi: ${summary}`);
      setTab("hesap"); // müşteri siparişin durumunu izlesin
    } catch { toast.error("Bağlantı hatası, tekrar deneyin."); }
    setOrderLoading(false);
  };

  const callWaiter = async () => {
    try {
      await fetch(`${API}/panel.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "notify", venue_id: session.venue_id, session_id: session.id, masa_no: session.masa_no, type: "garson" }),
      });
      playBeep(440, .3, 2);
      toast.success("Garson çağrıldı. Birazdan masanızda.");
    } catch { toast.error("Bağlantı hatası, tekrar deneyin."); }
  };

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  return (
    <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "7px 12px", display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--bord)", background: "rgba(22,14,8,.95)", flexShrink: 0 }}>
        <div style={{ width: 30, height: 30, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#6b3d10 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 }}>🍽️</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 13, color: "var(--cream)", lineHeight:1 }}>{YAPAY_ZEKA ? "Garson AI " : `${venueAd} `}<span style={{fontSize:11,color:"var(--muted)",fontStyle:"italic"}}>{YAPAY_ZEKA ? `${venueAd} · ` : "· "}Masa {session.masa_no}</span></div>
        </div>
        {speaking && (
          <button onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }} style={{ display: "flex", alignItems: "center", gap: 5, background: "rgba(192,64,64,.18)", border: "1px solid rgba(192,64,64,.4)", borderRadius: 20, padding: "5px 10px", cursor: "pointer", color: "#e06060", fontSize: 12 }}>
            <span style={{ width: 7, height: 7, borderRadius: 1, background: "#e06060", display: "block" }} /> Durdur
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--bord)", background: "rgba(22,14,8,.9)", flexShrink: 0 }}>
        {[...(YAPAY_ZEKA ? [{ id: "chat", label: "💬 Garson" }] : []), { id: "menu", label: `📋 Menü${cartCount > 0 ? ` (${cartCount})` : ""}` }, { id: "hesap", label: `🧾 Siparişim${tableOrders.length > 0 ? " ●" : ""}` }].map(({ id, label }) => (
          <button key={id} onClick={() => setTab(id)} style={{ flex: 1, padding: "7px 0", background: "none", border: "none", cursor: "pointer", fontSize: 12, color: tab === id ? "var(--gsoft)" : "var(--muted)", borderBottom: tab === id ? "2px solid var(--gold)" : "2px solid transparent", transition: "all .2s" }}>{label}</button>
        ))}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
        {tab === "menu" && <MenuView menu={menu} specials={specials} cart={cart} onAdd={addToCart} onRemove={removeFromCart} onOrder={submitCart} orderLoading={orderLoading} note={cartNote} onNote={setCartNote} />}
        {tab === "hesap" && <HesapView session={session} tableOrders={tableOrders} venueId={session.venue_id} onCallWaiter={callWaiter} />}
        {YAPAY_ZEKA && tab === "chat" && (
          <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "14px 13px 8px" }}>
              {msgs.map((m, i) => {
                const isUser = m.role === "user";
                const content = cleanText(m.content);
                const order = parseOrder(m.content);
                return (
                  <div key={m.id} style={{ display: "flex", flexDirection: isUser ? "row-reverse" : "row", gap: 9, alignItems: "flex-end", marginBottom: 14, animation: i === msgs.length - 1 ? "fadeUp .3s ease-out" : "none" }}>
                    {!isUser && <div style={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0, background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🍽️</div>}
                    <div style={{ maxWidth: "76%", display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start" }}>
                      <div style={{ padding: "10px 14px", background: isUser ? "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)" : "var(--surf2)", border: isUser ? "none" : "1px solid var(--bord)", borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px", color: isUser ? "#0b0704" : "var(--cream)", fontSize: 15, lineHeight: 1.55, fontWeight: isUser ? 600 : 300, whiteSpace: "pre-wrap" }}>{content}</div>
                      {order && (
                        <div style={{ marginTop: 8, padding: "10px 13px", background: "rgba(58,138,92,.13)", border: "1px solid rgba(58,138,92,.4)", borderRadius: 12, width: "100%", animation: "bounce .5s ease-out" }}>
                          <div style={{ color: "#3aaa6a", fontFamily: "var(--fh)", fontSize: 12, marginBottom: 6 }}>✅ Sipariş iletildi — Masa {order.masa}</div>
                          {order.urunler?.map((u, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--cream)", marginBottom: 2 }}><span>{u.adet}× {u.ad}</span><span style={{ color: "var(--gsoft)" }}>{u.adet * u.fiyat}₺</span></div>)}
                          <div style={{ borderTop: "1px solid rgba(58,138,92,.3)", marginTop: 6, paddingTop: 6, display: "flex", justifyContent: "space-between" }}>
                            <span style={{ color: "#3aaa6a", fontSize: 13 }}>Toplam</span>
                            <span style={{ fontFamily: "var(--fh)", color: "var(--gsoft)" }}>{order.toplam}₺</span>
                          </div>
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>{m.time}</div>
                    </div>
                  </div>
                );
              })}
              {loading && (
                <div style={{ display: "flex", gap: 9, alignItems: "flex-end", marginBottom: 14, animation: "fadeUp .3s ease-out" }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🍽️</div>
                  <div style={{ padding: "12px 16px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: "18px 18px 18px 4px" }}><Dots /></div>
                </div>
              )}
              <div ref={endRef} />
            </div>
            {/* Kahve falı fotoğraf alanı */}
            {falMode && (
              <div style={{ padding:"10px 12px", borderTop:"1px solid var(--bord)", background:"rgba(201,145,58,.06)", flexShrink:0 }}>
                <div style={{ fontSize:13, color:"var(--gsoft)", fontFamily:"var(--fh)", marginBottom:8 }}>
                  ☕ Fotoğraflar ({falPhotos.length}/3)
                </div>
                <div style={{ display:"flex", gap:8, marginBottom:8, overflowX:"auto" }}>
                  {falPhotos.map((p,i) => (
                    <div key={i} style={{ position:"relative", flexShrink:0 }}>
                      <img src={`data:${p.type};base64,${p.data}`} alt="" style={{ width:70, height:70, objectFit:"cover", borderRadius:10, border:"2px solid var(--gold)" }} />
                      <button onClick={()=>setFalPhotos(prev=>prev.filter((_,j)=>j!==i))} style={{ position:"absolute", top:-6, right:-6, width:20, height:20, borderRadius:"50%", background:"rgba(192,64,64,.9)", border:"none", color:"#fff", cursor:"pointer", fontSize:11, display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>
                    </div>
                  ))}
                  {falPhotos.length < 3 && (
                    <button onClick={()=>falFileRef.current?.click()} style={{ width:70, height:70, borderRadius:10, background:"var(--surf2)", border:"2px dashed var(--bord)", color:"var(--muted)", cursor:"pointer", fontSize:24, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>+</button>
                  )}
                  <input ref={falFileRef} type="file" accept="image/*" capture="environment" style={{display:"none"}}
                    onChange={e=>{
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = ev => {
                        const base64 = ev.target.result.split(",")[1];
                        const type   = file.type;
                        setFalPhotos(prev => [...prev, { data: base64, type }]);
                      };
                      reader.readAsDataURL(file);
                      e.target.value = "";
                    }}
                  />
                </div>
                <div style={{ display:"flex", gap:8 }}>
                  <button onClick={()=>{ setFalMode(false); setFalPhotos([]); }} style={{ flex:1, padding:"9px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:10, color:"var(--muted)", cursor:"pointer", fontSize:13 }}>Vazgeç</button>
                  <button
                    disabled={falPhotos.length < 3 || falLoading}
                    onClick={async()=>{
                      if (falPhotos.length < 3) return;
                      setFalLoading(true);
                      setMsgs(p=>[...p,{role:"user",content:"☕ İşte fincan fotoğraflarım! Falıma bakabilir misin?",id:Date.now(),time:ts()}]);
                      try {
                        const res = await post("chat.php", { session_id:session.id, mode:"fal", images:falPhotos, messages:[] });
                        const text = res.content?.[0]?.text || "Fal bakılamadı, üzgünüm.";
                        setMsgs(p=>[...p,{role:"assistant",content:text,id:Date.now(),time:ts()}]);
                        speak(text);
                      } catch { setMsgs(p=>[...p,{role:"assistant",content:"Bir sorun oluştu.",id:Date.now(),time:ts()}]); }
                      setFalLoading(false); setFalMode(false); setFalPhotos([]);
                    }}
                    style={{ flex:2, padding:"9px", background:falPhotos.length>=3?"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)":"var(--surf2)", border:"none", borderRadius:10, color:falPhotos.length>=3?"#0b0704":"var(--muted)", cursor:falPhotos.length>=3?"pointer":"not-allowed", fontFamily:"var(--fh)", fontSize:13, fontWeight:600, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}
                  >
                    {falLoading ? <Spin /> : `☕ Fala Bak${falPhotos.length<3?" ("+falPhotos.length+"/3)":""}`}
                  </button>
                </div>
              </div>
            )}

            <div style={{ padding: "4px 12px 6px", display: "flex", gap: 7, overflowX: "auto", flexShrink: 0, scrollbarWidth: "none" }}>
              {["Menüyü anlat", "Ne önerirsin?", "Sipariş vermek istiyorum", "☕ Kahve falı"].map(s => (
                <button key={s} onClick={() => {
                if (s === "☕ Kahve falı") {
                  setFalMode(true);
                  setFalPhotos([]);
                  setMsgs(p => [...p, {
                    role: "assistant",
                    content: "☕ Kahve falına hoş geldiniz!\n\n⚠️ Bu tamamen eğlence amaçlı bir özellik. Gerçek bir kehanet değildir, bilimsel bir dayanağı yoktur — sadece keyifli vakit geçirmek için!\n\nLütfen kahve fincanınızın 3 farklı açıdan fotoğrafını çekin. Her fotoğrafı aşağıdaki alandan ekleyin.",
                    id: Date.now(),
                    time: ts()
                  }]);
                } else { send(s); }
              }} style={{ background: s==="☕ Kahve falı"?"rgba(201,145,58,.15)":"var(--surf2)", border: `1px solid ${s==="☕ Kahve falı"?"rgba(201,145,58,.4)":"var(--bord)"}`, borderRadius: 20, padding: "5px 12px", color: s==="☕ Kahve falı"?"var(--gsoft)":"var(--muted)", cursor: "pointer", fontSize: 12, whiteSpace: "nowrap", flexShrink: 0 }}>{s}</button>
              ))}
            </div>
            <div style={{ padding: "6px 10px 10px", borderTop: "1px solid var(--bord)", background: "rgba(22,14,8,.95)", flexShrink: 0 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                <textarea ref={taRef} value={input} onChange={e => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 100) + "px"; }} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} placeholder={listening ? "Dinliyorum..." : "Yazın veya mikrofona basın..."} rows={1} disabled={loading}
                  style={{ flex: 1, resize: "none", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 13, padding: "11px 14px", color: "var(--cream)", fontSize: 15, outline: "none", lineHeight: 1.4, minHeight: 44 }} />
                <button onClick={toggleListen} style={{ width: 46, height: 46, borderRadius: "50%", flexShrink: 0, background: listening ? "var(--red)" : "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", animation: listening ? "pulse 1.5s ease-in-out infinite" : "none", boxShadow: listening ? "none" : "0 4px 14px rgba(201,145,58,.28)" }}>
                  {listening ? <Wave active /> : <span style={{ fontSize: 19 }}>🎤</span>}
                </button>
                {input.trim() && <button onClick={() => send(input)} style={{ width: 46, height: 46, borderRadius: "50%", flexShrink: 0, background: "var(--gold)", border: "none", cursor: "pointer", fontSize: 17, boxShadow: "0 4px 14px rgba(201,145,58,.28)" }}>➤</button>}
              </div>
              {listening && <div style={{ textAlign: "center", marginTop: 6, color: "var(--red)", fontSize: 12, fontStyle: "italic", animation: "glow 1s ease-in-out infinite" }}>🔴 Dinliyorum...</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};





/* ══════════════════════════════════════════════════════════
   IMAGE PICKER — Dosya yükleme + URL + önizleme
══════════════════════════════════════════════════════════ */
const ImagePicker = ({ value, onChange, uploading, onUpload }) => {
  const fileRef = useRef(null);

  return (
    <div style={{ marginBottom: 9 }}>
      <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 8, letterSpacing: .5 }}>ÜRÜN GÖRSELİ</div>

      {/* Önizleme */}
      {value ? (
        <div style={{ position: "relative", marginBottom: 10 }}>
          <img
            src={value}
            alt="Önizleme"
            style={{
              width: "100%", maxHeight: 180, objectFit: "cover",
              borderRadius: 14,
              border: "2px solid var(--gold)",
              boxShadow: "0 0 0 1px rgba(201,145,58,.3), 0 4px 20px rgba(0,0,0,.4)",
              display: "block",
            }}
            onError={e => { e.target.style.display = "none"; }}
          />
          <button
            onClick={() => onChange("")}
            style={{ position:"absolute", top:8, right:8, width:28, height:28, borderRadius:"50%", background:"rgba(0,0,0,.7)", border:"1px solid rgba(255,255,255,.2)", color:"#fff", cursor:"pointer", fontSize:15, display:"flex", alignItems:"center", justifyContent:"center" }}
          >✕</button>
        </div>
      ) : (
        <div style={{ width:"100%", height:100, borderRadius:14, border:"2px dashed var(--bord)", display:"flex", alignItems:"center", justifyContent:"center", marginBottom:10, background:"var(--surf)", color:"var(--muted)", fontSize:14 }}>
          Görsel yok
        </div>
      )}

      {/* Butonlar */}
      <div style={{ display:"flex", gap:8 }}>
        {/* Bilgisayardan yükle */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          style={{ flex:1, padding:"10px 8px", background:"rgba(201,145,58,.12)", border:"1px solid rgba(201,145,58,.4)", borderRadius:10, color:"var(--gsoft)", cursor:uploading?"not-allowed":"pointer", fontSize:14, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}
        >
          {uploading ? <><Spin /> Yükleniyor...</> : "📁 Bilgisayardan"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display:"none" }}
          onChange={e => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ""; }}
        />

        {/* URL ile */}
        <button
          onClick={async () => {
            const url = await iste({ baslik: "Görsel adresi", metin: "İnternetteki bir görselin adresini yapıştırın.", yer: "https://...", evet: "Ekle", dogrula: v => /^https?:\/\/\S+$/i.test(v) ? "" : "Adres http:// ya da https:// ile başlamalı." });
            if (url) onChange(url);
          }}
          style={{ flex:1, padding:"10px 8px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:10, color:"var(--muted)", cursor:"pointer", fontSize:14 }}
        >
          🔗 URL ile
        </button>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   MENU MANAGER — Tamamen bağımsız, kendi state'i var
══════════════════════════════════════════════════════════ */
const MenuManager = ({ venueId, parentMenu, parentFetch }) => {
  const [tab, setTab]         = useState("liste");
  const [cats, setCats]       = useState([]);    // string[]
  const [items, setItems]     = useState([]);    // tüm ürünler flat
  const [loading, setLoading] = useState(true);

  // Kategori formu
  const [catName, setCatName]   = useState("");
  const [catBusy, setCatBusy]   = useState(false);

  // Ürün formu
  const [pCat, setPCat]   = useState("");
  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pWait, setPWait] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pImg, setPImg]   = useState("");
  const [pImgUploading, setPImgUploading] = useState(false);
  const [editImgUploading, setEditImgUploading] = useState(false);
  const [pBusy, setPBusy] = useState(false);

  // Düzenleme
  const [editItem, setEditItem] = useState(null);

  const token = () => localStorage.getItem("sg_token") || "";

  const apicall = async (action, data = {}) => {
    const res = await fetch(`${API}/panel.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ action, ...data, _token: token() }),
    });
    return res.json();
  };

  const uploadImage = async (file, setBusy, setUrl) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("_token", localStorage.getItem("sg_token") || "");
      const res = await fetch(`${API}/upload.php`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("sg_token") || ""}` },
        body: fd,
      });
      const r = await res.json();
      if (r.ok) setUrl(r.url);
      else flash("❌ " + (r.error || "Yükleme hatası"));
    } catch(e) { flash("❌ Bağlantı hatası"); }
    setBusy(false);
  };

  const load = async () => {
    setLoading(true);
    try {
      // all=1 → satışı durdurulmuş ürünler de gelir (yönetim görünümü)
      const res = await fetch(`${API}/panel.php?type=menu&all=1&_token=${encodeURIComponent(token())}`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const r = await res.json();
      const menuData = r.menu || {};
      // __placeholder__ içermeyen gerçek kategoriler
      const catList = Object.keys(menuData).filter(cat =>
        (menuData[cat] || []).some(i => i.name !== "__placeholder__") ||
        (menuData[cat] || []).length === 0
      );
      // Boş ama placeholder olan kategorileri de göster (yeni eklendi)
      const allCats = Object.keys(menuData);
      setCats(allCats);
      const flat = allCats.flatMap(cat =>
        (menuData[cat] || [])
          .filter(i => i.name !== "__placeholder__")
          .map(i => ({ ...i, cat }))
      );
      setItems(flat);
      if (flat.length > 0 || allCats.length > 0) {
        if (!pCat && allCats.length > 0) setPCat(allCats[0]);
      }
      // Parent'ı da güncelle
      if (parentFetch) parentFetch();
    } catch(e) { flash("❌ Yüklenemedi: " + e.message); }
    setLoading(false);
  };

  // v5: Liste yalnızca load() ile yenilenir. (Üst bileşenin 3 sn'de bir gelen menüsü
  // sadece satıştaki ürünleri içerir; onunla eşitlemek durdurulan ürünleri listeden silerdi.)

  useEffect(() => { load(); }, []);

  // Bildirim (Sonner). Önekteki işarete göre tür: ❌ hata, ⚠️ uyarı, diğerleri başarı.
  const flash = (m) => {
    const metin = m.replace(/^(✅|❌|⚠️|🗑|⏸|▶)\s*/u, "");
    if (m.startsWith("❌")) toast.error(metin);
    else if (m.startsWith("⚠️")) toast(metin);
    else toast.success(metin);
  };

  /* ── KATEGORİ EKLE ── */
  const addCat = async () => {
    const k = catName.trim();
    if (!k) { flash("⚠️ Kategori adı girin."); return; }
    if (cats.includes(k)) { flash("⚠️ Bu kategori zaten var."); return; }
    setCatBusy(true);
    const r = await apicall("cat_add", { kategori: k });
    setCatBusy(false);
    if (r.ok || r.msg === "zaten var") {
      flash("✅ Kategori eklendi: " + k);
      setCatName("");
      setCats(prev => prev.includes(k) ? prev : [...prev, k]);
      if (!pCat) setPCat(k);
    } else {
      flash("❌ " + (r.error || "Hata"));
    }
  };

  /* ── ÜRÜN EKLE ── */
  const addItem = async () => {
    if (!pCat) { flash("⚠️ Kategori seçin."); return; }
    if (!pName.trim()) { flash("⚠️ Ürün adı girin."); return; }
    if (!pPrice || parseInt(pPrice) <= 0) { flash("⚠️ Geçerli fiyat girin."); return; }
    setPBusy(true);
    const r = await apicall("menu_add", {
      kategori: pCat,
      ad: pName.trim(),
      fiyat: parseInt(pPrice),
      sure: parseInt(pWait) || 5,
      aciklama: pDesc.trim(),
      gorsel: pImg.trim(),
    });
    setPBusy(false);
    if (r.ok) {
      flash("✅ Ürün eklendi: " + pName);
      setPName(""); setPPrice(""); setPWait(""); setPDesc(""); setPImg("");
      await load();
    } else {
      flash("❌ " + (r.error || "Hata"));
    }
  };

  /* ── ÜRÜN SİL ── */
  const delItem = async (id, name) => {
    if (!(await sor({ baslik: `"${name}" silinsin mi?`, metin: "Ürün menüden kalıcı olarak kaldırılır.", evet: "Sil", tehlike: true }))) return;
    const r = await apicall("menu_del", { id });
    if (r.ok) { flash("🗑 Silindi"); await load(); }
    else flash("❌ " + (r.error || "Hata"));
  };

  /* ── ÜRÜN GÜNCELLE ── */
  const updateItem = async () => {
    if (!editItem) return;
    const r = await apicall("menu_update", {
      id: editItem.id,
      ad: editItem.name,
      fiyat: parseInt(editItem.price),
      sure: parseInt(editItem.wait) || 5,
      aciklama: editItem.desc || "",
      gorsel: editItem.img || "",
      aktif: editItem.aktif,
      kategori: editItem.cat,
    });
    if (r.ok) { flash("✅ Güncellendi"); setEditItem(null); await load(); }
    else flash("❌ " + (r.error || "Hata"));
  };

  /* ── SATIŞ DURDUR / AKTİF ET ── */
  const toggleItem = async (item) => {
    const r = await apicall("menu_toggle", { id: item.id, aktif: item.aktif ? 0 : 1 });
    if (r.ok) { flash(item.aktif ? "⏸ Satış durduruldu" : "▶ Satışa açıldı"); await load(); }
    else flash("❌ " + (r.error || "Hata"));
  };

  /* ── SIRALAMA / KATEGORİ ADI ── */
  const moveItem = async (id, yon) => { const r = await apicall("menu_move", { id, yon }); if (r.ok) await load(); else flash("❌ " + (r.error || "Hata")); };
  const moveCat  = async (kategori, yon) => { const r = await apicall("cat_move", { kategori, yon }); if (r.ok) await load(); else flash("❌ " + (r.error || "Hata")); };
  const renameCat = async cat => {
    const yeni = await iste({ baslik: "Kategori adını değiştir", metin: `"${cat}" kategorisinin yeni adı`, varsayilan: cat, evet: "Kaydet" });
    if (!yeni || yeni.trim() === cat) return;
    const r = await apicall("cat_rename", { kategori: cat, yeni: yeni.trim() });
    if (r.ok) { flash("✅ Kategori adı değişti"); if (pCat === cat) setPCat(yeni.trim()); await load(); }
    else flash("❌ " + (r.error || "Hata"));
  };
  const okBtn = { width: 26, height: 28, borderRadius: 7, background: "var(--surf)", border: "1px solid var(--bord)", color: "var(--muted)", cursor: "pointer", fontSize: 12.5, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 };

  const inp = (ph, val, set, type = "text") => (
    <input type={type} value={val} onChange={e => set(e.target.value)} placeholder={ph}
      style={{ width:"100%", background:"var(--bg)", border:"1px solid var(--bord)", borderRadius:9, padding:"11px 13px", color:"var(--cream)", fontSize:15, outline:"none", marginBottom:9 }}
    />
  );

  const subBtn = (id, label, ik) => (
    <button key={id} onClick={() => setTab(id)} style={{ flex:1, padding:"9px 4px", background:tab===id?"var(--gdim)":"transparent", border:"none", borderRadius:10, cursor:"pointer", fontSize:14.5, color:tab===id?"var(--gsoft)":"var(--muted)", fontWeight:tab===id?600:500, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>{ik && <Ik i={ik} s={18} />}{label}</button>
  );

  if (loading) return <div style={{textAlign:"center",color:"var(--muted)",marginTop:40}}><Spin /></div>;

  return (
    <div>

      {/* Alt sekmeler */}
      <div style={{ display:"flex", background:"var(--surf2)", borderRadius:12, padding:3, marginBottom:16 }}>
        {subBtn("liste","Ürünler",IconBook)}
        {subBtn("cat","Kategori",IconCategory)}
        {subBtn("urun","Ürün Ekle",IconPlus)}
      </div>

      {/* ── ÜRÜN LİSTESİ ── */}
      {tab === "liste" && (
        items.length === 0
          ? <div style={{textAlign:"center",color:"var(--muted)",marginTop:40,fontStyle:"italic"}}>Henüz ürün yok. Önce kategori, sonra ürün ekleyin.</div>
          : cats.map(cat => {
              const catItems = items.filter(i => i.cat === cat);
              if (!catItems.length) return (
                <div key={cat} style={{marginBottom:14}}>
                  <div style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--gsoft)",padding:"7px 12px",background:"var(--surf2)",borderRadius:8,marginBottom:4}}>{cat} <span style={{color:"var(--muted)",fontSize:12.5}}>(boş)</span></div>
                </div>
              );
              return (
                <div key={cat} style={{marginBottom:18}}>
                  <div style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--gsoft)",padding:"7px 12px",background:"var(--surf2)",borderRadius:8,marginBottom:6}}>
                    {cat} <span style={{color:"var(--muted)",fontSize:12.5}}>({catItems.length} ürün)</span>
                  </div>
                  {catItems.map(item => (
                    <div key={item.id} style={{ padding:"10px 12px", marginBottom:6, background:"var(--surf2)", border:`1px solid ${item.aktif===0||item.aktif==="0"?"rgba(192,64,64,.3)":"var(--bord)"}`, borderRadius:11, opacity:item.aktif===0||item.aktif==="0"?0.6:1 }}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                        <div style={{flex:1,display:"flex",gap:10,alignItems:"flex-start"}}>
                          {item.img && (
                            <img src={item.img} alt={item.name}
                              style={{ width:52, height:52, objectFit:"cover", borderRadius:10, border:"2px solid var(--gold)", flexShrink:0, boxShadow:"0 0 0 1px rgba(201,145,58,.2)" }}
                              onError={e=>e.target.style.display="none"}
                            />
                          )}
                          <div>
                            <div style={{fontSize:15,color:"var(--cream)",fontWeight:500}}>{item.one_cikan && <span style={{color:"var(--gsoft)",marginRight:5}}>⭐</span>}{item.name}</div>
                            <div style={{fontSize:13,color:"var(--muted)",marginTop:2}}>{item.price}₺ · ~{item.wait}dk{item.desc ? " · "+item.desc : ""}</div>
                            {(item.aktif===0||item.aktif==="0") && <div style={{fontSize:12.5,color:"var(--c-red)",marginTop:2}}>⏸ Satış durduruldu</div>}
                          </div>
                        </div>
                        <div style={{display:"flex",gap:5,marginLeft:8,flexWrap:"wrap",justifyContent:"flex-end",maxWidth:"min(200px,40vw)"}}>
                          <button onClick={()=>moveItem(item.id,"up")} title="Yukarı taşı" style={okBtn}>▲</button>
                          <button onClick={()=>moveItem(item.id,"down")} title="Aşağı taşı" style={okBtn}>▼</button>
                          <button onClick={async()=>{
                            const r = await apicall("menu_feature",{id:item.id,value:item.one_cikan?0:1});
                            if(r.ok) await load();
                          }} title={item.one_cikan?"Öne Çıkarma Kaldır":"Öne Çıkar"} style={{width:28,height:28,borderRadius:7,background:item.one_cikan?"rgba(201,145,58,.25)":"var(--surf)",border:`1px solid ${item.one_cikan?"rgba(201,145,58,.6)":"var(--bord)"}`,color:item.one_cikan?"var(--gold)":"var(--muted)",cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>⭐</button>
                          <button onClick={()=>toggleItem(item)} title={item.aktif?"Durdur":"Aktif Et"} style={{width:28,height:28,borderRadius:7,background:item.aktif?"rgba(201,145,58,.15)":"rgba(58,138,92,.15)",border:`1px solid ${item.aktif?"rgba(201,145,58,.4)":"rgba(58,138,92,.4)"}`,color:item.aktif?"var(--gsoft)":"var(--c-green)",cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>{item.aktif?"⏸":"▶"}</button>
                          <button onClick={()=>setEditItem({...item})} title="Düzenle" style={{width:28,height:28,borderRadius:7,background:"rgba(58,106,154,.15)",border:"1px solid rgba(58,106,154,.4)",color:"var(--c-blue)",cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>✎</button>
                          <button onClick={()=>delItem(item.id, item.name)} title="Sil" style={{width:28,height:28,borderRadius:7,background:"rgba(192,64,64,.15)",border:"1px solid rgba(192,64,64,.3)",color:"var(--c-red)",cursor:"pointer",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
      )}

      {/* ── KATEGORİ ── */}
      {tab === "cat" && (
        <div>
          <div style={{marginBottom:16}}>
            <div style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--gsoft)",marginBottom:10}}>Mevcut Kategoriler</div>
            {cats.length === 0
              ? <div style={{color:"var(--muted)",fontSize:14,fontStyle:"italic",marginBottom:14}}>Henüz kategori yok</div>
              : cats.map(cat => (
                <div key={cat} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 14px",marginBottom:8,background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:12}}>
                  <span style={{fontFamily:"var(--fh)",fontSize:16,color:"var(--cream)"}}>{cat}</span>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <span style={{fontSize:13,color:"var(--muted)"}}>{items.filter(i=>i.cat===cat).length} ürün</span>
                    <button onClick={()=>moveCat(cat,"up")} title="Yukarı taşı" style={okBtn}>▲</button>
                    <button onClick={()=>moveCat(cat,"down")} title="Aşağı taşı" style={okBtn}>▼</button>
                    <button onClick={()=>renameCat(cat)} title="Adını değiştir" style={{...okBtn,color:"var(--c-blue)",fontSize:14}}>✎</button>
                    <button onClick={async()=>{
                      const n = items.filter(i=>i.cat===cat).length;
                      const msg = n > 0
                        ? `"${cat}" kategorisi ve içindeki ${n} ürün silinecek. Emin misiniz?`
                        : `"${cat}" kategorisi silinsin mi?`;
                      if(!(await sor({ baslik: n > 0 ? `"${cat}" kategorisi silinsin mi?` : msg, metin: n > 0 ? `İçindeki ${n} ürün de silinecek.` : "", evet: "Sil", tehlike: true }))) return;
                      const r = await apicall("cat_del", {kategori: cat});
                      if(r.ok){ setCats(p=>p.filter(x=>x!==cat)); setItems(p=>p.filter(i=>i.cat!==cat)); flash("🗑 Kategori silindi"); }
                      else flash("❌ " + (r.error||"Hata"));
                    }} style={{width:26,height:26,borderRadius:7,background:"rgba(192,64,64,.15)",border:"1px solid rgba(192,64,64,.3)",color:"var(--c-red)",cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
                  </div>
                </div>
              ))
            }
          </div>
          <div style={{padding:"16px",background:"var(--surf2)",border:"1px solid var(--gdim)",borderRadius:14}}>
            <div style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--muted)",marginBottom:12}}>Yeni Kategori</div>
            <input
              type="text" value={catName} onChange={e=>setCatName(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&addCat()}
              placeholder="Örn: ☕ Kahveler"
              style={{width:"100%",background:"var(--bg)",border:"1px solid var(--bord)",borderRadius:9,padding:"13px 15px",color:"var(--cream)",fontSize:16,outline:"none",marginBottom:12}}
            />
            <button onClick={addCat} disabled={catBusy} style={{width:"100%",padding:"13px",background:catBusy?"var(--surf)":"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)",border:"none",borderRadius:10,color:catBusy?"var(--muted)":"#0b0704",cursor:catBusy?"not-allowed":"pointer",fontFamily:"var(--fh)",fontSize:16,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
              {catBusy ? <><Spin /> Ekleniyor...</> : "+ Kategori Oluştur"}
            </button>
          </div>
        </div>
      )}

      {/* ── ÜRÜN EKLE ── */}
      {tab === "urun" && (
        <div style={{padding:"16px",background:"var(--surf2)",border:"1px solid var(--gdim)",borderRadius:14}}>
          <div style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--muted)",marginBottom:12}}>Yeni Ürün</div>
          {cats.length === 0
            ? <div style={{color:"var(--c-red)",fontSize:14,marginBottom:14}}>⚠️ Önce kategori ekleyin.</div>
            : <>
              <select value={pCat} onChange={e=>setPCat(e.target.value)} style={{width:"100%",background:"var(--bg)",border:"1px solid var(--bord)",borderRadius:9,padding:"11px 13px",color:"var(--cream)",fontSize:15,outline:"none",marginBottom:9}}>
                {cats.map(cat=><option key={cat} value={cat}>{cat}</option>)}
              </select>
              {inp("Ürün adı *", pName, setPName)}
              {inp("Fiyat (₺) *", pPrice, setPPrice, "number")}
              {inp("Hazırlanma süresi (dk)", pWait, setPWait, "number")}
              {inp("Açıklama", pDesc, setPDesc)}
              <ImagePicker
                value={pImg}
                onChange={setPImg}
                uploading={pImgUploading}
                onUpload={file => uploadImage(file, setPImgUploading, setPImg)}
              />
              <button onClick={addItem} disabled={pBusy} style={{width:"100%",padding:"13px",background:pBusy?"var(--surf)":"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)",border:"none",borderRadius:10,color:pBusy?"var(--muted)":"#0b0704",cursor:pBusy?"not-allowed":"pointer",fontFamily:"var(--fh)",fontSize:16,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:4}}>
                {pBusy ? <><Spin /> Kaydediliyor...</> : "+ Ürünü Kaydet"}
              </button>
            </>
          }
        </div>
      )}

      {/* ── DÜZENLE MODAL ── */}
      {editItem && (
        <AltPanel kapat={() => setEditItem(null)} baslik="Ürünü düzenle">
          <div style={{width:"100%",maxWidth:525,background:"var(--surf)",borderRadius:"22px 22px 0 0",padding:"20px 18px 36px"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{fontFamily:"var(--fh)",fontSize:19,color:"var(--cream)",display:"flex",alignItems:"center",gap:8}}><Ik i={IconPencil} s={21} style={{ color:"var(--gsoft)" }} />Ürünü Düzenle</div>
              <button onClick={()=>setEditItem(null)} style={{background:"none",border:"none",color:"var(--muted)",cursor:"pointer",fontSize:22}}>✕</button>
            </div>
            <select value={editItem.cat} onChange={e=>setEditItem({...editItem,cat:e.target.value})} style={{width:"100%",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:9,padding:"11px 13px",color:"var(--cream)",fontSize:15,outline:"none",marginBottom:9}}>
              {cats.map(cat=><option key={cat} value={cat}>{cat}</option>)}
            </select>
            {[["Ürün adı",editItem.name,v=>setEditItem({...editItem,name:v})],
              ["Fiyat (₺)",editItem.price,v=>setEditItem({...editItem,price:v}),"number"],
              ["Süre (dk)",editItem.wait,v=>setEditItem({...editItem,wait:v}),"number"],
              ["Açıklama",editItem.desc||"",v=>setEditItem({...editItem,desc:v})],
            ].map(([ph,val,fn,tp="text"],i)=>(
              <input key={i} type={tp} value={val||""} placeholder={ph} onChange={e=>fn(e.target.value)}
                style={{width:"100%",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:9,padding:"11px 13px",color:"var(--cream)",fontSize:15,outline:"none",marginBottom:9}} />
            ))}
            <ImagePicker
              value={editItem.img||""}
              onChange={v=>setEditItem({...editItem,img:v})}
              uploading={editImgUploading}
              onUpload={file=>uploadImage(file,setEditImgUploading,v=>setEditItem({...editItem,img:v}))}
            />
            <div style={{display:"flex",gap:9}}>
              <button onClick={()=>setEditItem(null)} style={{flex:1,padding:"12px",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:10,color:"var(--muted)",cursor:"pointer",fontSize:15}}>İptal</button>
              <button onClick={updateItem} style={{flex:2,padding:"12px",background:"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)",border:"none",borderRadius:10,color:"#0b0704",cursor:"pointer",fontFamily:"var(--fh)",fontSize:16,fontWeight:600}}>Kaydet ✓</button>
            </div>
          </div>
        </AltPanel>
      )}
    </div>
  );
};


/* ══════════════════════════════════════════════════════════
   QR MANAGER — Tam özellikli QR tasarım ve indirme
══════════════════════════════════════════════════════════ */
const QRManager = ({ tables, venueAd }) => {
  const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin;

  // Seçimler
  const [selected, setSelected] = useState(new Set()); // table id'leri
  const [selectAll, setSelectAll] = useState(false);

  // Tasarım ayarları
  const [cfg, setCfg] = useState({
    bg:       "#ffffff",   // QR arka plan
    fg:       "#1a0f05",   // QR rengi
    size:     400,         // px (iç QR)
    altText:  "Sipariş için okutun",
    showName: true,        // masa adı göster
    showVenue:true,        // mekan adı göster
    cardBg:   "#1a0f05",  // kart arka planı
    cardFg:   "#e8b86d",  // kart yazı rengi
    rounded:  true,        // yuvarlak köşe
    border:   true,        // kenarlık
    borderCol:"#e8b86d",
    logoText: "",          // mekan logosu (emoji veya kısa metin)
    format:   "png",       // png | svg
    layout:   "single",   // single | a4-9 | a4-16 | a4-1
  });

  const set = (k, v) => setCfg(p => ({ ...p, [k]: v }));

  const qrUrl = (token, size = cfg.size) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(APP_URL + "?qr=" + token)}&bgcolor=${cfg.bg.slice(1)}&color=${cfg.fg.slice(1)}&qzone=1&format=${cfg.format === "svg" ? "svg" : "png"}`;

  // Önizleme — tek masa
  const previewTable = tables[0] || null;

  // Seçim işlemleri
  const toggleAll = () => {
    if (selectAll) { setSelected(new Set()); setSelectAll(false); }
    else { setSelected(new Set(tables.map(t => t.id))); setSelectAll(true); }
  };
  const toggle = (id) => setSelected(p => {
    const n = new Set(p);
    n.has(id) ? n.delete(id) : n.add(id);
    setSelectAll(n.size === tables.length);
    return n;
  });

  // Kart HTML üret (canvas için)
  const cardStyle = (t) => {
    const url = qrUrl(t.qr_token, cfg.size);
    const w = 320, h = cfg.showName || cfg.showVenue ? 380 : 340;
    return { url, w, h };
  };

  // PNG indir — canvas ile render
  const downloadPNG = async (t) => {
    const { url } = cardStyle(t);
    const canvas = document.createElement("canvas");
    const W = 800, H = 960;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Kart arka planı
    ctx.fillStyle = cfg.cardBg;
    if (cfg.rounded) {
      const r = 36;
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.lineTo(W-r, 0);
      ctx.quadraticCurveTo(W, 0, W, r);
      ctx.lineTo(W, H-r); ctx.quadraticCurveTo(W, H, W-r, H);
      ctx.lineTo(r, H); ctx.quadraticCurveTo(0, H, 0, H-r);
      ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(0, 0, W, H);
    }

    // Kenarlık
    if (cfg.border) {
      ctx.strokeStyle = cfg.borderCol;
      ctx.lineWidth = 6;
      if (cfg.rounded) { ctx.stroke(); } else { ctx.strokeRect(3, 3, W-6, H-6); }
    }

    // Mekan adı
    if (cfg.showVenue && venueAd) {
      ctx.fillStyle = cfg.cardFg;
      ctx.font = "bold 36px serif";
      ctx.textAlign = "center";
      ctx.fillText(cfg.logoText ? cfg.logoText + " " + venueAd : venueAd, W/2, 70);
    }

    // QR kodu
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((res, rej) => {
      img.onload = res; img.onerror = rej;
      img.src = url;
    });
    const qSize = 560;
    const qX = (W - qSize) / 2;
    const qY = cfg.showVenue ? 110 : 60;

    // QR çerçeve
    if (cfg.border) {
      ctx.fillStyle = cfg.bg;
      if (cfg.rounded) {
        const rq = 16;
        ctx.beginPath();
        ctx.moveTo(qX-12+rq, qY-12); ctx.lineTo(qX+qSize+12-rq, qY-12);
        ctx.quadraticCurveTo(qX+qSize+12, qY-12, qX+qSize+12, qY-12+rq);
        ctx.lineTo(qX+qSize+12, qY+qSize+12-rq);
        ctx.quadraticCurveTo(qX+qSize+12, qY+qSize+12, qX+qSize+12-rq, qY+qSize+12);
        ctx.lineTo(qX-12+rq, qY+qSize+12); ctx.quadraticCurveTo(qX-12, qY+qSize+12, qX-12, qY+qSize+12-rq);
        ctx.lineTo(qX-12, qY-12+rq); ctx.quadraticCurveTo(qX-12, qY-12, qX-12+rq, qY-12);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillRect(qX-12, qY-12, qSize+24, qSize+24);
      }
      ctx.strokeStyle = cfg.borderCol; ctx.lineWidth = 3;
      ctx.strokeRect(qX-12, qY-12, qSize+24, qSize+24);
    }

    ctx.drawImage(img, qX, qY, qSize, qSize);

    // Masa adı
    const textY = qY + qSize + (cfg.border ? 50 : 38);
    if (cfg.showName) {
      ctx.fillStyle = cfg.cardFg;
      ctx.font = "bold 64px serif";
      ctx.textAlign = "center";
      ctx.fillText("MASA " + t.masa_no, W/2, textY);
    }

    // Alt metin
    if (cfg.altText) {
      ctx.fillStyle = cfg.cardFg + "99";
      ctx.font = "28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(cfg.altText, W/2, textY + (cfg.showName ? 50 : 10));
    }

    const link = document.createElement("a");
    link.download = `masa-${t.masa_no}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  // A4 sayfası (9 veya 16 QR)
  const downloadA4 = async (perPage = 9) => {
    const sel = tables.filter(t => selected.has(t.id));
    if (!sel.length) { toast("Önce masa seçin."); return; }

    const cols  = perPage === 9 ? 3 : 4;
    const rows  = perPage === 9 ? 3 : 4;
    const A4W   = 2480, A4H = 3508; // 300dpi A4
    const pad   = 80;
    const gap   = 20;
    const cellW = Math.floor((A4W - pad*2 - gap*(cols-1)) / cols);
    const cellH = Math.floor((A4H - pad*2 - gap*(rows-1)) / rows);
    const qSize = Math.min(cellW, cellH) - 100;

    const canvas = document.createElement("canvas");
    canvas.width = A4W; canvas.height = A4H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4W, A4H);

    for (let i = 0; i < Math.min(sel.length, perPage); i++) {
      const t   = sel[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx  = pad + col * (cellW + gap);
      const cy  = pad + row * (cellH + gap);

      // Hücre arka planı
      ctx.fillStyle = cfg.cardBg;
      ctx.fillRect(cx, cy, cellW, cellH);
      if (cfg.border) {
        ctx.strokeStyle = cfg.borderCol; ctx.lineWidth = 4;
        ctx.strokeRect(cx+2, cy+2, cellW-4, cellH-4);
      }

      // QR
      const img = new Image();
      img.crossOrigin = "anonymous";
      const url = qrUrl(t.qr_token, qSize);
      await new Promise((res, rej) => { img.onload=res; img.onerror=rej; img.src=url; });
      const qX = cx + (cellW - qSize) / 2;
      const qY = cy + 40;
      ctx.fillStyle = cfg.bg;
      ctx.fillRect(qX-8, qY-8, qSize+16, qSize+16);
      ctx.drawImage(img, qX, qY, qSize, qSize);

      // Masa numarası
      ctx.fillStyle = cfg.cardFg;
      ctx.font = `bold ${Math.floor(cellH * 0.1)}px serif`;
      ctx.textAlign = "center";
      ctx.fillText("MASA " + t.masa_no, cx + cellW/2, cy + cellH - 30);
    }

    const link = document.createElement("a");
    link.download = `qr-a4-${perPage}li.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const Swatch = ({ val, onChange, label }) => (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
      <input type="color" value={val} onChange={e=>onChange(e.target.value)}
        style={{ width:32, height:32, border:"none", borderRadius:6, cursor:"pointer", padding:0, background:"none" }} />
      <span style={{ fontSize:13, color:"var(--muted)" }}>{label}</span>
    </div>
  );

  const Tog = ({ val, onChange, label }) => (
    <button onClick={()=>onChange(!val)} style={{ display:"flex", alignItems:"center", gap:8, background:"none", border:"none", cursor:"pointer", padding:"4px 0", marginBottom:6 }}>
      <div style={{ width:36, height:20, borderRadius:10, background:val?"var(--gold)":"var(--bord)", transition:"background .2s", position:"relative", flexShrink:0 }}>
        <div style={{ width:16, height:16, borderRadius:"50%", background:"#fff", position:"absolute", top:2, left:val?18:2, transition:"left .2s" }} />
      </div>
      <span style={{ fontSize:14, color:"var(--cream)" }}>{label}</span>
    </button>
  );

  return (
    <div>
      {/* Önizleme */}
      {previewTable && (
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:13, color:"var(--muted)", marginBottom:10, letterSpacing:.8, fontFamily:"var(--fh)" }}>ÖNİZLEME</div>
          <div style={{ display:"flex", justifyContent:"center" }}>
            <div style={{
              background: cfg.cardBg,
              border: cfg.border ? `3px solid ${cfg.borderCol}` : "none",
              borderRadius: cfg.rounded ? 18 : 4,
              padding: "18px 18px 14px",
              textAlign:"center", width:180, boxShadow:"0 8px 32px rgba(0,0,0,.5)"
            }}>
              {cfg.showVenue && venueAd && (
                <div style={{ fontFamily:"var(--fh)", fontSize:12.5, color:cfg.cardFg, marginBottom:8, letterSpacing:.5 }}>
                  {cfg.logoText && <span style={{marginRight:4}}>{cfg.logoText}</span>}
                  {venueAd}
                </div>
              )}
              <img src={qrUrl(previewTable.qr_token, 200)} alt="QR"
                style={{ width:140, height:140, display:"block", margin:"0 auto",
                  border: cfg.border ? `2px solid ${cfg.borderCol}` : "none",
                  borderRadius: cfg.rounded ? 8 : 0, background: cfg.bg }}
                crossOrigin="anonymous"
              />
              {cfg.showName && (
                <div style={{ fontFamily:"var(--fh)", fontSize:17, color:cfg.cardFg, marginTop:10, fontWeight:700 }}>MASA {previewTable.masa_no}</div>
              )}
              {cfg.altText && (
                <div style={{ fontSize:12, color:cfg.cardFg+"99", marginTop:4 }}>{cfg.altText}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tasarım ayarları */}
      <div style={{ padding:"14px 15px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:14, marginBottom:14 }}>
        <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--gsoft)", marginBottom:12, letterSpacing:.8 }}>TASARIM</div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0 20px" }}>
          <Swatch val={cfg.cardBg} onChange={v=>set("cardBg",v)} label="Kart arka planı" />
          <Swatch val={cfg.cardFg} onChange={v=>set("cardFg",v)} label="Yazı rengi" />
          <Swatch val={cfg.bg}     onChange={v=>set("bg",v)}     label="QR arka planı" />
          <Swatch val={cfg.fg}     onChange={v=>set("fg",v)}     label="QR rengi" />
          <Swatch val={cfg.borderCol} onChange={v=>set("borderCol",v)} label="Kenarlık rengi" />
        </div>

        <div style={{ height:1, background:"var(--bord)", margin:"12px 0" }} />

        <Tog val={cfg.showVenue} onChange={v=>set("showVenue",v)} label="Mekan adı göster" />
        <Tog val={cfg.showName}  onChange={v=>set("showName",v)}  label="Masa numarası göster" />
        <Tog val={cfg.border}    onChange={v=>set("border",v)}    label="Kenarlık" />
        <Tog val={cfg.rounded}   onChange={v=>set("rounded",v)}   label="Yuvarlak köşe" />

        <div style={{ marginTop:10 }}>
          <div style={{ fontSize:13, color:"var(--muted)", marginBottom:6 }}>Logo / Emoji</div>
          <input type="text" value={cfg.logoText} onChange={e=>set("logoText",e.target.value)}
            placeholder="🍕 veya ★ veya boş bırak"
            style={{ width:"100%", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, padding:"8px 12px", color:"var(--cream)", fontSize:15, outline:"none" }}
          />
        </div>

        <div style={{ marginTop:10 }}>
          <div style={{ fontSize:13, color:"var(--muted)", marginBottom:6 }}>Alt yazı</div>
          <input type="text" value={cfg.altText} onChange={e=>set("altText",e.target.value)}
            placeholder="Sipariş için okutun"
            style={{ width:"100%", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, padding:"8px 12px", color:"var(--cream)", fontSize:15, outline:"none" }}
          />
        </div>
      </div>

      {/* Format */}
      <div style={{ padding:"12px 15px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:14, marginBottom:14 }}>
        <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--gsoft)", marginBottom:10, letterSpacing:.8 }}>FORMAT</div>
        <div style={{ display:"flex", gap:8 }}>
          {[["png","PNG — Yazıcı"],["svg","SVG — Matbaa / Vektörel"]].map(([v,l])=>(
            <button key={v} onClick={()=>set("format",v)} style={{ flex:1, padding:"9px 6px", background:cfg.format===v?"var(--gdim)":"var(--surf)", border:`1px solid ${cfg.format===v?"var(--gold)":"var(--bord)"}`, borderRadius:10, color:cfg.format===v?"var(--gsoft)":"var(--muted)", cursor:"pointer", fontSize:13 }}>{l}</button>
          ))}
        </div>
      </div>

      {/* Masa seçimi */}
      <div style={{ padding:"12px 15px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:14, marginBottom:14 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
          <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--gsoft)", letterSpacing:.8 }}>MASA SEÇ ({selected.size}/{tables.length})</div>
          <button onClick={toggleAll} style={{ fontSize:13, color:"var(--gsoft)", background:"none", border:"none", cursor:"pointer" }}>
            {selectAll ? "Seçimi Kaldır" : "Tümünü Seç"}
          </button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:6 }}>
          {tables.sort((a,b)=>a.masa_no-b.masa_no).map(t=>(
            <button key={t.id} onClick={()=>toggle(t.id)} style={{
              padding:"8px 4px", borderRadius:8, fontSize:14, fontFamily:"var(--fh)",
              background:selected.has(t.id)?"var(--gdim)":"var(--surf)",
              border:`1px solid ${selected.has(t.id)?"var(--gold)":"var(--bord)"}`,
              color:selected.has(t.id)?"var(--gsoft)":"var(--muted)", cursor:"pointer"
            }}>{t.masa_no}</button>
          ))}
        </div>
      </div>

      {/* İndirme */}
      <div style={{ padding:"12px 15px", background:"var(--surf2)", border:"1px solid var(--bord)", borderRadius:14 }}>
        <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--gsoft)", marginBottom:12, letterSpacing:.8 }}>İNDİR</div>

        {/* Tek tek indir */}
        <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--muted)", marginBottom:8 }}>Tek Tek</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6, marginBottom:14 }}>
          {tables.filter(t=>selected.has(t.id)).slice(0,12).map(t=>(
            <button key={t.id} onClick={()=>downloadPNG(t)} style={{ padding:"8px 4px", background:"rgba(201,145,58,.12)", border:"1px solid rgba(201,145,58,.35)", borderRadius:9, color:"var(--gsoft)", cursor:"pointer", fontSize:13, fontFamily:"var(--fh)" }}>
              ↓ Masa {t.masa_no}
            </button>
          ))}
          {selected.size === 0 && <div style={{gridColumn:"1/-1",color:"var(--muted)",fontSize:13,fontStyle:"italic"}}>Masa seçin</div>}
        </div>

        {/* Toplu baskı */}
        <div style={{ fontFamily:"var(--fh)", fontSize:13, color:"var(--muted)", marginBottom:8 }}>Toplu Baskı (PNG — A4)</div>
        <div style={{ display:"flex", gap:8 }}>
          <button onClick={()=>downloadA4(9)} style={{ flex:1, padding:"11px", background:"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border:"none", borderRadius:10, color:"#0b0704", cursor:"pointer", fontFamily:"var(--fh)", fontSize:14, fontWeight:600 }}>
            A4 — 9 QR (3×3)
          </button>
          <button onClick={()=>downloadA4(16)} style={{ flex:1, padding:"11px", background:"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border:"none", borderRadius:10, color:"#0b0704", cursor:"pointer", fontFamily:"var(--fh)", fontSize:14, fontWeight:600 }}>
            A4 — 16 QR (4×4)
          </button>
        </div>
        <div style={{ fontSize:12.5, color:"var(--muted)", marginTop:8, fontStyle:"italic" }}>
          💡 SVG format seçiliyse tek tek indirme vektörel olur — matbaa kalitesi
        </div>
      </div>
    </div>
  );
};


/* ══════════════════════════════════════════════════════════
   TEMA EDİTÖRÜ — renk seçici + logo + önizleme
══════════════════════════════════════════════════════════ */
const TEMA_PRESETS = [
  { name: "Klasik Altın",  primary: "#c9913a", secondary: "#e8b86d", bg: "#0b0704" },
  { name: "Burgeron",      primary: "#f58220", secondary: "#ffd166", bg: "#0d0d0d" },
  { name: "Modern Mavi",   primary: "#3a6fb0", secondary: "#7ba7d9", bg: "#0a0f1a" },
  { name: "Doğal Yeşil",   primary: "#4a8f5c", secondary: "#8fc79a", bg: "#0a130d" },
  { name: "Lavanta Mor",   primary: "#8b5fbf", secondary: "#c4a5e0", bg: "#0f0a15" },
  { name: "Gül Kırmızı",   primary: "#c04060", secondary: "#e08a9e", bg: "#140a0d" },
];

const ColorInput = ({ label, value, onChange }) => (
  <div style={{ flex:1, minWidth:0 }}>
    <div style={{ fontSize:12.5, color:"var(--muted)", marginBottom:6 }}>{label}</div>
    <div style={{ display:"flex", gap:6, alignItems:"center", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, padding:"5px 7px" }}>
      <input type="color" value={value} onChange={e=>onChange(e.target.value)}
        style={{ width:32, height:32, border:"none", background:"transparent", cursor:"pointer", padding:0, borderRadius:6, flexShrink:0 }} />
      <input type="text" value={value} onChange={e=>onChange(e.target.value)}
        style={{ flex:1, minWidth:0, width:"100%", background:"transparent", border:"none", color:"var(--cream)", fontSize:13, fontFamily:"monospace", outline:"none" }} />
    </div>
  </div>
);

const TemaEditor = ({ venueId }) => {
  const [primary,   setPrimary]   = useState("#c9913a");
  const [secondary, setSecondary] = useState("#e8b86d");
  const [bg,        setBg]        = useState("#0b0704");
  const [logo,      setLogo]      = useState("");
  const [upLogo,    setUpLogo]    = useState(false);
  const [loaded,    setLoaded]    = useState(false);
  const logoRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem("sg_token") || "";
    fetch(`${API}/panel.php?type=menu`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r=>r.json()).then(r => {
        setPrimary(r.tema_primary     || "#c9913a");
        setSecondary(r.tema_secondary || "#e8b86d");
        setBg(r.tema_bg               || "#0b0704");
        setLogo(r.logo_url            || "");
        setLoaded(true);
      }).catch(() => setLoaded(true));
  }, [venueId]);

  // Canlı önizleme — değer değişince siteye uygula
  useEffect(() => {
    if (!loaded) return;
    applyTheme({ tema_primary: primary, tema_secondary: secondary, tema_bg: bg });
  }, [primary, secondary, bg, loaded]);

  const uploadLogo = async (file) => {
    setUpLogo(true);
    const fd = new FormData();
    fd.append("image", file);
    const token = localStorage.getItem("sg_token") || "";
    fd.append("_token", token);
    const r = await fetch(`${API}/upload.php`, {
      method:"POST", headers:{ Authorization:`Bearer ${token}` }, body: fd
    }).then(r=>r.json());
    if (r.ok) setLogo(r.url);
    setUpLogo(false);
  };

  const applyPreset = (p) => {
    setPrimary(p.primary);
    setSecondary(p.secondary);
    setBg(p.bg);
  };

  const save = async () => {
    const token = localStorage.getItem("sg_token") || "";
    const r = await fetch(`${API}/panel.php`, {
      method:"POST",
      headers:{ "Content-Type":"application/json", Authorization:`Bearer ${token}` },
      body: JSON.stringify({
        action: "theme_update",
        tema_primary: primary, tema_secondary: secondary, tema_bg: bg,
        logo_url: logo,
        _token: token
      })
    }).then(r=>r.json());
    if (r.ok) toast.success("Tema kaydedildi.", { description: "Müşterileriniz QR okuttuğunda yeni görünümü görecek." });
    else toast.error(r.error || "Tema kaydedilemedi.");
  };

  if (!loaded) return null;

  return (
    <div style={{ padding:"14px 15px", background:"var(--surf2)", border:"1px solid var(--gdim)", borderRadius:14, marginBottom:14 }}>
      <div style={{ fontFamily:"var(--fh)", fontSize:19, color:"var(--cream)", marginBottom:6, display:"flex", alignItems:"center", gap:8 }}><Ik i={IconPalette} s={21} style={{ color:"var(--gsoft)" }} />Marka Ayarları</div>
      <div style={{ fontSize:12.5, color:"var(--muted)", fontStyle:"italic", marginBottom:14 }}>
        Müşterileriniz QR okuttuğunda bu renkleri ve logoyu görecek. Değişiklikler anında önizleme olarak yansır, kaydedince kalıcı olur.
      </div>

      {/* Hazır temalar */}
      <div style={{ ...ETIKET, marginBottom:8 }}><Ik i={IconSparkles} s={17} />HAZIR TEMALAR</div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(92px,1fr))", gap:7, marginBottom:16 }}>
        {TEMA_PRESETS.map((p,i) => (
          <button key={i} onClick={()=>applyPreset(p)}
            style={{ padding:"8px 6px", background:p.bg, border:`1px solid ${p.primary}66`, borderRadius:9, color:p.secondary, cursor:"pointer", fontSize:12.5, fontFamily:"var(--fh)", transition:"transform .15s" }}>
            <div style={{ display:"flex", gap:3, justifyContent:"center", marginBottom:4 }}>
              <span style={{ width:10, height:10, borderRadius:"50%", background:p.primary, display:"inline-block" }} />
              <span style={{ width:10, height:10, borderRadius:"50%", background:p.secondary, display:"inline-block" }} />
            </div>
            {p.name}
          </button>
        ))}
      </div>

      {/* Renk seçiciler */}
      <div style={{ display:"flex", gap:8, marginBottom:14 }}>
        <ColorInput label="Ana Renk"     value={primary}   onChange={setPrimary} />
        <ColorInput label="İkincil Renk" value={secondary} onChange={setSecondary} />
        <ColorInput label="Arkaplan"     value={bg}        onChange={setBg} />
      </div>

      {/* Logo */}
      <div style={{ ...ETIKET, marginBottom:7 }}><Ik i={IconPhoto} s={17} />LOGO</div>
      {logo ? (
        <div style={{ position:"relative", marginBottom:10, background:bg, borderRadius:14, padding:20, display:"flex", alignItems:"center", justifyContent:"center", border:"1px solid var(--bord)" }}>
          <img src={logo} alt="" style={{ maxWidth:"100%", maxHeight:110, objectFit:"contain" }} />
          <button onClick={()=>setLogo("")} style={{ position:"absolute", top:8, right:8, width:26, height:26, borderRadius:"50%", background:"rgba(0,0,0,.7)", border:"none", color:"#fff", cursor:"pointer", fontSize:14 }}>✕</button>
        </div>
      ) : (
        <div style={{ width:"100%", height:70, borderRadius:14, border:"2px dashed var(--bord)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--muted)", fontSize:13, marginBottom:10 }}>
          Henüz logo yok
        </div>
      )}
      <input ref={logoRef} type="file" accept="image/*" style={{display:"none"}}
        onChange={e=>{ const f=e.target.files?.[0]; if(f) uploadLogo(f); e.target.value=""; }} />
      <div style={{ display:"flex", gap:8, marginBottom:14 }}>
        <button onClick={()=>logoRef.current?.click()} disabled={upLogo}
          style={{ flex:1, padding:"8px", background:"rgba(201,145,58,.12)", border:"1px solid rgba(201,145,58,.35)", borderRadius:9, color:"var(--gsoft)", cursor:upLogo?"not-allowed":"pointer", fontSize:13, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
          {upLogo ? <Spin /> : <><Ik i={IconPhoto} s={18} />Logo Yükle</>}
        </button>
        <button onClick={async ()=>{ const u = await iste({ baslik: "Logo adresi", metin: "İnternetteki logonuzun adresini yapıştırın.", yer: "https://...", evet: "Ekle", dogrula: v => /^https?:\/\/\S+$/i.test(v) ? "" : "Adres http:// ya da https:// ile başlamalı." }); if(u) setLogo(u); }}
          style={{ flex:1, padding:"8px", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, color:"var(--muted)", cursor:"pointer", fontSize:13 }}>
          🔗 URL
        </button>
      </div>

      {/* Önizleme kutusu */}
      <div style={{ ...ETIKET, marginBottom:7 }}><Ik i={IconEye} s={17} />ÖNİZLEME</div>
      <div style={{ background:bg, borderRadius:14, padding:"18px 16px", border:`1px solid ${primary}33`, marginBottom:14 }}>
        {logo && (
          <div style={{ textAlign:"center", marginBottom:12 }}>
            <img src={logo} alt="" style={{ maxWidth:120, maxHeight:60, objectFit:"contain" }} />
          </div>
        )}
        <div style={{ fontFamily:"var(--fh)", fontSize:18, color:secondary, textAlign:"center", marginBottom:6 }}>
          Hoş Geldiniz
        </div>
        <div style={{ fontSize:13, color:"#aaa", textAlign:"center", marginBottom:14 }}>
          Masa 5 — Sipariş hazırlanıyor
        </div>
        <div style={{ display:"flex", gap:8, justifyContent:"center" }}>
          <div style={{ padding:"8px 18px", background:`linear-gradient(135deg,${primary},${primary}aa)`, borderRadius:10, color:bg, fontSize:13, fontWeight:600 }}>
            Menü
          </div>
          <div style={{ padding:"8px 18px", background:"transparent", border:`1px solid ${primary}`, borderRadius:10, color:secondary, fontSize:13 }}>
            Hesap
          </div>
        </div>
      </div>

      <button onClick={save} style={{ width:"100%", padding:"11px", background:`linear-gradient(135deg,${primary},${primary}aa)`, border:"none", borderRadius:10, color:bg, cursor:"pointer", fontFamily:"var(--fh)", fontSize:14, fontWeight:600 }}>
        Temayı Kaydet
      </button>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   MEKAN BİLGİ EDİTÖRÜ
══════════════════════════════════════════════════════════ */
const MekanBilgiEditor = ({ venueId }) => {
  const [bilgi,         setBilgi]         = useState("");
  const [gorselGiris,   setGorselGiris]   = useState("");
  const [gorselTesekkur,setGorselTesekkur]= useState("");
  const [loaded, setLoaded] = useState(false);
  const [upGiris,    setUpGiris]    = useState(false);
  const [upTesekkur, setUpTesekkur] = useState(false);
  const girisRef    = useRef(null);
  const tesekkurRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem("sg_token") || "";
    fetch(`${API}/panel.php?type=menu`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r=>r.json()).then(r => {
        if (r.mekan_bilgi     !== undefined) setBilgi(r.mekan_bilgi || "");
        if (r.gorsel_giris    !== undefined) setGorselGiris(r.gorsel_giris || "");
        if (r.gorsel_tesekkur !== undefined) setGorselTesekkur(r.gorsel_tesekkur || "");
        setLoaded(true);
      }).catch(() => setLoaded(true));
  }, [venueId]);

  const uploadImg = async (file, setBusy, setUrl) => {
    setBusy(true);
    const fd = new FormData();
    fd.append("image", file);
    const token = localStorage.getItem("sg_token") || "";
    fd.append("_token", token);
    const r = await fetch(`${API}/upload.php`, {
      method:"POST", headers:{ Authorization:`Bearer ${token}` }, body: fd
    }).then(r=>r.json());
    if (r.ok) setUrl(r.url);
    setBusy(false);
  };

  const save = async () => {
    const token = localStorage.getItem("sg_token") || "";
    const r = await fetch(`${API}/panel.php`, {
      method:"POST",
      headers:{ "Content-Type":"application/json", Authorization:`Bearer ${token}` },
      body: JSON.stringify({ action:"venue_update", mekan_bilgi:bilgi, gorsel_giris:gorselGiris, gorsel_tesekkur:gorselTesekkur, _token:token })
    }).then(r=>r.json());
    if (r.ok) toast.success("Kaydedildi.");
    else toast.error(r.error || "Kaydedilemedi.");
  };

  if (!loaded) return null;

  const ImgSlot = ({ label, hint, val, setVal, busy, setBusy, fileRef }) => (
    <div style={{ marginBottom:14 }}>
      <div style={{ fontSize:13, color:"var(--muted)", marginBottom:7 }}>{label}</div>
      <div style={{ fontSize:12.5, color:"var(--muted)", fontStyle:"italic", marginBottom:8 }}>{hint}</div>
      {val ? (
        <div style={{ position:"relative", marginBottom:8 }}>
          <img src={val} alt="" style={{ width:"100%", maxHeight:160, objectFit:"cover", borderRadius:14, border:"2px solid var(--gold)", display:"block" }} />
          <button onClick={()=>setVal("")} style={{ position:"absolute", top:8, right:8, width:28, height:28, borderRadius:"50%", background:"rgba(0,0,0,.7)", border:"none", color:"#fff", cursor:"pointer", fontSize:15 }}>✕</button>
        </div>
      ) : (
        <div style={{ width:"100%", height:80, borderRadius:14, border:"2px dashed var(--bord)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--muted)", fontSize:14, marginBottom:8 }}>
          Henüz görsel yok
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*,image/gif" style={{display:"none"}}
        onChange={e=>{ const f=e.target.files?.[0]; if(f) uploadImg(f,setBusy,setVal); e.target.value=""; }} />
      <div style={{ display:"flex", gap:8 }}>
        <button onClick={()=>fileRef.current?.click()} disabled={busy}
          style={{ flex:1, padding:"8px", background:"rgba(201,145,58,.12)", border:"1px solid rgba(201,145,58,.35)", borderRadius:9, color:"var(--gsoft)", cursor:busy?"not-allowed":"pointer", fontSize:13, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
          {busy ? <Spin /> : "📁 Yükle (JPG/PNG/GIF)"}
        </button>
        <button onClick={async ()=>{ const u = await iste({ baslik: "Görsel adresi", metin: "İnternetteki görselin adresini yapıştırın.", yer: "https://...", evet: "Ekle", dogrula: v => /^https?:\/\/\S+$/i.test(v) ? "" : "Adres http:// ya da https:// ile başlamalı." }); if(u) setVal(u); }}
          style={{ flex:1, padding:"8px", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, color:"var(--muted)", cursor:"pointer", fontSize:13 }}>
          🔗 URL
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"14px 15px", background:"var(--surf2)", border:"1px solid var(--gdim)", borderRadius:14, marginBottom:14 }}>
      <div style={{ fontFamily:"var(--fh)", fontSize:19, color:"var(--cream)", marginBottom:14, display:"flex", alignItems:"center", gap:8 }}><Ik i={IconPhoto} s={21} style={{ color:"var(--gsoft)" }} />Müşteri Ekranları</div>

      <ImgSlot
        label="🚪 Açılış / Karşılama Görseli"
        hint="Müşteri QR okuttuğunda görünür. GIF animasyon kullanabilirsiniz."
        val={gorselGiris} setVal={setGorselGiris}
        busy={upGiris} setBusy={setUpGiris} fileRef={girisRef}
      />
      <ImgSlot
        label="🙏 Teşekkür / Veda Görseli"
        hint="Hesap ödendikten sonra görünür. Sezon tebriği, kampanya, teşekkür kartı vb."
        val={gorselTesekkur} setVal={setGorselTesekkur}
        busy={upTesekkur} setBusy={setUpTesekkur} fileRef={tesekkurRef}
      />

      {/* Yalnızca yapay zekâ sohbetinde kullanılır; kapalıyken gizli, kayıtlı metin korunur */}
      {YAPAY_ZEKA && <>
      <div style={{ height:1, background:"var(--bord)", margin:"10px 0 14px" }} />
      <div style={{ fontFamily:"var(--fh)", fontSize:19, color:"var(--cream)", marginBottom:8, display:"flex", alignItems:"center", gap:8 }}><Ik i={IconBuildingStore} s={21} style={{ color:"var(--gsoft)" }} />Mekan Hakkında <span style={{ fontFamily:"var(--fb)", fontSize:13.5, color:"var(--muted)" }}>(yapay zekâ için)</span></div>
      <textarea value={bilgi} onChange={e=>setBilgi(e.target.value)}
        placeholder="Mekanın hikayesi, mutfak tarzı, özellikler, ödüller..."
        rows={3} style={{ width:"100%", background:"var(--surf)", border:"1px solid var(--bord)", borderRadius:9, padding:"10px 13px", color:"var(--cream)", fontSize:14, outline:"none", resize:"vertical", lineHeight:1.6 }}
      />
      </>}
      <button onClick={save} style={{ width:"100%", padding:"11px", marginTop:10, background:"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border:"none", borderRadius:10, color:"#0b0704", cursor:"pointer", fontFamily:"var(--fh)", fontSize:14, fontWeight:600 }}>Kaydet</button>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   CHANGE PASSWORD SCREEN (ilk giriş)
══════════════════════════════════════════════════════════ */
const ChangePassword = ({ staff, onDone }) => {
  const [pass1, setPass1] = useState("");
  const [pass2, setPass2] = useState("");
  const [err, setErr]     = useState("");
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (pass1.length < 6) return setErr("Şifre en az 6 karakter olmalı.");
    if (pass1 !== pass2)  return setErr("Şifreler eşleşmiyor.");
    setLoading(true); setErr("");
    const r = await post("panel.php", { action: "change_pass", yeni_sifre: pass1 });
    if (r.error) { setErr(r.error); setLoading(false); return; }
    // Update stored staff
    const updated = { ...staff, gecici: false };
    localStorage.setItem("sg_staff", JSON.stringify(updated));
    onDone(updated);
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg)", padding: 28 }}>
      <div style={{ position: "fixed", inset: 0, background: "radial-gradient(ellipse 70% 50% at 50% 30%, rgba(201,145,58,.06) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#6b3d10 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, marginBottom: 18, boxShadow: "0 0 32px rgba(201,145,58,.3)", position: "relative", zIndex: 1 }}>🔑</div>
      <div style={{ fontFamily: "var(--fh)", fontSize: 22, color: "var(--cream)", marginBottom: 6, position: "relative", zIndex: 1 }}>Şifrenizi Belirleyin</div>
      <div style={{ fontSize: 14, color: "var(--muted)", fontStyle: "italic", marginBottom: 28, textAlign: "center", position: "relative", zIndex: 1 }}>
        Hoş geldiniz, <strong style={{ color: "var(--gsoft)" }}>{staff.ad}</strong>!<br />
        Güvenliğiniz için lütfen yeni bir şifre belirleyin.
      </div>
      <div style={{ width: "100%", maxWidth: 340, position: "relative", zIndex: 1 }}>
        <Inp label="YENİ ŞİFRE" value={pass1} onChange={setPass1} type="password" placeholder="En az 6 karakter" />
        <Inp label="ŞİFRE TEKRAR" value={pass2} onChange={setPass2} type="password" placeholder="Aynı şifreyi tekrar girin" />
        {err && <div style={{ padding: "10px 14px", background: "rgba(192,64,64,.15)", border: "1px solid rgba(192,64,64,.35)", borderRadius: 10, fontSize: 14, color: "var(--c-red)", marginBottom: 14 }}>⚠️ {err}</div>}
        <button onClick={save} disabled={loading} style={{ width: "100%", padding: "14px", background: loading ? "var(--surf2)" : "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 12, color: loading ? "var(--muted)" : "#0b0704", cursor: loading ? "not-allowed" : "pointer", fontFamily: "var(--fh)", fontSize: 17, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
          {loading ? <Spin /> : "Şifremi Kaydet →"}
        </button>
      </div>
    </div>
  );
};


/* ══════════════════════════════════════════════════════════
   INLINE CHANGE PASSWORD (yönetim > özet)
══════════════════════════════════════════════════════════ */
const ChangePassInline = () => {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [msg, setMsg] = useState("");
  const save = async () => {
    if (p1.length < 6) return setMsg("En az 6 karakter.");
    if (p1 !== p2)     return setMsg("Şifreler eşleşmiyor.");
    const r = await post("panel.php", { action: "change_pass", yeni_sifre: p1 });
    if (r.ok) { setMsg("✅ Şifre güncellendi."); setP1(""); setP2(""); }
    else setMsg("❌ Hata oluştu.");
  };
  return (
    <div>
      <input type="password" value={p1} onChange={e=>setP1(e.target.value)} placeholder="Yeni şifre" style={{width:"100%",background:"var(--bg)",border:"1px solid var(--bord)",borderRadius:9,padding:"10px 13px",color:"var(--cream)",fontSize:15,outline:"none",marginBottom:7}}/>
      <input type="password" value={p2} onChange={e=>setP2(e.target.value)} placeholder="Tekrar" style={{width:"100%",background:"var(--bg)",border:"1px solid var(--bord)",borderRadius:9,padding:"10px 13px",color:"var(--cream)",fontSize:15,outline:"none",marginBottom:7}}/>
      {msg && <div style={{fontSize:14,color:msg.startsWith("✅")?"var(--c-green)":"var(--c-red)",marginBottom:7}}>{msg}</div>}
      <button onClick={save} style={{width:"100%",padding:"9px",background:"var(--surf)",border:"1px solid var(--bord)",borderRadius:9,color:"var(--cream)",cursor:"pointer",fontFamily:"var(--fb,inherit)",fontSize:14}}>Şifreyi Güncelle</button>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — PERSONEL YÖNETİMİ + MASA–GARSON ATAMASI (işletmeci)
══════════════════════════════════════════════════════════ */
const StaffManager = ({ tables, onChange }) => {
  const [list, setList]   = useState([]);
  const [form, setForm]   = useState({ ad: "", tel: "", rol: "garson", sifre: "" });
  const [msg, setMsg]     = useState(null);   // { ok, text }
  const [busy, setBusy]   = useState(false);
  const [sel, setSel]     = useState("");     // atanacak garson ("" = atamayı kaldır)
  const [aralik, setAralik] = useState("");

  const load = useCallback(async () => {
    const r = await get("panel.php?type=staff");
    if (r.staff) setList(r.staff);
  }, []);
  useEffect(() => { load(); }, [load]);

  const inp = { width: "100%", background: "var(--surf)", border: "1px solid var(--bord)", borderRadius: 9, padding: "10px 13px", color: "var(--cream)", fontSize: 15, outline: "none", marginBottom: 8 };
  const box = { padding: "16px 18px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 16, marginBottom: 16, boxShadow: "0 1px 2px rgba(70,45,20,.04)" };
  const baslik = { fontFamily: "var(--fh)", fontSize: 19, color: "var(--cream)", marginBottom: 12, display: "flex", alignItems: "center", gap: 9 };
  const bIk = { color: "var(--gsoft)" };
  const mini = (rgb) => ({ padding: "6px 11px", background: `rgba(${rgb},.12)`, border: `1px solid rgba(${rgb},.4)`, borderRadius: 9, color: `rgb(${ton(rgb)})`, cursor: "pointer", fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 5 });

  const add = async () => {
    if (busy) return;
    setBusy(true); setMsg(null);
    const r = await post("panel.php", { action: "staff_add", ...form });
    if (r.ok) {
      setMsg({ ok: true, text: `✅ ${form.ad} eklendi. Giriş bilgisi → Telefon: ${form.tel} · Geçici şifre: ${form.sifre}. İlk girişte kendi şifresini belirleyecek.` });
      setForm({ ad: "", tel: "", rol: form.rol, sifre: "" });
      load(); onChange && onChange();
    } else setMsg({ ok: false, text: "❌ " + (r.error || "Eklenemedi") });
    setBusy(false);
  };
  const toggle = async p => {
    if (p.aktif && !(await sor({ baslik: `${p.ad} pasifleştirilsin mi?`, metin: `Oturumu kapanır${p.rol === "garson" ? ", masaları boşa çıkar" : ""}. İstediğiniz zaman yeniden aktifleştirebilirsiniz.`, evet: "Pasifleştir", tehlike: true }))) return;
    const r = await post("panel.php", { action: "staff_toggle", id: p.id, aktif: p.aktif ? 0 : 1 });
    if (r.error) toast.error(r.error);
    load(); onChange && onChange();
  };
  const resetPass = async p => {
    const yeni = await iste({ baslik: "Geçici şifre ver", metin: `${p.ad} bu şifreyle girecek ve ilk girişte kendi şifresini belirleyecek.`, yer: "En az 6 karakter", evet: "Şifreyi ver", dogrula: v => v.length >= 6 ? "" : "Şifre en az 6 karakter olmalı." });
    if (!yeni) return;
    const r = await post("panel.php", { action: "staff_pass", id: p.id, sifre: yeni.trim() });
    // Şifre bilgisi kendiliğinden kapanmaz; işletmeci not alıp kapatır
    if (r.error) toast.error(r.error); else toast.success(`Geçici şifre: ${yeni.trim()}`, { description: `${p.ad} ilk girişte kendi şifresini belirleyecek.`, duration: Infinity, closeButton: true });
    load();
  };

  const garsonlar = list.filter(p => p.rol === "garson" && p.aktif);
  const assign = async ids => {
    if (!ids.length) return;
    const r = await post("panel.php", { action: "table_assign", ids, garson_id: sel });
    if (r.error) toast.error(r.error);
    onChange && onChange();
  };
  const assignRange = () => {
    const nums = new Set();
    aralik.split(",").forEach(parca => {
      const p = parca.trim();
      if (!p) return;
      if (p.includes("-")) { const [a, b] = p.split("-").map(x => parseInt(x.trim())); if (a > 0 && b >= a && b - a < 500) for (let i = a; i <= b; i++) nums.add(i); }
      else { const n = parseInt(p); if (n > 0) nums.add(n); }
    });
    const ids = tables.filter(t => nums.has(parseInt(t.masa_no))).map(t => t.id);
    if (!ids.length) { toast("Bu numaralarda masa bulunamadı."); return; }
    assign(ids); setAralik("");
  };
  const selAd = sel ? (garsonlar.find(g => g.id === sel)?.ad || "") : "";
  const eksik = ["mutfak", "kasa"].filter(r => !list.some(p => p.rol === r && p.aktif));

  return (
    <div className="sg-yonetim-2col">
      <div>
        {/* Personel listesi */}
        <div style={box}>
          <div style={baslik}><Ik i={IconUsers} s={22} style={bIk} />Personel <span style={{ fontFamily: "var(--fb)", fontSize: 14, color: "var(--muted)" }}>{list.filter(p => p.aktif).length} aktif</span></div>
          {list.map(p => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--bord)", opacity: p.aktif ? 1 : .5 }}>
              <span style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--gdim)", color: "var(--gsoft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Ik i={ROL_IK[p.rol] || IconUser} s={21} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15.5, fontWeight: 600, color: "var(--cream)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.ad}</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  {ROL_AD[p.rol] || p.rol} · {p.tel}{!p.aktif ? " · pasif" : p.gecici ? " · geçici şifre" : ""}
                  {p.rol === "garson" && p.aktif && (() => { const m = tables.filter(t => t.garson_id === p.id).map(t => t.masa_no).sort((a, b) => a - b); return m.length ? ` · Masa: ${m.join(", ")}` : " · masa atanmamış"; })()}
                </div>
              </div>
              {p.rol !== "isletmeci" && <>
                <button onClick={() => resetPass(p)} style={mini("106,170,224")} title="Geçici şifre ver"><Ik i={IconKey} s={16} />Şifre</button>
                <button onClick={() => toggle(p)} style={mini(p.aktif ? "224,96,96" : "58,170,106")}>{p.aktif ? "Pasifleştir" : "Aktifleştir"}</button>
              </>}
            </div>
          ))}
          {eksik.length > 0 && (
            <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 12, lineHeight: 1.55, display: "flex", gap: 8, padding: "10px 12px", background: "rgba(58,106,154,.07)", borderRadius: 10 }}>
              <Ik i={IconInfoCircle} s={20} style={{ color: "var(--c-blue)", marginTop: 1 }} /><span>{eksik.map(r => ROL_AD[r]).join(" ve ")} hesabı yok. {eksik.includes("mutfak") && "Mutfak hesabı açılana kadar mutfak onayı ve “hazır” adımlarını garsonlar yapar. "}{eksik.includes("kasa") && "Kasa hesabı açılana kadar ödeme onayını garsonlar verir."}</span>
            </div>
          )}
        </div>

        {/* Personel ekle */}
        <div style={{ ...box, border: "1px solid var(--gdim)" }}>
          <div style={baslik}><Ik i={IconUserPlus} s={22} style={bIk} />Personel Ekle</div>
          <input value={form.ad} onChange={e => setForm({ ...form, ad: e.target.value })} placeholder="Ad Soyad" style={inp} />
          <input value={form.tel} onChange={e => setForm({ ...form, tel: e.target.value })} type="tel" placeholder="Telefon (05xx xxx xx xx) — giriş için" style={inp} />
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            {["garson", "mutfak", "kasa"].map(r => (
              <button key={r} onClick={() => setForm({ ...form, rol: r })} style={{ flex: 1, padding: "9px 4px", background: form.rol === r ? "var(--gdim)" : "var(--surf)", border: `1px solid ${form.rol === r ? "var(--gold)" : "var(--bord)"}`, borderRadius: 10, color: form.rol === r ? "var(--gsoft)" : "var(--muted)", cursor: "pointer", fontSize: 15, fontWeight: form.rol === r ? 600 : 500, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Ik i={ROL_IK[r]} s={19} />{ROL_AD[r]}</button>
            ))}
          </div>
          <input value={form.sifre} onChange={e => setForm({ ...form, sifre: e.target.value })} placeholder="Geçici şifre (en az 6 karakter)" style={inp} />
          {msg && <div style={{ fontSize: 14, color: msg.ok ? "var(--c-green)" : "var(--c-red)", marginBottom: 8, lineHeight: 1.5 }}>{msg.text}</div>}
          <button onClick={add} disabled={busy || !form.ad || !form.tel || form.sifre.length < 6} style={{ width: "100%", padding: "11px", background: (busy || !form.ad || !form.tel || form.sifre.length < 6) ? "var(--surf)" : "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 10, color: (busy || !form.ad || !form.tel || form.sifre.length < 6) ? "var(--muted)" : "#0b0704", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 15, fontWeight: 600 }}>Personeli Ekle</button>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 8, lineHeight: 1.5 }}>Her personel kendi telefonu ve şifresiyle girer. Bir hesap aynı anda tek cihazda açık kalır; mutfak tableti ve kasa bilgisayarı için ayrı hesap açın.</div>
        </div>
      </div>

      {/* Masa – garson ataması */}
      <div>
        <div style={box}>
          <div style={baslik}><Ik i={IconArmchair} s={22} style={bIk} />Masa – Garson Ataması</div>
          {garsonlar.length === 0 ? (
            <div style={{ fontSize: 14, color: "var(--muted)", fontStyle: "italic" }}>Önce garson hesabı ekleyin.</div>
          ) : <>
            <div style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 9, lineHeight: 1.5 }}>1) Garsonu seçin · 2) Masalara dokunun. Sipariş önce o masanın garsonuna düşer. Atanmamış masaların siparişlerini bütün garsonlar görür.</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {garsonlar.map(g => (
                <button key={g.id} onClick={() => setSel(g.id)} style={{ padding: "8px 13px", background: sel === g.id ? "var(--gdim)" : "var(--surf)", border: `1px solid ${sel === g.id ? "var(--gold)" : "var(--bord)"}`, borderRadius: 20, color: sel === g.id ? "var(--gsoft)" : "var(--cream)", cursor: "pointer", fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6 }}><Ik i={IconUser} s={17} />{g.ad}</button>
              ))}
              <button onClick={() => setSel("")} style={{ padding: "8px 13px", background: sel === "" ? "rgba(192,64,64,.18)" : "var(--surf)", border: `1px solid ${sel === "" ? "rgba(192,64,64,.6)" : "var(--bord)"}`, borderRadius: 20, color: sel === "" ? "var(--c-red)" : "var(--muted)", cursor: "pointer", fontSize: 14 }}>✕ Atamayı kaldır</button>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={aralik} onChange={e => setAralik(e.target.value)} onKeyDown={e => { if (e.key === "Enter") assignRange(); }} placeholder="Toplu: 1-10 veya 3,5,8" style={{ ...inp, marginBottom: 0, flex: 1 }} />
              <button onClick={assignRange} disabled={!aralik.trim()} style={{ padding: "9px 14px", background: "var(--surf)", border: "1px solid var(--bord)", borderRadius: 9, color: "var(--gsoft)", cursor: "pointer", fontSize: 14, whiteSpace: "nowrap" }}>{sel ? `→ ${selAd.split(" ")[0]}` : "Kaldır"}</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(74px,1fr))", gap: 7 }}>
              {[...tables].sort((a, b) => a.masa_no - b.masa_no).map(t => {
                const secili = sel && t.garson_id === sel;
                return (
                  <button key={t.id} onClick={() => assign([t.id])} disabled={(t.garson_id || "") === sel} style={{ padding: "8px 4px", background: secili ? "var(--gdim)" : "var(--surf)", border: `1px solid ${secili ? "var(--gold)" : "var(--bord)"}`, borderRadius: 10, cursor: (t.garson_id || "") === sel ? "default" : "pointer", textAlign: "center" }}>
                    <div style={{ fontFamily: "var(--fh)", fontSize: 17, color: "var(--cream)" }}>{t.masa_no}</div>
                    <div style={{ fontSize: 12, color: t.garson_ad ? "var(--gsoft)" : "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.garson_ad ? t.garson_ad.split(" ")[0] : "—"}</div>
                  </button>
                );
              })}
            </div>
            {tables.length === 0 && <div style={{ fontSize: 14, color: "var(--muted)", fontStyle: "italic" }}>Henüz masa eklenmedi (Masalar sekmesi).</div>}
          </>}
        </div>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — MUTFAK / KASA ortak üst çubuk
══════════════════════════════════════════════════════════ */
const RoleHeader = ({ staff, ikon, rolAd, sag, onLogout, err }) => {
  const [showPass, setShowPass] = useState(false);
  // Mutfak tableti / kasa bilgisayarı: telefon çerçevesi yerine tam genişlik
  useEffect(() => {
    document.body.setAttribute("data-layout", "wide");
    return () => document.body.removeAttribute("data-layout");
  }, []);
  return (
    <>
      <div style={{ padding: "11px 15px", borderBottom: "1px solid var(--bord)", display: "flex", alignItems: "center", gap: 10, background: "var(--surf)", flexShrink: 0 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 20, color: "var(--cream)", display: "flex", alignItems: "center", gap: 8 }}><Ik i={ikon} s={23} style={{ color: "var(--gsoft)" }} />{rolAd} <span style={{ fontFamily: "var(--fb)", fontSize: 14, color: "var(--muted)" }}>· {staff.venue_ad}</span></div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>{staff.ad}</div>
        </div>
        {sag}
        <button onClick={() => setShowPass(v => !v)} title="Şifre değiştir" style={{ background: "none", border: "1px solid var(--bord)", borderRadius: 9, padding: "7px 10px", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center" }}><Ik i={IconLock} s={18} /></button>
        <button onClick={onLogout} style={{ background: "none", border: "1px solid var(--bord)", borderRadius: 9, padding: "7px 11px", color: "var(--muted)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}><Ik i={IconLogout} s={18} />Çıkış</button>
      </div>
      {showPass && <div style={{ padding: "12px 15px", background: "var(--surf2)", borderBottom: "1px solid var(--bord)", flexShrink: 0 }}><div style={{ maxWidth: 360 }}><ChangePassInline /></div></div>}
      {err && <div style={{ padding: "7px 15px", background: "rgba(192,64,64,.18)", color: "var(--c-red)", fontSize: 13.5, textAlign: "center", flexShrink: 0 }}>⚠️ {err}</div>}
    </>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — MUTFAK EKRANI
   Garsonun teyit ettiği siparişler düşer → Onayla → Hazır
══════════════════════════════════════════════════════════ */
const KitchenPanel = ({ staff, onLogout }) => {
  const [orders, setOrders]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState("");
  const busy = useRef(new Set());

  const load = useCallback(async () => {
    try {
      const p = await get("panel.php?type=all");
      if (p.orders) { setOrders(p.orders); setErr(""); }
      else if (p.error) setErr(p.error);
    } catch { setErr("Bağlantı sorunu — yeniden deneniyor"); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 3000); return () => clearInterval(i); }, [load]);

  const sira = (a, b) => ((a.teyit_at || a.created_at || "")).localeCompare(b.teyit_at || b.created_at || "");
  const gelen      = orders.filter(o => o.status === "mutfakta").sort(sira);
  const hazirlanan = orders.filter(o => o.status === "hazırlanıyor").sort(sira);
  const hazir      = orders.filter(o => o.status === "hazır").sort(sira);

  // Yeni sipariş sesi
  const prevN = useRef(null);
  useEffect(() => {
    if (loading) return;
    if (prevN.current !== null && gelen.length > prevN.current) { playBeep(880, .35, 3); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    prevN.current = gelen.length;
  }, [gelen.length, loading]);

  const act = async (id, status) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try {
      const r = await post("order.php", { action: "status", id, status });
      if (r.error && r.code !== "STALE") toast.error(r.error);
      await load();
    } finally { setTimeout(() => busy.current.delete(id), 800); }
  };

  const kart = (o, rgb, btn) => (
    <div key={o.id} style={{ padding: "14px 15px", background: "var(--surf2)", border: `1px solid rgba(${rgb},.55)`, borderRadius: 14, marginBottom: 11, animation: "fadeUp .3s ease-out" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 9 }}>
        <div style={{ fontFamily: "var(--fh)", fontSize: 26, color: "var(--gsoft)" }}>Masa {o.masa_no}</div>
        <div style={{ fontSize: 13.5, color: "var(--muted)" }}>🕐 {(o.teyit_at || o.created_at)?.slice(11, 16)} · {fmtSure(o.bekleme_sn || 0)}</div>
      </div>
      {(o.urunler || []).map((u, i) => (
        <div key={i} style={{ fontSize: 18, color: "var(--cream)", padding: "3px 0", lineHeight: 1.3 }}>
          <strong style={{ color: "var(--gsoft)", fontFamily: "var(--fh)", marginRight: 6 }}>{u.adet}×</strong>{u.ad}
        </div>
      ))}
      {o.notlar && o.notlar.replace("[Garson]", "").trim() && (
        <div style={{ marginTop: 8, padding: "7px 10px", background: "rgba(58,106,154,.16)", border: "1px solid rgba(58,106,154,.45)", borderRadius: 9, fontSize: 15.5, color: "#8fc0ea" }}>📝 {o.notlar.replace("[Garson]", "").trim()}</div>
      )}
      {btn}
    </div>
  );
  const bigBtn = (label, onClick, rgb) => (
    <button onClick={onClick} style={{ width: "100%", marginTop: 12, padding: "13px", background: `rgba(${rgb},.2)`, border: `1px solid rgba(${rgb},.6)`, borderRadius: 11, color: `rgb(${ton(rgb)})`, cursor: "pointer", fontFamily: "var(--fh)", fontSize: 17, fontWeight: 600 }}>{label}</button>
  );
  const sutun = (baslik, list, renk, bos, render) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontFamily: "var(--fh)", fontSize: 14, color: renk, letterSpacing: 1, marginBottom: 10, paddingBottom: 7, borderBottom: `2px solid ${renk}` }}>{baslik} ({list.length})</div>
      {list.length === 0 ? <div style={{ fontSize: 14, color: "var(--muted)", fontStyle: "italic", padding: "14px 2px" }}>{bos}</div> : list.map(render)}
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <RoleHeader staff={staff} ikon={IconChefHat} rolAd="Mutfak" onLogout={onLogout} err={err}
        sag={gelen.length > 0 && <div style={{ background: "var(--red)", color: "#fff", borderRadius: 20, padding: "3px 12px", fontSize: 13.5, fontWeight: 600, animation: "sgHalka 1.8s ease-out infinite" }}>{gelen.length} yeni</div>} />
      <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
        {loading ? <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 60 }}>Yükleniyor...</div> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(270px,1fr))", gap: 16, alignItems: "start" }}>
            {sutun("📨 YENİ GELEN", gelen, "var(--c-red)", "Yeni sipariş yok", o => kart(o, "192,64,64", bigBtn("✓ Onayla — Hazırlamaya başla", () => act(o.id, "hazırlanıyor"), "224,150,60")))}
            {sutun("🔥 HAZIRLANIYOR", hazirlanan, "var(--gsoft)", "Hazırlanan sipariş yok", o => kart(o, "201,145,58", bigBtn("✅ Hazır — Garsona bildir", () => act(o.id, "hazır"), "58,170,106")))}
            {sutun("✅ HAZIR — GARSON BEKLENİYOR", hazir, "var(--c-green)", "Bekleyen yok", o => kart(o, "58,138,92", <div style={{ marginTop: 10, fontSize: 13.5, color: "var(--muted)", fontStyle: "italic" }}>Garsona bildirildi{o.hazir_at ? ` · ${o.hazir_at.slice(11, 16)}` : ""}</div>))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — KASA EKRANI
   Açık masa hesapları → ödeme onayı → masa kapanır, müşteriye teşekkür
══════════════════════════════════════════════════════════ */
const CashierPanel = ({ staff, onLogout }) => {
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [err, setErr]           = useState("");
  const [acik, setAcik]         = useState(null);  // detayı açık masa hesabı
  const [onay, setOnay]         = useState(null);  // { ses, tip }
  const [busy, setBusy]         = useState(false);
  const [gecmis, setGecmis]     = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await get("panel.php?type=all");
      if (p.sessions) { setSessions(p.sessions); setOrders(p.orders || []); setErr(""); }
      else if (p.error) setErr(p.error);
    } catch { setErr("Bağlantı sorunu — yeniden deneniyor"); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 3000); return () => clearInterval(i); }, [load]);

  const hesaplar = sessions.filter(x => x.durum === "aktif" && x.siparis_n > 0)
    .sort((a, b) => (b.hesap_istendi - a.hesap_istendi) || (a.masa_no - b.masa_no));
  const isteyen  = hesaplar.filter(x => x.hesap_istendi).length;
  const kapanan  = sessions.filter(x => x.durum === "askida" && x.bugun && x.odeme_tip).sort((a, b) => (b.odeme_at || "").localeCompare(a.odeme_at || ""));
  const tNakit   = kapanan.filter(x => x.odeme_tip === "nakit").reduce((a, x) => a + (x.odeme_toplam || 0), 0);
  const tKart    = kapanan.filter(x => x.odeme_tip === "kart").reduce((a, x) => a + (x.odeme_toplam || 0), 0);

  // Hesap isteği sesi
  const prevN = useRef(null);
  useEffect(() => {
    if (loading) return;
    if (prevN.current !== null && isteyen > prevN.current) { playBeep(550, .4, 3); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    prevN.current = isteyen;
  }, [isteyen, loading]);

  const pay = async () => {
    if (!onay || busy) return;
    setBusy(true);
    const r = await post("session.php", { action: "pay", id: onay.ses.id, odeme_tip: onay.tip });
    if (r.error) toast.error(r.error); else playBeep(660, .25, 2);
    setOnay(null); setBusy(false); load();
  };

  const kalemler = sid => {
    const list = canliOrders(orders.filter(o => String(o.session_id) === String(sid)));
    return list.flatMap(o => o.urunler || []).reduce((acc, u) => {
      const ex = acc.find(i => i.ad === u.ad && i.fiyat === u.fiyat);
      if (ex) ex.adet += u.adet; else acc.push({ ...u });
      return acc;
    }, []);
  };
  const payBtn = (x, tip, label) => (
    <button onClick={() => setOnay({ ses: x, tip })} disabled={x.teyitsiz_n > 0} style={{ flex: 1, padding: "12px 6px", background: x.teyitsiz_n > 0 ? "var(--surf)" : "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 11, color: x.teyitsiz_n > 0 ? "var(--muted)" : "#0b0704", cursor: x.teyitsiz_n > 0 ? "not-allowed" : "pointer", fontFamily: "var(--fh)", fontSize: 15, fontWeight: 600 }}>{label}</button>
  );

  return (
    <div style={{ minHeight: "100vh", height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <RoleHeader staff={staff} ikon={IconCashRegister} rolAd="Kasa" onLogout={onLogout} err={err}
        sag={isteyen > 0 && <div style={{ background: "var(--red)", color: "#fff", borderRadius: 20, padding: "3px 12px", fontSize: 13.5, fontWeight: 600, animation: "sgHalka 1.8s ease-out infinite" }}>{isteyen} hesap</div>} />
      <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
        {loading ? <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 60 }}>Yükleniyor...</div> : <>
          {/* Bugünkü tahsilat */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 9, marginBottom: 16 }}>
            {[["💵 Nakit", tNakit], ["💳 Kart", tKart], ["Bugün toplam", tNakit + tKart]].map(([l, v], i) => (
              <div key={i} style={{ padding: "11px 12px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 12 }}>
                <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 3 }}>{l}</div>
                <div style={{ fontFamily: "var(--fh)", fontSize: 20, color: "var(--gsoft)" }}>{v}₺</div>
              </div>
            ))}
          </div>

          <div style={{ fontFamily: "var(--fh)", fontSize: 13, color: "var(--muted)", letterSpacing: 1, marginBottom: 9 }}>AÇIK HESAPLAR ({hesaplar.length})</div>
          {hesaplar.length === 0 && <div style={{ textAlign: "center", color: "var(--muted)", margin: "40px 0" }}><div style={{ fontSize: 36 }}>🧾</div><div style={{ marginTop: 12, fontSize: 15, fontStyle: "italic" }}>Açık hesap yok</div></div>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 12, alignItems: "start" }}>
            {hesaplar.map(x => {
              const detay = acik === x.id;
              return (
                <div key={x.id} style={{ padding: "14px 15px", background: "var(--surf2)", borderRadius: 14, border: `1px solid ${x.hesap_istendi ? "rgba(201,145,58,.8)" : "var(--bord)"}`, boxShadow: x.hesap_istendi ? "0 0 18px rgba(201,145,58,.18)" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <div style={{ fontFamily: "var(--fh)", fontSize: 22, color: "var(--cream)" }}>Masa {x.masa_no}</div>
                    <div style={{ fontFamily: "var(--fh)", fontSize: 26, color: "var(--gsoft)" }}>{x.toplam}₺</div>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{x.siparis_n} sipariş · açılış {x.created_at?.slice(11, 16)}</div>
                  {!!x.hesap_istendi && <div style={{ marginTop: 8, padding: "6px 10px", background: "rgba(201,145,58,.16)", border: "1px solid rgba(201,145,58,.45)", borderRadius: 9, fontSize: 14.5, color: "var(--gsoft)", animation: "sgHalkaAltin 1.8s ease-out infinite" }}>🔔 Hesap istedi · {ODEME_AD[x.odeme_tip] || x.odeme_tip || ""}</div>}
                  {x.teyitsiz_n > 0 && <div style={{ marginTop: 8, fontSize: 13.5, color: "var(--c-red)" }}>⏳ {x.teyitsiz_n} sipariş garson teyidi bekliyor — teyit ya da iptal edilmeden hesap kapatılamaz.</div>}
                  <button onClick={() => setAcik(detay ? null : x.id)} style={{ marginTop: 8, background: "none", border: "none", color: "var(--muted)", fontSize: 13.5, cursor: "pointer", padding: 0, textDecoration: "underline" }}>{detay ? "Detayı gizle" : "Hesap detayı"}</button>
                  {detay && (
                    <div style={{ marginTop: 8, borderTop: "1px solid var(--bord)", paddingTop: 8 }}>
                      {kalemler(x.id).map((u, i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 14.5, color: "var(--cream)", padding: "2px 0" }}>
                          <span><strong style={{ color: "var(--gsoft)" }}>{u.adet}×</strong> {u.ad}</span><span style={{ color: "var(--muted)" }}>{u.adet * u.fiyat}₺</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    {payBtn(x, "nakit", "💵 Nakit alındı")}
                    {payBtn(x, "kart", "💳 Kart alındı")}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bugün kapananlar */}
          {kapanan.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <button onClick={() => setGecmis(v => !v)} style={{ background: "none", border: "none", color: "var(--muted)", fontFamily: "var(--fh)", fontSize: 13, letterSpacing: 1, cursor: "pointer", padding: 0 }}>BUGÜN KAPANANLAR ({kapanan.length}) {gecmis ? "▲" : "▼"}</button>
              {gecmis && kapanan.map(x => (
                <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "9px 12px", marginTop: 7, background: "var(--surf)", border: "1px solid var(--bord)", borderRadius: 10, fontSize: 14.5, color: "var(--cream)" }}>
                  <span>Masa {x.masa_no} <span style={{ color: "var(--muted)", fontSize: 13 }}>· {x.odeme_at?.slice(11, 16)}</span></span>
                  <span>{ODEME_AD[x.odeme_tip] || x.odeme_tip} <strong style={{ color: "var(--gsoft)", marginLeft: 6 }}>{x.odeme_toplam}₺</strong></span>
                </div>
              ))}
            </div>
          )}
        </>}
      </div>

      {/* Ödeme onayı */}
      {onay && (
        <OrtaPencere kapat={() => { if (!busy) setOnay(null); }} baslik={`Masa ${onay.ses.masa_no} ödeme onayı`} genislik={360}>
          <div style={{ width: "100%", maxWidth: 360, background: "var(--surf)", borderRadius: 20, padding: "24px 20px", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 19, color: "var(--cream)" }}>Masa {onay.ses.masa_no}</div>
            <div style={{ fontFamily: "var(--fh)", fontSize: 38, color: "var(--gsoft)", margin: "8px 0 2px" }}>{onay.ses.toplam}₺</div>
            <div style={{ fontSize: 16, color: "var(--cream)", marginBottom: 6 }}>{ODEME_AD[onay.tip]} olarak tahsil edildi mi?</div>
            <div style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 18, lineHeight: 1.5 }}>Onaylayınca masa hesabı kapanır ve müşterinin ekranında teşekkür mesajı çıkar.</div>
            <div style={{ display: "flex", gap: 9 }}>
              <button onClick={() => setOnay(null)} disabled={busy} style={{ flex: 1, padding: "12px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 12, color: "var(--muted)", cursor: "pointer", fontSize: 15 }}>Vazgeç</button>
              <button onClick={pay} disabled={busy} style={{ flex: 2, padding: "12px", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 12, color: "#0b0704", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 16, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>{busy ? <Spin /> : "✓ Ödeme Alındı"}</button>
            </div>
          </div>
        </OrtaPencere>
      )}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   v5 — SÜPER ADMİN PANELİ (SaaS yönetimi)
   İlk kayıt, lisans, askıya alma, düzenleme, şifre sıfırlama, silme
══════════════════════════════════════════════════════════ */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const trTarih = iso => iso ? iso.slice(0, 10).split("-").reverse().join(".") : "";
const tarihEkle = (iso, { gun = 0, ay = 0 }) => {
  // Uzatma, bugünden ya da (ileri bir tarihse) mevcut bitişten başlar
  const bugun = new Date(); bugun.setHours(12, 0, 0, 0);
  let d = iso ? new Date(iso + "T12:00:00") : bugun;
  if (d < bugun) d = bugun;
  d = new Date(d);
  if (ay) d.setMonth(d.getMonth() + ay);
  if (gun) d.setDate(d.getDate() + gun);
  return ymd(d);
};
const SURELER = [["14g", "14 gün deneme", { gun: 14 }], ["1a", "1 ay", { ay: 1 }], ["3a", "3 ay", { ay: 3 }], ["12a", "1 yıl", { ay: 12 }], ["sinirsiz", "Süresiz", null]];

const AdminPanel = ({ staff, onLogout }) => {
  const [venues, setVenues]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]         = useState("");
  const [q, setQ]             = useState("");
  const [filtre, setFiltre]   = useState("hepsi");
  const [yeniAcik, setYeniAcik] = useState(false);
  const [form, setForm]       = useState({ venue_ad: "", ad: "", tel: "", gecici_sifre: "", sure: "14g", masa_limit: "", notlar: "" });
  const [msg, setMsg]         = useState(null);
  const [modal, setModal]     = useState(null); // { tip, v, ...alanlar }
  const [busy, setBusy]       = useState(false);
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    document.body.setAttribute("data-layout", "wide");
    return () => document.body.removeAttribute("data-layout");
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await get("panel.php?type=venues");
      if (r.venues) { setVenues(r.venues); setErr(""); } else if (r.error) setErr(r.error);
    } catch { setErr("Bağlantı sorunu"); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 20000); return () => clearInterval(i); }, [load]);

  const yakinda = v => v.durum === "aktif" && v.kalan_gun !== null && v.kalan_gun <= 7;
  const say = {
    hepsi: venues.length,
    aktif: venues.filter(v => v.durum === "aktif").length,
    yakinda: venues.filter(yakinda).length,
    lisans_bitti: venues.filter(v => v.durum === "lisans_bitti").length,
    askida: venues.filter(v => v.durum === "askida").length,
  };
  const liste = venues.filter(v => {
    if (filtre === "yakinda" ? !yakinda(v) : (filtre !== "hepsi" && v.durum !== filtre)) return false;
    const k = q.trim().toLocaleLowerCase("tr");
    return !k || [v.ad, v.yetkili_ad, v.yetkili_tel, v.notlar].some(x => (x || "").toLocaleLowerCase("tr").includes(k));
  });

  const act = async (data, okMsg) => {
    if (busy) return false;
    setBusy(true);
    const r = await post("panel.php", data);
    setBusy(false);
    if (r.error) { setMsg({ ok: false, text: "❌ " + r.error }); return false; }
    if (okMsg) setMsg({ ok: true, text: okMsg });
    await load();
    return true;
  };

  const addVenue = async () => {
    const sure = SURELER.find(x => x[0] === form.sure);
    // Bitiş tarihini sunucu hesaplar (sunucu takvimine göre); süresizde ikisi de 0
    const ok = await act({ action: "venue_add", venue_ad: form.venue_ad.trim(), ad: form.ad.trim(), tel: form.tel, gecici_sifre: form.gecici_sifre.trim(), lisans_gun: sure?.[2]?.gun || 0, lisans_ay: sure?.[2]?.ay || 0, masa_limit: parseInt(form.masa_limit) || 0, notlar: form.notlar.trim() },
      `✅ ${form.venue_ad} oluşturuldu. Yetkiliye iletin → Adres: ${window.location.origin} · Telefon: ${form.tel} · Geçici şifre: ${form.gecici_sifre} (ilk girişte değiştirecek)`);
    if (ok) { setForm({ venue_ad: "", ad: "", tel: "", gecici_sifre: "", sure: "14g", masa_limit: "", notlar: "" }); setYeniAcik(false); }
  };
  const formOk = form.venue_ad.trim().length > 1 && form.ad.trim().length > 1 && form.tel.replace(/\D/g, "").length >= 10 && form.gecici_sifre.trim().length >= 6;

  const inp = { width: "100%", background: "var(--surf)", border: "1px solid var(--bord)", borderRadius: 9, padding: "10px 13px", color: "var(--cream)", fontSize: 15, outline: "none", marginBottom: 8 };
  const box = { padding: "16px 18px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 16, boxShadow: "0 1px 2px rgba(70,45,20,.04)" };
  const mini = rgb => ({ padding: "7px 11px", background: `rgba(${rgb},.14)`, border: `1px solid rgba(${rgb},.4)`, borderRadius: 9, color: `rgb(${ton(rgb)})`, cursor: "pointer", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 5 });
  const gold = aktif => ({ padding: "12px", background: aktif ? "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)" : "var(--surf)", border: "none", borderRadius: 10, color: aktif ? "#0b0704" : "var(--muted)", cursor: aktif ? "pointer" : "not-allowed", fontFamily: "var(--fh)", fontSize: 15, fontWeight: 600 });
  const chip = (id, label, n, rgb) => (
    <button key={id} onClick={() => setFiltre(id)} style={{ padding: "10px 12px", textAlign: "left", background: filtre === id ? `rgba(${rgb},.16)` : "var(--surf2)", border: `1px solid ${filtre === id ? `rgba(${rgb},.7)` : "var(--bord)"}`, borderRadius: 12, cursor: "pointer" }}>
      <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 2 }}>{label}</div>
      <div style={{ fontFamily: "var(--fh)", fontSize: 22, color: `rgb(${ton(rgb)})` }}>{n}</div>
    </button>
  );
  const durumBadge = v => {
    const [l, rgb] = v.durum === "askida" ? ["⏸ Askıda", "224,96,96"] : v.durum === "lisans_bitti" ? ["⛔ Lisans bitti", "224,96,96"] : yakinda(v) ? ["⚠ Lisans bitiyor", "232,184,109"] : ["● Aktif", "58,170,106"];
    return <span style={{ fontSize: 13, padding: "3px 10px", borderRadius: 20, fontWeight: 600, background: `rgba(${rgb},.16)`, color: `rgb(${ton(rgb)})`, whiteSpace: "nowrap" }}>{l}</span>;
  };
  const lisansYazi = v => v.lisans_bitis === null ? "Süresiz"
    : v.kalan_gun < 0 ? `${trTarih(v.lisans_bitis)} · ${-v.kalan_gun} gün önce doldu`
    : v.kalan_gun === 0 ? `${trTarih(v.lisans_bitis)} · bugün son gün`
    : `${trTarih(v.lisans_bitis)} · ${v.kalan_gun} gün kaldı`;

  const M = modal;
  const kapat = () => { if (!busy) setModal(null); };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)" }}>
      <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--bord)", display: "flex", alignItems: "center", gap: 10, background: "var(--surf)", flexShrink: 0, position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 21, color: "var(--cream)", display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconShieldCheck} s={24} style={{ color: "var(--gsoft)" }} />Süper Admin <span style={{ fontFamily: "var(--fb)", fontSize: 14, color: "var(--muted)" }}>· Sanal Garson</span></div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>{staff.ad}</div>
        </div>
        <button onClick={() => setShowPass(x => !x)} title="Şifre değiştir" style={{ background: "none", border: "1px solid var(--bord)", borderRadius: 9, padding: "7px 10px", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center" }}><Ik i={IconLock} s={18} /></button>
        <button onClick={onLogout} style={{ background: "none", border: "1px solid var(--bord)", borderRadius: 9, padding: "7px 11px", color: "var(--muted)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}><Ik i={IconLogout} s={18} />Çıkış</button>
      </div>
      {showPass && <div style={{ padding: "12px 16px", background: "var(--surf2)", borderBottom: "1px solid var(--bord)" }}><div style={{ maxWidth: 360 }}><ChangePassInline /></div></div>}
      {err && <div style={{ padding: "7px 15px", background: "rgba(192,64,64,.18)", color: "var(--c-red)", fontSize: 13.5, textAlign: "center" }}>⚠️ {err}</div>}

      <div style={{ flex: 1, padding: 16, maxWidth: 1240, width: "100%", margin: "0 auto" }}>
        {/* Özet / filtre */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 9, marginBottom: 14 }}>
          {chip("hepsi", "Tüm işletmeler", say.hepsi, "232,184,109")}
          {chip("aktif", "Aktif", say.aktif, "58,170,106")}
          {chip("yakinda", "7 günde bitecek", say.yakinda, "232,184,109")}
          {chip("lisans_bitti", "Lisansı biten", say.lisans_bitti, "224,96,96")}
          {chip("askida", "Askıda", say.askida, "224,96,96")}
        </div>

        <div style={{ display: "flex", gap: 9, marginBottom: 14, flexWrap: "wrap" }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 İşletme, yetkili, telefon ara" style={{ ...inp, marginBottom: 0, flex: "1 1 220px", background: "var(--surf2)" }} />
          <button onClick={() => { setYeniAcik(x => !x); setMsg(null); }} style={{ ...gold(true), padding: "10px 18px", display: "flex", alignItems: "center", gap: 6 }}>{yeniAcik ? "✕ Vazgeç" : <><Ik i={IconPlus} s={19} st={2.2} />Yeni İşletme</>}</button>
        </div>

        {msg && <div style={{ padding: "10px 14px", marginBottom: 14, borderRadius: 11, fontSize: 14.5, lineHeight: 1.5, background: msg.ok ? "rgba(58,138,92,.14)" : "rgba(192,64,64,.14)", border: `1px solid ${msg.ok ? "rgba(58,138,92,.45)" : "rgba(192,64,64,.45)"}`, color: msg.ok ? "var(--c-green)" : "var(--c-red)", display: "flex", gap: 10 }}><span style={{ flex: 1 }}>{msg.text}</span><button onClick={() => setMsg(null)} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 16 }}>✕</button></div>}

        {/* Yeni işletme (ilk kayıt) */}
        {yeniAcik && (
          <div style={{ ...box, border: "1px solid var(--gdim)", marginBottom: 16 }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 19, color: "var(--cream)", marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconPlus} s={21} style={{ color: "var(--gsoft)" }} />Yeni İşletme Kaydı</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: "0 10px" }}>
              <input value={form.venue_ad} onChange={e => setForm({ ...form, venue_ad: e.target.value })} placeholder="İşletme adı *" style={inp} />
              <input value={form.ad} onChange={e => setForm({ ...form, ad: e.target.value })} placeholder="Yetkili adı soyadı *" style={inp} />
              <input value={form.tel} onChange={e => setForm({ ...form, tel: e.target.value })} type="tel" placeholder="Yetkili telefonu * (giriş için)" style={inp} />
              <input value={form.gecici_sifre} onChange={e => setForm({ ...form, gecici_sifre: e.target.value })} placeholder="Geçici şifre * (en az 6 karakter)" style={inp} />
              <input value={form.masa_limit} onChange={e => setForm({ ...form, masa_limit: e.target.value })} type="number" min="0" placeholder="Masa limiti (boş = sınırsız)" style={inp} />
              <input value={form.notlar} onChange={e => setForm({ ...form, notlar: e.target.value })} placeholder="Not (yalnızca siz görürsünüz)" style={inp} />
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)", margin: "2px 0 6px" }}>Lisans süresi</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
              {SURELER.map(([id, label]) => (
                <button key={id} onClick={() => setForm({ ...form, sure: id })} style={{ padding: "8px 13px", background: form.sure === id ? "var(--gdim)" : "var(--surf)", border: `1px solid ${form.sure === id ? "var(--gold)" : "var(--bord)"}`, borderRadius: 20, color: form.sure === id ? "var(--gsoft)" : "var(--muted)", cursor: "pointer", fontSize: 14 }}>{label}</button>
              ))}
            </div>
            <button onClick={addVenue} disabled={!formOk || busy} style={{ ...gold(formOk && !busy), width: "100%" }}>{busy ? "Kaydediliyor…" : "İşletmeyi Oluştur"}</button>
          </div>
        )}

        {loading && <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 50 }}>Yükleniyor...</div>}
        {!loading && liste.length === 0 && <div style={{ textAlign: "center", color: "var(--muted)", margin: "50px 0", fontStyle: "italic" }}>{venues.length === 0 ? "Henüz işletme yok. “Yeni İşletme” ile ilk kaydı oluşturun." : "Bu filtreye uyan işletme yok."}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(340px,1fr))", gap: 12, alignItems: "start" }}>
          {liste.map(v => (
            <div key={v.id} style={{ ...box, border: `1px solid ${v.durum !== "aktif" ? "rgba(192,64,64,.45)" : yakinda(v) ? "rgba(201,145,58,.6)" : "var(--bord)"}`, opacity: v.durum === "askida" ? .82 : 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                <div style={{ fontFamily: "var(--fh)", fontSize: 18, color: "var(--cream)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{v.ad}</div>
                {durumBadge(v)}
              </div>
              <div style={{ fontSize: 14.5, color: "var(--cream)", lineHeight: 1.75 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconKey} s={18} style={{ color: "var(--gsoft)", flexShrink: 0 }} /><span style={{ color: v.durum === "lisans_bitti" ? "var(--c-red)" : yakinda(v) ? "var(--gsoft)" : "var(--cream)" }}>{lisansYazi(v)}</span>{v.masa_limit > 0 && <span style={{ color: "var(--muted)", fontSize: 13.5 }}> · en çok {v.masa_limit} masa</span>}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconBriefcase} s={18} style={{ color: "var(--gsoft)", flexShrink: 0 }} />{v.yetkili_ad || "—"} <span style={{ color: "var(--muted)" }}>· {v.yetkili_tel || "telefon yok"}</span></div>
                <div style={{ color: "var(--muted)", fontSize: 13.5, display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconCalendar} s={18} />Kayıt: {trTarih(v.created_at)}</div>
                {v.notlar && <div style={{ color: "var(--c-blue)", fontSize: 13.5, fontStyle: "italic", display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconNote} s={18} />{v.notlar}</div>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 11 }}>
                <button onClick={() => { setMsg(null); setModal({ tip: "lisans", v, lisans_bitis: v.lisans_bitis || "", masa_limit: v.masa_limit > 0 ? String(v.masa_limit) : "", notlar: v.notlar || "" }); }} style={mini("232,184,109")}><Ik i={IconKey} s={16} />Lisans</button>
                {v.aktif
                  ? <button onClick={() => { setMsg(null); setModal({ tip: "askiya", v }); }} style={mini("224,150,60")}><Ik i={IconPlayerPause} s={16} />Askıya al</button>
                  : <button onClick={() => act({ action: "venue_toggle", id: v.id, aktif: 1 }, `▶ ${v.ad} yeniden açıldı.`)} style={mini("58,170,106")}><Ik i={IconPlayerPlay} s={16} />Yeniden aç</button>}
                <button onClick={() => { setMsg(null); setModal({ tip: "duzenle", v, ad: v.ad, yetkili_ad: v.yetkili_ad || "", yetkili_tel: v.yetkili_tel || "" }); }} style={mini("106,170,224")}><Ik i={IconPencil} s={16} />Düzenle</button>
                <button onClick={() => { setMsg(null); setModal({ tip: "sifre", v, sifre: "" }); }} style={mini("106,170,224")}><Ik i={IconLock} s={16} />Şifre sıfırla</button>
                <button onClick={() => { setMsg(null); setModal({ tip: "sil", v, onay: "" }); }} style={mini("224,96,96")}><Ik i={IconTrash} s={16} />Sil</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── İşlem pencereleri ── */}
      {M && (
        <OrtaPencere kapat={kapat} baslik={M.v.ad} genislik={420}>
          <div style={{ width: "100%", maxWidth: 420, background: "var(--surf)", borderRadius: 20, padding: "22px 20px", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 18, color: "var(--cream)", marginBottom: 2 }}>{{ lisans: "Lisans", askiya: "Askıya Al", duzenle: "Düzenle", sifre: "Yetkili Şifresini Sıfırla", sil: "İşletmeyi Sil" }[M.tip]}</div>
            <div style={{ fontSize: 14, color: "var(--muted)", marginBottom: 14 }}>{M.v.ad}</div>

            {M.tip === "lisans" && <>
              <div style={{ fontSize: 14, color: "var(--cream)", marginBottom: 8 }}>Geçerli: <strong style={{ color: "var(--gsoft)" }}>{lisansYazi(M.v)}</strong></div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 6 }}>Uzat (bugünden ya da mevcut bitişten itibaren)</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                {[["+14 gün", { gun: 14 }], ["+1 ay", { ay: 1 }], ["+3 ay", { ay: 3 }], ["+6 ay", { ay: 6 }], ["+1 yıl", { ay: 12 }]].map(([l, d]) => (
                  <button key={l} onClick={() => setModal({ ...M, lisans_bitis: tarihEkle(M.v.lisans_bitis, d) })} style={mini("232,184,109")}>{l}</button>
                ))}
                <button onClick={() => setModal({ ...M, lisans_bitis: "" })} style={mini("58,170,106")}>Süresiz</button>
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Lisans bitiş tarihi (boş = süresiz; o gün dahil geçerli)</div>
              <input type="date" value={M.lisans_bitis} onChange={e => setModal({ ...M, lisans_bitis: e.target.value })} style={{ ...inp, colorScheme: "dark" }} />
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Masa limiti (boş = sınırsız)</div>
              <input type="number" min="0" value={M.masa_limit} onChange={e => setModal({ ...M, masa_limit: e.target.value })} placeholder="Sınırsız" style={inp} />
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Not (yalnızca siz görürsünüz)</div>
              <textarea value={M.notlar} onChange={e => setModal({ ...M, notlar: e.target.value })} rows={2} maxLength={480} placeholder="Ör. ödeme durumu, paket, iletişim" style={{ ...inp, resize: "vertical", fontFamily: "inherit" }} />
              <div style={{ fontSize: 14, color: "var(--gsoft)", margin: "2px 0 12px" }}>Yeni lisans: {M.lisans_bitis ? trTarih(M.lisans_bitis) + " tarihine kadar" : "Süresiz"}</div>
            </>}

            {M.tip === "askiya" && <div style={{ fontSize: 15, color: "var(--cream)", lineHeight: 1.6, marginBottom: 16 }}>
              Askıya alınınca personel giriş yapamaz, açık oturumlar kapanır ve müşteriler QR okutunca “Bu işletme şu anda hizmet vermiyor” mesajını görür. <strong style={{ color: "var(--gsoft)" }}>Hiçbir veri silinmez</strong>; istediğiniz zaman yeniden açabilirsiniz.
            </div>}

            {M.tip === "duzenle" && <>
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>İşletme adı</div>
              <input value={M.ad} onChange={e => setModal({ ...M, ad: e.target.value })} style={inp} />
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Yetkili adı soyadı</div>
              <input value={M.yetkili_ad} onChange={e => setModal({ ...M, yetkili_ad: e.target.value })} style={inp} />
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>Yetkili telefonu (giriş için kullanılır)</div>
              <input type="tel" value={M.yetkili_tel} onChange={e => setModal({ ...M, yetkili_tel: e.target.value })} style={inp} />
            </>}

            {M.tip === "sifre" && <>
              <div style={{ fontSize: 14.5, color: "var(--cream)", lineHeight: 1.6, marginBottom: 10 }}>{M.v.yetkili_ad || "Yetkili"} ({M.v.yetkili_tel || "—"}) için geçici şifre belirleyin. Açık oturumu kapanır; ilk girişte kendi şifresini belirler.</div>
              <input value={M.sifre} onChange={e => setModal({ ...M, sifre: e.target.value })} placeholder="Geçici şifre (en az 6 karakter)" style={inp} autoFocus />
            </>}

            {M.tip === "sil" && <>
              <div style={{ fontSize: 14.5, color: "var(--c-red)", lineHeight: 1.6, marginBottom: 10 }}>
                Bu işlem <strong>geri alınamaz</strong>. İşletmenin personeli, masaları ve QR kodları, menüsü, görselleri ve tüm sipariş geçmişi kalıcı olarak silinir. Veriyi korumak istiyorsanız silmek yerine askıya alın.
              </div>
              <div style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 5 }}>Onaylamak için işletme adını yazın: <strong style={{ color: "var(--cream)" }}>{M.v.ad}</strong></div>
              <input value={M.onay} onChange={e => setModal({ ...M, onay: e.target.value })} placeholder={M.v.ad} style={inp} autoFocus />
            </>}

            {msg && !msg.ok && <div style={{ fontSize: 14, color: "var(--c-red)", marginBottom: 10 }}>{msg.text}</div>}
            <div style={{ display: "flex", gap: 9 }}>
              <button onClick={kapat} disabled={busy} style={{ flex: 1, padding: "12px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 10, color: "var(--muted)", cursor: "pointer", fontSize: 15 }}>Vazgeç</button>
              {M.tip === "lisans" && <button disabled={busy} onClick={async () => { if (await act({ action: "venue_license", id: M.v.id, lisans_bitis: M.lisans_bitis, masa_limit: parseInt(M.masa_limit) || 0, notlar: M.notlar.trim() }, `✅ ${M.v.ad}: lisans ${M.lisans_bitis ? trTarih(M.lisans_bitis) + " tarihine kadar" : "süresiz"}.`)) setModal(null); }} style={{ ...gold(!busy), flex: 2 }}>Lisansı Kaydet</button>}
              {M.tip === "askiya" && <button disabled={busy} onClick={async () => { if (await act({ action: "venue_toggle", id: M.v.id, aktif: 0 }, `⏸ ${M.v.ad} askıya alındı.`)) setModal(null); }} style={{ ...gold(!busy), flex: 2 }}>Askıya Al</button>}
              {M.tip === "duzenle" && <button disabled={busy || M.ad.trim().length < 2} onClick={async () => { if (await act({ action: "venue_edit", id: M.v.id, ad: M.ad.trim(), yetkili_ad: M.yetkili_ad.trim(), yetkili_tel: M.yetkili_tel }, "✅ Bilgiler güncellendi.")) setModal(null); }} style={{ ...gold(!busy && M.ad.trim().length >= 2), flex: 2 }}>Kaydet</button>}
              {M.tip === "sifre" && <button disabled={busy || M.sifre.trim().length < 6} onClick={async () => { if (await act({ action: "venue_owner_pass", id: M.v.id, sifre: M.sifre.trim() }, `✅ ${M.v.ad} yetkilisi için geçici şifre: ${M.sifre.trim()} (Telefon: ${M.v.yetkili_tel || "—"})`)) setModal(null); }} style={{ ...gold(!busy && M.sifre.trim().length >= 6), flex: 2 }}>Şifreyi Sıfırla</button>}
              {M.tip === "sil" && <button disabled={busy || M.onay.trim() !== M.v.ad} onClick={async () => { if (await act({ action: "venue_del", id: M.v.id, onay: M.onay.trim() }, `🗑 ${M.v.ad} kalıcı olarak silindi.`)) setModal(null); }} style={{ flex: 2, padding: "12px", background: M.onay.trim() === M.v.ad && !busy ? "rgba(192,64,64,.85)" : "var(--surf2)", border: "none", borderRadius: 10, color: M.onay.trim() === M.v.ad && !busy ? "#fff" : "var(--muted)", cursor: M.onay.trim() === M.v.ad ? "pointer" : "not-allowed", fontFamily: "var(--fh)", fontSize: 15, fontWeight: 600 }}>Kalıcı Olarak Sil</button>}
            </div>
          </div>
        </OrtaPencere>
      )}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   STAFF PANEL
══════════════════════════════════════════════════════════ */
const StaffPanel = ({ staff, onLogout }) => {
  const isAdmin   = staff.rol === "superadmin";
  const isOwner   = staff.rol === "isletmeci";
  const vid       = staff.venue_id;

  // ── Layout modu: masaüstü/mobil (sadece işletmeci ve süperadmin için) ──
  // isWide: sayfa geniş mi (900px+) — otomatik
  // userCompact: işletmeci manuel dar modu seçmiş mi — localStorage'da
  const [isWide, setIsWide] = useState(() => typeof window !== "undefined" && window.innerWidth >= 900);
  const [userCompact, setUserCompact] = useState(() => localStorage.getItem("sg_compact") === "1");

  useEffect(() => {
    const onResize = () => setIsWide(window.innerWidth >= 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // İşletmeci/süperadmin için masaüstü layout aktif mi?
  // Garson hep mobilde kalır.
  const isWaiter = staff.rol === "garson";
  const desktopActive = !isWaiter && isWide && !userCompact;

  useEffect(() => {
    if (desktopActive) {
      document.body.setAttribute("data-layout", "desktop");
    } else {
      document.body.removeAttribute("data-layout");
    }
    return () => document.body.removeAttribute("data-layout");
  }, [desktopActive]);

  const toggleCompact = () => {
    const newVal = !userCompact;
    setUserCompact(newVal);
    localStorage.setItem("sg_compact", newVal ? "1" : "0");
  };

  const [tab, setTab]           = useState("bekleyen");
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders]     = useState([]);
  const [notifs, setNotifs]     = useState([]);
  const [tables, setTables]     = useState([]);
  const [menu, setMenu]         = useState({});
  const [specials, setSpecials] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [qrModal, setQrModal]   = useState(null);
  const [garsonOrder, setGarsonOrder] = useState(null);
  const [garsonCart, setGarsonCart]   = useState([]);
  const [garsonLoading, setGarsonLoading] = useState(false);
  const [garsonNote, setGarsonNote] = useState("");
  const [masaPopup, setMasaPopup] = useState(null); // popup için seçili masa/oturum
  const [mergeMode, setMergeMode]   = useState(false); // masa birleştirme modu
  const [newMasa, setNewMasa] = useState(""); // masa ekleme input
  const [yTab, setYTab]       = useState("ana"); // yönetim: "ana" = kart ızgarası, diğerleri bölüm
  const [ySecili, setYSecili] = useState("ozet"); // ızgarada üzerine gelinen kart (sağ panel açıklaması)
  const [newItem, setNewItem]   = useState({ cat: "", name: "", price: "", desc: "", wait: "" });
  const [newSpec, setNewSpec]   = useState({ name: "", price: "", desc: "" });
  const [logoUrl, setLogoUrl]   = useState(""); // Mekan logosu (sidebar için)
  const [me, setMe]             = useState({ id: staff.id || null, rol: staff.rol });
  const [roller, setRoller]     = useState({ mutfak: true, kasa: true }); // mekânda mutfak / kasa hesabı var mı
  const [lisans, setLisans]     = useState(null); // { bitis, kalan_gun }

  // Süper admin state
  const [venues, setVenues]     = useState([]);
  const [newVenue, setNewVenue] = useState({ venue_ad: "", ad: "", tel: "", email: "", gecici_sifre: "" });
  const [vMsg, setVMsg]         = useState("");

  const [now, setNow]           = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(i); }, []);

  const elapsed = ca => {
    if (!ca) return "";
    const d = Math.floor((now - new Date(ca).getTime()) / 60000);
    return d < 60 ? `${d}dk` : `${Math.floor(d / 60)}sa ${d % 60}dk`;
  };

  const fetchAll = useCallback(async () => {
    try {
      if (isAdmin) {
        const r = await get("panel.php?type=venues"); if (r.venues) setVenues(r.venues);
        setLoading(false); return;
      }
      const [p, m, t] = await Promise.all([get("panel.php?type=all"), get("panel.php?type=menu"), get("panel.php?type=tables")]);
      if (p.sessions) setSessions(p.sessions);
      if (p.orders) setOrders(p.orders.map(o => ({ ...o, urunler: typeof o.urunler === "string" ? (JSON.parse(o.urunler) || []) : (o.urunler || []) })));
      if (p.notifications) setNotifs(p.notifications);
      if (p.me) setMe(p.me);
      if (p.roller) setRoller(p.roller);
      if (p.lisans) setLisans(p.lisans);
      if (m.menu !== undefined) { setMenu(m.menu); }
      if (m.specials !== undefined) setSpecials(m.specials || []);
      if (m.logo_url !== undefined) setLogoUrl(m.logo_url || "");
      if (t.tables) setTables(t.tables);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => { fetchAll(); const i = setInterval(fetchAll, 3000); return () => clearInterval(i); }, [fetchAll]);

  // ── v5: sipariş kuyrukları ──
  // Garson: kendisine atanmış masalar + kimseye atanmamış masalar. İşletmeci: hepsi.
  const benim   = o => isOwner || !o.garson_id || o.garson_id === me.id;
  const eskiden = (a, b) => (a.created_at || "").localeCompare(b.created_at || "");
  const qTeyit  = orders.filter(o => o.status === "yeni" && benim(o)).sort(eskiden);
  const qHazir  = orders.filter(o => o.status === "hazır" && benim(o)).sort(eskiden);
  const qMutfak = orders.filter(o => (o.status === "mutfakta" || o.status === "hazırlanıyor") && benim(o)).sort(eskiden);
  const geciken = orders.filter(o => o.status === "yeni" && (o.bekleme_sn || 0) >= GECIKME_SN && benim(o)).sort(eskiden);
  const canKitchen = isOwner || !roller.mutfak; // mutfak hesabı yoksa garson da yapar
  const canCashier = isOwner || !roller.kasa;   // kasa hesabı yoksa garson da ödeme alır

  // Ses bildirimi
  const prev = useRef({ teyit: 0, hazir: 0, notifs: 0, gecik: 0 });
  useEffect(() => {
    if (loading) return;
    const teyit = qTeyit.length, hazir = qHazir.length, gecik = geciken.length;
    const newNots = notifs.filter(n => !n.acked).length;
    if (teyit > prev.current.teyit) { playBeep(880, .35, 3); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    if (hazir > prev.current.hazir) { playBeep(660, .3, 2); if (navigator.vibrate) navigator.vibrate([150, 80, 150]); }
    if (gecik > prev.current.gecik) playBeep(440, .5, 3);
    if (newNots > prev.current.notifs) playBeep(550, .4, 2);
    prev.current = { teyit, hazir, notifs: newNots, gecik };
  }, [sessions, orders, notifs, loading]);

  const sAct = async (id, durum, vid_) => { await post("session.php", { action: "update", id, durum, venue_id: vid_ || vid }); fetchAll(); };
  const sClose = async (id, vid_) => {
    const r = await post("session.php", { action: "close", id, venue_id: vid_ || vid });
    if (r.error) toast.error(r.error);
    fetchAll();
  };
  const sPay = async (ses, tip, tutar) => {
    if (!(await sor({ baslik: `Masa ${ses.masa_no} — ödeme alındı mı?`, vurgu: `${tutar}₺ · ${tip === "nakit" ? "Nakit" : "Kart"}`, metin: "Onaylayınca masanın hesabı kapanır.", evet: "Evet, tahsil edildi" }))) return false;
    const r = await post("session.php", { action: "pay", id: ses.id, odeme_tip: tip });
    if (r.error) { toast.error(r.error); fetchAll(); return false; }
    playBeep(660, .25, 2); fetchAll(); return true;
  };
  const oActBusy = useRef(new Set());
  const oAct = async (id, status) => {
    if (oActBusy.current.has(id)) return; // çift tıklama önlemi
    oActBusy.current.add(id);
    try {
      const r = await post("order.php", { action: "status", id, status });
      if (r.error && r.code !== "STALE") toast.error(r.error); // STALE: başka biri az önce işlem yaptı → liste yenilenir
      await fetchAll();
    } finally {
      setTimeout(() => oActBusy.current.delete(id), 800);
    }
  };
  const ack   = async id => { await post("panel.php", { action: "ack", id }); fetchAll(); };

  const garsonSubmit = async () => {
    if (!garsonCart.length || !garsonOrder || garsonLoading) return;
    setGarsonLoading(true);
    const urunler = garsonCart.map(c => ({ ad: c.name, adet: c.qty, fiyat: c.price, bekleme: c.wait || 5 }));
    const toplam = garsonCart.reduce((s, c) => s + c.price * c.qty, 0);
    const r = await post("order.php", { action: "create", session_id: garsonOrder.id, venue_id: vid, masa_no: garsonOrder.masa_no, urunler, toplam, not: garsonNote.trim() });
    if (r.error) { toast.error(r.error); setGarsonLoading(false); fetchAll(); return; }
    setGarsonCart([]); setGarsonOrder(null); setGarsonNote(""); playBeep(660, .25, 2); fetchAll();
    setGarsonLoading(false);
  };

  const pending   = sessions.filter(s => s.durum === "bekliyor");
  const active    = sessions.filter(s => s.durum === "aktif");
  const newOrdsN  = qTeyit.length + qHazir.length; // garsonun işlem yapması gereken siparişler
  const unread    = notifs.filter(n => !n.acked).length;
  const newTotal  = newOrdsN + unread;

  // Günlük özet ("bugün" sunucu saatine göre; iptaller ciroya girmez)
  const today      = new Date().toISOString().slice(0, 10);
  const todayOrds  = orders.filter(o => o.status !== "iptal" && (o.bugun !== undefined ? !!o.bugun : o.created_at?.startsWith(today)));
  const ciro       = todayOrds.reduce((s, o) => s + (o.toplam || 0), 0);
  const tahsilat   = sessions.filter(x => x.bugun && x.odeme_tip && x.durum === "askida").reduce((a, x) => { a[x.odeme_tip] = (a[x.odeme_tip] || 0) + (x.odeme_toplam || 0); return a; }, {});
  const urunSayim  = {};
  todayOrds.forEach(o => (o.urunler || []).forEach(u => { urunSayim[u.ad] = (urunSayim[u.ad] || 0) + u.adet; }));
  const topItems   = Object.entries(urunSayim).sort((a, b) => b[1] - a[1]).slice(0, 3);

  const AB = (label, onClick, col) => (
    <button onClick={onClick} style={{ background: `rgba(${col},.15)`, border: `1px solid rgba(${col},.4)`, borderRadius: 9, padding: "6px 13px", cursor: "pointer", fontSize: 13.5, color: `rgb(${ton(col)})`, whiteSpace: "nowrap" }}>{label}</button>
  );
  const card = (ex = {}) => ({ padding: "13px 15px", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 14, marginBottom: 11, ...ex });

  // Siparişin sıradaki adımı — role göre düğmeler
  const orderBtns = o => (
    <>
      {o.status === "yeni" && AB("✕ İptal", async () => { if (await sor({ baslik: `Masa ${o.masa_no} siparişi iptal edilsin mi?`, metin: "Müşteri ekranında da iptal olarak görünür.", evet: "Siparişi iptal et", hayir: "Vazgeç", tehlike: true })) oAct(o.id, "iptal"); }, "192,64,64")}
      {o.status === "yeni" && AB("✓ Teyit et → Mutfağa gönder", () => oAct(o.id, "mutfakta"), "58,138,92")}
      {o.status === "mutfakta" && canKitchen && AB("👨‍🍳 Mutfak onayı", () => oAct(o.id, "hazırlanıyor"), "201,145,58")}
      {o.status === "mutfakta" && isOwner && AB("✕ İptal", async () => { if (await sor({ baslik: `Masa ${o.masa_no} siparişi iptal edilsin mi?`, metin: "Müşteri ekranında da iptal olarak görünür.", evet: "Siparişi iptal et", hayir: "Vazgeç", tehlike: true })) oAct(o.id, "iptal"); }, "192,64,64")}
      {o.status === "hazırlanıyor" && canKitchen && AB("✅ Hazır", () => oAct(o.id, "hazır"), "58,138,92")}
      {o.status === "hazır" && AB("🍽 Teslim ettim", () => oAct(o.id, "teslim"), "58,138,92")}
    </>
  );
  const orderCard = o => {
    const gec = o.status === "yeni" && (o.bekleme_sn || 0) >= GECIKME_SN;
    return (
      <div key={o.id} style={{ ...card({ border: `1px solid rgba(${osOf(o.status).rgb},${gec ? ".8" : ".45"})`, animation: gec ? "sgHalka 1.8s ease-out infinite" : "none" }) }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 21, color: "var(--gsoft)", whiteSpace: "nowrap", flexShrink: 0 }}>Masa {o.masa_no}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <span style={{ fontSize: 13, color: gec ? "var(--c-red)" : "var(--muted)", fontWeight: gec ? 700 : 400 }}>🕐 {o.created_at?.slice(11, 16)} · {fmtSure(o.bekleme_sn || 0)}</span>
            <OrderBadge status={o.status} />
          </div>
        </div>
        {(o.urunler || []).map((u, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5, color: "var(--cream)", padding: "2px 0" }}>
            <span><strong style={{ color: "var(--gsoft)" }}>{u.adet}×</strong> {u.ad}</span>
            <span style={{ color: "var(--muted)", fontSize: 14 }}>{u.adet * u.fiyat}₺</span>
          </div>
        ))}
        {o.notlar && o.notlar.replace("[Garson]", "").trim() && <div style={{ fontSize: 13.5, color: "var(--c-blue)", marginTop: 5, fontStyle: "italic" }}>📝 {o.notlar.replace("[Garson]", "").trim()}</div>}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 9, flexWrap: "wrap" }}>
          <span style={{ fontFamily: "var(--fh)", fontSize: 15, color: "var(--gsoft)" }}>{o.toplam}₺</span>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" }}>{orderBtns(o)}</div>
        </div>
      </div>
    );
  };
  const kuyruk = (baslik, list, renk) => list.length === 0 ? null : (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontFamily: "var(--fh)", fontSize: 13, color: renk, marginBottom: 8, letterSpacing: 1 }}>{baslik} ({list.length})</div>
      <div className="sg-masa-grid">{list.map(orderCard)}</div>
    </div>
  );

  const TabBtn = ({ id, icon, label, badge }) => (
    <button onClick={() => { setTab(id); if (id === "yonetim") setYTab("ana"); }} style={{ flex: 1, padding: "9px 4px 8px", background: "none", border: "none", cursor: "pointer", fontSize: 13, fontWeight: tab === id ? 600 : 500, color: tab === id ? "var(--gsoft)" : "var(--muted)", borderBottom: tab === id ? "3px solid var(--gold)" : "3px solid transparent", position: "relative", whiteSpace: "nowrap", display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <Ik i={icon} s={22} />
      {label}
      {badge > 0 && <span style={{ position: "absolute", top: 5, right: "8%", minWidth: 16, height: 16, borderRadius: 8, background: "var(--red)", color: "#fff", fontSize: 12, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700, padding: "0 3px" }}>{badge}</span>}
    </button>
  );

  // Masaüstü sidebar buton — sadece desktopActive iken render edilir
  const SideBtn = ({ id, icon, label, badge }) => {
    const isActive = isAdmin ? true : tab === id;
    return (
      <button
        onClick={() => { setTab(id); if (id === "yonetim") setYTab("ana"); }}
        className={"sg-sidebar-btn" + (isActive ? " active" : "")}
      >
        <Ik i={icon} s={22} />
        <span>{label}</span>
        {badge > 0 && <span className="sg-sidebar-badge">{badge}</span>}
        <span className="sg-sidebar-thumb"><Ik i={icon} s={18} /></span>
      </button>
    );
  };

  // Masaüstü sidebar — işletmeci & garson için ortak; admin kendi versiyonunu kullanır
  const renderSidebar = (items, titleText, subText) => (
    <aside className="sg-sidebar">
      <div className="sg-sidebar-brand">
        <div className="sg-sidebar-logo">
          {logoUrl
            ? <img src={logoUrl} alt="" />
            : <Ik i={isAdmin ? IconShieldCheck : isOwner ? IconBuildingStore : IconUser} s={28} st={1.6} />}
        </div>
        <div className="sg-sidebar-venue">{titleText}</div>
        <div className="sg-sidebar-role">{subText}</div>
      </div>
      <nav className="sg-sidebar-nav">
        {items.map(it => (
          <SideBtn key={it.id} id={it.id} icon={it.icon} label={it.label} badge={it.badge || 0} />
        ))}
      </nav>
      <div className="sg-sidebar-footer">
        <button
          onClick={toggleCompact}
          className="sg-sidebar-btn"
          title="Dar (telefon) görünüme geç"
        >
          <Ik i={IconDeviceMobile} s={22} />
          <span>Dar görünüm</span>
        </button>
        <button
          onClick={onLogout}
          className="sg-sidebar-btn"
        >
          <Ik i={IconLogout} s={22} />
          <span>Çıkış</span>
        </button>
      </div>
    </aside>
  );

  // Masaüstü topbar — aktif sekmeye göre başlık değişir
  const topbarTitles = {
    bekleyen: { ik: IconReceipt,       title: "Siparişler", sub: qTeyit.length ? `${qTeyit.length} sipariş teyit bekliyor` : qHazir.length ? `${qHazir.length} sipariş teslim edilecek` : "İşlem bekleyen sipariş yok" },
    masalar:  { ik: IconArmchair,      title: "Masa Yönetimi",    sub: `${active.length} aktif · ${tables.length} toplam masa` },
    bildirim: { ik: IconBell,          title: "Bildirimler",       sub: unread ? `${unread} okunmamış` : "Tümü okundu" },
    yonetim:  { ik: IconSettings,      title: "Yönetim",           sub: { ana: "Özet · Personel · Menü · QR · Marka · Hesap", hesap: "Şifre ve lisans", ozet: "Günlük özet ve mekan bilgisi", personel: "Personel hesapları ve masa–garson ataması", menu: "Menü ve kategori yönetimi", qr: "Masa QR kodları", marka: "Tema ve marka ayarları" }[yTab] || "" },
    venues:   { ik: IconBuildingStore, title: "Mekanlar",          sub: `${venues.length} kayıtlı mekan` },
  };
  const topbarNow = topbarTitles[tab] || { title: "", sub: "" };

  const renderTopbar = () => (
    <div className="sg-topbar">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="sg-topbar-title">{topbarNow.ik && <Ik i={topbarNow.ik} s={28} st={1.6} style={{ color: "var(--gsoft)" }} />}{topbarNow.title}</div>
        <div className="sg-topbar-sub">{topbarNow.sub}</div>
      </div>
      {newTotal > 0 && !isAdmin && (
        <div style={{ background: "var(--red)", color: "#fff", borderRadius: 20, padding: "4px 14px", fontSize: 14, fontWeight: 600, animation: "sgHalka 1.8s ease-out infinite" }}>
          {newTotal} yeni
        </div>
      )}
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}
      </div>
    </div>
  );


  /* ── GARSON / İŞLETMECİ PANELİ ── */
  // Sidebar menü öğeleri (owner için yönetim de var)
  const ownerSideItems = [
    { id: "bekleyen", icon: IconReceipt,  label: "Siparişler", badge: newOrdsN },
    { id: "masalar",  icon: IconArmchair, label: "Masalar",  badge: 0 },
    { id: "bildirim", icon: IconBell,     label: "Bildirim", badge: unread },
    ...(isOwner ? [{ id: "yonetim", icon: IconSettings, label: "Yönetim" }] : []),
  ];

  return (
    <div
      className={desktopActive ? "sg-shell" : ""}
      style={desktopActive ? {} : {
        minHeight: "100vh",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg)"
      }}
    >
      {/* Masaüstü sidebar — sadece desktopActive iken görünür */}
      {desktopActive && renderSidebar(
        ownerSideItems,
        staff.venue_ad,
        isOwner ? "İşletmeci · " + staff.ad : "Garson · " + staff.ad
      )}

      <div
        className={desktopActive ? "sg-main" : ""}
        style={desktopActive ? {} : { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}
      >
      {/* Mobil header — desktopActive iken CSS ile gizlenir */}
      {!desktopActive && (
      <div className="sg-legacy-header" style={{
        padding: "12px 15px",
        borderBottom: "1px solid var(--bord)",
        display: "flex", alignItems: "center", gap: 10,
        background: "var(--surf)", flexShrink: 0,
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--fh)", fontSize: 18, color: "var(--cream)", display: "flex", alignItems: "center", gap: 7 }}>
            <Ik i={isOwner ? IconBriefcase : IconUser} s={20} style={{ color: "var(--gsoft)" }} />{staff.ad}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
            {staff.venue_ad} · {isOwner ? "İşletmeci" : "Garson"}{isWaiter && tables.some(t => t.garson_id === me.id) ? ` · Masalarım: ${tables.filter(t => t.garson_id === me.id).map(t => t.masa_no).sort((a, b) => a - b).join(", ")}` : ""}
          </div>
        </div>
        {newTotal > 0 && (
          <div style={{ background: "var(--red)", color: "#fff", borderRadius: 20, padding: "3px 12px", fontSize: 13, fontWeight: 600, animation: "sgHalka 1.8s ease-out infinite" }}>
            {newTotal}
          </div>
        )}
        {/* Masaüstü toggle — sadece geniş ekranda, işletmeci için */}
        {!isWaiter && isWide && (
          <button
            onClick={toggleCompact}
            title={userCompact ? "Geniş görünüme geç" : "Dar (telefon) görünüme geç"}
            style={{
              background: "none", border: "1px solid var(--bord)", borderRadius: 9,
              padding: "7px 11px", color: "var(--muted)", cursor: "pointer", fontSize: 14,
              display: "flex", alignItems: "center", gap: 5
            }}
          >
            <Ik i={userCompact ? IconDeviceDesktop : IconDeviceMobile} s={18} />{userCompact ? "Geniş" : "Dar"}
          </button>
        )}
        <button onClick={onLogout} title="Çıkış" style={{ background: "none", border: "1px solid var(--bord)", borderRadius: 9, padding: "7px 11px", color: "var(--muted)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", gap: 5 }}><Ik i={IconLogout} s={18} />Çıkış</button>
      </div>
      )}

      {/* Mobil tab bar — desktopActive iken gizli */}
      {!desktopActive && (
      <div className="sg-legacy-tabs" style={{
        display: "flex",
        borderBottom: "1px solid var(--bord)",
        background: "var(--surf)",
        flexShrink: 0,
      }}>
        <TabBtn id="bekleyen"  icon={IconReceipt}  label="Siparişler" badge={newOrdsN} />
        <TabBtn id="masalar"   icon={IconArmchair} label="Masalar"   badge={0} />
        <TabBtn id="bildirim"  icon={IconBell}     label="Bildirim"  badge={unread} />
        {isOwner && <TabBtn id="yonetim" icon={IconSettings} label="Yönetim" badge={0} />}
      </div>
      )}

      {/* Masaüstü topbar — sadece desktopActive iken görünür */}
      {desktopActive && renderTopbar()}

      <div className="sg-content" style={{
        flex: desktopActive ? "0 0 auto" : 1,
        overflowY: desktopActive ? "visible" : "auto",
        padding: desktopActive ? undefined : 14
      }}>
        {loading && <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 60 }}>Yükleniyor...</div>}

        {/* ── v5: Lisans bitişine 7 gün kala işletmeciye uyarı ── */}
        {!loading && isOwner && lisans && lisans.kalan_gun !== null && lisans.kalan_gun <= 7 && (
          <div style={{ padding: "10px 14px", marginBottom: 14, borderRadius: 12, background: "rgba(201,145,58,.14)", border: "1px solid rgba(201,145,58,.55)", fontSize: 14.5, color: "var(--gsoft)" }}>
            🔑 Lisansınız {lisans.kalan_gun === 0 ? "bugün" : `${lisans.kalan_gun} gün sonra`} sona eriyor ({lisans.bitis?.split("-").reverse().join(".")}). Süre dolunca sistem kullanıma kapanır; yenilemek için hizmet sağlayıcınızla iletişime geçin.
          </div>
        )}

        {/* ── v5: Geciken teyit uyarısı — her sekmede görünür ── */}
        {!loading && geciken.length > 0 && (
          <div onClick={() => setTab("bekleyen")} style={{ padding: "11px 14px", marginBottom: 14, borderRadius: 12, cursor: "pointer", background: "rgba(192,64,64,.16)", border: "1px solid rgba(192,64,64,.6)", animation: "sgHalka 1.8s ease-out infinite" }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 15, color: "var(--c-red)" }}>⚠️ {geciken.length} sipariş {Math.floor(GECIKME_SN / 60)} dakikadan uzun süredir garson teyidi bekliyor</div>
            <div style={{ fontSize: 13.5, color: "var(--cream)", marginTop: 3 }}>{geciken.map(o => `Masa ${o.masa_no} (${fmtSure(o.bekleme_sn || 0)})`).join(" · ")}</div>
          </div>
        )}

        {/* ── SİPARİŞLER (teyit → mutfak → teslim) ── */}
        {!loading && tab === "bekleyen" && (
          qTeyit.length + qHazir.length + qMutfak.length === 0
            ? <div style={{ textAlign: "center", color: "var(--muted)", marginTop: 60 }}><span style={{ width: 72, height: 72, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--gsoft)", background: "radial-gradient(circle at 50% 60%, rgba(233,189,125,.18) 0%, transparent 70%)", border: "1px solid var(--bord)" }}><Ik i={IconCircleCheck} s={38} st={1.4} /></span><div style={{ marginTop: 14, fontSize: 15.5, color: "var(--cream)" }}>İşlem bekleyen sipariş yok</div></div>
            : <>
              {kuyruk("⏳ TEYİT BEKLEYEN — masaya gidip onaylayın", qTeyit, "var(--c-red)")}
              {kuyruk("✅ HAZIR — masaya teslim edilecek", qHazir, "var(--c-green)")}
              {kuyruk("👨‍🍳 MUTFAKTA", qMutfak, "var(--gsoft)")}
            </>
        )}

        {/* ── MASALAR ── */}
        {!loading && tab === "masalar" && (
          <>
            {/* Masa ekleme — üstte kompakt */}
            {isOwner && (
              <div style={{display:"flex",gap:8,marginBottom:14}}>
                <input type="text" value={newMasa} onChange={e=>setNewMasa(e.target.value)}
                  placeholder="Masa ekle: 5 veya 1-50"
                  onKeyDown={e=>{ if(e.key==="Enter") e.currentTarget.nextSibling.click(); }}
                  style={{flex:1,background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:10,padding:"9px 13px",color:"var(--cream)",fontSize:14,outline:"none"}}
                />
                <button onClick={async()=>{
                  if(!newMasa.trim()) return;
                  const val = newMasa.trim();
                  let nums = [];
                  if(val.includes("-")){
                    const [a,b] = val.split("-").map(s=>parseInt(s.trim()));
                    if(a>0&&b>=a&&b-a<500) for(let i=a;i<=b;i++) nums.push(i);
                  } else { const n=parseInt(val); if(n>0) nums.push(n); }
                  const mevcutlar = new Set(tables.map(t=>parseInt(t.masa_no)));
                  const eklenecek = nums.filter(n=>!mevcutlar.has(n));
                  for(const n of eklenecek) await post("panel.php",{action:"table_add",masa_no:n});
                  setNewMasa(""); fetchAll();
                }} style={{padding:"9px 16px",background:"linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)",border:"none",borderRadius:10,color:"#0b0704",cursor:"pointer",fontFamily:"var(--fh)",fontSize:14,fontWeight:600,whiteSpace:"nowrap"}}>+ Ekle</button>
              </div>
            )}

            {/* Masa grid — aktif + boş masalar */}
            {tables.length === 0 && active.length === 0 && (
              <div style={{textAlign:"center",color:"var(--muted)",marginTop:60}}>
                <div style={{fontSize:36}}>🪑</div>
                <div style={{marginTop:12,fontSize:15,fontStyle:"italic"}}>Henüz masa eklenmedi</div>
              </div>
            )}

            <div className="sg-masa-grid" style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:16}}>
              {tables.sort((a,b)=>a.masa_no-b.masa_no).map(t=>{
                const ses   = active.find(s=>parseInt(s.masa_no)===parseInt(t.masa_no));
                const sOrds = ses ? orders.filter(o=>String(o.session_id)===String(ses.id)) : [];
                const total = ses ? (ses.toplam ?? sumOrders(sOrds)) : 0;
                const hasNew= sOrds.some(o=>o.status==="yeni");
                const hasRdy= sOrds.some(o=>o.status==="hazır");
                const canli = canliOrders(sOrds);
                const benimMasa = isWaiter && t.garson_id && t.garson_id === me.id;
                const dolu  = !!ses;
                const url   = `${import.meta.env.VITE_APP_URL||window.location.origin}?qr=${t.qr_token}`;
                return (
                  <div key={t.id}
                    onClick={()=>setMasaPopup({tableId:t.id, url})}
                    style={{
                      background: dolu ? "var(--surf2)" : "var(--surf)",
                      border:`1px solid ${hasNew?"rgba(192,64,64,.6)":hasRdy?"rgba(58,138,92,.9)":dolu?"rgba(58,138,92,.4)":benimMasa?"rgba(201,145,58,.45)":"var(--bord)"}`,
                      borderRadius:12, padding:"10px 8px", textAlign:"center", cursor:"pointer",
                      animation: hasNew?"sgHalka 1.8s ease-out infinite":"none",
                      transition:"transform .15s, box-shadow .15s",
                      position:"relative",
                    }}
                    onMouseEnter={e=>{e.currentTarget.style.transform="scale(1.03)";e.currentTarget.style.boxShadow="0 4px 16px rgba(0,0,0,.3)";}}
                    onMouseLeave={e=>{e.currentTarget.style.transform="scale(1)";e.currentTarget.style.boxShadow="none";}}
                  >
                    <div style={{fontFamily:"var(--fh)",fontSize:17,color:"var(--cream)",marginBottom:3}}>{t.masa_no}</div>
                    {dolu ? (
                      <>
                        <div style={{fontSize:12,color:"var(--c-green)",marginBottom:3}}>● Dolu</div>
                        {isOwner && total>0 && <div style={{fontFamily:"var(--fh)",fontSize:13,color:"var(--gsoft)"}}>{total}₺</div>}
                        {canli.length>0 && <div style={{fontSize:12,color:"var(--muted)",marginTop:2}}>{canli.length} sipariş</div>}
                        {hasNew && <div style={{fontSize:12,color:"var(--c-red)",marginTop:2}}>⏳ teyit bekliyor</div>}
                        {!hasNew && hasRdy && <div style={{fontSize:12,color:"var(--c-green)",marginTop:2}}>✅ hazır</div>}
                        {!!ses.hesap_istendi && <div style={{fontSize:12,color:"var(--gsoft)",marginTop:2}}>💳 hesap istedi</div>}
                      </>
                    ) : (
                      <div style={{fontSize:12,color:"var(--muted)"}}>Boş</div>
                    )}
                    {/* Masanın garsonu */}
                    {isOwner && t.garson_ad && <div style={{fontSize:12,color:"var(--muted)",marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>🛎 {t.garson_ad.split(" ")[0]}</div>}
                    {benimMasa && <div style={{fontSize:12,color:"var(--gsoft)",marginTop:3}}>★ benim</div>}
                    {/* Küçük sil butonu — sağ üst köşe */}
                    {isOwner && (
                      <button
                        onClick={async e=>{e.stopPropagation(); if(await sor({ baslik: `Masa ${t.masa_no} silinsin mi?`, metin: "Masanın QR kodu da geçersiz olur.", evet: "Masayı sil", tehlike: true })) post("panel.php",{action:"table_del",id:t.id}).then(fetchAll);}}
                        title="Masayı Sil"
                        style={{position:"absolute",top:4,right:4,width:16,height:16,borderRadius:4,background:"rgba(192,64,64,.2)",border:"none",color:"rgba(224,96,96,.6)",cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1}}
                      >✕</button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Eşleşmeyen siparişler */}
            {(() => {
              const shown = new Set(tables.flatMap(t=>{
                const ses = active.find(s=>parseInt(s.masa_no)===parseInt(t.masa_no));
                return ses ? orders.filter(o=>String(o.session_id)===String(ses.id)).map(o=>o.id) : [];
              }));
              // Masası kapanmış ama henüz teslim edilmemiş siparişler (ör. önce ödeyip sonra bekleyen)
              const orphans = orders.filter(o=>!shown.has(o.id)&&!["teslim","iptal"].includes(o.status)&&benim(o));
              if(!orphans.length) return null;
              return <>
                <div style={{fontFamily:"var(--fh)",fontSize:12.5,color:"var(--muted)",marginBottom:8,letterSpacing:1}}>DİĞER SİPARİŞLER</div>
                {orphans.map(o=>(
                  <div key={o.id} style={{...card({border:`1px solid rgba(${osOf(o.status).rgb},.45)`})}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                      <span style={{fontFamily:"var(--fh)",fontSize:14,color:"var(--cream)"}}>Masa {o.masa_no}</span>
                      <OrderBadge status={o.status} />
                    </div>
                    {(o.urunler||[]).map((u,i)=><div key={i} style={{fontSize:13,color:"var(--cream)"}}>{u.adet}× {u.ad}</div>)}
                    <div style={{display:"flex",justifyContent:"flex-end",gap:6,marginTop:7}}>
                      {orderBtns(o)}
                    </div>
                  </div>
                ))}
              </>;
            })()}
          </>
        )}

        {/* ── BİLDİRİMLER ── */}
        {!loading && tab === "bildirim" && (() => {
          // Sadece okunmamış bildirimleri göster
          const unread = notifs.filter(n => !n.acked);
          return (
            <>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                <div style={{ fontSize:14, color:"var(--muted)" }}>
                  {unread.length > 0 ? `${unread.length} yeni bildirim` : "Tüm bildirimler okundu"}
                </div>
                {unread.length > 0 && (
                  <button onClick={async()=>{
                    await Promise.all(unread.map(n=>post("panel.php",{action:"ack",id:n.id})));
                    fetchAll();
                  }} style={{fontSize:13,color:"var(--muted)",background:"none",border:"1px solid var(--bord)",borderRadius:8,padding:"5px 12px",cursor:"pointer"}}>
                    ✓ Tümünü Temizle
                  </button>
                )}
              </div>

              {unread.length === 0 && (
                <div style={{ textAlign:"center", color:"var(--muted)", marginTop:60 }}>
                  <div style={{ fontSize:36 }}>🔕</div>
                  <div style={{ marginTop:12, fontSize:15, fontStyle:"italic" }}>Yeni bildirim yok</div>
                </div>
              )}

              <div className="sg-masa-grid">
              {unread.sort((a,b)=>b.created_at?.localeCompare(a.created_at)).map(n => {
                const isBekliyor = n.type === "bekliyor";
                const isGarson   = n.type === "garson";
                const isHesap    = n.type === "hesap";
                // bekliyor bildirimini sadece masa hâlâ "bekliyor" durumundaysa göster
                const ses = sessions.find(s => String(s.id) === String(n.session_id));
                if (isBekliyor && ses && ses.durum !== "bekliyor") return null; // aktif/kapandı → gösterme

                return (
                  <div key={n.id} style={{ padding:"13px 15px", marginBottom:10, borderRadius:14, animation:"bounce .3s ease-out",
                    background: isHesap ? "rgba(201,145,58,.12)" : "rgba(58,106,154,.12)",
                    border: `1px solid ${isHesap ? "rgba(201,145,58,.45)" : "rgba(58,106,154,.45)"}`,
                  }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontFamily:"var(--fh)", fontSize:16, color: isHesap ? "var(--gsoft)" : "var(--c-blue)", marginBottom:4 }}>
                          {isBekliyor && `🪑 Masa ${n.masa_no} — Müşteri bekleniyor`}
                          {isGarson   && `🔔 Masa ${n.masa_no} — Garson çağırıyor`}
                          {isHesap    && `💳 Masa ${n.masa_no} — Hesap istiyor`}
                        </div>
                        {isHesap && (
                          <div style={{ fontSize:14, color:"var(--cream)", marginBottom:4 }}>
                            {ODEME_AD[n.payment] || n.payment || ""}
                            {n.total > 0 && <strong style={{color:"var(--gsoft)",marginLeft:8}}>{n.total}₺</strong>}
                          </div>
                        )}
                        {isBekliyor && ses && (
                          <div style={{display:"flex",gap:7,marginTop:6}}>
                            <button onClick={()=>{ post("session.php",{action:"update",id:ses.id,durum:"aktif",venue_id:vid}); ack(n.id); fetchAll(); }}
                              style={{padding:"5px 13px",background:"rgba(58,138,92,.2)",border:"1px solid rgba(58,138,92,.4)",borderRadius:8,color:"var(--c-green)",cursor:"pointer",fontSize:13,fontFamily:"var(--fh)"}}>
                              ✓ Onayla
                            </button>
                            <button onClick={()=>{ post("session.php",{action:"close",id:ses.id,venue_id:vid}); ack(n.id); fetchAll(); }}
                              style={{padding:"5px 13px",background:"rgba(192,64,64,.15)",border:"1px solid rgba(192,64,64,.3)",borderRadius:8,color:"var(--c-red)",cursor:"pointer",fontSize:13}}>
                              ✕ Reddet
                            </button>
                          </div>
                        )}
                        <div style={{ fontSize:12.5, color:"var(--muted)", marginTop:4 }}>🕐 {n.created_at?.slice(11,16)}</div>
                      </div>
                      <button onClick={()=>ack(n.id)} style={{background:"none",border:"1px solid var(--bord)",borderRadius:8,color:"var(--muted)",cursor:"pointer",padding:"4px 10px",fontSize:12.5,flexShrink:0,whiteSpace:"nowrap"}}>✓</button>
                    </div>
                  </div>
                );
              })}
              </div>
            </>
          );
        })()}

        {/* ── YÖNETİM (sadece işletmeci) ── */}
        {!loading && tab === "yonetim" && isOwner && (
          <>
            {/* v5.5 — Yönetim açılışı: kart ızgarası; bölümdeyken "Yönetim"e dönüş düğmesi */}
            {yTab === "ana" ? (
              <div style={{ display: "grid", gridTemplateColumns: desktopActive ? "minmax(0,1fr) 300px" : "minmax(0,1fr)", gap: 18, alignItems: "start" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: desktopActive ? 14 : 10 }}>
                  {YONETIM_KARTLARI.map(k => (
                    <button key={k.id} className={"sg-kart" + (ySecili === k.id ? " secili" : "")}
                      onMouseEnter={() => setYSecili(k.id)} onFocus={() => setYSecili(k.id)} onClick={() => setYTab(k.id)}>
                      <span className="sg-kart-sahne"><Ik i={k.ik} s={desktopActive ? 48 : 38} st={1.3} /></span>
                      <span className="sg-kart-alt"><span className="sg-ik-kutu"><Ik i={k.ik} s={16} /></span>{k.ad}<span className="sg-ok"><Ik i={IconChevronRight} s={18} /></span></span>
                    </button>
                  ))}
                </div>
                {desktopActive && (() => {
                  const k = YONETIM_KARTLARI.find(x => x.id === ySecili) || YONETIM_KARTLARI[0];
                  const lisansYazi = !lisans ? "—" : lisans.bitis ? `${lisans.bitis.split("-").reverse().join(".")} tarihine kadar${lisans.kalan_gun !== null ? ` (${lisans.kalan_gun} gün)` : ""}` : "Süresiz";
                  return (
                    <div style={{ position: "sticky", top: 120 }}>
                      <div className="sg-onizleme"><Ik i={k.ik} s={88} st={1.1} /></div>
                      <div className="sg-aciklama"><div style={{ fontSize: 16, fontWeight: 700, color: "var(--cream)", marginBottom: 6 }}>{k.ad}</div>{k.aciklama}</div>
                      <div className="sg-aciklama" style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--cream)", marginBottom: 6 }}>Şu an</div>
                        Lisans: {lisansYazi}<br />Masa: {tables.length} · Açık masa: {active.length}<br />Teyit bekleyen sipariş: {qTeyit.length}
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
                <button className="sg-geri" onClick={() => setYTab("ana")}><Ik i={IconChevronLeft} s={18} />Yönetim</button>
                <span style={{ fontFamily: "var(--fh)", fontSize: 22, color: "var(--cream)" }}>{(YONETIM_KARTLARI.find(x => x.id === yTab) || {}).ad}</span>
              </div>
            )}

            {/* ── ÖZET ── */}
            {yTab === "ozet" && <>
              <div className="sg-grid-4" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:18 }}>
                {[{label:"Toplam Ciro",value:`${ciro}₺`,color:"var(--gsoft)"},{label:"Sipariş",value:todayOrds.length,color:"var(--c-blue)"},{label:"Aktif Masa",value:active.length,color:"var(--c-green)"},{label:"Süren Sipariş",value:orders.filter(o=>!["teslim","iptal"].includes(o.status)).length,color:"var(--c-red)"}].map((s,i)=>(
                  <div key={i} style={{padding:"14px 16px",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:12}}>
                    <div style={{fontSize:12.5,color:"var(--muted)",marginBottom:4}}>{s.label}</div>
                    <div style={{fontFamily:"var(--fh)",fontSize:desktopActive?26:22,color:s.color}}>{s.value}</div>
                  </div>
                ))}
              </div>
              {/* Bugünkü tahsilat (kasa onaylı ödemeler) */}
              <div style={{padding:"12px 14px",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:12,marginBottom:14,display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",fontSize:15,color:"var(--cream)"}}>
                <span style={{...ETIKET,alignSelf:"center"}}><Ik i={IconCashRegister} s={18} />BUGÜN TAHSİL EDİLEN</span>
                <span style={{display:"inline-flex",alignItems:"center",gap:6}}><Ik i={IconCash} s={19} style={{color:"var(--muted)"}} />Nakit <strong style={{color:"var(--gsoft)"}}>{tahsilat.nakit||0}₺</strong></span>
                <span style={{display:"inline-flex",alignItems:"center",gap:6}}><Ik i={IconCreditCard} s={19} style={{color:"var(--muted)"}} />Kart <strong style={{color:"var(--gsoft)"}}>{tahsilat.kart||0}₺</strong></span>
                <span>Toplam <strong style={{color:"var(--gsoft)"}}>{(tahsilat.nakit||0)+(tahsilat.kart||0)}₺</strong></span>
              </div>
              {/* Masaüstünde: En çok satan + Mekan bilgi 2 sütun | Mobilde: alt alta */}
              <div className="sg-yonetim-2col">
                <div>
                  {topItems.length > 0 && (
                    <div style={{padding:"12px 14px",background:"var(--surf2)",border:"1px solid var(--bord)",borderRadius:12,marginBottom:14}}>
                      <div style={{...ETIKET,marginBottom:10}}><Ik i={IconTrophy} s={18} />EN ÇOK SATAN</div>
                      {topItems.map(([ad,adet],i)=>(
                        <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:15,color:"var(--cream)",padding:"6px 0",borderBottom:i<topItems.length-1?"1px solid var(--bord)":"none"}}>
                          <span style={{display:"inline-flex",alignItems:"center",gap:9}}><span style={{width:24,height:24,borderRadius:"50%",background:i===0?"var(--gold)":"var(--gdim)",color:i===0?"#fff":"var(--gsoft)",fontSize:13,fontWeight:700,display:"inline-flex",alignItems:"center",justifyContent:"center"}}>{i+1}</span>{ad}</span>
                          <span style={{color:"var(--gsoft)"}}>{adet} adet</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  {/* Mekan bilgisi */}
                  <MekanBilgiEditor venueId={vid} />
                </div>
              </div>
            </>}
            {/* ── PERSONEL & MASA ATAMA ── */}
            {yTab === "personel" && (
              <StaffManager tables={tables} onChange={fetchAll} />
            )}
            {/* ── MENÜ ── */}
            {yTab === "menu" && (
              <MenuManager venueId={vid} parentMenu={menu} parentFetch={fetchAll} />
            )}

            {yTab === "qr" && (
              <QRManager tables={tables} venueAd={staff.venue_ad} />
            )}

            {yTab === "marka" && (
              <TemaEditor venueId={vid} />
            )}

            {/* ── HESAP VE ŞİFRE ── */}
            {yTab === "hesap" && (
              <div className="sg-yonetim-2col">
                <div style={{...card({ padding: "16px 18px" })}}>
                  <div style={{fontFamily:"var(--fh)",fontSize:19,color:"var(--cream)",marginBottom:12,display:"flex",alignItems:"center",gap:8}}><Ik i={IconLock} s={21} style={{color:"var(--gsoft)"}} />Şifre Değiştir</div>
                  <ChangePassInline />
                </div>
                <div style={{...card({ padding: "16px 18px" })}}>
                  <div style={{fontFamily:"var(--fh)",fontSize:19,color:"var(--cream)",marginBottom:10,display:"flex",alignItems:"center",gap:8}}><Ik i={IconKey} s={21} style={{color:"var(--gsoft)"}} />Lisans</div>
                  <div style={{fontSize:15,color:"var(--muted)",lineHeight:1.6}}>
                    {!lisans ? "Bilgi alınamadı." : lisans.bitis ? <>Lisansınız <strong style={{color:"var(--cream)"}}>{lisans.bitis.split("-").reverse().join(".")}</strong> tarihine kadar geçerli{lisans.kalan_gun !== null ? ` (${lisans.kalan_gun} gün kaldı)` : ""}. Yenilemek için hizmet sağlayıcınızla görüşün.</> : <>Lisansınız <strong style={{color:"var(--cream)"}}>süresiz</strong>.</>}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      </div>


      {/* ── MASA DETAY POPUP (canlı veri) ── */}
      {masaPopup && (() => {
        const mt = tables.find(t => t.id === masaPopup.tableId);
        if (!mt) return null;
        const mSes   = active.find(x => parseInt(x.masa_no) === parseInt(mt.masa_no));
        const mOrds  = mSes ? orders.filter(o => String(o.session_id) === String(mSes.id)).sort(eskiden) : [];
        const mTotal = mSes ? (mSes.toplam ?? sumOrders(mOrds)) : 0;
        const mTeyitsiz = mOrds.some(o => o.status === "yeni");
        const payBtn = (tip, label) => (
          <button onClick={async () => { if (await sPay(mSes, tip, mTotal)) setMasaPopup(null); }} style={{flex:1,padding:"11px",background:"rgba(201,145,58,.15)",border:"1px solid rgba(201,145,58,.4)",borderRadius:11,color:"var(--gsoft)",cursor:"pointer",fontFamily:"var(--fh)",fontSize:14}}>{label}</button>
        );
        return (
        <AltPanel kapat={() => setMasaPopup(null)} baslik={`Masa ${mt.masa_no}`}>
          <div style={{width:"100%",maxWidth:525,background:"var(--surf)",borderRadius:"22px 22px 0 0",padding:"20px 18px 36px",maxHeight:"85vh",display:"flex",flexDirection:"column"}}>
            {/* Başlık */}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexShrink:0}}>
              <div>
                <div style={{fontFamily:"var(--fh)",fontSize:19,color:"var(--cream)"}}>Masa {mt.masa_no}</div>
                <div style={{fontSize:13,color:"var(--muted)",marginTop:2}}>
                  {mSes ? `● Dolu · ⏱ ${mSes.sure_sn != null ? fmtSure(mSes.sure_sn) : elapsed(mSes.created_at)}` : "○ Boş"}
                  {mTotal > 0 && ` · ${mTotal}₺`}
                  {mt.garson_ad && ` · 🛎 ${mt.garson_ad}`}
                </div>
                {mSes && !!mSes.hesap_istendi && <div style={{fontSize:13,color:"var(--gsoft)",marginTop:3}}>💳 Hesap istedi{mSes.odeme_tip ? ` · ${ODEME_AD[mSes.odeme_tip] || mSes.odeme_tip}` : ""}</div>}
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                {/* QR butonu */}
                <button onClick={()=>{setQrModal({masa_no:mt.masa_no,url:masaPopup.url});setMasaPopup(null);}} style={{padding:"7px 14px",background:"rgba(201,145,58,.15)",border:"1px solid rgba(201,145,58,.4)",borderRadius:9,color:"var(--gsoft)",cursor:"pointer",fontSize:14}}>🔲 QR</button>
                <button onClick={()=>setMasaPopup(null)} style={{background:"none",border:"none",color:"var(--muted)",cursor:"pointer",fontSize:22}}>✕</button>
              </div>
            </div>

            {/* Siparişler */}
            <div style={{flex:1,overflowY:"auto"}}>
              {!mSes ? (
                <div style={{textAlign:"center",color:"var(--muted)",marginTop:30,fontStyle:"italic"}}>Bu masa boş</div>
              ) : mOrds.length === 0 ? (
                <div style={{textAlign:"center",color:"var(--muted)",marginTop:30,fontStyle:"italic"}}>Henüz sipariş yok</div>
              ) : mOrds.map(o=>(
                <div key={o.id} style={{padding:"9px 11px",background:"var(--surf2)",borderRadius:10,marginBottom:8,border:`1px solid rgba(${osOf(o.status).rgb},.4)`,opacity:o.status==="iptal"?.55:1}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                    <span style={{fontSize:12.5,color:"var(--muted)"}}>🕐 {o.created_at?.slice(11,16)}</span>
                    <OrderBadge status={o.status} />
                  </div>
                  {(o.urunler||[]).map((u,i)=>(
                    <div key={i} style={{display:"flex",justifyContent:"space-between",fontSize:14,color:"var(--cream)",padding:"2px 0",textDecoration:o.status==="iptal"?"line-through":"none"}}>
                      <span><strong style={{color:"var(--gsoft)"}}>{u.adet}×</strong> {u.ad}{o.notlar?.includes("[Garson]")?" 👨‍🍳":""}</span>
                      <span style={{color:"var(--muted)"}}>{u.adet*u.fiyat}₺</span>
                    </div>
                  ))}
                  {o.notlar && o.notlar.replace("[Garson]","").trim() && <div style={{fontSize:13,color:"var(--c-blue)",marginTop:4,fontStyle:"italic"}}>📝 {o.notlar.replace("[Garson]","").trim()}</div>}
                  <div style={{display:"flex",justifyContent:"flex-end",gap:6,marginTop:7,flexWrap:"wrap"}}>
                    {orderBtns(o)}
                  </div>
                </div>
              ))}
            </div>

            {/* Alt aksiyonlar */}
            {mSes && (
              <div style={{marginTop:14,flexShrink:0}}>
                <div style={{display:"flex",gap:8,marginBottom:8}}>
                  <button onClick={()=>{setGarsonOrder(mSes);setGarsonCart([]);setMasaPopup(null);}} style={{flex:1,padding:"11px",background:"rgba(58,138,92,.15)",border:"1px solid rgba(58,138,92,.4)",borderRadius:11,color:"var(--c-green)",cursor:"pointer",fontFamily:"var(--fh)",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}><Ik i={IconPlus} s={18} />Sipariş Ekle</button>
                  {mTotal === 0 && (
                    <button onClick={async ()=>{ if(mOrds.length===0 || await sor({ baslik: `Masa ${mt.masa_no} kapatılsın mı?`, metin: mTeyitsiz ? "Teyit bekleyen siparişler iptal edilir." : "Masanın oturumu kapanır.", evet: "Masayı kapat", tehlike: !!mTeyitsiz })) { sClose(mSes.id); setMasaPopup(null); } }} style={{flex:1,padding:"11px",background:"rgba(192,64,64,.12)",border:"1px solid rgba(192,64,64,.35)",borderRadius:11,color:"var(--c-red)",cursor:"pointer",fontFamily:"var(--fh)",fontSize:14}}>✕ Masayı Kapat</button>
                  )}
                </div>
                {/* Ödeme onayı: kasa yetkilisi verir. Kasa hesabı yoksa garson, her durumda işletmeci. */}
                {mTotal > 0 && canCashier && (
                  <div style={{display:"flex",gap:8,marginBottom:8}}>
                    {payBtn("nakit", `💵 Nakit alındı (${mTotal}₺)`)}
                    {payBtn("kart",  `💳 Kart alındı (${mTotal}₺)`)}
                  </div>
                )}
                {mTotal > 0 && !canCashier && (
                  <div style={{fontSize:13.5,color:"var(--muted)",textAlign:"center",marginBottom:8,fontStyle:"italic"}}>Ödemeyi kasa onaylar; onaylanınca masa kapanır.</div>
                )}
                {isOwner && mOrds.length > 0 && (
                  <button onClick={async ()=>{
                    const hedef = await iste({ baslik: `Masa ${mt.masa_no} — masa birleştir`, metin: "Siparişler hangi masaya taşınsın?", yer: "Masa numarası", sayi: true, evet: "Devam", dogrula: v => /^\d+$/.test(v) ? "" : "Bir masa numarası girin." });
                    if (!hedef) return;
                    const hedefMasa = parseInt(hedef);
                    const hedefSes = sessions.find(x=>x.durum==="aktif"&&parseInt(x.masa_no)===hedefMasa);
                    if (!hedefSes || hedefSes.id === mSes.id) { toast(`Masa ${hedefMasa} aktif değil veya bulunamadı.`); return; }
                    if (!(await sor({ baslik: `Masa ${mt.masa_no} → Masa ${hedefMasa}`, metin: `Masa ${mt.masa_no} siparişleri Masa ${hedefMasa} hesabına taşınır ve Masa ${mt.masa_no} kapanır.`, evet: "Birleştir" }))) return;
                    // Siparişleri hedef session'a taşı, sonra boşalan masayı kapat
                    Promise.all(
                      mOrds.map(o =>
                        post("order.php", { action: "move", id: o.id, to_session: hedefSes.id, to_masa: hedefSes.masa_no })
                      )
                    ).then(() => {
                      sClose(mSes.id);
                      setMasaPopup(null);
                      fetchAll();
                    });
                  }} style={{width:"100%",padding:"9px",background:"rgba(58,106,154,.12)",border:"1px solid rgba(58,106,154,.35)",borderRadius:11,color:"var(--c-blue)",cursor:"pointer",fontFamily:"var(--fh)",fontSize:14}}>
                    🔀 Masa Birleştir / Taşı
                  </button>
                )}
              </div>
            )}
          </div>
        </AltPanel>
        );
      })()}

      {/* Garson sipariş popup */}
      {garsonOrder && (
        <AltPanel kapat={() => { setGarsonOrder(null); setGarsonCart([]); }} baslik={`Masa ${garsonOrder.masa_no} — sipariş ekle`}>
          <div style={{ width: "100%", maxWidth: 525, background: "var(--surf)", borderRadius: "22px 22px 0 0", padding: "18px 16px 34px", maxHeight: "85vh", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexShrink: 0 }}>
              <div>
                <div style={{ fontFamily: "var(--fh)", fontSize: 19, color: "var(--cream)", display: "flex", alignItems: "center", gap: 8 }}><Ik i={IconPlus} s={21} style={{ color: "var(--gsoft)" }} />Sipariş Ekle</div>
                <div style={{ fontSize: 14, color: "var(--muted)" }}>Masa {garsonOrder.masa_no}</div>
              </div>
              <button onClick={() => { setGarsonOrder(null); setGarsonCart([]); }} style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 22 }}>✕</button>
            </div>
            {garsonCart.length > 0 && (
              <div style={{ padding: "9px 13px", background: "rgba(58,138,92,.12)", border: "1px solid rgba(58,138,92,.35)", borderRadius: 10, marginBottom: 10, flexShrink: 0, display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 14, color: "var(--cream)" }}>{garsonCart.map(c => `${c.qty}× ${c.name}`).join(", ")}</span>
                <span style={{ fontFamily: "var(--fh)", color: "var(--gsoft)" }}>{garsonCart.reduce((s, c) => s + c.price * c.qty, 0)}₺</span>
              </div>
            )}
            <div style={{ flex: 1, overflowY: "auto", marginBottom: 10 }}>
              {Object.entries(menu).filter(([, items]) => items.length > 0).map(([cat, items]) => (
                <div key={cat} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 5, letterSpacing: .8 }}>{cat}</div>
                  {items.map(item => {
                    const qty = garsonCart.find(c => c.id === item.id)?.qty || 0;
                    return (
                      <div key={item.id} style={{ display: "flex", alignItems: "center", padding: "8px 10px", borderBottom: "1px solid var(--bord)", background: qty > 0 ? "rgba(58,138,92,.05)" : "transparent" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 15, color: "var(--cream)" }}>{item.name}</div>
                          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{item.price}₺</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          {qty > 0 && <>
                            <button onClick={() => { const ex = garsonCart.find(c => c.id === item.id); setGarsonCart(p => (!ex || ex.qty <= 1) ? p.filter(c => c.id !== item.id) : p.map(c => c.id === item.id ? { ...c, qty: c.qty - 1 } : c)); }} style={{ width: 26, height: 26, borderRadius: "50%", background: "var(--surf2)", border: "1px solid var(--bord)", color: "var(--muted)", cursor: "pointer", fontSize: 17, display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
                            <span style={{ fontSize: 15, color: "var(--cream)", minWidth: 16, textAlign: "center" }}>{qty}</span>
                          </>}
                          <button onClick={() => { const ex = garsonCart.find(c => c.id === item.id); setGarsonCart(p => ex ? p.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c) : [...p, { ...item, qty: 1 }]); }} style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", color: "#0b0704", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>+</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <input value={garsonNote} onChange={e => setGarsonNote(e.target.value)} maxLength={200} placeholder="📝 Mutfağa not (isteğe bağlı)"
              style={{ width: "100%", background: "var(--surf2)", border: "1px solid var(--bord)", borderRadius: 10, padding: "9px 12px", color: "var(--cream)", fontSize: 15, outline: "none", marginBottom: 10, flexShrink: 0 }} />
            <button onClick={garsonSubmit} disabled={!garsonCart.length || garsonLoading} style={{ width: "100%", padding: "13px", background: garsonCart.length ? "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)" : "var(--surf2)", border: "none", borderRadius: 13, color: garsonCart.length ? "#0b0704" : "var(--muted)", cursor: garsonCart.length ? "pointer" : "not-allowed", fontFamily: "var(--fh)", fontSize: 16, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              {garsonLoading ? <Spin /> : `🛎 Gönder${garsonCart.length ? " (" + garsonCart.reduce((s, c) => s + c.price * c.qty, 0) + "₺)" : ""}`}
            </button>
          </div>
        </AltPanel>
      )}

      {/* QR Modal */}
      {qrModal && (
        <OrtaPencere kapat={() => setQrModal(null)} baslik={`Masa ${qrModal.masa_no} QR kodu`} genislik={340}>
          <div style={{ background: "var(--surf)", borderRadius: 22, padding: "28px 24px", textAlign: "center", maxWidth: 340 }}>
            <div style={{ fontFamily: "var(--fh)", fontSize: 20, color: "var(--cream)", marginBottom: 4 }}>Masa {qrModal.masa_no}</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 18, wordBreak: "break-all" }}>{qrModal.url}</div>
            <img src={qrUrl(qrModal.url)} alt="QR" style={{ width: 240, height: 240, borderRadius: 12, border: "3px solid var(--gold)" }} />
            <div style={{ fontSize: 13, color: "var(--muted)", margin: "12px 0" }}>Sağ tıkla → Farklı kaydet → Yazıcıdan yazdır</div>
            <button onClick={() => setQrModal(null)} style={{ width: "100%", padding: "12px", background: "linear-gradient(135deg,var(--gold) 0%,#8b5e2a 100%)", border: "none", borderRadius: 12, color: "#0b0704", cursor: "pointer", fontFamily: "var(--fh)", fontSize: 16, fontWeight: 600 }}>Kapat</button>
          </div>
        </OrtaPencere>
      )}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════
   ROOT
══════════════════════════════════════════════════════════ */
export default function App() {
  const params = new URLSearchParams(window.location.search);
  
  // QR token: URL'den al veya localStorage'dan geri yükle
  // (localStorage'a yalnızca sunucu QR'ı doğruladıktan sonra yazılır — aşağıda "QR yükle")
  const urlQr = params.get("qr");
  const qrToken   = urlQr || localStorage.getItem("sg_qr_token") || null;
  const isCustomer = !!qrToken && !localStorage.getItem("sg_token"); // personel girişi varsa müşteri değil

  // Staff auth state
  const [staff, setStaff] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sg_staff")); } catch { return null; }
  });

  // Staff girişi olduğunda mekan temasını yükle
  useEffect(() => {
    if (!staff?.venue_id) return;
    fetch(`${API}/panel.php?type=menu&venue_id=${staff.venue_id}`)
      .then(r => r.json())
      .then(m => applyTheme(m))
      .catch(() => {});
  }, [staff?.venue_id]);

  // Customer state
  const [qrInfo, setQrInfo]               = useState(null);
  const [session, setSession]             = useState(null);
  const [sessionStatus, setSessionStatus] = useState(null);
  const [qrLoading, setQrLoading]         = useState(isCustomer);
  const [qrError, setQrError]             = useState("");
  const [sessionClosed, setSessionClosed]   = useState(false);
  const [gorselGiris_, setGorselGiris_]         = useState("");
  const [gorselTesekkur_, setGorselTesekkur_]   = useState("");

  // QR yükle
  useEffect(() => {
    if (!isCustomer) return;
    get(`session.php?qr=${qrToken}`).then(r => {
      if (r.error) {
        if (r.code === "KAPALI") { setQrError("Bu işletme şu anda hizmet vermiyor."); setQrLoading(false); return; }
        // Geçersiz QR: saklı kodu sil, yoksa bu cihaz her açılışta bu ekranda kalır.
        // Kod adres çubuğundan değil önceki bir ziyaretten geldiyse personel girişine dön.
        // (Silme başarısızsa yeniden yükleme yapılmaz; sonsuz döngü olmasın.)
        let kalan = null;
        try { localStorage.removeItem("sg_qr_token"); kalan = localStorage.getItem("sg_qr_token"); } catch { kalan = "?"; }
        if (!urlQr && !kalan) { window.location.replace(window.location.pathname); return; }
        setQrError("Geçersiz veya süresi dolmuş QR kodu."); setQrLoading(false); return;
      }

      // Geçerli QR → PWA için sakla (ana ekrandan açılınca aynı masaya dönsün)
      try { localStorage.setItem("sg_qr_token", qrToken); } catch {}

      // ── Mekan temasını uygula (renkler + logo) ──
      applyTheme(r);

      const info = {
        venue_id: r.venue_id,
        venue_ad: r.venue_ad,
        masa_no:  r.masa_no,
        table_id: r.table_id,
        logo_url: r.logo_url || "",
      };
      setQrInfo(info);
      // Mekan görsellerini şimdiden çek (session_id henüz yok, venue_id ile)
      fetch(`${API}/panel.php?type=menu&venue_id=${r.venue_id}`)
        .then(res=>res.json())
        .then(m=>{
          if(m.gorsel_giris)    setGorselGiris_(m.gorsel_giris);
          if(m.gorsel_tesekkur) setGorselTesekkur_(m.gorsel_tesekkur);
          // Menüden gelen tema da uygula (yenilenmiş olabilir)
          applyTheme(m);
        })
        .catch(()=>{});

      // Backend'den gelen aktif oturum varsa onu kullan (QR tekrar okutma koruması)
      if (r.session && r.session.id) {
        setSession(r.session);
        setSessionStatus(r.session.durum);
        localStorage.setItem(`sg_ses_${r.table_id}`, r.session.id);
        setQrLoading(false);
        return;
      }

      // Yoksa localStorage'a bak
      const savedId = localStorage.getItem(`sg_ses_${r.table_id}`);
      if (savedId) {
        get(`session.php?id=${savedId}`).then(r2 => {
          if (r2.session && r2.session.durum !== "askida") {
            setSession(r2.session); setSessionStatus(r2.session.durum);
          } else {
            localStorage.removeItem(`sg_ses_${r.table_id}`);
          }
          setQrLoading(false);
        });
      } else setQrLoading(false);
    }).catch(() => { setQrError("Bağlantı hatası."); setQrLoading(false); });
  }, []);

  // Oturum yoksa oluştur — ama kapatılmışsa açma
  useEffect(() => {
    if (!qrInfo || session || qrLoading || sessionClosed) return;
    post("session.php", { action: "create", table_id: qrInfo.table_id, venue_id: qrInfo.venue_id, masa_no: qrInfo.masa_no }).then(r => {
      if (r.session) {
        setSession(r.session); setSessionStatus(r.session.durum);
        localStorage.setItem(`sg_ses_${qrInfo.table_id}`, r.session.id);
      } else if (r.code === "DUPLICATE") {
        // Başka biri oturuyor, bildir
        setQrError("Bu masada zaten aktif bir oturum var.");
      }
    });
  }, [qrInfo, session, qrLoading, sessionClosed]);

  // Oturum durumu poll
  useEffect(() => {
    if (!session) return;
    const poll = async () => {
      const r = await get(`session.php?id=${session.id}`);
      if (r.error) {
        // Session silinmiş (hesap ödendi) — temizle ve yeniden açma
        localStorage.removeItem(`sg_ses_${qrInfo?.table_id}`);
        localStorage.removeItem('sg_qr_token');
        setSession(null); setSessionStatus(null);
        setSessionClosed(true); // ← kritik: yeni session açma
        return;
      }
      if (r.session?.durum !== sessionStatus) {
        setSessionStatus(r.session.durum);
        setSession(r.session);
        if (r.session.durum === "aktif") playBeep(660, .3, 2);
        if (r.session.durum === "askida") {
          // Hesap ödendi — QR ve session temizle, yeniden session açma
          localStorage.removeItem("sg_qr_token");
          localStorage.removeItem(`sg_ses_${qrInfo?.table_id}`);
          setSessionClosed(true);
        }
      }
    };
    const i = setInterval(poll, 3000);
    return () => clearInterval(i);
  }, [session?.id, sessionStatus]);

  const logout = () => { localStorage.removeItem("sg_token"); localStorage.removeItem("sg_staff"); setStaff(null); };

  // Personel ekranları açık temayla çizilir (index.css → body[data-ui="panel"]); müşteri ekranı koyu kalır
  useLayoutEffect(() => {
    if (isCustomer) document.body.removeAttribute("data-ui");
    else document.body.setAttribute("data-ui", "panel");
  }, [isCustomer]);

  // ── RENDER ──────────────────────────────────────────────

  // v5: açılış introsu — sekme başına bir kez
  const [intro, setIntro] = useState(() => { try { return !sessionStorage.getItem("sg_intro"); } catch { return true; } });
  const endIntro = useCallback(() => { try { sessionStorage.setItem("sg_intro", "1"); } catch {} setIntro(false); }, []);

  const renderScreen = () => {
  // Müşteri akışı
  if (isCustomer) {
    if (qrLoading) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}><Spin /></div>;
    if (qrError)   return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)", padding: 28, flexDirection: "column", gap: 16 }}><div style={{ fontSize: 40 }}>❌</div><div style={{ fontFamily: "var(--fh)", fontSize: 20, color: "var(--cream)", textAlign: "center" }}>{qrError}</div></div>;
    if (!session || sessionStatus === "bekliyor") return <WaitingScreen venueAd={qrInfo?.venue_ad || ""} masaNo={qrInfo?.masa_no || ""} gorsel={gorselGiris_} />;
    if (sessionStatus === "askida" || sessionClosed) return (
      <ThankYouScreen venueAd={qrInfo?.venue_ad || ""} gorsel={gorselTesekkur_} />
    );
    return <CustomerChat session={session} venueAd={qrInfo?.venue_ad || ""} gorselGiris={gorselGiris_} />;
  }

  // Personel akışı
  if (!staff) return <StaffLogin onLogin={setStaff} />;
  if (staff.gecici) return <ChangePassword staff={staff} onDone={updated => setStaff(updated)} />;
  if (staff.rol === "superadmin") return <AdminPanel staff={staff} onLogout={logout} />;
  if (staff.rol === "mutfak") return <KitchenPanel staff={staff} onLogout={logout} />;
  if (staff.rol === "kasa")   return <CashierPanel staff={staff} onLogout={logout} />;
  return <StaffPanel staff={staff} onLogout={logout} />;
  };

  return (
    <>
      {renderScreen()}
      {/* Açılış introsu yalnızca müşteri ekranında; personel paneli beklemeden açılır */}
      {intro && isCustomer && <Intro title={qrInfo?.venue_ad || "Hoş geldiniz"} sub={qrInfo ? `Masa ${qrInfo.masa_no} · Hoş geldiniz` : ""} logo={qrInfo?.logo_url} gorsel={gorselGiris_} ready={!qrLoading} onDone={endIntro} />}
      {/* Bildirimler (Sonner) — müşteri ekranı da personel paneli de koyu */}
      <KutuKatmani />
      <Toaster position="top-center" richColors closeButton theme="dark" toastOptions={{ duration: 5000, style: { fontFamily: "var(--fb)", fontSize: 15 } }} />
    </>
  );
}
