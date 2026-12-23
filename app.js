const prayerNames = [
  ["Fajr", "İmsak"],
  ["Sunrise", "Güneş"],
  ["Dhuhr", "Öğle"],
  ["Asr", "İkindi"],
  ["Maghrib", "Akşam"],
  ["Isha", "Yatsı"],
];
const surahs = [
  "Fâtiha", "Bakara", "Âl-i İmrân", "Nisâ", "Mâide", "En’âm", "A’râf", "Enfâl", "Tevbe", "Yûnus",
  "Hûd", "Yûsuf", "Ra’d", "İbrâhîm", "Hicr", "Nahl", "İsrâ", "Kehf", "Meryem", "Tâhâ",
  "Enbiyâ", "Hac", "Mü’minûn", "Nûr", "Furkân", "Şuarâ", "Neml", "Kasas", "Ankebût", "Rûm",
  "Lokmân", "Secde", "Ahzâb", "Sebe", "Fâtır", "Yâsîn", "Sâffât", "Sâd", "Zümer", "Mü’min",
  "Fussilet", "Şûrâ", "Zuhruf", "Duhân", "Câsiye", "Ahkâf", "Muhammed", "Fetih", "Hucurât", "Kâf",
  "Zâriyât", "Tûr", "Necm", "Kamer", "Rahmân", "Vâkıa", "Hadîd", "Mücâdele", "Haşr", "Mümtehine",
  "Saf", "Cuma", "Münâfikûn", "Tegâbün", "Talâk", "Tahrîm", "Mülk", "Kalem", "Hâkka", "Meâric",
  "Nûh", "Cin", "Müzzemmil", "Müddessir", "Kıyâme", "İnsan", "Mürselât", "Nebe", "Nâziât", "Abese",
  "Tekvîr", "İnfitâr", "Mutaffifîn", "İnşikâk", "Burûc", "Târık", "A’lâ", "Gâşiye", "Fecr", "Beled",
  "Şems", "Leyl", "Duhâ", "İnşirâh", "Tîn", "Alak", "Kadr", "Beyyine", "Zilzâl", "Âdiyât",
  "Kâria", "Tekâsür", "Asr", "Hümeze", "Fîl", "Kureyş", "Mâûn", "Kevser", "Kâfirûn", "Nasr",
  "Tebbet", "İhlâs", "Felak", "Nâs",
];
const monthKeys = ["Recep", "Şaban", "Ramazan"];
const defaults = {
  city: "İstanbul",
  coordinates: null,
  timezone: "Europe/Istanbul",
  qaza: { Fajr: 0, Dhuhr: 0, Asr: 0, Maghrib: 0, Isha: 0 },
  prayed: {},
  fasting: { "Recep": [], "Şaban": [], "Ramazan": [] },
  qazaFasts: 0,
};

function readState() {
  try {
    const legacy = localStorage.getItem("huzur-state");
    const saved = JSON.parse(localStorage.getItem("saadet-inur-state") || localStorage.getItem("saadetinur-state") || legacy || "{}");
    if (legacy) {
      localStorage.setItem("saadet-inur-state", JSON.stringify(saved));
      localStorage.removeItem("huzur-state");
    }
    return { ...structuredClone(defaults), ...saved, qaza: { ...defaults.qaza, ...saved.qaza }, fasting: { ...defaults.fasting, ...saved.fasting } };
  } catch (error) {
    console.error("İbadet verileri okunamadı:", error);
    showToast("Kayıtlı veriler okunamadı. Tarayıcı depolama ayarlarını kontrol et.");
    return structuredClone(defaults);
  }
}
let state = readState();
let activePage = "home";
let activeMonth = monthKeys.find((month) => month.toLocaleLowerCase("tr") === hijriMonthName().toLocaleLowerCase("tr")) || monthKeys[0];
let activeSurahId = 1;
let quranMode = "arabic";
let prayerData = null;
let prayerStatus = "loading";
let audio = null;
let countdownTimer = null;
let quranReadings = null;

