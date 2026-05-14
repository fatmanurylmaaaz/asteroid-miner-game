/*
============================================================
 ASTEROID MINER — Ana Oyun Motoru (game.js) 
============================================================

Bu modül, oyunun ana motorunu ve tüm oyun mantığını içerir:

İçerdiği bölümler:
- Oyun durumu yönetimi (score, level, pause, running)
- Canvas API ile oyun objelerinin çizimi (render)
- AI zorluk ayarı (adaptif zorluk sistemi)
- Skor, combo, seviye ve can sistemi
- Oyun döngüsü (game loop — requestAnimationFrame)
- Parallax yıldız arka plan sistemi
- Objelerin spawn, yaşam süresi ve çarpışma kontrolü
- Boss asteroid mekanikleri
- Görev sistemi (mission system)
- Countdown ve hoş geldin animasyonları
- Menü arka plan animasyonu (mini oyun sahnesi)
- Tema sistemi entegrasyonu
- Ses/müzik ayarları entegrasyonu
- Skor kaydetme ve derecelendirme

Kullanılan teknolojiler:
- HTML5 Canvas API (2D rendering context)
- requestAnimationFrame (60 FPS oyun döngüsü)
- Web Audio API (ses efektleri — sound.js üzerinden)
- LocalStorage (skor kaydı ve tema tercihi)
- CSS Custom Properties (tema renkleri)

Bağımlılıklar:
- rocket.js    → Rocket sınıfı
- asteroid.js  → Asteroid sınıfı ve spawn fonksiyonu
- mineral.js   → Mineral sınıfı
- powerup.js   → PowerUp sınıfı
- particles.js → ParticleSystem sınıfı
- sound.js     → SoundSystem modülü
- ui.js        → ScreenManager, HUD, ScoreManager

Canvas API, tarayıcıda 2D grafik çizmek için kullanılan
güçlü bir JavaScript API'sidir. getContext('2d') ile
2D render context'i alınır.

============================================================
*/

/**
 * game.js — Ana oyun döngüsü
 * Tüm oyun sistemlerini bir araya getirir
 */

// ==================== OYUN DURUMU ====================
/**
 * Game Modülü
 * Oyunun ana motoru — tüm oyun mantığı ve render işlemleri
 * bu modülde yönetilir. IIFE (Immediately Invoked Function
 * Expression) pattern kullanılarak kapsüllenmiştir.
 *
 * Dışarıya sadece { endGame } fonksiyonu export edilir.
 * Diğer fonksiyonlar modül içinde private kalır.
 */
