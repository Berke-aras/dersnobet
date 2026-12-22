// DersNöbet KVKK aydınlatma metni, veri işleme sözleşmesi ve ön bilgilendirme formu.
import { html } from './vendor/preact-htm.js';

const UPDATED = '22.12.2026';

export function Aydinlatma({ cfg = {} }) {
  const seller = cfg.seller || '[Ad Soyad / Satıcı]';
  const email = cfg.email || '[iletişim e-postası]';
  const address = cfg.address || '[açık adres: giriş yaptıktan sonra görünür]';
  return html`<div class="doc">
    <h1>Kişisel Verilerin Korunması Hakkında Aydınlatma Metni</h1>
    <p class="mute small">Son güncelleme: ${UPDATED}</p>
    <p>Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) m.10 uyarınca <b>DersNöbet</b> boş ders, izin ve nöbet görevlendirme hizmeti kapsamında işlenen kişisel veriler hakkında bilgilendirme amacıyla hazırlanmıştır.</p>
    <h2>1. Veri sorumlusu ve veri işleyen</h2>
    <p>Okul bünyesindeki öğretmen program, izin ve nöbet verileri bakımından <b>veri sorumlusu</b>, DersNöbet'i kullanan <b>okuldur</b>. Hizmeti sunan <b>${seller}</b> (“DersNöbet”), bu verileri yalnızca okul idaresinin talimatıyla işleyen <b>veri işleyendir</b>. Hesap yöneticisinin e-posta/şifre ve erişim kayıtları bakımından DersNöbet veri sorumlusudur.</p>
    <h2>2. İşlenen veriler</h2>
    <ul>
      <li><b>Öğretmenler:</b> Ad soyad, branş, sınıf öğretmenliği, ders programı, nöbet yeri ve günü, izin tarih/saat/tür bilgileri.</li>
      <li><b>İdareci / hesap sahibi:</b> Ad soyad, e-posta, şifre özeti (scrypt), oturum ve işlem kayıtları, IP adresi.</li>
    </ul>
    <h2>3. Aktarım ve altyapı</h2>
    <p>Kişisel veriler satılmaz, reklam amacıyla kullanılmaz ve üçüncü kişilerle paylaşılmaz. Arayüz dosyaları GitHub Pages üzerinde barındırılır ve buraya kişisel veri gönderilmez. API trafiği şifreli HTTPS (Cloudflare tünel) üzerinden doğrudan sunucuya iletilir.</p>
    <h2>4. Haklarınız (KVKK m.11)</h2>
    <p>Verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini talep etme haklarınızı <b>${email}</b> adresine iletebilirsiniz.</p>
    <p class="mute small">${seller} · ${address} · ${email}</p>
  </div>`;
}

export function Sozlesme({ cfg = {} }) {
  const seller = cfg.seller || '[Ad Soyad / Satıcı]';
  const email = cfg.email || '[iletişim e-postası]';
  const address = cfg.address || '[açık adres: giriş yaptıktan sonra görünür]';
  return html`<div class="doc">
    <h1>Veri İşleme Sözleşmesi ve Kullanım Koşulları</h1>
    <p class="mute small">Son güncelleme: ${UPDATED}</p>
    <p>Bu sözleşme, DersNöbet hesabı açan okul/kurum (“Veri Sorumlusu”) ile hizmeti sunan <b>${seller}</b> (“Veri İşleyen”) arasında kurulur.</p>
    <h2>1. Kapsam</h2>
    <p>DersNöbet, yalnızca ders programı ayrıştırma, izin takibi, boş ders görevlendirme, nöbet çizelgesi ve rapor/çıktı üretimi amacıyla kullanılır.</p>
    <h2>2. Güvenlik ve yasaklar</h2>
    <ul>
      <li>Şifreler geri döndürülemez biçimde (scrypt) saklanır; veritabanı günlük yedeklenir (14 gün saklanır).</li>
      <li>Her okul yalnızca kendi verilerine erişebilir; kurumlar arası veri izolasyonu uygulanır.</li>
      <li>Deneme/lisans kısıtlamalarını aşmaya çalışmak, lisansı başka okulla paylaşmak, sistemi kopyalamak veya otomatik aşırı istek göndermek yasaktır.</li>
    </ul>
    <h2>3. Saklama ve silme</h2>
    <p>Okul yöneticisi Ayarlar bölümünden JSON yedeğini indirebilir ve verilerin silinmesini talep edebilir; yedek kopyaları en geç 14 gün içinde temizlenir.</p>
    <p class="mute small">${seller} · ${address} · ${email}</p>
  </div>`;
}