function persist() {
  try {
    localStorage.setItem("saadet-inur-state", JSON.stringify(state));
  } catch (error) {
    console.error("İbadet verileri kaydedilemedi:", error);
    showToast("Değişiklik kaydedilemedi. Cihazında depolama alanı olmayabilir.");
  }
}
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}
function todayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: state.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function formatTurkishDate() {
  return new Intl.DateTimeFormat("tr-TR", { timeZone: state.timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date());
}
function formatHijriDate() {
  try {
    return new Intl.DateTimeFormat("tr-TR-u-ca-islamic-umalqura", { timeZone: state.timezone, day: "numeric", month: "long", year: "numeric" }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("tr-TR-u-ca-islamic", { timeZone: state.timezone, day: "numeric", month: "long", year: "numeric" }).format(new Date());
  }
}
function prayerTimes() {
  return prayerData?.timings || {};
}
function timeToDate(time, daysOffset = 0) {
  if (!time) return null;
  const match = time.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const timezone = prayerData?.meta?.timezone || state.timezone;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type) => Number(parts.find((item) => item.type === type).value);
  const targetDay = new Date(Date.UTC(part("year"), part("month") - 1, part("day") + daysOffset));
  const utcGuess = Date.UTC(targetDay.getUTCFullYear(), targetDay.getUTCMonth(), targetDay.getUTCDate(), Number(match[1]), Number(match[2]));
  const zonedParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(utcGuess));
  const value = (type) => Number(zonedParts.find((item) => item.type === type).value);
  const zoneAsUtc = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"));
  return new Date(utcGuess - (zoneAsUtc - utcGuess));
}
function formatPrayerDate(date) {
  if (!date) return "—:—";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: prayerData?.meta?.timezone || state.timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
function getNextPrayer() {
  if (!prayerData) return { key: null, name: "—", time: null };
  const now = new Date();
  const times = prayerTimes();
  for (const [key, name] of prayerNames.filter(([key]) => key !== "Sunrise")) {
    const time = timeToDate(times[key]);
    if (time && time > now) return { key, name, time };
  }
  return { key: "Fajr", name: "İmsak", time: timeToDate(times.Fajr, 1) };
}
function formatTime(raw) {
  return raw ? raw.match(/\d{1,2}:\d{2}/)?.[0] || raw : "—:—";
}
function countdownText() {
  const next = getNextPrayer();
  if (!next.time) return "--:--:--";
  const diff = Math.max(0, next.time - new Date());
  const hours = String(Math.floor(diff / 3600000)).padStart(2, "0");
  const minutes = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  const seconds = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}
function prayerCards() {
  const next = getNextPrayer();
  return prayerNames.map(([key, name]) => `
    <article class="prayer-card ${next.key === key ? "next" : ""}">
      <div class="prayer-name">${name}</div>
      <div class="prayer-time">${prayerData ? formatTime(prayerTimes()[key]) : "—:—"}</div>
      <div class="prayer-status">${next.key === key ? "Sıradaki vakit" : prayerStatus === "error" ? "Bağlantı bekleniyor" : key === "Sunrise" ? "Güneş doğuşu" : "Vakit"}</div>
    </article>`).join("");
}
function header(title, subtitle) {
  return `<div class="page-heading"><div><span class="eyebrow">${subtitle}</span><h1>${title}</h1></div><div class="date-pill">${formatTurkishDate()}</div></div>`;
}
function hijriMonthName() {
  try { return new Intl.DateTimeFormat("tr-TR-u-ca-islamic-umalqura", { timeZone: state.timezone, month: "long" }).format(new Date()); }
  catch { return ""; }
}
function renderHome() {
  const next = getNextPrayer();
  const prayedToday = state.prayed[todayKey()] || [];
  const completed = prayedToday.length;
  const fastingCount = monthKeys.reduce((total, month) => total + (state.fasting[month] || []).length, 0);
  return `${header("SÂÂDET-İ'NUR’a hoş geldin", "BUGÜNÜNÜN BEREKETİ")}
    <div class="dashboard-grid">
      <section class="hero-card">
        <div class="hero-copy">
          <span class="hero-kicker">BUGÜNÜN VAKTİ</span>
          <h2>${prayerData ? `${next.name} vaktine hazırlan.` : prayerStatus === "error" ? "Vakit bilgisi alınamadı." : "Vakitlerin yükleniyor."}</h2>
          <p>${prayerData ? `${escapeHTML(state.city)} için namaz vakitleri hazır. Kendine huzurlu bir an ayır.` : prayerStatus === "error" ? "Güncel vakitler için internet bağlantını kontrol edip yeniden dene." : "Namaz vakitlerini görmek için bağlantı bekleniyor."}</p>
          <div class="next-time"><strong>${formatPrayerDate(next.time)}</strong><span>SONRAKİ VAKİT<br><b>${next.name}</b></span></div>
        </div>
        <div class="hero-orb" aria-hidden="true">۞</div>
      </section>
      <section class="countdown-card">
        <span class="eyebrow">VAKTE KALAN</span>
        <div class="countdown-label">${next.name} vaktine</div>
        <div class="countdown-value" id="countdown">${countdownText()}</div>
        <div class="countdown-foot">${prayerStatus === "error" ? '<button class="quiet-link" id="retry-times">Yeniden dene</button>' : "Vaktin huzuruna hazırlan"}</div>
        <div class="countdown-bar"><span></span></div>
      </section>
    </div>
    <div class="section-row"><h2>Bugünün namaz vakitleri</h2><button class="quiet-link" data-page="prayers">Tüm vakitler →</button></div>
    <div class="prayer-grid">${prayerCards()}</div>
    <div class="cards-row">
      <article class="mini-card">
        <div class="mini-top"><span class="mini-icon">◉</span><button class="mini-action" data-page="tracker">Takibe git →</button></div>
        <h3>Namaz takibin</h3><p>Bugün ${completed}/5 vakti tamamladın. Her adım kıymetli.</p>
        <div class="progress-track"><span style="width:${completed * 20}%"></span></div>
        <div class="tracker-stats"><span><strong>${Object.values(state.qaza).reduce((a, b) => a + b, 0)}</strong> kaza namazı</span><span><strong>${state.qazaFasts}</strong> kaza orucu</span></div>
      </article>
      <article class="mini-card">
        <div class="mini-top"><span class="mini-icon">۞</span><button class="mini-action" data-page="quran">Okumaya başla →</button></div>
        <h3>Kur’an ile bir an</h3><p>Bugün birkaç ayetle kalbine ferahlık ver.</p>
        <div class="tracker-stats"><span><strong>${fastingCount}</strong> tutulan nafile oruç</span><span>${hijriMonthName()}</span></div>
      </article>
    </div>`;
}
function renderPrayers() {
  const next = getNextPrayer();
  const list = prayerNames.map(([key, name]) => `<div class="prayer-row ${next.key === key ? "current" : ""}"><div class="prayer-row-name"><span class="prayer-row-dot"></span>${name}${next.key === key ? " · Sıradaki" : ""}</div><span class="prayer-row-time">${formatTime(prayerTimes()[key])}</span></div>`).join("");
  return `${header("Namaz vakitleri", "VAKTİN HUZURU")}
    <div class="prayer-page-grid">
      <section class="content-card">
        <div class="section-row" style="margin-top:0"><h2>${escapeHTML(state.city)} · Bugün</h2><button class="quiet-link" id="change-city">Konumu değiştir</button></div>
        <div class="prayer-list">${list}</div>
        <p class="method-note">${prayerData ? "Vakitler Diyanet hesaplama yöntemi (AlAdhan, yöntem 13) ile gösterilir. Resmî yerel takviminizle karşılaştırmanızı öneririz." : prayerStatus === "error" ? 'Namaz vakitleri şu an alınamadı. <button class="quiet-link" id="retry-times">Tekrar dene</button>' : "Namaz vakitleri servisine bağlanılıyor. Bağlantı sağlanamazsa konumu kontrol edip tekrar deneyin."}</p>
      </section>
      <section class="content-card">
        <span class="eyebrow">BİR SONRAKİ VAKİT</span>
        <div class="countdown-label">${next.name} vaktine kalan</div>
        <div class="countdown-value" id="countdown">${countdownText()}</div>
        <div class="countdown-bar"><span></span></div>
        <div class="section-row"><h2 style="font-size:12px">Bugün tamamladıkların</h2><span class="subtle">${(state.prayed[todayKey()] || []).length}/5</span></div>
        <div class="prayer-list">${prayerNames.filter(([key]) => key !== "Sunrise").map(([key, name]) => `<div class="prayer-row"><div class="prayer-row-name">${name}</div><button class="mini-action mark-prayer" data-prayer="${key}">${(state.prayed[todayKey()] || []).includes(key) ? "Tamamlandı ✓" : "İşaretle"}</button></div>`).join("")}</div>
      </section>
    </div>`;
}
function renderTracker() {
  const totalQaza = Object.values(state.qaza).reduce((a, b) => a + b, 0);
  const fasts = state.fasting[activeMonth] || [];
  const monthLabel = activeMonth === "Ramazan" ? "Ramazan" : activeMonth;
  const qazaRows = Object.entries({ Fajr: "Sabah", Dhuhr: "Öğle", Asr: "İkindi", Maghrib: "Akşam", Isha: "Yatsı" }).map(([key, name]) => `
    <div class="tracker-item"><div><strong>${name} namazı</strong><small>Takip ettiğin kaza adedi</small></div>
    <div class="stepper"><button aria-label="${name} kaza azalt" data-adjust="${key}" data-step="-1">−</button><b>${state.qaza[key] || 0}</b><button aria-label="${name} kaza artır" data-adjust="${key}" data-step="1">+</button></div></div>`).join("");
  return `${header("İbadet takibin", "KÜÇÜK ADIMLAR, GÜZEL ALIŞKANLIKLAR")}
    <div class="tracker-overview">
      <div class="stat-card"><small>Kaza namazı</small><strong>${totalQaza}</strong></div>
      <div class="stat-card"><small>Kaza orucu</small><strong>${state.qazaFasts}</strong></div>
      <div class="stat-card"><small>${monthLabel} orucu</small><strong>${fasts.length} gün</strong></div>
    </div>
    <div class="tracker-layout">
      <section class="tracker-panel"><h2>Kaza namazların</h2><p>Takibini yapmak istediğin kaza adetlerini düzenle.</p>${qazaRows}</section>
      <section class="tracker-panel">
        <h2>Üç aylar & oruç takibin</h2><p>Recep, Şaban ve Ramazan boyunca tuttuğun oruçları kaydet.</p>
        <div class="month-pills">${monthKeys.map((month) => `<button class="month-pill ${activeMonth === month ? "active" : ""}" data-month="${month}">${month}</button>`).join("")}</div>
        <div class="fast-action-row"><div class="fast-count">${fasts.length}<small> / gün tutuldu</small></div><button class="primary-button" id="log-fast">Bugünü kaydet <span>+</span></button></div>
        <div class="fasting-log">${fasts.slice(-6).reverse().map((date) => `<span class="fasting-chip">${escapeHTML(date)}</span>`).join("") || '<span class="subtle">Henüz kayıt yok.</span>'}</div>
        <div class="tracker-item" style="margin-top:16px"><div><strong>Kaza orucu</strong><small>Tutman gereken gün sayısı</small></div><div class="stepper"><button aria-label="Kaza orucunu azalt" data-fast-adjust="-1">−</button><b>${state.qazaFasts}</b><button aria-label="Kaza orucunu artır" data-fast-adjust="1">+</button></div></div>
      </section>
    </div>`;
}
function renderQuran() {
  const options = surahs.map((name, index) => `<button class="surah-option ${index + 1 === activeSurahId ? "active" : ""}" data-surah="${index + 1}"><span class="surah-number"><span>${index + 1}</span></span><span class="surah-option-label"><span>${name}</span><small>Sure ${index + 1}</small></span></button>`).join("");
  return `${header("Kur’an-ı Kerim", "OKU, DİNLE, HUZUR BUL")}
    <div class="quran-shell" data-mode="${quranMode}">
      <nav class="surah-list" aria-label="Sure seç">${options}</nav>
      <section class="quran-reader">
        <div class="reader-head">
          <div><span class="eyebrow">KUR’AN-I KERİM</span><h2 id="surah-title">${surahs[activeSurahId - 1]}</h2><p id="surah-meta">${quranMode === "arabic" ? "Arapça mushaf görünümü" : "Türkçe okunuş · 30 cüz"}</p></div>
          <div class="reader-controls"><button class="reader-control" id="font-size" aria-label="Yazı boyutunu büyüt">A+</button><button class="reader-control" id="audio-toggle">▶ Dinle</button></div>
        </div>
        <div class="quran-mode-tabs" role="tablist" aria-label="Kur’an görünümü">
          <button class="quran-mode-tab ${quranMode === "arabic" ? "active" : ""}" id="mode-arabic" role="tab" aria-selected="${quranMode === "arabic"}" data-quran-mode="arabic">۞ <span>Arapça Mushaf</span></button>
          <button class="quran-mode-tab ${quranMode === "juz" ? "active" : ""}" id="mode-juz" role="tab" aria-selected="${quranMode === "juz"}" data-quran-mode="juz">☷ <span>Türkçe Okunuş · Cüzler</span></button>
        </div>
        <div id="verse-content">${quranMode === "arabic" ? renderArabicPanel() : renderJuzIndex()}</div>
      </section>
    </div>`;
}
const pages = { home: ["Ana sayfa", renderHome], prayers: ["Namaz vakitleri", renderPrayers], tracker: ["İbadet takibi", renderTracker], quran: ["Kur'an-ı Kerim", renderQuran] };
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
function arabicWithWaqfColors(text) {
  const marks = {
    "ۖ": "waqf-mark waqf-hint",
    "ۗ": "waqf-mark waqf-stop",
    "ۘ": "waqf-mark waqf-stop",
    "ۙ": "waqf-mark waqf-continue",
    "ۚ": "waqf-mark waqf-permissible",
    "ۛ": "waqf-mark waqf-permissible",
  };
  return escapeHTML(text).replace(/[ۖۗۘۙۚۛ]/g, (mark) => `<span class="${marks[mark]}" aria-label="Mushaf durak işareti">${mark}</span>`);
}
async function loadQuranData() {
  if (quranReadings) return quranReadings;
  const response = await fetch("./quran-readings.json");
  if (!response.ok) throw new Error(`Kur’an verisi ${response.status} yanıtı verdi.`);
  const data = await response.json();
  if (Object.keys(data).length !== 114) throw new Error("Kur’an verisinde 114 sure bulunamadı.");
  quranReadings = data;
  return quranReadings;
}
function renderArabicPanel() {
  const surah = quranReadings?.[String(activeSurahId)];
  if (!surah) return '<div class="loading-message">Arapça mushaf hazırlanıyor…</div>';
  const verses = surah.verses.map((verse) => `
    <span class="mushaf-verse" lang="ar">
      ${arabicWithWaqfColors(verse.arabic)}
      <span class="mushaf-verse-number" aria-label="${verse.number}. ayet">${verse.number.toLocaleString("ar-EG")}</span>
    </span>`).join(" ");
  const basmala = surah.zero && activeSurahId !== 1
    ? `<div class="mushaf-basmala" lang="ar">${arabicWithWaqfColors(surah.zero.arabic)}</div>`
    : "";
  return `<div class="mushaf-panel">
    <div class="mushaf-frame">
      <div class="mushaf-title"><span>سُورَةُ ${escapeHTML(surahs[activeSurahId - 1])}</span><small>${escapeHTML(surahs[activeSurahId - 1])} · ${verses ? surah.verses.length : 0} ayet</small></div>
      ${basmala}
      <div class="mushaf-text" dir="rtl">${verses}</div>
    </div>
    <div class="waqf-legend" aria-label="Mushaf durak işaretleri">
      <strong>Durak işaretleri</strong>
      <span><i class="waqf-swatch waqf-stop"></i> Durak işareti</span>
      <span><i class="waqf-swatch waqf-continue"></i> Geçiş işareti</span>
      <span><i class="waqf-swatch waqf-permissible"></i> Durak / geçiş işareti</span>
    </div>
    <p class="source-note">Arapça metin harekeleri ve mushaf durak işaretleriyle gösterilir. Renkler yalnızca işaretleri belirginleştirir; tilavette basılı mushaf ve ehil okuyuşu esas alın.</p>
  </div>`;
}
function versesInJuz(juzNumber) {
  if (!quranReadings) return [];
  return Object.entries(quranReadings).flatMap(([surahId, surah]) =>
    surah.verses
      .filter((verse) => verse.juz === juzNumber)
      .map((verse) => ({ surahId: Number(surahId), ...verse })),
  );
}
function renderJuzIndex() {
  if (!quranReadings) return '<div class="loading-message">Türkçe okunuşlar yükleniyor…</div>';
  return `<div class="juz-intro"><strong>Türkçe okunuş · 30 cüz</strong><span>Bir cüzü açarak ayetlerin okunuşunu tek sayfada takip et.</span></div>
    <div class="juz-list">${Array.from({ length: 30 }, (_, index) => {
      const juz = index + 1;
      const count = versesInJuz(juz).length;
      return `<details class="juz-card" data-juz="${juz}">
        <summary><span class="juz-badge">${String(juz).padStart(2, "0")}</span><span class="juz-title">Cüz ${juz}</span><span class="juz-verse-count">${count.toLocaleString("tr-TR")} ayet</span><span class="juz-chevron">⌄</span></summary>
        <div class="juz-content" data-juz-content="${juz}"></div>
      </details>`;
    }).join("")}</div>
    <p class="source-note">Türkçe okunuş yardımcı bir telaffuz gösterimidir; Arapça tilavet ve tecvidin yerine geçmez.</p>`;
}
function renderJuzContent(juzNumber) {
  const verses = versesInJuz(juzNumber);
  let previousSurah = null;
  return verses.map((verse) => {
    const heading = previousSurah !== verse.surahId
      ? `<h3 class="juz-surah-heading">${escapeHTML(surahs[verse.surahId - 1])} <span>· ${verse.surahId} / ${quranReadings[String(verse.surahId)].verses.length} ayet</span></h3>`
      : "";
    previousSurah = verse.surahId;
    return `${heading}<article class="juz-ayah">
      <div class="juz-ayah-ref">${escapeHTML(surahs[verse.surahId - 1])} · ${verse.surahId}:${verse.number}</div>
      <p class="juz-reading" lang="tr">${escapeHTML(verse.reading)}</p>
    </article>`;
  }).join("");
}
function render() {
  document.querySelector("#page-title").textContent = pages[activePage][0];
  document.querySelector("#page-content").innerHTML = pages[activePage][1]();
  document.querySelectorAll("[data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === activePage));
  if (countdownTimer) clearInterval(countdownTimer);
  if (activePage === "home" || activePage === "prayers") {
    countdownTimer = setInterval(() => {
      const element = document.querySelector("#countdown");
      if (element) element.textContent = countdownText();
    }, 1000);
  }
}
function setPage(page) {
  if (!pages[page]) return;
  if (audio) { audio.pause(); audio = null; }
  activePage = page;
  render();
  if (page === "quran") loadSurah(activeSurahId);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
async function loadPrayerTimes() {
  const url = new URL("https://api.aladhan.com/v1/timingsByCity");
  url.search = new URLSearchParams(state.coordinates
    ? { latitude: String(state.coordinates.latitude), longitude: String(state.coordinates.longitude), method: "13" }
    : { city: state.city, country: "Turkey", method: "13" });
  prayerStatus = "loading";
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Vakit servisi ${response.status} yanıtı verdi.`);
    const result = await response.json();
    if (result.code !== 200 || !result.data?.timings) throw new Error(result.status || "Vakit verisi alınamadı.");
    prayerData = result.data;
    state.timezone = result.data.meta?.timezone || state.timezone;
    persist();
    prayerStatus = "ready";
    render();
  } catch (error) {
    console.error("Namaz vakitleri alınamadı:", error);
    prayerStatus = "error";
    prayerData = null;
    showToast("Namaz vakitleri yüklenemedi. İnternet bağlantını ve şehir adını kontrol et.");
    if (activePage === "home" || activePage === "prayers") render();
  }
}
function openLocationDialog() {
  document.querySelector("#city-input").value = state.city;
  document.querySelector("#location-dialog").showModal();
}
function setCity(city) {
  const cleanCity = city.trim();
  if (!cleanCity) { showToast("Lütfen bir şehir adı gir."); return; }
  state.city = cleanCity;
  state.coordinates = null;
  state.timezone = "Europe/Istanbul";
  persist();
  document.querySelector("#sidebar-city").textContent = `${cleanCity}, Türkiye`;
  document.querySelector("#mobile-city").textContent = `${cleanCity}, Türkiye`;
  prayerData = null;
  render();
  loadPrayerTimes();
}
function logFast() {
  const today = todayKey();
  if (state.fasting[activeMonth].includes(today)) {
    showToast("Bugünün orucu bu ay için zaten kaydedilmiş.");
    return;
  }
  state.fasting[activeMonth].push(today);
  persist();
  render();
  showToast(`${activeMonth} orucun kaydedildi.`);
}
async function loadSurah(id) {
  activeSurahId = Number(id);
  const title = document.querySelector("#surah-title");
  const meta = document.querySelector("#surah-meta");
  const content = document.querySelector("#verse-content");
  const numericId = Number(id);
  if (!title || !meta || !content) return;
  document.querySelectorAll(".surah-option").forEach((item) => item.classList.toggle("active", Number(item.dataset.surah) === numericId));
  title.textContent = surahs[numericId - 1];
  meta.textContent = quranMode === "arabic" ? "Arapça mushaf görünümü" : "Türkçe okunuş · 30 cüz";
  if (quranMode === "arabic") content.innerHTML = '<div class="loading-message">Arapça mushaf hazırlanıyor…</div>';
  if (audio) { audio.pause(); audio = null; }
  const button = document.querySelector("#audio-toggle");
  if (button) {
    button.textContent = "▶ Dinle";
    button.classList.remove("playing");
  }
  try {
    await loadQuranData();
    if (activePage === "quran" && activeSurahId === numericId && quranMode === "arabic") {
      content.innerHTML = renderArabicPanel();
      meta.textContent = `${quranReadings[String(numericId)].verses.length} ayet · Hareke ve durak işaretleri`;
    }
  } catch (error) {
    console.error("Sure yüklenemedi:", error);
    if (activePage === "quran" && activeSurahId === numericId) {
      meta.textContent = "Kur’an verisi yüklenemedi";
      content.innerHTML = '<div class="loading-message">Kur’an verisi açılamadı. Sayfayı yenileyip tekrar dene.</div>';
    }
  }
}

document.addEventListener("click", async (event) => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) { event.preventDefault(); setPage(pageButton.dataset.page); return; }
  if (event.target.closest("#location-button, #location-top-button, #mobile-location-button, #change-city")) { openLocationDialog(); return; }
  if (event.target.closest("#use-location")) {
    if (!navigator.geolocation) { showToast("Bu tarayıcı konum özelliğini desteklemiyor."); return; }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const url = new URL("https://api.aladhan.com/v1/timings");
        url.search = new URLSearchParams({ latitude: String(coords.latitude), longitude: String(coords.longitude), method: "13" });
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Konum vakit servisi ${response.status} yanıtı verdi.`);
        const result = await response.json();
        if (result.code !== 200 || !result.data?.timings) throw new Error("Konum vakitleri alınamadı.");
        prayerData = result.data;
        prayerStatus = "ready";
        state.city = "Mevcut konum";
        state.coordinates = { latitude: coords.latitude, longitude: coords.longitude };
        state.timezone = result.data.meta?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Istanbul";
        persist();
        document.querySelector("#sidebar-city").textContent = "Mevcut konum";
        document.querySelector("#mobile-city").textContent = "Mevcut konum";
        document.querySelector("#location-dialog").close();
        render();
      } catch (error) {
        console.error("Konum vakitleri alınamadı:", error);
        showToast("Konumuna göre vakitler alınamadı. Şehir adıyla deneyebilirsin.");
      }
    }, (error) => {
      console.error("Konum izni alınamadı:", error);
      showToast("Konum izni verilmedi. Şehrini elle seçebilirsin.");
    }, { enableHighAccuracy: false, timeout: 10000 });
    return;
  }
  if (event.target.closest("#retry-times")) { loadPrayerTimes(); return; }
  if (event.target.closest("#location-form button[value='save']")) {
    event.preventDefault();
    document.querySelector("#location-dialog").close();
    setCity(document.querySelector("#city-input").value);
    return;
  }
  const adjust = event.target.closest("[data-adjust]");
  if (adjust) {
    const key = adjust.dataset.adjust;
    state.qaza[key] = Math.max(0, (state.qaza[key] || 0) + Number(adjust.dataset.step));
    persist(); render(); return;
  }
  const fastAdjust = event.target.closest("[data-fast-adjust]");
  if (fastAdjust) {
    state.qazaFasts = Math.max(0, state.qazaFasts + Number(fastAdjust.dataset.fastAdjust));
    persist(); render(); return;
  }
  const month = event.target.closest("[data-month]");
  if (month) { activeMonth = month.dataset.month; render(); return; }
  if (event.target.closest("#log-fast")) { logFast(); return; }
  const mark = event.target.closest(".mark-prayer");
  if (mark) {
    const today = todayKey();
    const done = state.prayed[today] || [];
    state.prayed[today] = done.includes(mark.dataset.prayer) ? done.filter((item) => item !== mark.dataset.prayer) : [...done, mark.dataset.prayer];
    persist(); render(); return;
  }
  const surah = event.target.closest("[data-surah]");
  if (surah) { loadSurah(surah.dataset.surah); return; }
  const quranModeButton = event.target.closest("[data-quran-mode]");
  if (quranModeButton) {
    quranMode = quranModeButton.dataset.quranMode;
    render();
    if (quranMode === "arabic") loadSurah(activeSurahId);
    else loadQuranData().then(() => {
      if (activePage === "quran" && quranMode === "juz") {
        document.querySelector("#verse-content").innerHTML = renderJuzIndex();
      }
    }).catch((error) => {
      console.error("Cüz okunuşları açılamadı:", error);
      const content = document.querySelector("#verse-content");
      if (content) content.innerHTML = '<div class="loading-message">Cüz okunuşları yüklenemedi. Sayfayı yenileyip tekrar dene.</div>';
    });
    return;
  }
  if (event.target.closest("#font-size")) {
    document.querySelectorAll(".mushaf-text").forEach((verse) => {
      const current = Number.parseFloat(getComputedStyle(verse).fontSize);
      verse.style.fontSize = `${current >= 34 ? 23 : current + 2}px`;
    });
    return;
  }
  if (event.target.closest("#audio-toggle")) {
    const button = document.querySelector("#audio-toggle");
    const selectedSurah = Number(document.querySelector(".surah-option.active")?.dataset.surah || 1);
    if (audio && !audio.paused) { audio.pause(); button.textContent = "▶ Dinle"; button.classList.remove("playing"); return; }
    audio = new Audio(`https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal/${selectedSurah}.mp3`);
    audio.addEventListener("ended", () => { button.textContent = "▶ Dinle"; button.classList.remove("playing"); });
    audio.addEventListener("error", () => { button.textContent = "▶ Dinle"; button.classList.remove("playing"); showToast("Ses kaydı yüklenemedi. İnternet bağlantını kontrol et."); });
    try {
      await audio.play();
      button.textContent = "Ⅱ Duraklat";
      button.classList.add("playing");
    } catch (error) {
      console.error("Kur'an ses kaydı başlatılamadı:", error);
      showToast("Ses kaydı başlatılamadı. Yeniden deneyebilirsin.");
    }
  }
});

document.addEventListener("toggle", (event) => {
  const section = event.target;
  if (!(section instanceof HTMLDetailsElement) || !section.open || !section.dataset.juz) return;
  const target = section.querySelector("[data-juz-content]");
  if (target && !target.dataset.loaded) {
    target.innerHTML = renderJuzContent(Number(section.dataset.juz));
    target.dataset.loaded = "true";
  }
}, true);

document.querySelector("#location-form").addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector("#location-dialog").close();
  setCity(document.querySelector("#city-input").value);
});
document.querySelector("#sidebar-city").textContent = `${state.city}, Türkiye`;
document.querySelector("#mobile-city").textContent = `${state.city}, Türkiye`;
document.querySelector("#hijri-date").textContent = formatHijriDate();
render();
loadPrayerTimes();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js").catch((error) => console.error("Çevrim dışı desteği başlatılamadı:", error));
}
