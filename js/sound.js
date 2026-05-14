/* =============================================================================
 * ASTEROID-MINER — Ses Sistemi Modülü (sound.js)
 * =============================================================================
 * Bu modül, oyunun tüm ses efektlerini ve arka plan müziğini Web Audio API ile
 * programatik olarak üretir. Harici ses dosyası gerektirmez - tüm sesler
 * osilatörler, gürültü üreteçleri ve filtreler kullanılarak gerçek zamanlı
 * oluşturulur.
 * 
 * İçerdiği Özellikler:
 *   - SoundSystem IIFE: Ses sistemi singleton'u
 *   - playTone(): Temel ses üretme motoru (osilatör + gürültü)
 *   - Oyun sesleri: Ateşleme, patlama, toplama, hasar, seviye atlama vb.
 *   - Arka plan müziği: 6 farklı mod (ambient, scifi, cosmic, electro, action, arcade)
 *   - localStorage: Ses ve müzik ayarlarının kalıcı saklanması
 *   - Master gain, müzik gain ve LFO modülasyonu
 * 
 * Kullanılan Teknolojiler:
 *   - Web Audio API: AudioContext, OscillatorNode, GainNode, BiquadFilterNode
 *   - BufferSourceNode: Beyaz gürültü üretimi (patlama efektleri)
 *   - LFO (Low Frequency Oscillator): Frekans modülasyonu ile canlı müzik
 *   - localStorage API: Kullanıcı ses tercihlerinin kalıcı saklanması
 *   - JavaScript IIFE: Modül kapsülleme ve global namespace kirliliğini önleme
 * ============================================================================= */

/**
 * Ses Sistemi (Immediately Invoked Function Expression)
 * Tüm ses işlemlerini kapsayan ve dışarıya sadece gerekli API'yi sunan modül
 */
