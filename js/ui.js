/* =============================================================================
 * ASTEROID-MINER — Arayüz Modülü (ui.js)
 * =============================================================================
 * Bu modül, oyunun tüm kullanıcı arayüzü (UI) işlemlerini yönetir. Ekran
 * geçişleri, HUD (Heads-Up Display) güncellemeleri, skor tablosu yönetimi,
 * yüzen puan metinleri, yıldız arka planı oluşturma, seviye atlama gösterimi
 * ve tema sistemi bu modülde yer alır.
 * 
 * İçerdiği Özellikler:
 *   - ScreenManager: Ekranlar arası geçiş yönetimi (menu, game, pause, over)
 *   - ScoreManager: localStorage tabanlı skor kaydetme, sıralama ve yönetim
 *   - HUD: Can, yakıt, skor, seviye, combo ve power-up göstergeleri
 *   - showFloatText(): Canvas üzerinde yükselen puan animasyonları
 *   - createStarBackground(): Dinamik yıldız arka planı oluşturma
 *   - showLevelUp(): Seviye atlama ekran overlay'i
 *   - Tema sistemi: 3 farklı renk teması (neon, red, purple) + localStorage
 * 
 * Kullanılan Teknolojiler:
 *   - DOM Manipülasyonu: createElement, getElementById, classList, innerHTML
 *   - CSS Animasyonları: Yıldız parıltısı, yüzen metin geçişleri
 *   - localStorage API: Skor ve tema tercihlerinin kalıcı saklanması
 *   - JavaScript IIFE: Modüler yapı ve global namespace kirliliğini önleme
 *   - Promise: Seviye atlama overlay'inin async yönetimi
 * ============================================================================= */

// ==================== EKRAN YÖNETİCİSİ ====================

/**
 * Ekran Yöneticisi (IIFE)
 * Oyun ekranları (menu, game, pause, game-over) arası geçişleri yönetir
 * CSS 'active' sınıfı ile görünürlük kontrolü yapar
 */
const ScreenManager = (() => {
  let current = null;  // Şu anda aktif olan ekran elementi

  /**
   * Belirtilen ID'ye sahip ekranı gösterir, önceki ekranı gizler
   * @param {string} id - Gösterilecek ekran elementinin ID'si (örn: 'screen-menu')
   */
  function show(id) {
    // Önceki ekranı gizle (CSS 'active' sınıfını kaldır)
    if (current) {
      current.classList.remove('active');
    }

    // Yeni ekranı bul ve göster
    const el = document.getElementById(id);
    if (!el) return;  // Element bulunamazsa sessizce atla
    el.classList.add('active');
    current = el;  // Aktif ekranı güncelle
  }

  /**
   * Şu anda aktif olan ekran elementini döndürür
   * @returns {HTMLElement|null} Aktif ekran elementi
   */
  function getCurrent() {
    return current;
  }

  return { show, getCurrent };
})();


// ==================== SKOR YÖNETİCİSİ ====================

/**
 * Skor Yöneticisi (IIFE)
 * Oyuncu skorlarını localStorage'da kalıcı olarak saklar ve yönetir
 * En fazla 10 skor tutar, yüksekten düşüğe sıralar
 */
const ScoreManager = (() => {
  const KEY = 'asteroidMiner_scores_v2';  // localStorage anahtarı (versiyonlu)
  const MAX_ENTRIES = 10;                  // Maksimum skor sayısı

  /**
   * localStorage'dan tüm skorları alır ve parse eder
   * @returns {Array} Skor objeleri dizisi [{ pilot, score, level, time, date }]
   */
  function getAll() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];  // JSON parse hatası boş dizi döndürür
    } catch (e) {
      return [];
    }
  }

  /**
   * Yeni bir skor kaydeder, sıralar ve en fazla 10 kayıt tutar
   * @param {Object} entry - Skor bilgileri { pilot, score, level, time }
   * @returns {boolean} Yeni rekor mu? (en yüksek skor mu?)
   */
  function save(entry) {
    const scores = getAll();
    
    // Yeni rekor kontrolü: Mevcut en yüksek skordan büyük mü?
    const isRecord = scores.length === 0 || entry.score > scores[0].score;

    // Yeni skor objesi oluştur (tarih otomatik eklenir)
    scores.push({
      pilot: entry.pilot,                           // Pilot adı
      score: entry.score,                           // Toplam puan
      level: entry.level,                           // Ulaşılan seviye
      time: entry.time,                             // Oynama süresi
      date: new Date().toLocaleDateString('tr-TR'), // Türkçe tarih formatı
    });

    // Yüksek skordan düşüğe sırala
    scores.sort((a, b) => b.score - a.score);
    
    // En fazla MAX_ENTRIES (10) kayıt tut, fazlasını sil
    scores.splice(MAX_ENTRIES);

    try {
      localStorage.setItem(KEY, JSON.stringify(scores));
    } catch (e) {
      console.warn('Skor kaydedilemedi:', e);  // localStorage kota dolu olabilir
    }

    return isRecord;
  }

  /**
   * Tüm skorları localStorage'dan siler
   */
  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  }

  /**
   * En yüksek skoru döndürür (rekor kontrolü için)
   * @returns {number} En yüksek skor (kayıt yoksa 0)
   */
  function getHighScore() {
    const scores = getAll();
    return scores.length > 0 ? scores[0].score : 0;
  }

  return { getAll, save, clear, getHighScore };
})();