export function OnBilgi({ cfg = {} }) {
  const seller = cfg.seller || '[Ad Soyad / Satıcı]';
  const email = cfg.email || '[iletişim e-postası]';
  const contact = cfg.contact || '[telefon]';
  const address = cfg.address || '[açık adres: giriş yaptıktan sonra görünür]';
  const price = cfg.price || 400;
  const kurumPrice = cfg.kurumPrice || 360;
  const stopaj = cfg.stopaj || 0.17;
  const pct = Math.round(stopaj * 100);
  const gross = Math.round((kurumPrice / (1 - stopaj)) * 100) / 100;
  const docDays = cfg.docDays || 40;
  const trialLimit = cfg.trialLimit || 3;

  return html`<div class="doc">
    <h1>Ön Bilgilendirme Formu ve Lisans Koşulları</h1>
    <p class="mute small">Son güncelleme: ${UPDATED}</p>
    <h2>1. Satıcı</h2>
    <p>${seller}<br/>Adres: ${address}<br/>Telefon: ${contact}<br/>E-posta: ${email}</p>
    <h2>2. Ürün ve deneme sürümü</h2>
    <p><b>DersNöbet</b> okul boş ders, izin ve nöbet görevlendirme programının <b>1 yıllık</b> kullanım lisansıdır. Yeni açılan hesaplar <b>${trialLimit} adet ücretsiz deneme</b> görevlendirme hakkı ile başlar; deneme sürümündeki tüm çıktılar (PNG kart, WhatsApp metni, A4 belgeler ve Excel raporu) <b>DENEME SÜRÜMÜ filigranı</b> taşır. Lisans tanımlandığında filigran kalkar ve sınırsız kullanım açılır.</p>
    <h2>3. Fiyat</h2>
    <p><b>Bireysel / kişi ödemesi:</b> yıllık <b>${price} TL</b> (tüm vergiler dahil).<br/>
    <b>Okul / kurum ödemesi (gider pusulası ile):</b> indirimli net <b>${kurumPrice} TL</b>. Bedel, satıcının kendi yazdığı bilgisayar programının kullanım lisansı olduğundan Gelir Vergisi Kanunu md. 18 kapsamındadır ve fatura düzenlenmez. Kurum ödemesinde gider pusulası brüt <b>${gross.toLocaleString('tr-TR')} TL</b> olarak düzenlenir: %${pct} stopaj kurumca vergi dairesine ödenir, ${kurumPrice} TL satıcının hesabına yatırılır. İmzalı gider pusulası örneği ödemeden sonra en geç <b>${docDays} gün</b> içinde sisteme yüklenir; yüklenmezse lisans belge yüklenene kadar askıya alınır.</p>
    <h2>4. Ödeme ve teslim</h2>
    <p>Ödeme, Lisans ekranında verilen banka hesabına havale/EFT ile, açıklamaya yalnızca sipariş kodu yazılarak yapılır. Ödeme hesaba geçtikten sonra (genellikle aynı gün, en geç 2 iş günü içinde) 1 yıllık lisans aktif edilir.</p>
    <h2>5. Cayma hakkı</h2>
    <p>6502 sayılı Kanun ve Mesafeli Sözleşmeler Yönetmeliği uyarınca, anında ifa edilen ve kullanıma açılan dijital içeriklerde cayma hakkı bulunmamaktadır.</p>
  </div>`;
}

export function LegalModal({ doc, cfg, onClose }) {
  if (!doc) return null;
  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="card modal stack" style="max-width:760px;max-height:86vh;overflow:auto">
      <div class="row between" style="position:sticky;top:0;background:var(--card);padding:8px 0;margin-top:-4px;border-bottom:1px solid var(--line);z-index:2">
        <span class="small mute">DersNöbet Yasal Bilgilendirme</span>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>
      ${doc === 'aydinlatma' && html`<${Aydinlatma} cfg=${cfg} />`}
      ${doc === 'sozlesme' && html`<${Sozlesme} cfg=${cfg} />`}
      ${doc === 'onbilgi' && html`<${OnBilgi} cfg=${cfg} />`}
    </div>
  </div>`;
}