const Game = (() => {

  // ============================================================
  // 1) CANVAS VE CONTEXT
  // ============================================================
  // Oyun canvas'ı ve 2D render context'i.
  // Canvas boyutları pencere boyutuna göre dinamik ayarlanır.
  // W, H: Canvas genişlik ve yüksekliği (piksel)
  // ============================================================
  let canvas, ctx;
  let W, H;

  // ============================================================
  // 2) OYUN NESNELERİ
  // ============================================================
  // Tüm oyun objeleri burada tutulur. Her frame'de güncellenir
  // ve çizilir.
  //
  // rocket: Oyuncu roketi (Rocket sınıfı örneği)
  // asteroids: Aktif asteroid listesi
  // bullets: Aktif mermi listesi
  // minerals: Aktif mineral listesi
  // powerups: Aktif power-up listesi
  // particles: Partikül efekt sistemi (ParticleSystem sınıfı)
  // ============================================================
  let rocket;
  let asteroids  = [];
  let bullets    = [];
  let minerals   = [];
  let powerups   = [];
  let particles;

  // ============================================================
  // 3) PARALLAX YILDIZ KATMANLARI
  // ============================================================
  // 3 katmanlı parallax yıldız sistemi:
  // - Arka katman: Yavaş hareket, küçük yıldızlar
  // - Orta katman: Orta hız, orta boy yıldızlar
  // - Ön katman: Hızlı hareket, büyük yıldızlar
  //
  // Roket hareket ettikçe yıldızlar ters yönde kayar,
  // derinlik hissi yaratır.
  // ============================================================
  let starLayers = [];

  // ============================================================
  // 4) OYUN DEĞİŞKENLERİ (OYUN DURUMU)
  // ============================================================
  // Temel oyun durum değişkenleri:
  //
  // score: Toplam puan
  // level: Mevcut seviye (1'den başlar)
  // paused: Oyun duraklatıldı mı?
  // running: Oyun aktif mi?
  // pilotName: Oyuncu adı
  // gameTime: Toplam oyun süresi (saniye)
  // survivalTimer: Hayatta kalma bonusu sayacı (30s)
  // asteroidsKilled: Yok edilen asteroid sayısı
  // mineralsCollected: Toplanan mineral sayısı
  // damageTaken: Alınan toplam hasar sayısı
  //
  // Countdown değişkenleri:
  // countdownActive: Countdown gösteriliyor mu?
  // countdownValue: Gösterilen değer ("3", "2", "1", "BAŞLA")
  // countdownShake: Ekran sarsıntı şiddeti
  // countdownFlash: Ekran flash opaklığı
  // countdownScale: Metin ölçeği
  // countdownPulse: Pulse animasyonu zaman damgası
  //
  // Boss değişkenleri:
  // bossActive: Boss aktif mi?
  // bossWarning: Boss uyarısı gösteriliyor mu?
  // bossLevelTriggered: Hangi seviyede boss tetiklendi
  // ============================================================
  let score        = 0;
  let level        = 1;
  let paused       = false;
  let running      = false;
  let pilotName    = 'Pilot';
  let countdownActive = false;
  let countdownValue = '';
  let welcomeMessageActive = false;
  let countdownShake = 0;
  let countdownFlash = 0;
  let countdownScale = 1;
  let countdownPulse = 0;
  let lastTime     = 0;
  let lastDamageTime = 0;
  let gameTime     = 0;   // Toplam oyun süresi
  let survivalTimer = 0;  // Hayatta kalma bonusu sayacı
  let asteroidsKilled = 0;
  let mineralsCollected = 0;

  let damageTaken = 0;

  let missionSet = 1;
  let missionStartTime = 0;
  let missionStartAsteroids = 0;
  let missionStartMinerals = 0;
  let missionStartDamage = 0;

  let bossActive = false;
  let bossWarning = false;
  let bossLevelTriggered = 0;

  let missions = {
    asteroids: false,
    minerals: false,
    survive: false
  };

  // ============================================================
  // 5) COMBO SİSTEMİ
  // ============================================================
  // Arka arkaya asteroid vurulduğunda combo çarpanı artar.
  // COMBO_WINDOW (5 saniye) içinde yeni vuruş yapılmazsa
  // combo sıfırlanır.
  //
  // combo: Mevcut combo sayısı
  // comboTimer: Combo penceresi geri sayımı
  // ============================================================
  let combo        = 0;
  let comboTimer   = 0;
  const COMBO_WINDOW = 5; // saniye

  // ============================================================
  // 6) ATEŞ SİSTEMİ
  // ============================================================
  // shootCooldown: Bir sonraki atışa kadar kalan süre
  // SHOOT_INTERVAL: Normal ateş aralığı (saniye)
  // RAPID_INTERVAL: Hızlı ateş (rapid fire) aralığı
  //
  // SPACE tuşu basılı tutulduğunda otomatik ateşler.
  // ============================================================
  let shootCooldown = 0;
  const SHOOT_INTERVAL = 0.22; // saniye
  const RAPID_INTERVAL = 0.10;

  // ============================================================
  // 7) SEVİYE SİSTEMİ
  // ============================================================
  // nextLevelScore: Bir sonraki seviye için gereken puan
  // levelingUp: Şu an seviye atlama animasyonu mu gösteriliyor?
  // asteroidSpawnTimer: Bir sonraki asteroid spawn'una kadar süre
  // asteroidSpawnInterval: Asteroid spawn aralığı (seviye ile azalır)
  //
  // Seviye arttıkça:
  // - Gereken puan artar (2.2x çarpan)
  // - Asteroidler daha sık spawn olur
  // - Asteroid hızı artar
  // ============================================================
  let nextLevelScore = 500;
  let levelingUp     = false;
  let asteroidSpawnTimer = 0;
  let asteroidSpawnInterval = 3.5;

  // ============================================================
  // 8) POWER-UP SPAWN
  // ============================================================
  // Belirli aralıklarla rastgele power-up spawn edilir.
  // %35 ihtimalle yakıt kapsülü, %65 ihtimalle normal power-up.
  // ============================================================
  let powerupSpawnTimer = 0;
  let powerupSpawnInterval = 14;

  // ============================================================
  // 9) KLAVYE DURUMU
  // ============================================================
  // keys: Basılı tutulan tuşların durumu (true/false)
  // onKeyDown: Tuş basma olayı dinleyicisi
  // onKeyUp: Tuş bırakma olayı dinleyicisi
  //
  // Desteklenen tuşlar:
  // W / ↑ : İleri itiş
  // A / ← : Sola dönüş
  // D / → : Sağa dönüş
  // SPACE : Ateş
  // P     : Duraklat / Devam
  // ESC   : Duraklatılmışsa devam
  // ============================================================
  const keys = {};

  // ============================================================
  // 10) YAKIN GEÇİŞ BONUSU (NEAR MISS)
  // ============================================================
  // Roket bir asteroide çok yaklaşıp çarpmazsa bonus puan verilir.
  // NEAR_MISS_DISTANCE: Bonus mesafe eşiği (piksel)
  // NEAR_MISS_SCORE: Verilen bonus puan
  // ============================================================
  const NEAR_MISS_DISTANCE = 55;
  const NEAR_MISS_SCORE = 25;

  // ========================= BAŞLATMA =========================
  // ============================================================
  // 11) BAŞLATMA FONKSİYONU (init)
  // ============================================================
  // Oyunun başlangıç ayarlarını yapar:
  // - Canvas ve context alır
  // - Pencere boyutlandırma olayını dinler
  // - Klavye olaylarını bağlar
  // - Tüm menü butonlarına click dinleyicileri ekler
  // - Tema butonlarını ayarlar
  // - Müzik butonlarını ayarlar
  // - Ses/müzik toggle butonlarını ayarlar
  // - Kullanıcı adı ekranı olaylarını bağlar
  // - Pause ve Game Over butonlarını ayarlar
  // - Yıldız arka planlarını oluşturur
  // - Menü animasyonunu başlatır
  // - İlk ekranı (Ana Menü) gösterir
  //
  // DOMContentLoaded olayı ile otomatik çağrılır.
  // ============================================================

  function init() {
    canvas = document.getElementById('gameCanvas');
    ctx    = canvas.getContext('2d');
    particles = new ParticleSystem();

    // Canvas boyutlandırma
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Klavye olayları
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup',   e => { keys[e.key] = false; });

    // Buton olayları - Menü
    // ==================== MENÜ BUTONLARI ====================
    // Ana menü butonlarına click olay dinleyicileri eklenir.
    // Her buton SoundSystem.init() ile sesi başlatır ve
    // SoundSystem.click() ile tıklama sesi çalar.
    // ============================================================

    // 🚀 OYUNA BAŞLA butonu
    document.getElementById('btn-start').addEventListener('click', () => {
      SoundSystem.init();
      SoundSystem.click();
      showUsernameScreen();
    });

    // 🏆 SKORLAR butonu
    document.getElementById('btn-scores').addEventListener('click', () => {
      SoundSystem.init();
      SoundSystem.click();
      renderScoreTable();
      ScreenManager.show('screen-scores');
    });

    // ❓ NASIL OYNANIR butonu
    document.getElementById('btn-help').addEventListener('click', () => {
      SoundSystem.init();
      SoundSystem.click();
      ScreenManager.show('screen-help');
    });

    // Geri butonları
    document.getElementById('btn-help-back').addEventListener('click', () => {
      SoundSystem.click();
      ScreenManager.show('screen-menu');
    });

    document.getElementById('btn-scores-back').addEventListener('click', () => {
      SoundSystem.click();
      ScreenManager.show('screen-menu');
    });

    // Skorları temizle butonu
    document.getElementById('btn-clear-scores').addEventListener('click', () => {
      if (confirm('Tüm skorlar silinsin mi?')) {
        ScoreManager.clear();
        renderScoreTable();
      }
    });

    // Ses ayarını yükle
    SoundSystem.loadSettings();

    // Ayarlar butonu
    document.getElementById('btn-settings').addEventListener('click', () => {
      SoundSystem.init();
      SoundSystem.click();
      ScreenManager.show('screen-settings');
    });

    // Ayarlardan ana menüye dön
    document.getElementById('btn-settings-back').addEventListener('click', () => {
      SoundSystem.click();
      ScreenManager.show('screen-menu');
    });

    // 🎨 Tema butonları
    // ====================== TEMA BUTONLARI ======================
    // 6 farklı tema butonu. Her biri setTheme() ve highlightTheme()
    // fonksiyonlarını çağırır. Tema tercihi localStorage'da saklanır.
    // ============================================================
    document.getElementById('btn-theme-neon').addEventListener('click', () => {
      setTheme('theme-neon');
      highlightTheme('theme-neon');
    });

    document.getElementById('btn-theme-red').addEventListener('click', () => {
      setTheme('theme-red');
      highlightTheme('theme-red');
    });

    document.getElementById('btn-theme-purple').addEventListener('click', () => {
      setTheme('theme-purple');
      highlightTheme('theme-purple');
    });

    document.getElementById('btn-theme-green').addEventListener('click', () => {
      setTheme('theme-green');
      highlightTheme('theme-green');
    });

    document.getElementById('btn-theme-gold').addEventListener('click', () => {
      setTheme('theme-gold');
      highlightTheme('theme-gold');
    });

    document.getElementById('btn-theme-dark').addEventListener('click', () => {
      setTheme('theme-dark');
      highlightTheme('theme-dark');
    });
    
    // Müzik seçimi
    // ==================== MÜZİK SEÇİM BUTONLARI ====================
    // 6 farklı müzik türü. Her biri SoundSystem.setMusicMode() ile
    // müzik modunu değiştirir. Eğer müzik açıksa preview çalar.
    // ===============================================================
    const ambientBtn = document.getElementById('btn-music-ambient');
    const scifiBtn = document.getElementById('btn-music-scifi');
    const cosmicBtn = document.getElementById('btn-music-cosmic');
    const electroBtn = document.getElementById('btn-music-electro');
    const actionBtn = document.getElementById('btn-music-action');
    const arcadeBtn = document.getElementById('btn-music-arcade');

    ambientBtn.addEventListener('click', () => {
      SoundSystem.setMusicMode('ambient');
      highlightMusic('ambient');

      if (SoundSystem.isMusicEnabled()) {
        SoundSystem.previewMusic('ambient');
      }
    });

    scifiBtn.addEventListener('click', () => {
      SoundSystem.setMusicMode('scifi');
      highlightMusic('scifi');

      if (SoundSystem.isMusicEnabled()) {
        SoundSystem.previewMusic('scifi');
      }
    });

    cosmicBtn.addEventListener('click', () => {
      SoundSystem.setMusicMode('cosmic');
      highlightMusic('cosmic');

      if (SoundSystem.isMusicEnabled()) {
        SoundSystem.previewMusic('cosmic');
      }
    });

    electroBtn.addEventListener('click', () => {
    SoundSystem.setMusicMode('electro');
    highlightMusic('electro');

    if (SoundSystem.isMusicEnabled()) {
      SoundSystem.previewMusic('electro');
    }
  });

  actionBtn.addEventListener('click', () => {
    SoundSystem.setMusicMode('action');
    highlightMusic('action');

    if (SoundSystem.isMusicEnabled()) {
      SoundSystem.previewMusic('action');
    }
  });

  arcadeBtn.addEventListener('click', () => {
    SoundSystem.setMusicMode('arcade');
    highlightMusic('arcade');

    if (SoundSystem.isMusicEnabled()) {
      SoundSystem.previewMusic('arcade');
    }
  });

    // ==================== SES/MÜZİK TOGGLE BUTONLARI ====================
    // Ses aç/kapa ve müzik aç/kapa butonları.
    // updateSoundButton() ve updateMusicButton() ile buton metni güncellenir.
    // ====================================================================
    const soundBtn = document.getElementById('btn-sound-toggle');
    updateSoundButton();
    highlightMusic(SoundSystem.getMusicMode());

    highlightTheme(window.currentTheme || 'theme-neon');

    soundBtn.addEventListener('click', () => {
      SoundSystem.init();
      const enabled = SoundSystem.toggle();
      updateSoundButton();

      if (enabled) {
        SoundSystem.click();
      }
    });

    const musicToggleBtn = document.getElementById('btn-music-toggle');
    updateMusicButton();

    musicToggleBtn.addEventListener('click', () => {
      SoundSystem.init();
      const musicOn = SoundSystem.toggleMusic();
      updateMusicButton();
      highlightMusic(SoundSystem.getMusicMode());

      if (musicOn) {
        SoundSystem.click();

        if (running && !paused) {
          SoundSystem.startBackgroundMusic();
        }
      }
    });

    // ==================== KULLANICI ADI EKRANI ====================
    // Oyuncu adı girişi ve doğrulama.
    // Enter tuşu ile de onaylanabilir.
    // ==============================================================
    document.getElementById('btn-username-ok').addEventListener('click', () => {
      const val = document.getElementById('input-username').value.trim();
      if (!val) {
        document.getElementById('username-error').textContent = 'Lütfen bir isim gir!';
        return;
      }
      pilotName = val;
      startGame();
    });
    document.getElementById('input-username').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-username-ok').click();
    });
    document.getElementById('btn-username-back').addEventListener('click', () => {
      SoundSystem.click();
      ScreenManager.show('screen-menu');
    });

    // ==================== PAUSE BUTONLARI ====================
    // Duraklatma overlay'i içindeki butonlar.
    // =========================================================
    document.getElementById('btn-resume').addEventListener('click', () => {
      SoundSystem.click();
      resumeGame();
    });

    document.getElementById('btn-menu-from-pause').addEventListener('click', () => {
      SoundSystem.click();
      endGame(false);
      ScreenManager.show('screen-menu');

      setTimeout(() => {
        initMenuActionAnimation();
        requestAnimationFrame(menuLoop);
      }, 50);
    });

    // ==================== GAME OVER BUTONLARI ====================
    // Oyun bitti ekranındaki butonlar.
    // =============================================================
    document.getElementById('btn-play-again').addEventListener('click', () => {
      SoundSystem.click();
      startGame();
    });
    document.getElementById('btn-go-menu').addEventListener('click', () => {
      SoundSystem.click();
      ScreenManager.show('screen-menu');

      setTimeout(() => {
        initMenuActionAnimation();
        requestAnimationFrame(menuLoop);
      }, 50);
    });

    // Yıldız arka planları oluştur
    // ==================== YILDIZ ARKA PLANLARI ====================
    // Tüm ekranlar için yıldız arka planı oluşturur.
    // Her ekran kendi stars-bg div'ine sahiptir.
    // 100 yıldız her bir ekran için oluşturulur.
    // ==============================================================
    ['menu-stars','username-stars','help-stars','scores-stars','settings-stars','gameover-stars'].forEach(id => {
        createStarBackground(id, 100);
    });

    // Menü aksiyon animasyonu
    // ==================== MENÜ ANİMASYONU ====================
    // Ana menüde arka planda mini oyun sahnesi gösterilir.
    // Roket asteroid ateş eder, patlar, mineral düşer.
    // Sonsuz döngüde tekrarlanır.
    // =========================================================
    initMenuActionAnimation();

    // İlk ekran: Ana Menü
    ScreenManager.show('screen-menu');

    // Menü animasyon döngüsünü başlat
    requestAnimationFrame(menuLoop);

    // Aktif müzik modunu vurgula
    highlightMusic(SoundSystem.getMusicMode());
  }

  // ============================================================
  // 12) CANVAS BOYUTLANDIRMA
  // ============================================================
  // Pencere boyutu değiştiğinde canvas'ı yeniden boyutlandırır.
  // W ve H değişkenleri güncellenir.
  // ============================================================
  function resizeCanvas() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  // =======================  MENÜ DÖNGÜSÜ ======================= 
  // =============================================================
  // 13) MENÜ ANİMASYONU (MENU ACTION ANIMATION)
  // =============================================================
  // Ana menüde arka planda çalışan mini oyun sahnesi.
  // Roket sola bakan, asteroid sağda duran bir sahne.
  // Roket periyodik olarak ateş eder, asteroid patlar,
  // parçalanır ve mineraller düşer. Sonsuz döngü.
  //
  // Değişkenler:
  // menuCanvas, menuCtx: Menü canvas'ı ve context'i
  // menuRocket, menuAsteroid: Menüdeki roket ve asteroid
  // menuBullets: Menü mermileri
  // menuMinerals: Menü mineralleri
  // menuDebris: Patlama parçaları
  // menuSmoke: Roket dumanı
  // menuTimer: Animasyon frame sayacı
  // menuDestroyed: Asteroid patladı mı?
  // =============================================================
  let menuCanvas, menuCtx;
  let menuRocket, menuAsteroid;
  let menuBullets = [];
  let menuMinerals = [];
  let menuDebris = [];
  let menuSmoke = [];
  let menuTimer = 0;
  let menuDestroyed = false;

  /**
   * Menü animasyonunu başlatır.
   * Canvas boyutlarını alır, roketi ve asteroidi oluşturur.
   */
  function initMenuActionAnimation() {
    menuCanvas = document.getElementById('menu-action-canvas');
    if (!menuCanvas) return;

    menuCtx = menuCanvas.getContext('2d');

    const rect = menuCanvas.getBoundingClientRect();
    menuCanvas.width = rect.width;
    menuCanvas.height = rect.height;

    // Roket sağda, sola bakacak şekilde
    menuRocket = new Rocket(menuCanvas.width * 0.78, menuCanvas.height * 0.62);
    menuRocket.angle = Math.PI; // sola baksın

    resetMenuAsteroid();

    menuBullets = [];
    menuMinerals = [];
    menuDebris = [];
    menuSmoke = [];
    menuTimer = 0;
    menuDestroyed = false;
  }

  /**
   * Menü asteroidini sıfırlar (patladıktan sonra tekrar oluşturur).
   */
  function resetMenuAsteroid() {
    menuAsteroid = spawnAsteroid(
      menuCanvas.width,
      menuCanvas.height,
      'large',
      0,
      menuCanvas.width * 0.18,
      menuCanvas.height * 0.62
    );

    menuAsteroid.x = menuCanvas.width * 0.18;
    menuAsteroid.y = menuCanvas.height * 0.62;
    menuAsteroid.vx = 0;
    menuAsteroid.vy = 0;
    menuAsteroid.rotation = 0;
    menuAsteroid.rotSpeed = 0;
  }

  /**
   * Roket motor dumanı spawn eder.
   */
  function spawnMenuSmoke() {
    menuSmoke.push({
      x: menuRocket.x + 22,
      y: menuRocket.y + (Math.random() - 0.5) * 8,
      r: 4 + Math.random() * 7,
      alpha: 0.35,
      vx: 0.6 + Math.random() * 1.2,
      vy: (Math.random() - 0.5) * 0.4
    });
  }

    /**
   * Patlama efekti oluşturur (parçacıklar + mineraller).
   * @param {number} x - Patlama X koordinatı
   * @param {number} y - Patlama Y koordinatı
   */
  function spawnMenuExplosion(x, y) {
    // Patlama parçacıkları
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.5 + Math.random() * 4;

      menuDebris.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 3 + Math.random() * 7,
        alpha: 1,
        color: i % 2 === 0 ? '#d2691e' : '#ff9f43'
      });
    }

    // Mineraller
    for (let i = 0; i < 4; i++) {
      const type = randomMineralType();
      const m = new Mineral(
        x + (Math.random() - 0.5) * 30,
        y + (Math.random() - 0.5) * 30,
        type
      );

      m.life = 999;
      m.vx *= 0.35;
      m.vy *= 0.35;

      menuMinerals.push(m);
    }
  }

  /**
   * Menü animasyon döngüsü.
   * requestAnimationFrame ile ~60 FPS çalışır.
   * Oyun aktif olduğunda durur.
   */
  function menuLoop(ts) {
    if (running) return;

    requestAnimationFrame(menuLoop);

    if (!menuCtx || !menuRocket || !menuAsteroid) return;

    menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height);

    menuTimer++;

    // Roket dumanı / motor izi
    if (menuTimer % 3 === 0) {
      spawnMenuSmoke();
    }

    // Duman partiküllerini güncelle ve çiz
    for (let i = menuSmoke.length - 1; i >= 0; i--) {
      const p = menuSmoke[i];

      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.012;
      p.r += 0.12;

      if (p.alpha <= 0) {
        menuSmoke.splice(i, 1);
        continue;
      }

      menuCtx.save();
      menuCtx.globalAlpha = p.alpha;
      menuCtx.fillStyle = '#cfd8dc';
      menuCtx.shadowBlur = 10;
      menuCtx.shadowColor = '#ffffff';
      menuCtx.beginPath();
      menuCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      menuCtx.fill();
      menuCtx.restore();
    }

    // Roket ateşi (yanan motor efekti)
    menuCtx.save();
    menuCtx.fillStyle = '#ff9f43';
    menuCtx.shadowBlur = 18;
    menuCtx.shadowColor = '#ff6b35';
    menuCtx.beginPath();
    menuCtx.arc(menuRocket.x + 20, menuRocket.y, 7 + Math.sin(menuTimer * 0.25) * 2, 0, Math.PI * 2);
    menuCtx.fill();
    menuCtx.restore();

    // Roket çiz
    menuRocket.draw(menuCtx);

    // Belirli aralıkla ateş et
    if (!menuDestroyed && menuTimer % 28 === 0) {
      menuBullets.push(
        new Bullet(
          menuRocket.x - 25,
          menuRocket.y,
          Math.PI,
          0,
          0
        )
      );
    }

    // Mermileri güncelle ve çiz
    for (let i = menuBullets.length - 1; i >= 0; i--) {
      const b = menuBullets[i];
      b.update(1 / 60, menuCanvas.width, menuCanvas.height);
      b.draw(menuCtx);

      const dx = b.x - menuAsteroid.x;
      const dy = b.y - menuAsteroid.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (!menuDestroyed && dist < menuAsteroid.radius + b.radius) {
        menuDestroyed = true;
        menuBullets.splice(i, 1);
        spawnMenuExplosion(menuAsteroid.x, menuAsteroid.y);
        continue;
      }

      if (!b.alive) {
        menuBullets.splice(i, 1);
      }
    }

    // Asteroid çiz (patlamadıysa)
    if (!menuDestroyed) {
      menuAsteroid.draw(menuCtx);
    }

    // Patlama parçaları
    for (let i = menuDebris.length - 1; i >= 0; i--) {
      const d = menuDebris[i];

      d.x += d.vx;
      d.y += d.vy;
      d.alpha -= 0.012;

      if (d.alpha <= 0) {
        menuDebris.splice(i, 1);
        continue;
      }

      menuCtx.save();
      menuCtx.globalAlpha = d.alpha;
      menuCtx.fillStyle = d.color;
      menuCtx.shadowBlur = 12;
      menuCtx.shadowColor = '#ff6b35';
      menuCtx.beginPath();
      menuCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      menuCtx.fill();
      menuCtx.restore();
    }

    // Mineralleri güncelle ve çiz
    for (const m of menuMinerals) {
      m.update(1 / 60);
      m.draw(menuCtx);
    }

    // Sürekli döngü , 260 frame sonra döngüyü sıfırla
    if (menuTimer > 260) {
      resetMenuAsteroid();
      menuBullets = [];
      menuMinerals = [];
      menuDebris = [];
      menuTimer = 0;
      menuDestroyed = false;
    }
  }

  // ============================================================
  // 14) MÜZİK VURGULAMA (HIGHLIGHT MUSIC)
  // ============================================================
  // Seçili müzik moduna göre ilgili butona 'music-active' sınıfı
  // ekler. Diğer butonlardan sınıfı kaldırır.
  // CSS'te .music-active glow efekti tanımlanmıştır.
  // ============================================================
  function highlightMusic(mode) {
    const buttons = [
      { id: 'btn-music-ambient', mode: 'ambient' },
      { id: 'btn-music-scifi', mode: 'scifi' },
      { id: 'btn-music-cosmic', mode: 'cosmic' },
      { id: 'btn-music-electro', mode: 'electro' },
      { id: 'btn-music-action', mode: 'action' },
      { id: 'btn-music-arcade', mode: 'arcade' }
    ];

    buttons.forEach(btn => {
      const el = document.getElementById(btn.id);
      if (!el) return;

      if (SoundSystem.isMusicEnabled() && btn.mode === mode) {
        el.classList.add('music-active');
      } else {
        el.classList.remove('music-active');
      }
    });
  }

  // ============================================================
  // 15) TEMA VURGULAMA (HIGHLIGHT THEME)
  // ============================================================
  // Seçili temaya göre ilgili butona 'theme-active' sınıfı ekler.
  // CSS'te .theme-active glow efekti tanımlanmıştır.
  // ============================================================
  function highlightTheme(mode) {
    const buttons = [
      { id: 'btn-theme-neon', mode: 'theme-neon' },
      { id: 'btn-theme-red', mode: 'theme-red' },
      { id: 'btn-theme-purple', mode: 'theme-purple' },
      { id: 'btn-theme-green', mode: 'theme-green' },
      { id: 'btn-theme-gold', mode: 'theme-gold' },
      { id: 'btn-theme-dark', mode: 'theme-dark' }
    ];

    buttons.forEach(btn => {
      const el = document.getElementById(btn.id);
      if (!el) return;

      if (btn.mode === mode) {
        el.classList.add('theme-active');
      } else {
        el.classList.remove('theme-active');
      }
    });
  }

  // ============================================================
  // 16) TEMA AYARLAMA (SET THEME)
  // ============================================================
  // Belirtilen tema adına göre body class'ını günceller.
  // Önceki tüm tema class'larını kaldırır, yenisini ekler.
  // Tercih localStorage'da saklanır.
  // ============================================================
  function setTheme(themeName) {
    document.body.classList.remove(
      'theme-neon',
      'theme-red',
      'theme-purple',
      'theme-green',
      'theme-gold',
      'theme-dark'
    );

    document.body.classList.add(themeName);
    window.currentTheme = themeName;
    localStorage.setItem('asteroidMiner_theme', themeName);
  }

  // ============================================================
  // 17) KULLANICI ADI EKRANI
  // ============================================================
  // Kullanıcı adı giriş ekranını gösterir.
  // Input alanını temizler, hata mesajını sıfırlar.
  // 100ms sonra input'a focus verir (geçiş animasyonu sonrası).
  // ============================================================
  function showUsernameScreen() {
    document.getElementById('input-username').value = '';
    document.getElementById('username-error').textContent = '';
    ScreenManager.show('screen-username');
    setTimeout(() => document.getElementById('input-username').focus(), 100);
  }

  // ============================================================
  // 18) SES/MÜZİK BUTON GÜNCELLEME
  // ============================================================
  // Ses ve müzik butonlarının metnini duruma göre günceller.
  // ============================================================
  function updateSoundButton() {
    const btn = document.getElementById('btn-sound-toggle');
    if (!btn) return;

    if (SoundSystem.isEnabled()) {
      btn.textContent = '🔊 Ses Açık';
    } else {
      btn.textContent = '🔇 Ses Kapalı';
    }
  }

  function updateMusicButton() {
    const btn = document.getElementById('btn-music-toggle');
    if (!btn) return;

    if (SoundSystem.isMusicEnabled()) {
      btn.textContent = '🎵 Müzik Açık';
    } else {
      btn.textContent = '🎵 Müzik Kapalı';
    }
  }
  
  // ============================================================
  // 19) TEMA RENKLERİ (GET THEME COLORS)
  // ============================================================
  // Aktif temaya göre roket, partikül ve iz renklerini döndürür.
  // Her tema için farklı renk paleti tanımlanmıştır.
  //
  // Dönüş değeri: { rocket, particle, trail }
  // ============================================================
  function getThemeColors() {
    switch (window.currentTheme) {
      case "theme-red":
        return {
          rocket: "#ff3c3c",
          particle: "#ff6b6b",
          trail: "#ff8c42"
        };

      case "theme-purple":
        return {
          rocket: "#b366ff",
          particle: "#d1a3ff",
          trail: "#ff4d9d"
        };

      case "theme-green":
        return {
          rocket: "#00ff9c",
          particle: "#66ffc7",
          trail: "#00e676"
        };

      case "theme-gold":
        return {
          rocket: "#ffd700",
          particle: "#fff176",
          trail: "#ffb300"
        };

      case "theme-dark":
        return {
          rocket: "#9ca3af",
          particle: "#cbd5e1",
          trail: "#6b7280"
        };

      default:
        return {
          rocket: "#00e5ff",
          particle: "#66f7ff",
          trail: "#00ffc3"
        };
    }
  }

  // ============================================================
  // 20) OYUN BAŞLATMA (START GAME)
  // ============================================================
  // Oyunu sıfırlar ve başlatır. Tüm değişkenleri ilk değerlerine
  // döndürür, yeni oyun objeleri oluşturur, HUD'u günceller,
  // countdown animasyonunu başlatır.
  //
  // Sıfırlanan değerler:
  // - Skor, seviye, combo, zaman
  // - Asteroid, mineral, power-up listeleri
  // - Görev sistemi
  // - Boss durumu
  //
  // Oluşturulan objeler:
  // - Parallax yıldızlar
  // - Roket (ekran ortasında)
  // - İlk asteroidler (4 adet)
  //
  // Countdown: 3 → 2 → 1 → BAŞLA (her biri 800ms)
  // ============================================================
  function startGame() {
    // Tüm oyun değişkenlerini sıfırla
    score             = 0;
    level             = 1;
    paused            = false;
    running           = true;
    gameTime          = 0;
    survivalTimer     = 0;
    asteroidsKilled   = 0;
    mineralsCollected = 0;
    lastDamageTime = 0;
    damageTaken = 0;

    // Görev sistemi sıfırla
    missionSet = 1;
    missionStartTime = 0;
    missionStartAsteroids = 0;
    missionStartMinerals = 0;
    missionStartDamage = 0;

    missions = {
      asteroids: false,
      minerals: false,
      survive: false
    };

    // Combo ve ateş sıfırla
    combo             = 0;
    comboTimer        = 0;
    shootCooldown     = 0;

    // Spawn zamanlayıcılar sıfırla
    asteroidSpawnTimer = 0;
    asteroidSpawnInterval = 3.5;
    powerupSpawnTimer = 0;

    // Seviye hedefi sıfırla
    nextLevelScore    = 500;
    levelingUp        = false;
    countdownShake = 0;
    countdownFlash = 0;

    // Tüm obje listelerini temizle
    asteroids  = [];
    bullets    = [];
    minerals   = [];
    powerups   = [];
    particles.clear();
    Object.keys(keys).forEach(k => keys[k] = false);

    // Parallax yıldız katmanları oluştur
    createParallaxStars();

    // Roket - ekran ortasında başla
    rocket = new Rocket(W / 2, H / 2);

    // Aktif tema rengini rokete uygula (bunu daha sonra değiştirdim roketi tek renk yaptım.)
    const theme = getThemeColors();
    rocket.color = theme.rocket;
    rocket.trailColor = theme.trail;

    // HUD'u başlat ve güncelle
    HUD.init();
    HUD.setPilot(pilotName);
    HUD.setScore(0);
    HUD.setLevel(1);
    HUD.setLives(3);
    HUD.setFuel(1);
    HUD.setCombo(0);
    HUD.setPowerup('');

    // Görev panelini sıfırla
    const mAst = document.getElementById('mission-asteroids');
    const mMin = document.getElementById('mission-minerals');
    const mSur = document.getElementById('mission-survive');
    const panelTitle = document.querySelector('#mission-panel .mission-title');

    if (panelTitle) panelTitle.textContent = '🎯 GÖREV SETİ 1';

    if (mAst) {
      mAst.textContent = 'Asteroid: 0/5';
      mAst.classList.remove('done');
    }

    if (mMin) {
      mMin.textContent = 'Mineral: 0/3';
      mMin.classList.remove('done');
    }

    if (mSur) {
      mSur.textContent = 'Hasarsız kal: 0/20s';
      mSur.classList.remove('done');
    }

    // İlk asteroidleri spawn et (4 adet, güvenli mesafede)
    for (let i = 0; i < 4; i++) {
      spawnAsteroidSafe();
    }

    // Oyun ekranını göster
    ScreenManager.show('screen-game');
    document.getElementById('pause-overlay').style.display = 'none';
    document.getElementById('levelup-overlay').style.display = 'none';

    // Sesi başlat ve arka plan müziğini çal
    SoundSystem.init();
    SoundSystem.startBackgroundMusic();

    // Başlangıçta duraklat (countdown için)
    paused = true;
    welcomeMessageActive = true;
    countdownActive = false;
    countdownValue = '';
    countdownScale = 1;
    countdownPulse = 0;

    // Son zaman damgasını kaydet ve oyun döngüsünü başlat
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
    startCountdown();
  }

  // ======================= PARALLAX YILDIZLAR =======================
  // ==================================================================
  // 21) PARALLAX YILDIZLAR OLUŞTURMA
  // ==================================================================
  // 3 katmanlı parallax yıldız sistemi oluşturur.
  //
  // Katman 1 (Arka): 100 yıldız, yavaş hız, küçük, soluk
  // Katman 2 (Orta): 60 yıldız, orta hız, orta boy, orta opaklık
  // Katman 3 (Ön): 25 yıldız, hızlı, büyük, parlak
  //
  // Her yıldız: x, y, r (yarıçap), opacity, twinkleSpeed, twinklePhase
  // ==================================================================
  function createParallaxStars() {
    starLayers = [];
    // 3 katman: arka (yavaş), orta, ön (hızlı)
    const configs = [
      { count: 100, speed: 0.02, minR: 0.3, maxR: 0.8,  opacity: 0.3 },
      { count: 60,  speed: 0.05, minR: 0.8, maxR: 1.5,  opacity: 0.5 },
      { count: 25,  speed: 0.1,  minR: 1.5, maxR: 2.5,  opacity: 0.8 },
    ];
    configs.forEach(cfg => {
      const stars = [];
      for (let i = 0; i < cfg.count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: cfg.minR + Math.random() * (cfg.maxR - cfg.minR),
          opacity: cfg.opacity * (0.5 + Math.random() * 0.5),
          twinkleSpeed: 1 + Math.random() * 2,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
      starLayers.push({ stars, speed: cfg.speed });
    });
  }

  /**
   * Parallax yıldızları günceller.
   * Roket hızına göre ters yönde kaydırır (parallax efekti).
   * Ekran dışına çıkan yıldızları karşı taraftan geri getirir (sarma).
   * @param {number} dt - Delta time (saniye)
   */
  function updateParallaxStars(dt) {
    // Rokete göre paralaks: rocket hızıyla ters yönde kayar
    if (!rocket) return;
    starLayers.forEach(layer => {
      layer.stars.forEach(s => {
        s.x -= rocket.vx * layer.speed * dt;
        s.y -= rocket.vy * layer.speed * dt;
        s.twinklePhase += s.twinkleSpeed * dt;
        // Sarma
        if (s.x < 0) s.x += W;
        else if (s.x > W) s.x -= W;
        if (s.y < 0) s.y += H;
        else if (s.y > H) s.y -= H;
      });
    });
  }

  /**
   * Parallax yıldızları canvas'a çizer.
   * Her yıldız için twinkle (parlama) efekti uygulanır.
   */
  function drawParallaxStars() {
    starLayers.forEach(layer => {
      layer.stars.forEach(s => {
        const twinkle = 0.6 + Math.sin(s.twinklePhase) * 0.4;
        ctx.globalAlpha = s.opacity * twinkle;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    });
    ctx.globalAlpha = 1;
  }

  // ============================================================
  // 22) ANA OYUN DÖNGÜSÜ (GAME LOOP)
  // ============================================================
  // requestAnimationFrame ile ~60 FPS çalışan ana oyun döngüsü.
  //
  // İşleyiş:
  // 1. Delta time hesapla (ts - lastTime) / 1000
  //    Max 50ms limit (arka planda olunca takılmayı önler)
  // 2. Eğer duraklatılmadıysa update(dt) çağır
  // 3. Her durumda draw() çağır (render)
  // 4. Sonraki frame için requestAnimationFrame
  //
  // paused: true ise sadece çizim yapılır, güncelleme atlanır.
  // ============================================================
  function gameLoop(ts) {
    if (!running) return;

    const dt = Math.min((ts - lastTime) / 1000, 0.05); // Max 50ms (tab arka planda olunca)
    lastTime = ts;

    if (!paused) {
      update(dt);
    }
    draw();

    requestAnimationFrame(gameLoop);
  }

  // ============================================================
  // 23) GÜNCELLEME FONKSİYONU (UPDATE)
  // ============================================================
  // Her frame'de tüm oyun mantığını günceller:
  //
  // 1. Zamanlayıcıları güncelle (gameTime, survivalTimer)
  // 2. Hayatta kalma bonusu kontrolü (her 30s +100 puan)
  // 3. Ateş kontrolü (SPACE tuşu + shootCooldown)
  // 4. Roket güncelleme (hareket, yakıt, güçlendirmeler)
  // 5. Yakıt uyarısı (düşük yakıtta ses)
  // 6. Combo sayacı güncelleme
  // 7. Mermileri güncelle
  // 8. Asteroidleri güncelle ve çarpışma kontrolü
  //    - Mermi-asteroid çarpışması
  //    - Roket-asteroid çarpışması
  //    - Yakın geçiş bonusu
  // 9. Mineralleri güncelle (mıknatıs çekimi, toplama)
  // 10. Power-up'ları güncelle (toplama)
  // 11. Partikülleri güncelle
  // 12. Asteroid spawn zamanlayıcısı
  // 13. Power-up spawn zamanlayıcısı
  // 14. Seviye kontrolü (nextLevelScore)
  // 15. Görevleri güncelle
  // 16. HUD'u güncelle
  // ============================================================
  function update(dt) {
    gameTime += dt;
    survivalTimer += dt;

    // Hayatta kalma bonusu (her 30 saniye +100 puan)
    if (survivalTimer >= 30) {
      survivalTimer -= 30;
      addScore(100, rocket.x, rocket.y - 30, '⏱️ +100');
    }

    // Ateş kontrolü
    shootCooldown -= dt;
    if ((keys[' '] || keys['Spacebar']) && shootCooldown <= 0) {
      fireBullet();
    }

    // Roket güncelleme
    rocket.update(dt, keys, W, H, particles);

    // Yakıt uyarısı
    if (rocket.fuel < 0.15 && Math.floor(gameTime * 4) % 2 === 0) {
      // Her 0.5 saniyede bir uyarı sesi
      if (rocket.fuelWarningTimer <= 0) {
        SoundSystem.fuelLow();
        rocket.fuelWarningTimer = 0.5;
      }
    }

    // Combo sayacı
    if (combo > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        HUD.setCombo(0);
      }
    }

    // Mermileri güncelle
    for (let i = bullets.length - 1; i >= 0; i--) {
      bullets[i].update(dt, W, H);
      if (!bullets[i].alive) bullets.splice(i, 1);
    }

    // Asteroidleri güncelle
    starLayers && updateParallaxStars(dt);
    for (let i = asteroids.length - 1; i >= 0; i--) {
      const ast = asteroids[i];
      if (ast.magnetic) ast.magnetAngle += dt * 3;
      ast.update(dt, W, H);
      if (!ast.alive) { asteroids.splice(i, 1); continue; }

      // Mermi-asteroid çarpışması
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (!b.alive) continue;
        const dx = b.x - ast.x;
        const dy = b.y - ast.y;
        if (Math.sqrt(dx*dx + dy*dy) < ast.radius + b.radius) {
          b.alive = false;
          const killed = ast.hit(1);
          if (killed) {
            onAsteroidKilled(ast);
          }
          break;
        }
      }

      // Roket-asteroid çarpışma ve yakın geçiş kontrolü
      if (rocket.alive) {
        const dx = rocket.x - ast.x;
        const dy = rocket.y - ast.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Çarpışma
        if (((rocket.invincible <= 0) || rocket.shielded) && dist < ast.radius + rocket.radius) {
          onRocketHit(ast);
        }

        // Yakın geçiş bonusu
        const nearMissLimit = ast.radius + rocket.radius + NEAR_MISS_DISTANCE;

        if (!ast.nearMissGiven && dist > ast.radius + rocket.radius && dist < nearMissLimit) {
          ast.nearMissGiven = true;

          addScore(
            NEAR_MISS_SCORE,
            rocket.x,
            rocket.y - 45,
            `⚠️ NEAR MISS +${NEAR_MISS_SCORE}`,
            '#ffd700'
          );

          SoundSystem.combo(2);
        }
      }
    }

    // Mineralleri güncelle
    for (let i = minerals.length - 1; i >= 0; i--) {
      const min = minerals[i];
      // Mıknatıs çekimi
      if (rocket.magnetized) {
        const dx = rocket.x - min.x;
        const dy = rocket.y - min.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < rocket.MAGNET_RANGE) {
          min.attractTo(rocket.x, rocket.y, dt);
        }
      }
      min.update(dt);
      if (!min.alive) { minerals.splice(i, 1); continue; }

      // Toplama kontrolü
      const dx = rocket.x - min.x;
      const dy = rocket.y - min.y;
      if (Math.sqrt(dx*dx + dy*dy) < rocket.radius + min.radius + 8) {
        onMineralCollected(min);
        minerals.splice(i, 1);
      }
    }

    // Power-up'ları güncelle
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.update(dt);
      if (!pu.alive) { powerups.splice(i, 1); continue; }

      const dx = rocket.x - pu.x;
      const dy = rocket.y - pu.y;
      if (Math.sqrt(dx*dx + dy*dy) < rocket.radius + pu.radius) {
        onPowerupCollected(pu);
        powerups.splice(i, 1);
      }
    }

    // Partikülleri güncelle
    particles.update(dt);

    // Asteroid spawn zamanlayıcısı
    asteroidSpawnTimer -= dt;
    if (asteroidSpawnTimer <= 0 && asteroids.length < 10 + level * 2) {
      spawnAsteroidSafe();
      asteroidSpawnTimer = asteroidSpawnInterval;
    }

    // Power-up spawn zamanlayıcısı
    powerupSpawnTimer -= dt;
    if (powerupSpawnTimer <= 0) {
      spawnPowerup();
      powerupSpawnTimer = powerupSpawnInterval;
    }

    // Seviye kontrolü
    if (!levelingUp && score >= nextLevelScore) {
      triggerLevelUp();
    }

    // Görevleri güncelle
    updateMissions();

    // HUD'u güncelle
    HUD.setScore(score);
    HUD.setFuel(rocket.fuel);
    HUD.setPowerup(rocket.getPowerupText());
  }

  // ============================================================
  // 24) ÇİZİM FONKSİYONU (DRAW)
  // ============================================================
  // Her frame'de tüm oyun objelerini canvas'a çizer:
  //
  // Çizim sırası (arka plandan ön plana):
  // 1. Arka plan temizleme (CSS değişkeninden renk al)
  // 2. Uzak gökada efekti (radial gradient)
  // 3. Parallax yıldızlar
  // 4. Partiküller
  // 5. Mineraller
  // 6. Power-up'lar
  // 7. Asteroidler
  // 8. Mermiler
  // 9. Roket
  // 10. Overlay'ler (countdown, boss uyarı, kritik hasar)
  //
  // Countdown sırasında ekran sarsıntısı uygulanır.
  // ============================================================
  function draw() {
    ctx.save();

    // Countdown sırasında tüm sahneyi hafif sars
    if (countdownActive && countdownShake > 0) {
      const shakeX = (Math.random() - 0.5) * countdownShake;
      const shakeY = (Math.random() - 0.5) * countdownShake;
      ctx.translate(shakeX, shakeY);
      countdownShake *= 0.86;
      if (countdownShake < 0.2) countdownShake = 0;
    }

    // Arka plan
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg');
    ctx.fillRect(0, 0, W, H);

    // Uzak gökada efekti (2 adet radial gradient)
    const nebula = ctx.createRadialGradient(W * 0.7, H * 0.3, 0, W * 0.7, H * 0.3, W * 0.4);
    nebula.addColorStop(0, 'rgba(0,50,100,0.04)');
    nebula.addColorStop(1, 'transparent');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, W, H);

    const nebula2 = ctx.createRadialGradient(W * 0.2, H * 0.7, 0, W * 0.2, H * 0.7, W * 0.3);
    nebula2.addColorStop(0, 'rgba(60,0,80,0.04)');
    nebula2.addColorStop(1, 'transparent');
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, W, H);

    // Parallax yıldızlar
    drawParallaxStars();

    // Partiküller
    particles.draw(ctx);

    // Mineraller
    for (const min of minerals) min.draw(ctx);

    // Power-uplar
    for (const pu of powerups) pu.draw(ctx);

    // Asteroidler
    for (const ast of asteroids) ast.draw(ctx);

    // Mermiler
    for (const b of bullets) b.draw(ctx);

    // Roket
    if (rocket && rocket.alive) rocket.draw(ctx);

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    // Hoş geldin mesajı (countdown öncesi)
    if (welcomeMessageActive) {

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, W, H);

      ctx.save();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Başlık
      ctx.font = 'bold 52px Orbitron, sans-serif';
      ctx.fillStyle = '#f5f5f5';
      ctx.shadowBlur = 40;
      ctx.shadowColor = '#ffd700';

      ctx.fillText(
        `🚀 Hoş Geldin, ${pilotName}!`,
        W / 2,
        H / 2 - 30
      );

      // Alt yazı
      ctx.font = '600 24px "Exo 2", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ffffff';

      ctx.fillText(
        'Galaksi görevin başlıyor...',
        W / 2,
        H / 2 + 35
      );

      ctx.restore();
    }

    // Countdown overlay
    if (countdownActive) {
      // Hafif karartı
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(0, 0, W, H);

      // Flash efekti
      if (countdownFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${countdownFlash})`;
        ctx.fillRect(0, 0, W, H);
        countdownFlash *= 0.82;
        if (countdownFlash < 0.01) countdownFlash = 0;
      }

      // Pulse animasyonu
      const elapsed = (performance.now() - countdownPulse) / 1000;
      const progress = Math.min(elapsed / 0.8, 1);

      // Büyük başlayıp küçülme
      countdownScale = 1.8 - progress * 0.8;
      const alpha = 1 - progress * 0.15;

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(countdownScale, countdownScale);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 96px Orbitron, sans-serif';

      let textColor = '#ffffff';
      let glowColor = '#00e5ff';

      // Tema bazlı glow rengi
      if (window.currentTheme === 'theme-red') {
        glowColor = '#ff4d4d';
      } else if (window.currentTheme === 'theme-purple') {
        glowColor = '#b266ff';
      }

      // BAŞLA için özel görünüm
      if (countdownValue === 'BAŞLA') {
        textColor = '#9cff57';
        glowColor = '#7dff3c';
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = textColor;
      ctx.shadowBlur = countdownValue === 'BAŞLA' ? 40 : 28;
      ctx.shadowColor = glowColor;

      ctx.fillText(countdownValue, 0, 0);

      if (countdownValue !== 'BAŞLA') {
        ctx.globalAlpha = 0.65;
        ctx.font = '600 20px "Exo 2", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.fillText('Hazır ol...', 0, 70);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Boss uyarısı
    if (bossWarning) {
      ctx.save();

      const alpha = 0.35 + Math.sin(performance.now() * 0.012) * 0.15;

      ctx.fillStyle = `rgba(255, 0, 0, ${alpha})`;
      ctx.fillRect(0, 0, W, 8);
      ctx.fillRect(0, H - 8, W, 8);

      ctx.font = 'bold 42px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff3c3c';
      ctx.shadowBlur = 25;
      ctx.shadowColor = '#ff0000';
      ctx.fillText('⚠️ BOSS GELİYOR ⚠️', W / 2, H / 2 - 120);

      ctx.restore();
    }

    // 🔴 Kritik hasar kenar efekti (1 can kaldığında)
    if (rocket && rocket.lives === 1) {
      const pulse = 0.3 + Math.sin(performance.now() * 0.004) * 0.1;

      const grad = ctx.createRadialGradient(
        W / 2, H / 2, Math.min(W, H) * 0.3,
        W / 2, H / 2, Math.max(W, H)
      );

      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(255, 0, 0, ${pulse})`);

      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    ctx.restore();
  }

  // ============================================================
  // 25) ATEŞ ETME (FIRE BULLET)
  // ============================================================
  // Roketin uç kısmından mermi fırlatır.
  // Mermi roketin açısına ve hızına göre yönlenir.
  //
  // rapidFire aktifse RAPID_INTERVAL (0.10s),
  // değilse SHOOT_INTERVAL (0.22s) bekleme süresi uygulanır.
  //
  // Ateş efektleri:
  // - muzzleFlash: Namlu flash partikülü
  // - explode: Beyaz parçacık patlaması
  // - SoundSystem.shoot(): Ateş sesi
  // ============================================================
  function fireBullet() {
    if (!rocket.alive) return;
    const interval = rocket.rapidFire ? RAPID_INTERVAL : SHOOT_INTERVAL;
    if (shootCooldown > 0) return;
    shootCooldown = interval;

    // Roket ucunun koordinatları
    const tipX = rocket.x + Math.cos(rocket.angle) * 18;
    const tipY = rocket.y + Math.sin(rocket.angle) * 18;

    // 🔥 muzzle flash , Namlu flash efekti
    if (particles) {
      particles.muzzleFlash(tipX, tipY, rocket.angle);
    }

    // Mermi oluştur
    bullets.push(new Bullet(tipX, tipY, rocket.angle, rocket.vx, rocket.vy));
    SoundSystem.shoot();

    // Beyaz parçacık patlaması
    particles.explode(tipX, tipY, '#ffffff', 4, 60);
  }

  // ============================================================
  // 26) ASTEROID ÖLDÜRÜLDÜ (ON ASTEROID KILLED)
  // ============================================================
  // Asteroid yok edildiğinde çağrılır. Şunları yapar:
  //
  // 1. Boss kontrolü (özel ödül + mineraller)
  // 2. Combo artırma ve çarpan hesaplama
  // 3. Puan ekleme (combo çarpanı uygulanır)
  // 4. Partikül patlaması
  // 5. Ses efekti (büyük/küçük patlama)
  // 6. Büyük asteroid parçalanma (2 orta + küçük)
  // 7. Mineral düşürme (rastgele şans)
  // 8. Nadir power-up düşürme (%6 şans)
  // ============================================================
  function onAsteroidKilled(ast) {
    asteroidsKilled++;

    // Boss öldüyse özel ödül
    if (ast.isBoss) {
      bossActive = false;
      ast.alive = false;

      addScore(
        ast.score,
        ast.x,
        ast.y - 80,
        `👑 BOSS YOK EDİLDİ +${ast.score}`,
        '#ffd700'
      );

      particles.explode(ast.x, ast.y, '#ff6b35', 35, 160);
      SoundSystem.newRecord();

      // Boss'tan 6 mineral düşür
      for (let i = 0; i < 6; i++) {
        const type = Math.random() < 0.65 ? 'gold' : 'silver';

        minerals.push(new Mineral(
          ast.x + (Math.random() - 0.5) * 70,
          ast.y + (Math.random() - 0.5) * 70,
          type
        ));
      }

      paused = false;
      levelingUp = false;
      running = true;

      if (rocket) rocket.alive = true;

      return;
    }

    // Combo artır
    combo++;
    comboTimer = COMBO_WINDOW;
    const mult = Math.min(combo, 8);
    if (combo > 1) {
      SoundSystem.combo(mult);
    }
    HUD.setCombo(mult > 1 ? mult : 0);

    // Puan ekle (combo çarpanı uygula)
    const pts = ast.score * mult;
    addScore(pts, ast.x, ast.y - ast.radius, `+${pts}`);

    // Parlaklık türüne göre
    const colors = { large: '#CD853F', medium: '#D2691E', small: '#DAA520' };

    // Partikül patlaması (tema rengine göre)
    const theme = getThemeColors();
    particles.explode(ast.x, ast.y, theme.particle, ast.size === 'large' ? 30 : 16, ast.size === 'large' ? 180 : 120);

    // Ses efekti
    if (ast.size === 'large') {
      SoundSystem.explodeLarge();
    } else {
      SoundSystem.explodeSmall();
    }

    // Büyük asteroid parçalanma
    if (ast.size === 'large') {
      const children = ast.split(getSpeedMult());
      asteroids.push(...children);
    }

    // Mineral düşürme
    if (Math.random() < ast.mineralChance) {
      const mCount = ast.size === 'large' ? 2 + Math.floor(Math.random() * 2) : 1;
      for (let i = 0; i < mCount; i++) {
        const type = randomMineralType();
        minerals.push(new Mineral(
          ast.x + (Math.random()-0.5) * 20,
          ast.y + (Math.random()-0.5) * 20,
          type
        ));
      }
    }

    // Nadir power-up düşürme (%6 şans)
    if (Math.random() < 0.06) {
      powerups.push(new PowerUp(ast.x, ast.y, randomPowerupType()));
    }
  }

  // ============================================================
  // 27) ROKET HASAR ALDI (ON ROCKET HIT)
  // ============================================================
  // Roket asteroide çarptığında çağrılır. Şunları yapar:
  //
  // 1. Roket.takeDamage() — Can azaltma ve ölüm kontrolü
  // 2. damageTaken sayacı artırma
  // 3. lastDamageTime güncelleme (görev sistemi için)
  // 4. Hasar partikül efekti
  // 5. Ses efekti
  // 6. HUD can güncelleme
  // 7. Kritik durum sesi (1 can kaldığında, bir kez)
  // 8. Ekran sarsıntısı (shake)
  // 9. Ölüm kontrolü → onGameOver()
  // ============================================================
  function onRocketHit(ast) {
    const dead = rocket.takeDamage();
    damageTaken++;
    lastDamageTime = gameTime;
    particles.damage(rocket.x, rocket.y);
    SoundSystem.rocketHit();
    HUD.setLives(rocket.lives);

    // 🔴 Kritik durum (SADECE 1 KEZ)
    if (rocket.lives === 1 && !dead) {
      SoundSystem.criticalAlarm();
    }

    // ekran shake (Ekran sarsıntısı)
    canvas.style.transition = 'transform 0.1s';
    canvas.style.transform = `translate(${(Math.random()-0.5)*12}px, ${(Math.random()-0.5)*12}px)`;
    setTimeout(() => {
      canvas.style.transform = 'none';
    }, 150);

    if (dead) {
      onGameOver();
    }
  }

  // ============================================================
  // 28) MİNERAL TOPLANDI (ON MINERAL COLLECTED)
  // ============================================================
  // Mineral toplandığında çağrılır. Şunları yapar:
  //
  // 1. Kristal kontrolü (nadir mineral) — özel ödül
  // 2. Normal mineral — puan + yakıt
  // 3. Partikül efekti
  // 4. Ses efekti
  //
  // Kristal mineral:
  // - +250 puan
  // - Full yakıt
  // - 5 saniyelik kalkan
  // ============================================================
  function onMineralCollected(min) {
    mineralsCollected++;

    if (min.type === 'crystal') {
      addScore(min.points, min.x, min.y - 20, '💜 NADİR KRİSTAL +250', '#f0b3ff');

      rocket.fuel = 1;
      HUD.setFuel(rocket.fuel);

      rocket.shielded = true;
      rocket.shieldTimer = 5;

      const theme = getThemeColors();
      particles.powerupCollect(min.x, min.y, '#b266ff');
      particles.mineralSparkle(min.x, min.y, '#f0b3ff');

      SoundSystem.levelUp();
      showFloatText(min.x, min.y - 45, 'FULL YAKIT + KALKAN', '#f0b3ff');
      return;
    }

    addScore(min.points, min.x, min.y - 20, `+${min.points}`, min.color);
    rocket.addFuel(min.fuel);
    HUD.setFuel(rocket.fuel);

    const theme = getThemeColors();
    particles.mineralSparkle(min.x, min.y, theme.particle);
    SoundSystem.collectMineral(min.type);
  }

  // ============================================================
  // 29) POWER-UP TOPLANDI (ON POWERUP COLLECTED)
  // ============================================================
  // Power-up toplandığında çağrılır. Şunları yapar:
  //
  // 1. Yakıt kapsülü kontrolü — %45 yakıt ekle
  // 2. Normal power-up — roket.applyPowerup()
  // 3. Partikül efekti
  // 4. Ses efekti
  // 5. Yüzen metin göster
  // ============================================================
  function onPowerupCollected(pu) {
    if (pu.type === 'fuel') {
      rocket.addFuel(0.45);
      HUD.setFuel(rocket.fuel);

      particles.powerupCollect(pu.x, pu.y, pu.color);
      SoundSystem.collectPowerup();
      showFloatText(pu.x, pu.y - 20, '⛽ YAKIT +45%', pu.color);
      return;
    }

    rocket.applyPowerup(pu.type);
    particles.powerupCollect(pu.x, pu.y, pu.color);
    SoundSystem.collectPowerup();
    showFloatText(pu.x, pu.y - 20, pu.label, pu.color);
  }

  // ============================================================
  // 30) SEVİYE ATLAMA (TRIGGER LEVEL UP)
  // ============================================================
  // Oyuncu hedef puana ulaştığında seviye atlatır. Şunları yapar:
  //
  // 1. level++ ve nextLevelScore *= 2.2
  // 2. asteroidSpawnInterval azalt (min 0.8s)
  // 3. Seviye atlama animasyonu göster (showLevelUp)
  // 4. Her 3 seviyede boss tetikle
  // 5. 7+ seviyede manyetik asteroid spawn et
  //
  // Seviye sistemi sonsuzdur (max level yok).
  // ============================================================
  async function triggerLevelUp() {
    levelingUp = true;
    level++;
    nextLevelScore = Math.floor(nextLevelScore * 2.2);
    asteroidSpawnInterval = Math.max(0.8, asteroidSpawnInterval - 0.3);

    // Seviye sistemi:
    // Oyuncu belirli bir puana (nextLevelScore) ulaşınca level atlar.
    // İlk hedef: 500 puan.
    //
    // Her level atladığında:
    // → level 1 artar
    // → sonraki level için gereken puan 2.2 katına çıkar
    //
    // Örnek:
    // 500 → 1100 → 2420 → 5324 → ...
    //
    // Ayrıca level arttıkça asteroidler daha sık spawn olur (oyun zorlaşır).
    // Sistem sonsuzdur (max level yok).

    // Ekranda göster
    paused = true;
    SoundSystem.levelUp();
    HUD.setLevel(level);
    await showLevelUp(level);
    paused = false;
    levelingUp = false;

    // Her 3 levelde boss çağır, önce test için 2 verip kontrol edildi
    if (level % 3 === 0 && bossLevelTriggered !== level) {
      bossLevelTriggered = level;
      triggerBossWarning();
    }

    // Manyetik asteroid 7+ seviyede
    if (level >= 7) {
      const ast = spawnAsteroidSafe();
      if (ast) ast.magnetic = true;
    }
  }
  
  // ============================================================
  // 31) BOSS UYARISI (TRIGGER BOSS WARNING)
  // ============================================================
  // Boss gelmeden önce 1.8 saniyelik uyarı gösterir.
  // Ekran kenarları kırmızı yanar, "BOSS GELİYOR" metni belirir.
  // Uyarı sonunda spawnBossAsteroid() çağrılır.
  // ============================================================
  function triggerBossWarning() {
    bossWarning = true;

    showFloatText(W / 2, H / 2 - 80, '⚠️ BOSS GELİYOR ⚠️', '#ff3c3c');

    SoundSystem.criticalAlarm();

    setTimeout(() => {
      bossWarning = false;
      spawnBossAsteroid();
    }, 1800);
  }

  // ============================================================
  // 32) BOSS ASTEROID SPAWN (SPAWN BOSS ASTEROID)
  // ============================================================
  // Dev boss asteroid oluşturur. Özellikleri:
  //
  // - health: 20 (normalden çok daha dayanıklı)
  // - radius: 90 (büyük boyut)
  // - score: 1000 + level * 100
  // - mineralChance: 1 (%100 mineral düşürme)
  // - Renk: Koyu kırmızı, kırmızı kenarlık
  // - Hareket: Yukarıdan aşağıya, yavaş
  //
  // Boss yok edildiğinde büyük ödül verir.
  // ============================================================
  function spawnBossAsteroid() {
    bossActive = true;

    const boss = spawnAsteroid(
      W,
      H,
      'large',
      getSpeedMult() * 0.7,
      rocket.x,
      rocket.y
    );

    boss.isBoss = true;
    boss.health = 20;
    boss.maxHealth = 20;
    boss.radius = 90;
    boss.score = 1000 + level * 100;
    boss.mineralChance = 1;

    // Asteroid.js color nesne bekliyor
    boss.color = {
      fill: '#5a1010',
      stroke: '#ff3c3c',
      glow: 'rgba(255, 60, 60, 0.7)'
    };

    // Yeni radius'a göre şekli yeniden oluştur
    boss.vertices = boss._generateShape();
    boss.rotation = 0;
    boss.rotSpeed = 0.4;

    boss.x = W / 2;
    boss.y = 90;
    boss.vx = 0;
    boss.vy = 10;

    asteroids.push(boss);

    showFloatText(W / 2, H / 2, '☄️ DEV ASTEROID!', '#ff6b35');
  }

  // ============================================================
  // 33) DERECE HESAPLAMA (GET RANK BY SCORE)
  // ============================================================
  // Skora göre oyuncu derecesini döndürür.
  //
  // Dereceler:
  // - < 500:    ⛏️ Acemi Madenci
  // - < 1500:   🛰️ Uzay Toplayıcısı
  // - < 3000:   ☄️ Asteroid Avcısı
  // - < 5000:   🌌 Galaksi Pilotu
  // - >= 5000:  👑 Efsane Komutan
  // ============================================================
  function getRankByScore(score) {
    if (score < 500) return '⛏️ Acemi Madenci';
    if (score < 1500) return '🛰️ Uzay Toplayıcısı';
    if (score < 3000) return '☄️ Asteroid Avcısı';
    if (score < 5000) return '🌌 Galaksi Pilotu';
    return '👑 Efsane Komutan';
  }

  // ============================================================
  // 34) YENİ REKOR EFEKTİ (TRIGGER NEW RECORD EFFECT)
  // ============================================================
  // Yeni rekor kırıldığında çağrılır. Şunları yapar:
  //
  // 1. new-record-banner'ı göster (CSS animasyonlu)
  // 2. Ekran flash efekti (record-screen-flash div'i oluştur)
  // 3. 800ms sonra flash'ı kaldır
  // ============================================================
  function triggerNewRecordEffect() {
    const banner = document.getElementById('new-record-banner');
    if (banner) {
      banner.classList.add('show');
    }

    const flash = document.createElement('div');
    flash.className = 'record-screen-flash';
    document.body.appendChild(flash);

    setTimeout(() => {
      flash.remove();
    }, 800);
  }

  // ============================================================
  // 35) OYUN BİTTİ (ON GAME OVER)
  // ============================================================
  // Roket öldüğünde çağrılır. Şunları yapar:
  //
  // 1. running = false (oyun döngüsünü durdur)
  // 2. Müziği durdur
  // 3. Game over sesi çal
  // 4. Skoru kaydet (ScoreManager.save)
  // 5. Game over ekranını doldur (istatistikler)
  // 6. Yeni rekor kontrolü
  // 7. Game over ekranını göster
  //
  // 800ms gecikme ile çalışır (patlama animasyonu için).
  // ============================================================
  function onGameOver() {
    running = false;
    SoundSystem.stopBackgroundMusic();
    SoundSystem.gameOver();

    setTimeout(() => {
      const isRecord = ScoreManager.save({
        pilot: pilotName,
        score,
        level,
        time: Math.floor(gameTime),
      });

      // Game over ekranı doldur
      document.getElementById('go-pilot').textContent   = pilotName;
      document.getElementById('go-score').textContent   = score.toLocaleString('tr-TR');
      document.getElementById('go-rank').textContent = getRankByScore(score);
      document.getElementById('go-level').textContent   = level;
      document.getElementById('go-asteroids').textContent = asteroidsKilled;
      document.getElementById('go-minerals').textContent  = mineralsCollected;
      document.getElementById('go-time').textContent   = `${Math.floor(gameTime)}s`;

      const recRow = document.getElementById('go-record-row');
      const banner = document.getElementById('new-record-banner');
      if (banner) banner.classList.remove('show');

      if (isRecord && score > 0) {
        recRow.style.display = 'flex';
        document.getElementById('go-record-score').textContent = score.toLocaleString('tr-TR');

        SoundSystem.newRecord();
        triggerNewRecordEffect();
      } else {
        recRow.style.display = 'none';
      }
      ScreenManager.show('screen-gameover');
    }, 800);
  }

  // Oyunu bitir (menüye dön butonu)
  // ============================================================
  // 36) OYUNU BİTİR (END GAME)
  // ============================================================
  // Oyunu manuel olarak sonlandırır (menüye dön butonu).
  // Müziği durdurur, running ve paused flag'lerini sıfırlar.
  // ============================================================
  function endGame(showGO = true) {
    running = false;
    paused  = false;
    SoundSystem.stopBackgroundMusic();
  }

  // ============================================================
  // 37) COUNTDOWN BEEP SESİ (PLAY COUNTDOWN BEEP)
  // ============================================================
  // Web Audio API ile countdown bip sesi oluşturur.
  // Square wave osilatör + lowpass filtre + gain envelope.
  //
  // freq: Frekans (Hz), varsayılan 880
  // duration: Süre (saniye), varsayılan 0.08
  // ============================================================
  function playCountdownBeep(freq = 880, duration = 0.08) {
    if (!SoundSystem.isEnabled()) return;
    try {
      const audioCtx = SoundSystem.audioCtx || SoundSystem.ctx || SoundSystem._ctx;
      if (!audioCtx) {
        SoundSystem.init();
      }

      const ctxAudio = SoundSystem.audioCtx || SoundSystem.ctx || SoundSystem._ctx;
      if (!ctxAudio) return;

      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      const filter = ctxAudio.createBiquadFilter();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, ctxAudio.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, ctxAudio.currentTime);

      gain.gain.setValueAtTime(0.0001, ctxAudio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctxAudio.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctxAudio.currentTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctxAudio.destination);

      osc.start(ctxAudio.currentTime);
      osc.stop(ctxAudio.currentTime + duration);
    } catch (e) {
      SoundSystem.click();
    }
  }

  // ============================================================
  // 38) COUNTDOWN BAŞLAT (START COUNTDOWN)
  // ============================================================
  // Oyun başlamadan önce countdown animasyonu gösterir:
  //
  // 1. 1.8 saniye hoş geldin mesajı
  // 2. "3" → "2" → "1" → "BAŞLA" (her biri 800ms)
  // 3. Her adımda sarsıntı ve flash efekti
  // 4. "BAŞLA"da boost partikülü ve levelUp sesi
  // 5. Countdown bitince paused = false (oyun başlar)
  //
  // Async/await ile zamanlamalı çalışır.
  // ============================================================
  async function startCountdown() {
    // Önce hoş geldin mesajı göster
    await new Promise(resolve => setTimeout(resolve, 1800));

    welcomeMessageActive = false;

    countdownActive = true;
    countdownValue = '3';

    const steps = ['3', '2', '1', 'BAŞLA'];

    for (const step of steps) {
      countdownValue = step;
      countdownPulse = performance.now();
      countdownShake = step === 'BAŞLA' ? 10 : 4;
      countdownFlash = step === 'BAŞLA' ? 0.22 : 0.08;

      // 3-2-1 için bip
      if (step !== 'BAŞLA') {
        SoundSystem.click();
      } else {
        SoundSystem.levelUp();

        if (rocket) {
          const nozzleX = rocket.x - Math.cos(rocket.angle) * 16;
          const nozzleY = rocket.y - Math.sin(rocket.angle) * 16;
          particles.boostBurst(nozzleX, nozzleY, rocket.angle);
        }
      }

      await new Promise(resolve =>
        setTimeout(resolve, step === 'BAŞLA' ? 850 : 800)
      );
    }

    countdownActive = false;
    countdownValue = '';
    countdownScale = 1;
    paused = false;
    lastTime = performance.now();
  }

  // ============================================================
  // 39) DURAKLAT / DEVAM (PAUSE / RESUME)
  // ============================================================
  // Oyunu duraklatır veya devam ettirir.
  //
  // pauseGame:
  // - paused = true
  // - Müziği kıs (duckBackgroundMusic)
  // - Pause overlay'i göster
  //
  // resumeGame:
  // - paused = false
  // - Müziği normale döndür (resumeBackgroundMusic)
  // - Pause overlay'i gizle
  // - lastTime güncelle (delta time sıfırlama)
  // ============================================================
  function pauseGame() {
    if (!running) return;
    paused = true;
    SoundSystem.duckBackgroundMusic();
    document.getElementById('pause-overlay').style.display = 'flex';
  }

  function resumeGame() {
    paused = false;
    SoundSystem.resumeBackgroundMusic();
    document.getElementById('pause-overlay').style.display = 'none';
    lastTime = performance.now();
  }

  // ============================================================
  // 40) KLAVYE OLAYLARI (ON KEY DOWN)
  // ============================================================
  // Tuş basma olayını işler. Şunları yapar:
  //
  // 1. SoundSystem.init() — İlk etkileşimde sesi başlat
  // 2. keys[e.key] = true — Tuş durumunu kaydet
  // 3. SPACE: Scroll'u engelle
  // 4. P: Duraklat / Devam
  // 5. ESC: Duraklatılmışsa devam
  //
  // Oyun aktif değilse veya countdown sırasında P tuşu çalışmaz.
  // ============================================================
  function onKeyDown(e) {
    SoundSystem.init(); // İlk tuş basışında sesi başlat

    keys[e.key] = true;

    // Boşluk tuşu scroll'u engelle
    if (e.key === ' ') e.preventDefault();

    if (e.key === 'p' || e.key === 'P') {
      if (!running || countdownActive) return;
      if (paused) resumeGame();
      else pauseGame();
    }

    if (e.key === 'Escape') {
      if (paused) resumeGame();
    }
  }

  // ============================================================
  // 41) YARDIMCI FONKSİYONLAR (HELPER FUNCTIONS)
  // ============================================================
  // Oyun içinde kullanılan yardımcı fonksiyonlar:
  //
  // spawnAsteroidSafe: Roketten uzakta güvenli asteroid spawn et
  // spawnPowerup: Rastgele konumda power-up spawn et
  // getSpeedMult: Seviyeye göre hız çarpanı
  // updateMissions: Görev durumunu güncelle ve kontrol et
  // completeMissionSet: Görev setini tamamla, yeni set başlat
  // addScore: Puan ekle ve yüzen metin göster
  // ============================================================

  /**
   * Roketten uzakta güvenli asteroid spawn et
   * Rokete minimum mesafe kontrolü uygulanır.
   * @returns {Asteroid|null} Oluşturulan asteroid veya null
   */
  function spawnAsteroidSafe() {
    const sizes = ['large', 'large', 'medium', 'small'];
    // Seviye arttıkça büyük asteroid oranı azalır ama hız artar
    let sizeIndex = Math.random() < 0.4 ? 0 : (Math.random() < 0.6 ? 1 : 2);
    const size = ['large', 'medium', 'small'][sizeIndex];
    const ast = spawnAsteroid(W, H, size, getSpeedMult(), rocket ? rocket.x : W/2, rocket ? rocket.y : H/2);
    asteroids.push(ast);
    return ast;
  }

  /**
   * Rastgele konumda power-up spawn et
   * %35 ihtimalle yakıt kapsülü, %65 ihtimalle normal power-up
   */
  function spawnPowerup() {
    const x = 100 + Math.random() * (W - 200);
    const y = 100 + Math.random() * (H - 200);

    // %35 şansla yakıt kapsülü, diğerlerinde normal power-up
    const type = Math.random() < 0.35 ? 'fuel' : randomPowerupType();

    powerups.push(new PowerUp(x, y, type));
  }

  /**
   * Seviyeye göre hız çarpanı
   * Her seviye %18 daha hızlı asteroidler
   * @returns {number} Hız çarpanı (1.0 = seviye 1)
   */
  function getSpeedMult() {
    return 1 + (level - 1) * 0.18;
  }

  /**
   * Görev durumunu güncelle ve kontrol et
   * 3 görev tipi: asteroid yoket, mineral topla, hasarsız kal
   * Görev tamamlandığında bonus puan ve ses efekti
   */
  function updateMissions() {
    const mAst = document.getElementById('mission-asteroids');
    const mMin = document.getElementById('mission-minerals');
    const mSur = document.getElementById('mission-survive');
    const panelTitle = document.querySelector('#mission-panel .mission-title');

    if (!mAst || !mMin || !mSur) return;

    // Görev hedefleri (her sette artar)
    const asteroidTarget = 5 + (missionSet - 1) * 5;
    const mineralTarget = 3 + (missionSet - 1) * 3;
    const surviveTarget = 20 + (missionSet - 1) * 10;

    // Mevcut ilerleme
    const asteroidProgress = asteroidsKilled - missionStartAsteroids;
    const mineralProgress = mineralsCollected - missionStartMinerals;
    const surviveProgress = Math.floor(gameTime - Math.max(missionStartTime, lastDamageTime));
    const damageThisSet = damageTaken - missionStartDamage;

    // Panel başlığını güncelle
    if (panelTitle) {
      panelTitle.textContent = `🎯 GÖREV SETİ ${missionSet}`;
    }

    // Metinleri güncelle
    mAst.textContent = `Asteroid: ${Math.min(asteroidProgress, asteroidTarget)}/${asteroidTarget}`;
    mMin.textContent = `Mineral: ${Math.min(mineralProgress, mineralTarget)}/${mineralTarget}`;
    mSur.textContent = `Hasarsız kal: ${Math.min(surviveProgress, surviveTarget)}/${surviveTarget}s`;

    // Asteroid görevi tamamlandı mı?
    if (!missions.asteroids && asteroidProgress >= asteroidTarget) {
      missions.asteroids = true;
      mAst.classList.add('done');
      addScore(150 * missionSet, rocket.x, rocket.y - 50, `🎯 Asteroid Görevi +${150 * missionSet}`, '#ffd700');
      SoundSystem.levelUp();
    }

    // Mineral görevi tamamlandı mı?
    if (!missions.minerals && mineralProgress >= mineralTarget) {
      missions.minerals = true;
      mMin.classList.add('done');
      addScore(120 * missionSet, rocket.x, rocket.y - 70, `💎 Mineral Görevi +${120 * missionSet}`, '#ffd700');
      SoundSystem.levelUp();
    }

    // Hasarsız kalma görevi tamamlandı mı?
    if (!missions.survive && surviveProgress >= surviveTarget && damageThisSet === 0) {
      missions.survive = true;
      mSur.classList.add('done');
      addScore(200 * missionSet, rocket.x, rocket.y - 90, `🛡️ Hasarsız Görev +${200 * missionSet}`, '#ffd700');
      SoundSystem.levelUp();
    }

    // Tüm görevler tamamlandı mı?
    if (missions.asteroids && missions.minerals && missions.survive) {
      completeMissionSet();
    }
  }

    /**
   * Görev setini tamamla, yeni set başlat
   * Bonus puan verir, görev sayacını artırır, yeni hedefler koyar
   */
  function completeMissionSet() {
    addScore(
      300 * missionSet,
      rocket.x,
      rocket.y - 120,
      `🏆 Görev Seti ${missionSet} Tamamlandı +${300 * missionSet}`,
      '#ffd700'
    );

    SoundSystem.newRecord();

    // Yeni görev seti
    missionSet++;

    // Yeni set başlangıç değerleri
    missionStartTime = gameTime;
    missionStartAsteroids = asteroidsKilled;
    missionStartMinerals = mineralsCollected;
    missionStartDamage = damageTaken;

    // Görev durumlarını sıfırla
    missions = {
      asteroids: false,
      minerals: false,
      survive: false
    };

    // CSS done sınıfını kaldır
    document.getElementById('mission-asteroids').classList.remove('done');
    document.getElementById('mission-minerals').classList.remove('done');
    document.getElementById('mission-survive').classList.remove('done');
  }

  /**
   * Puan ekle ve yüzen metin göster
   * @param {number} pts - Eklenecek puan
   * @param {number} x - Metin X koordinatı
   * @param {number} y - Metin Y koordinatı
   * @param {string} label - Gösterilecek metin (null ise sadece puan ekle)
   * @param {string} color - Metin rengi (varsayılan altın)
   */
  function addScore(pts, x, y, label = null, color = '#ffd700') {
    score += pts;
    if (label) {
      showFloatText(x, y, label, color);
    }
  }

  // ==================================================================
  // 42) BAŞLATMA VE EXPORT
  // ==================================================================
  // DOM yüklendiğinde init() fonksiyonunu çağırır.
  // Game modülü dışarıya sadece { endGame } fonksiyonunu export eder.
  // Diğer tüm fonksiyonlar modül içinde private kalır.
  // ==================================================================
  window.addEventListener('DOMContentLoaded', init);

  return { endGame };
})();