// ==================== SKOR TABLOSUNU RENDER ET ====================

/**
 * Skor tablosunu DOM'a render eder
 * Skor yoksa boş mesaj, varsa sıralı liste gösterir
 */
function renderScoreTable() {
  const tbody = document.getElementById('scores-tbody');
  const empty = document.getElementById('scores-empty');
  if (!tbody) return;

  const scores = ScoreManager.getAll();
  tbody.innerHTML = '';  // Mevcut içeriği temizle

  // Skor yoksa boş durum mesajını göster
  if (scores.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  // İlk 3 sıra için madalya emojileri
  const medals = ['🥇', '🥈', '🥉'];

  // Her skor için tablo satırı oluştur
  scores.forEach((s, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${medals[i] || (i + 1)}</td>
      <td>${escapeHtml(s.pilot)}</td>
      <td style="color:var(--primary);font-family:var(--font-display)">${s.score.toLocaleString('tr-TR')}</td>
      <td>${s.level}</td>
      <td>${s.date}</td>
    `;
    tbody.appendChild(tr);
  });
}

/**
 * HTML karakterlerini escape eder (XSS koruması)
 * Kullanıcı girdisini güvenli şekilde DOM'a yazmak için
 * @param {string} str - Escape edilecek metin
 * @returns {string} Güvenli HTML metni
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')   // & işareti
    .replace(/</g, '&lt;')    // Küçüktür işareti
    .replace(/>/g, '&gt;')     // Büyüktür işareti
    .replace(/"/g, '&quot;'); // Tırnak işareti
}


// ==================== HUD GÜNCELLEYİCİ ====================

/**
 * HUD (Heads-Up Display) Yöneticisi (IIFE)
 * Oyun sırasında ekranın üst kısmında gösterilen bilgileri günceller
 * Pilot adı, skor, seviye, can, yakıt, combo ve power-up durumları
 */
const HUD = (() => {
  const els = {};  // DOM element önbelleği

  /**
   * HUD elementlerini DOM'dan bulur ve önbelleğe alır
   * Oyun başlangıcında bir kez çağrılmalıdır
   */
  function init() {
    els.pilot = document.getElementById('hud-pilot');
    els.score = document.getElementById('hud-score');
    els.level = document.getElementById('hud-level');
    els.lives = document.getElementById('hud-lives');
    els.fuel  = document.getElementById('fuel-bar');
    els.combo = document.getElementById('combo-display');
    els.powerup = document.getElementById('powerup-display');
  }

  /**
   * HUD'daki pilot adını günceller
   * @param {string} name - Pilot adı
   */
  function setPilot(name) {
    if (els.pilot) els.pilot.textContent = name;
  }

  /**
   * HUD'daki skoru günceller (Türkçe binlik ayırıcı ile)
   * @param {number} score - Toplam puan
   */
  function setScore(score) {
    if (els.score) els.score.textContent = score.toLocaleString('tr-TR');
  }

  /**
   * HUD'daki seviye numarasını günceller
   * @param {number} level - Mevcut seviye
   */
  function setLevel(level) {
    if (els.level) els.level.textContent = level;
  }

  /**
   * HUD'daki can (kalp) göstergesini günceller
   * 3 kalp maksimum, kalan can kadar ❤️, gerisi 🖤
   * @param {number} lives - Kalan can sayısı (0-3)
   */
  function setLives(lives) {
    if (!els.lives) return;
    let html = '';
    for (let i = 0; i < 3; i++) {
      // Can varsa kırmızı kalp, yoksa siyah kalp
      html += i < lives ? '❤️' : '🖤';
    }
    els.lives.textContent = html;
  }

  /**
   * HUD'daki yakıt barını günceller
   * %25'in altında kırmızı uyarı rengi ekler
   * @param {number} ratio - Yakıt oranı (0.0 - 1.0)
   */
  function setFuel(ratio) {
    if (!els.fuel) return;
    // Oranı 0-1 aralığına sınırla ve yüzdeye çevir
    els.fuel.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    
    // Düşük yakıt uyarısı (%25 altı)
    if (ratio < 0.25) {
      els.fuel.classList.add('low');  // CSS kırmızı animasyonu
    } else {
      els.fuel.classList.remove('low');
    }
  }

  /**
   * HUD'daki combo göstergesini günceller
   * Combo > 1 ise görünür, değilse gizli
   * @param {number} multiplier - Combo çarpanı
   */
  function setCombo(multiplier) {
    if (!els.combo) return;
    if (multiplier > 1) {
      els.combo.textContent = `x${multiplier} COMBO!`;
      els.combo.classList.add('visible');  // CSS animasyonu başlat
    } else {
      els.combo.classList.remove('visible');
      els.combo.textContent = '';
    }
  }

  /**
   * HUD'daki aktif power-up etiketini günceller
   * @param {string} text - Gösterilecek power-up adı (boş string = temizle)
   */
  function setPowerup(text) {
    if (els.powerup) els.powerup.textContent = text;
  }

  return { init, setPilot, setScore, setLevel, setLives, setFuel, setCombo, setPowerup };
})();


// ==================== YÜZEN PUAN METİNLERİ ====================

/**
 * Canvas üzerinde yükselen puan/metin animasyonu gösterir
 * Oyun alanında mineral/power-up toplandığında beliren efekt
 * @param {number} x - Metnin başlangıç X koordinatı (canvas koordinatı)
 * @param {number} y - Metnin başlangıç Y koordinatı (canvas koordinatı)
 * @param {string} text - Gösterilecek metin (örn: "+50", "KALKAN")
 * @param {string} color - Metin rengi (varsayılan altın sarısı)
 */
function showFloatText(x, y, text, color = '#ffd700') {
  const div = document.createElement('div');
  div.className = 'float-text';  // CSS animasyon sınıfı
  
  div.textContent = text;
  div.style.cssText = `
    left: ${x}px;
    top: ${y}px;
    color: ${color};
    transform: translateX(-50%);  // Yatayda ortala
  `;
  
  // Metni oyun ekranına ekle (absolute pozisyonlu)
  document.getElementById('screen-game').appendChild(div);
  
  // 1 saniye sonra DOM'dan kaldır (animasyon tamamlandıktan sonra)
  setTimeout(() => div.remove(), 1000);
}


// ==================== YILDIZ ARKAPLAN OLUŞTURUCU ====================

/**
 * Belirtilen container'a dinamik yıldız arka planı oluşturur
 * Her yıldız rastgele boyut, pozisyon, opaklık ve animasyon süresi alır
 * @param {string} containerId - Yıldızların ekleneceği container element ID'si
 * @param {number} count - Oluşturulacak yıldız sayısı (varsayılan 120)
 */
function createStarBackground(containerId, count = 120) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '';  // Mevcut içeriği temizle

  for (let i = 0; i < count; i++) {
    const star = document.createElement('div');
    star.className = 'star';  // CSS parıltı animasyonu

    // Rastgele yıldız özellikleri
    const size = Math.random() * 2.5 + 0.5;        // Boyut: 0.5 - 3px
    const x = Math.random() * 100;                 // X pozisyonu: 0-100%
    const y = Math.random() * 100;                 // Y pozisyonu: 0-100%
    const duration = 2 + Math.random() * 4;      // Animasyon süresi: 2-6sn
    const delay = Math.random() * 4;               // Başlangıç gecikmesi: 0-4sn
    const opacity = 0.1 + Math.random() * 0.4;     // Opaklık: 0.1-0.5

    star.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${x}%;
      top: ${y}%;
      animation-duration: ${duration}s;
      animation-delay: ${delay}s;
      opacity: ${opacity};
    `;

    container.appendChild(star);
  }
}


// ==================== LEVEL UP GÖSTERİCİ ====================

/**
 * Seviye atlama ekran overlay'ini gösterir
 * 2 saniye sonra otomatik kapanır, Promise döndürür
 * @param {number} level - Yeni seviye numarası
 * @returns {Promise} Overlay kapandığında resolve olur
 */
function showLevelUp(level) {
  return new Promise((resolve) => {
    const overlay = document.getElementById('levelup-overlay');
    const text = document.getElementById('levelup-text');

    // Elementler yoksa hemen resolve et
    if (!overlay || !text) { resolve(); return; }

    // Seviye metnini güncelle ve overlay'i göster
    text.textContent = `SEVİYE ${level}`;
    overlay.style.display = 'flex';

    // 2 saniye sonra gizle ve Promise'i çöz
    setTimeout(() => {
      overlay.style.display = 'none';
      resolve();
    }, 2000);
  });
}


// ==================== TEMA SİSTEMİ ====================

// Aktif tema global değişkeni (diğer modüllerden erişim için)
window.currentTheme = "theme-neon";

/**
 * Oyun temasını değiştirir ve global değişkeni günceller
 * CSS sınıfı değişimi ile tüm renkler otomatik uygulanır
 * @param {string} theme - Tema sınıf adı ('theme-neon', 'theme-red', 'theme-purple')
 */
function setTheme(theme) {
  // Body elementine tema sınıfını uygula (diğer sınıfları değiştirir)
  document.body.className = theme;

  // Global tema değişkenini güncelle (particles.js, sound.js erişimi için)
  window.currentTheme = theme;

  try {
    localStorage.setItem("selectedTheme", theme);  // Tercihi kalıcı sakla
  } catch (e) {}
}

/**
 * Sayfa açıldığında kaydedilmiş temayı localStorage'dan yükler
 * Kayıt yoksa varsayılan 'theme-neon' kullanır
 */
function loadTheme() {
  let theme = "theme-neon";  // Varsayılan tema

  try {
    const saved = localStorage.getItem("selectedTheme");
    if (saved) theme = saved;
  } catch (e) {}

  setTheme(theme);
}

// Sayfa DOM yüklendiğinde otomatik tema yükleme
window.addEventListener("DOMContentLoaded", loadTheme);