const SoundSystem = (() => {
  // ==================== DAHİLİ DURUM DEĞİŞKENLERİ ====================

  let ctx = null;           // Web Audio API AudioContext (kullanıcı etkileşiminden sonra oluşturulur)
  let enabled = true;       // Ses efektleri açık/kapalı durumu
  let masterGain = null;    // Ana ses kontrolü (tüm sesler buradan geçer)
  let musicGain = null;     // Arka plan müziği ses kontrolü
  let musicOsc1 = null;     // Müzik osilatörü 1 (sine/triangle)
  let musicOsc2 = null;     // Müzik osilatörü 2 (harmonik zenginlik için)
  let musicLfo = null;      // Low Frequency Oscillator (frekans modülasyonu)
  let musicLfoGain = null;  // LFO genlik kontrolü
  let musicPlaying = false; // Müzik çalıyor mu flag'i
  let musicMode = 'ambient';// Aktif müzik modu
  let musicEnabled = true;  // Arka plan müziği açık/kapalı
  let musicLoop = null;     // Ritmik müzik modları için setInterval referansı

  // ==================== ÇEKİRDEK FONKSİYONLAR ====================

  /**
   * Ses sistemini başlatır (kullanıcı etkileşiminden sonra çağrılmalıdır)
   * AudioContext oluşturur, master gain ve müzik gain zincirlerini kurar
   */
  function init() {
    if (ctx) return;  // Zaten başlatılmışsa atla

    try {
      // Web Audio API AudioContext oluştur (tarayıcı uyumluluğu için prefix kontrolü)
      ctx = new (window.AudioContext || window.webkitAudioContext)();

      // Master gain: Tüm ses efektlerinin ana hacim kontrolü
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.5, ctx.currentTime);  // %50 varsayılan hacim
      masterGain.connect(ctx.destination);  // Hoparlöre bağla

      // Müzik gain: Arka plan müziğinin ayrı hacim kontrolü
      musicGain = ctx.createGain();
      musicGain.gain.setValueAtTime(0.0, ctx.currentTime);  // Başlangıçta sessiz
      musicGain.connect(masterGain);  // Master gain'e bağla

    } catch (e) {
      console.warn('Web Audio API desteklenmiyor:', e);
      enabled = false;  // API desteklenmiyorsa sesi devre dışı bırak
    }
  }

  /**
   * Temel ses üretme motoru - tüm oyun sesleri bu fonksiyon üzerinden çalınır
   * @param {Object} opts - Ses parametreleri
   * @param {string} opts.type - Osilatör tipi ('sine', 'square', 'sawtooth', 'triangle')
   * @param {number} opts.freq - Başlangıç frekansı (Hz)
   * @param {number|null} opts.endFreq - Bitiş frekansı (null ise sabit frekans)
   * @param {number} opts.duration - Ses süresi (saniye)
   * @param {number} opts.volume - Ses şiddeti (0-1)
   * @param {number} opts.startTime - Başlangıç gecikmesi (saniye, 0 = hemen)
   * @param {number} opts.noiseAmt - Gürültü miktarı (0 = osilatör, 1 = saf gürültü)
   */
  function playTone(opts) {
    if (!enabled || !ctx) return;  // Ses kapalı veya context yoksa atla

    const {
      type = 'sine',      // Varsayılan: sinüs dalgası (yumuşak ton)
      freq = 440,         // Varsayılan: La notası (A4)
      endFreq = null,     // Varsayılan: sabit frekans
      duration = 0.2,     // Varsayılan: 200ms
      volume = 0.3,       // Varsayılan: %30 hacim
      startTime = 0,      // Varsayılan: hemen çal
      noiseAmt = 0,       // Varsayılan: osilatör (gürültü yok)
    } = opts;

    const t = ctx.currentTime + startTime;  // Sesin başlayacağı zaman
    const gainNode = ctx.createGain();
    gainNode.connect(masterGain);  // Master gain'e bağla

    if (noiseAmt > 0) {
      // Gürültü tabanlı ses (patlama, çarpışma efektleri için)
      const bufLen = ctx.sampleRate * duration;
      const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Beyaz gürültü üret: -1 ile 1 arası rastgele değerler
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * noiseAmt;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      // Bant geçiren filtre: Gürültüyü belirli frekans aralığına sınırla
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;  // Merkez frekans
      filter.Q.value = 1.5;           // Kalite faktörü (dar bant)

      source.connect(filter);
      filter.connect(gainNode);

      // Hacim envelope: ani başlangıç, üstel solma
      gainNode.gain.setValueAtTime(volume, t);
      gainNode.gain.exponentialRampToValueAtTime(0.001, t + duration);

      source.start(t);
      source.stop(t + duration);

    } else {
      // Osilatör tabanlı ses (melodik tonlar için)
      const osc = ctx.createOscillator();
      osc.type = type;  // Dalga formu tipi
      osc.frequency.setValueAtTime(freq, t);  // Başlangıç frekansı

      // Frekans kayması (slide efekti)
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
      }

      osc.connect(gainNode);

      // Hacim envelope: ani başlangıç, üstel solma (doğal kesilme)
      gainNode.gain.setValueAtTime(volume, t);
      gainNode.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.start(t);
      osc.stop(t + duration);
    }
  }

  // ==================== MÜZİK MODU YÖNETİMİ ====================

  /**
   * Arka plan müziği modunu ayarlar ve localStorage'a kaydeder
   * @param {string} mode - Müzik modu ('ambient', 'scifi', 'cosmic', 'electro', 'action', 'arcade')
   */
  function setMusicMode(mode) {
    musicMode = mode;
    try {
      localStorage.setItem('asteroidMiner_musicMode', mode);
    } catch (e) {
      // localStorage erişim hatası (gizli mod, kota dolu vb.)
    }
  }

  // ==================== OYUN SES EFEKTLERİ ====================

  /**
   * Mermi ateşleme sesi: Kare dalga, yüksek frekanstan düşüğe kayma
   * Kısa ve keskin bir "pew" sesi
   */
  function shoot() {
    playTone({ type: 'square', freq: 880, endFreq: 220, duration: 0.08, volume: 0.15 });
  }

  /**
   * Küçük asteroid patlama sesi: Gürültü + testere dalgası
   * Kısa, yoğun patlama efekti
   */
  function explodeSmall() {
    playTone({ freq: 300, duration: 0.15, volume: 0.4, noiseAmt: 1 });
    playTone({ type: 'sawtooth', freq: 200, endFreq: 50, duration: 0.12, volume: 0.2 });
  }

  /**
   * Büyük asteroid patlama sesi: Çok katmanlı gürültü ve testere
   * Derin, uzun soluklu patlama efekti
   */
  function explodeLarge() {
    playTone({ freq: 120, duration: 0.4, volume: 0.6, noiseAmt: 1 });
    playTone({ type: 'sawtooth', freq: 80, endFreq: 30, duration: 0.35, volume: 0.3 });
    playTone({ freq: 200, duration: 0.25, volume: 0.4, noiseAmt: 0.8, startTime: 0.05 });
  }

  /**
   * Mineral toplama sesi: Mineral türüne göre farklı melodi
   * İki tonlu kısa zil sesi
   * @param {string} type - Mineral türü ('iron', 'silver', 'gold')
   */
  function collectMineral(type = 'iron') {
    // Her mineral türü için farklı frekans çifti (daha değerli = daha yüksek ton)
    const freqs = { iron: [440, 550], silver: [550, 700], gold: [660, 880] };
    const [f1, f2] = freqs[type] || freqs.iron;

    playTone({ type: 'sine', freq: f1, endFreq: f2, duration: 0.12, volume: 0.25 });
    playTone({ type: 'triangle', freq: f2, duration: 0.1, volume: 0.15, startTime: 0.06 });
  }

  /**
   * Power-up toplama sesi: Artan aralıklı 4 tonlu melodi
   * Olumlu, kutlama hissi veren kısa arpej
   */
  function collectPowerup() {
    [0, 0.06, 0.12, 0.18].forEach((t, i) => {
      playTone({ type: 'sine', freq: 440 + i * 110, duration: 0.12, volume: 0.2, startTime: t });
    });
  }

  /**
   * Roket hasar alma sesi: Derin gürültü + kare dalga
   * Tehlikeli, sarsıcı çarpışma efekti
   */
  function rocketHit() {
    playTone({ freq: 60, duration: 0.5, volume: 0.7, noiseAmt: 1 });
    playTone({ type: 'square', freq: 220, endFreq: 110, duration: 0.3, volume: 0.3, startTime: 0.1 });
  }

  /**
   * Oyun bitti sesi: Azalan testere dalgaları
   * Üzgün, düşüş hissi veren 4 tonlu melodi
   */
  function gameOver() {
    [0, 0.15, 0.30, 0.50].forEach((t, i) => {
      playTone({ type: 'sawtooth', freq: 220 - i * 30, endFreq: 110 - i * 20, duration: 0.4, volume: 0.25, startTime: t });
    });
  }

  /**
   * Seviye atlama sesi: Artan 4 tonlu major arpej
   * Başarı, kutlama hissi veren klasik "level up" melodi
   */
  function levelUp() {
    const melody = [523, 659, 784, 1047];  // C5, E5, G5, C6 (Do-Mi-Sol-Do)
    melody.forEach((f, i) => {
      playTone({ type: 'sine', freq: f, duration: 0.15, volume: 0.25, startTime: i * 0.12 });
    });
  }

  /**
   * Yakıt azalma uyarısı: İki kısa bip
   * Dikkat çeken, hafif uyarı tonu
   */
  function fuelLow() {
    playTone({ type: 'square', freq: 440, duration: 0.05, volume: 0.1 });
    playTone({ type: 'square', freq: 440, duration: 0.05, volume: 0.1, startTime: 0.12 });
  }

  /**
   * Kritik alarm sesi: İki yüksek tonlu bip
   * Acil durum, tehlike hissi veren alarm
   */
  function criticalAlarm() {
    playTone({ type: 'square', freq: 880, duration: 0.08, volume: 0.15 });
    playTone({ type: 'square', freq: 880, duration: 0.08, volume: 0.15, startTime: 0.15 });
  }

  /**
   * Combo sesi: Combo seviyesine göre artan frekans
   * Başarı hissi veren kısa yükseliş tonu
   * @param {number} level - Combo seviyesi
   */
  function combo(level) {
    const freq = 300 + level * 80;  // Her combo seviyesi +80Hz
    playTone({ type: 'sine', freq, endFreq: freq * 1.5, duration: 0.15, volume: 0.2 });
  }

  /**
   * Menü tıklama sesi: Kısa, yüksek frekanslı "tık"
   * Hafif, tatmin edici geri bildirim tonu
   */
  function click() {
    playTone({ type: 'sine', freq: 660, endFreq: 880, duration: 0.06, volume: 0.1 });
  }

  /**
   * Yeni rekor sesi: 6 tonlu kutlama melodi
   * Zafer, kutlama hissi veren arpej
   */
  function newRecord() {
    const notes = [523, 659, 784, 659, 784, 1047];  // C-E-G-E-G-C
    notes.forEach((f, i) => {
      playTone({ type: 'sine', freq: f, duration: 0.18, volume: 0.2, startTime: i * 0.14 });
    });
  }

  // ==================== ARKA PLAN MÜZİĞİ ====================

  /**
   * Arka plan müziğini başlatır
   * 6 farklı mod destekler: ambient, scifi, cosmic, electro, action, arcade
   * Drone tabanlı modlar (ambient, scifi, cosmic): Osilatör + LFO
   * Ritmik modlar (electro, action, arcade): setInterval ile loop
   */
  function startBackgroundMusic() {
    // Önceki müzik loop'unu temizle
    if (musicLoop) {
      clearInterval(musicLoop);
      musicLoop = null;
    }

    // Ses kapalı, müzik kapalı veya context yoksa atla
    if (!enabled || !musicEnabled || !ctx || musicPlaying) return;

    musicOsc1 = ctx.createOscillator();
    musicOsc2 = ctx.createOscillator();
    musicLfo = ctx.createOscillator();
    musicLfoGain = ctx.createGain();

    musicOsc1.type = 'sine';
    musicOsc2.type = 'triangle';
    musicLfo.type = 'sine';

    // ==================== DRONE TABANLI MODLAR ====================

    if (musicMode === 'ambient') {
      // 🌌 Ambient: Yavaş, dalgalı uzay atmosferi
      // İki osilatör: 110Hz (A2) ve 165Hz (E3) - beşli aralık
      musicOsc1.frequency.setValueAtTime(110, ctx.currentTime);
      musicOsc2.frequency.setValueAtTime(165, ctx.currentTime);
      musicLfo.frequency.setValueAtTime(0.18, ctx.currentTime);  // Çok yavaş LFO (0.18Hz)
      musicLfoGain.gain.setValueAtTime(8, ctx.currentTime);     // ±8Hz frekans salınımı

    } else if (musicMode === 'scifi') {
      // 🚀 Sci-fi: Orta hızlı, uzay gemisi kokpiti hissi
      musicOsc1.frequency.setValueAtTime(180, ctx.currentTime);
      musicOsc2.frequency.setValueAtTime(260, ctx.currentTime);
      musicLfo.frequency.setValueAtTime(0.6, ctx.currentTime);  // Daha hızlı LFO
      musicLfoGain.gain.setValueAtTime(20, ctx.currentTime);     // Geniş ±20Hz salınım

    } else if (musicMode === 'cosmic') {
      // 🌠 Cosmic: Derin, meditatif uzay boşluğu
      musicOsc1.frequency.setValueAtTime(70, ctx.currentTime);   // Çok düşük (C#2/Db2)
      musicOsc2.frequency.setValueAtTime(95, ctx.currentTime);   // Çok düşük (F#2/Gb2)
      musicLfo.frequency.setValueAtTime(0.08, ctx.currentTime);  // Çok yavaş (0.08Hz)
      musicLfoGain.gain.setValueAtTime(12, ctx.currentTime);     // ±12Hz salınım

    }

    // ==================== RİTMİK MODLAR (setInterval) ====================

    else if (musicMode === 'electro') {
      // 🎸 Electro/Rock: Testere dalgalı riff loop'u
      const bpm = 118;
      const interval = 60 / bpm;  // Her vuruş arası süre (saniye)
      let step = 0;
      const riff = [196, 247, 294, 247];  // G3, B3, D4, B3 (power chord arpej)

      musicLoop = setInterval(() => {
        if (!musicEnabled) {
          clearInterval(musicLoop);
          musicLoop = null;
          return;
        }

        // Ana riff notası
        playTone({
          type: 'sawtooth',
          freq: riff[step % riff.length],
          duration: 0.11,
          volume: 0.16
        });

        // Her 4 vuruşta bas davul (kick)
        if (step % 4 === 0) {
          playTone({ type: 'sine', freq: 80, duration: 0.07, volume: 0.18 });
        }

        step++;
      }, interval * 1000);

      musicPlaying = true;
      return;

    } else if (musicMode === 'action') {
      // 🥁 Action/Drum: Kick-snare davul pattern'i
      const bpm = 132;
      const interval = 60 / bpm;
      let step = 0;

      musicLoop = setInterval(() => {
        if (!musicEnabled) {
          clearInterval(musicLoop);
          musicLoop = null;
          return;
        }

        // Çift vuruşlarda kick (bas davul)
        if (step % 2 === 0) {
          playTone({ type: 'sine', freq: 75, duration: 0.08, volume: 0.26 });
        }

        // Tek vuruşlarda snare (gürültü)
        if (step % 2 === 1) {
          playTone({ freq: 260, duration: 0.07, volume: 0.20, noiseAmt: 1 });
        }

        step++;
      }, interval * 1000);

      musicPlaying = true;
      return;

    } else if (musicMode === 'arcade') {
      // 🎹 Arcade/Chiptune: Kare dalga melodi loop'u
      const bpm = 126;
      const interval = 60 / bpm;
      let step = 0;
      const notes = [523, 659, 784, 1047, 784, 659];  // C-E-G-C-G-E

      musicLoop = setInterval(() => {
        if (!musicEnabled) {
          clearInterval(musicLoop);
          musicLoop = null;
          return;
        }

        playTone({
          type: 'square',
          freq: notes[step % notes.length],
          duration: 0.10,
          volume: 0.13
        });

        step++;
      }, interval * 1000);

      musicPlaying = true;
      return;
    }

    // ==================== DRONE MODLARININ BAĞLANTISI ====================

    // LFO'yu osilatör frekanslarına bağla (vibrato/tremolo efekti)
    musicLfo.connect(musicLfoGain);
    musicLfoGain.connect(musicOsc1.frequency);
    musicLfoGain.connect(musicOsc2.frequency);

    // Osilatörleri müzik gain'ine bağla
    musicOsc1.connect(musicGain);
    musicOsc2.connect(musicGain);

    // Yumuşak fade-in (1 saniyede sessizden hedef hacme)
    musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 1);

    // Osilatörleri başlat
    musicOsc1.start();
    musicOsc2.start();
    musicLfo.start();

    musicPlaying = true;
  }

  /**
   * Müzik modunun kısa preview'sini çalar (ayarlar menüsü için)
   * @param {string} mode - Preview çalınacak müzik modu
   */
  function previewMusic(mode) {
    if (!enabled || !musicEnabled || !ctx) return;

    const now = ctx.currentTime;

    // Preview için geçici osilatörler oluştur
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    lfo.type = 'sine';

    // Mod bazlı frekans ve LFO ayarları
    if (mode === 'ambient') {
      osc1.frequency.setValueAtTime(110, now);
      osc2.frequency.setValueAtTime(165, now);
      lfo.frequency.setValueAtTime(0.18, now);
      lfoGain.gain.setValueAtTime(8, now);
    } else if (mode === 'scifi') {
      osc1.frequency.setValueAtTime(180, now);
      osc2.frequency.setValueAtTime(260, now);
      lfo.frequency.setValueAtTime(0.6, now);
      lfoGain.gain.setValueAtTime(20, now);
    } else if (mode === 'cosmic') {
      osc1.frequency.setValueAtTime(70, now);
      osc2.frequency.setValueAtTime(95, now);
      lfo.frequency.setValueAtTime(0.08, now);
      lfoGain.gain.setValueAtTime(12, now);
    }

    // Ritmik modlar: playTone ile kısa preview
    else if (mode === 'electro') {
      // 🎸 Rock kısa preview: 3 nota
      playTone({ type: 'sawtooth', freq: 196, duration: 0.10, volume: 0.18 });
      playTone({ type: 'sawtooth', freq: 247, duration: 0.10, volume: 0.18, startTime: 0.12 });
      playTone({ type: 'sawtooth', freq: 294, duration: 0.12, volume: 0.18, startTime: 0.24 });
      return;
    } else if (mode === 'action') {
      // 🥁 Drum kısa preview: Kick-snare-kick
      playTone({ type: 'sine', freq: 75, duration: 0.08, volume: 0.28 });
      playTone({ freq: 260, duration: 0.07, volume: 0.22, noiseAmt: 1, startTime: 0.15 });
      playTone({ type: 'sine', freq: 75, duration: 0.08, volume: 0.28, startTime: 0.30 });
      return;
    } else if (mode === 'arcade') {
      // 🎹 Chiptune kısa preview: 4 nota
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => {
        playTone({
          type: 'square',
          freq: f,
          duration: 0.09,
          volume: 0.14,
          startTime: i * 0.11
        });
      });
      return;
    } else {
      return;  // Bilinmeyen mod
    }

    // Düşük geçiren filtre: Yumuşak, boğuk drone sesi
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);  // Kesim frekansı
    filter.Q.setValueAtTime(0.8, now);           // Rezonans

    // Sinyal zinciri: LFO → osilatörler → filtre → gain → master
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    // Yumuşak fade-in ve fade-out envelope (1 saniyelik preview)
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.03, now + 0.15);   // Hızlı fade-in
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);  // Yavaş fade-out

    // Osilatörleri başlat ve 1 saniye sonra durdur
    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    osc1.stop(now + 1.05);
    osc2.stop(now + 1.05);
    lfo.stop(now + 1.05);
  }

  /**
   * Arka plan müziğini durdurur
   * Yumuşak fade-out (0.5 saniye) sonra osilatörleri temizler
   */
  function stopBackgroundMusic() {
    // Ritmik loop'u temizle
    if (musicLoop) {
      clearInterval(musicLoop);
      musicLoop = null;
    }

    if (!ctx || !musicPlaying) return;

    const t = ctx.currentTime;

    // Yumuşak fade-out
    if (musicGain) {
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), t);
      musicGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    }

    // Fade-out tamamlandıktan sonra osilatörleri durdur ve temizle
    setTimeout(() => {
      try { if (musicOsc1) musicOsc1.stop(); } catch (e) {}
      try { if (musicOsc2) musicOsc2.stop(); } catch (e) {}
      try { if (musicLfo) musicLfo.stop(); } catch (e) {}

      musicOsc1 = null;
      musicOsc2 = null;
      musicLfo = null;
      musicLfoGain = null;
      musicPlaying = false;
    }, 600);
  }

  /**
   * Arka plan müziğini geçici olarak kısar (pause menüsü, dialog vb.)
   * Yumuşak fade-down (0.25 saniye)
   */
  function duckBackgroundMusic() {
    if (!ctx || !musicGain || !musicPlaying) return;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), ctx.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(0.008, ctx.currentTime + 0.25);
  }

  /**
   * Arka plan müziğini geri açar (pause'tan dönüş vb.)
   * Yumuşak fade-up (0.4 saniye) veya müziği yeniden başlatır
   */
  function resumeBackgroundMusic() {
    if (!enabled || !ctx) return;
    if (!musicPlaying) {
      startBackgroundMusic();
      return;
    }

    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), ctx.currentTime);
    musicGain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.4);
  }

  // ==================== AYAR YÖNETİMİ ====================

  /**
   * Arka plan müziğini açar/kapatır ve localStorage'a kaydeder
   * @returns {boolean} Yeni müzik durumu
   */
  function toggleMusic() {
    musicEnabled = !musicEnabled;

    try {
      localStorage.setItem('asteroidMiner_musicEnabled', String(musicEnabled));
    } catch (e) {}

    if (!musicEnabled) {
      stopBackgroundMusic();
    }

    return musicEnabled;
  }

  /**
   * Müzik durumunu döndürür
   * @returns {boolean} Müzik açık mı
   */
  function isMusicEnabled() {
    return musicEnabled;
  }

  /**
   * Tüm ses efektlerini açar/kapatır ve ayarları kaydeder
   * @returns {boolean} Yeni ses durumu
   */
  function toggle() {
    enabled = !enabled;
    saveSettings();

    if (!enabled) {
      stopBackgroundMusic();  // Ses kapatılınca müzik de durur
    }

    return enabled;
  }

  /**
   * Ses durumunu doğrudan ayarlar
   * @param {boolean} value - Yeni ses durumu
   * @returns {boolean} Ayarlanan durum
   */
  function setEnabled(value) {
    enabled = !!value;
    return enabled;
  }

  /**
   * localStorage'dan ses ve müzik ayarlarını yükler
   * @returns {boolean} Ses açık mı
   */
  function loadSettings() {
    try {
      // Ses efektleri ayarı
      const saved = localStorage.getItem('asteroidMiner_soundEnabled');
      if (saved !== null) {
        enabled = saved === 'true';
      }

      // Müzik modu ayarı
      const savedMusic = localStorage.getItem('asteroidMiner_musicMode');
      if (savedMusic) {
        musicMode = savedMusic;
      }

      // Müzik açık/kapalı ayarı
      const savedMusicEnabled = localStorage.getItem('asteroidMiner_musicEnabled');
      if (savedMusicEnabled !== null) {
        musicEnabled = savedMusicEnabled === 'true';
      }
    } catch (e) {
      // localStorage erişim hatası
    }
    return enabled;
  }

  /**
   * Ses ayarlarını localStorage'a kaydeder
   */
  function saveSettings() {
    try {
      localStorage.setItem('asteroidMiner_soundEnabled', String(enabled));
    } catch (e) {}
  }

  // ==================== PUBLIC API ====================

  return {
    init,                    // Ses sistemini başlat
    shoot,                   // Mermi ateşleme sesi
    explodeSmall,            // Küçük patlama sesi
    explodeLarge,            // Büyük patlama sesi
    collectMineral,          // Mineral toplama sesi
    collectPowerup,          // Power-up toplama sesi
    rocketHit,               // Hasar alma sesi
    gameOver,                // Oyun bitti sesi
    levelUp,                 // Seviye atlama sesi
    fuelLow,                 // Yakıt azalma uyarısı
    combo,                   // Combo sesi
    click,                   // Menü tıklama sesi
    newRecord,               // Yeni rekor sesi
    toggle,                  // Ses aç/kapat
    setEnabled,              // Ses durumu ayarla
    loadSettings,            // Ayarları yükle
    criticalAlarm,           // Kritik alarm sesi
    startBackgroundMusic,    // Müzik başlat
    stopBackgroundMusic,     // Müzik durdur
    duckBackgroundMusic,     // Müziği kıs
    resumeBackgroundMusic,   // Müziği geri aç
    setMusicMode,            // Müzik modu ayarla
    previewMusic,            // Müzik preview çal
    getMusicMode: () => musicMode,  // Aktif müzik modunu döndür
    isEnabled: () => enabled,      // Ses açık mı
    toggleMusic,             // Müzik aç/kapat
    isMusicEnabled,          // Müzik açık mı
  };
})();