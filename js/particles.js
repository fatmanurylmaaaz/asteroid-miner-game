/* =============================================================================
 * ASTEROID-MINER — Partikül Sistemi Modülü (particles.js)
 * =============================================================================
 * Bu modül, oyun içindeki tüm görsel efektleri (partikülleri) yönetir.
 * Asteroid patlamaları, roket ateşi, hasar kıvılcımları, mineral parlamaları,
 * power-up toplama ve mermi ateşleme efektleri bu sistem üzerinden çalışır.
 * 
 * İçerdiği Özellikler:
 *   - ParticleSystem sınıfı: Tüm partikülleri yöneten ana sistem
 *   - explode(): Asteroid patlama efekti (dairesel saçılma + merkez flash)
 *   - mineralSparkle(): Mineral toplama parlaması
 *   - thruster(): Roket itiş ateşi (tema bazlı renkler)
 *   - damage(): Hasar alma kıvılcım efekti
 *   - powerupCollect(): Power-up toplama patlaması
 *   - boostBurst(): Güçlü başlangıç boost efekti
 *   - muzzleFlash(): Mermi ateşleme ışık patlaması
 *   - clear(): Tüm partikülleri temizle
 * 
 * Kullanılan Teknolojiler:
 *   - HTML5 Canvas API: Yarı saydam, parıltılı dairesel partikül çizimi
 *   - JavaScript Class: ES6 sınıf yapısı ile modüler sistem
 *   - Trigonometri: Radyal saçılma, açısal hız vektör hesaplamaları
 * ============================================================================= */

/**
 * Partikül Sistemi Sınıfı
 * Oyun içindeki tüm görsel efektleri oluşturan ve yöneten ana sistem
 */
class ParticleSystem {
  /**
   * Yeni bir ParticleSystem örneği oluşturur
   * Boş partikül dizisi ile başlar
   */
  constructor() {
    /** @type {Particle[]} Aktif partikülleri tutan dizi */
    this.particles = [];
  }

  /**
   * Aktif temaya göre thruster partikül renklerini döndürür
   * window.currentTheme global değişkenini okur
   * @returns {string[]} Renk paleti dizisi (hex renk kodları)
   */
  getThrusterColors() {
    // Global tema değişkenini oku, varsayılan 'theme-neon'
    const theme = window.currentTheme || 'theme-neon';

    // Kırmızı tema: Sıcak tonlar (ateş efekti)
    if (theme === 'theme-red') {
      return ['#ff4040', '#ff6b6b', '#ff9a3c', '#ffd166'];
    }

    // Mor tema: Soğuk mor tonlar
    if (theme === 'theme-purple') {
      return ['#b266ff', '#d08cff', '#7c4dff', '#ffd166'];
    }

    // Varsayılan neon tema: Turkuaz-beyaz tonlar
    return ['#00e5ff', '#00bcd4', '#7df9ff', '#ffffff'];
  }

  /**
   * Tüm partikülleri günceller ve ölü partikülleri temizler (her frame çağrılır)
   * @param {number} dt - Delta time (saniye cinsinden geçen süre)
   */
  update(dt) {
    // Sondan başa döngü: Silme işlemi diziyi bozmaz
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      
      // Yaşam süresini azalt
      p.life -= dt;
      if (p.life <= 0) {
        // Partikül öldü, diziden kaldır
        this.particles.splice(i, 1);
        continue;
      }

      // Pozisyonu hıza göre güncelle
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      
      // Sürtünme uygula (yavaşlama)
      p.vx *= p.drag;
      p.vy *= p.drag;
      
      // Boyut küçült (kaybolma efekti)
      p.radius *= p.shrink;
      
      // Alfa değerini yaşam süresine göre ayarla (solma efekti)
      p.alpha = p.life / p.maxLife;
    }
  }

  /**
   * Tüm aktif partikülleri canvas üzerine çizer (her frame çağrılır)
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D bağlamı
   */
  draw(ctx) {
    for (const p of this.particles) {
      ctx.save();
      
      // Partikülün mevcut alfa değerini uygula (yaşama bağlı solma)
      ctx.globalAlpha = p.alpha * p.baseAlpha;
      ctx.fillStyle = p.color;
      
      // Parıltı efekti (glow)
      if (p.glow) {
        ctx.shadowBlur = p.radius * 3;  // Boyuta bağlı parıltı büyüklüğü
        ctx.shadowColor = p.color;       // Parıltı rengi = partikül rengi
      }
      
      // Partikülü daire olarak çiz
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.1, p.radius), 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }
  }

  /**
   * Asteroid patlama efekti: Radyal saçılma + merkez beyaz flash
   * @param {number} x - Patlama merkezi X koordinatı
   * @param {number} y - Patlama merkezi Y koordinatı
   * @param {string} color - Ana patlama rengi (varsayılan turuncu)
   * @param {number} count - Partikül sayısı (varsayılan 20)
   * @param {number} speed - Maksimum hız (varsayılan 150 px/san)
   */
  explode(x, y, color = '#ff6b35', count = 20, speed = 150) {
    // Ana patlama partikülleri: Eşit açılarla dağılmış + rastgele sapma
    for (let i = 0; i < count; i++) {
      // Eşit aralıklı açı + rastgele sapma (doğal görünüm için)
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      // Hız: %40-120 arası rastgele (derinlik hissi)
      const s = speed * (0.4 + Math.random() * 0.8);
      
      this.particles.push({
        x, y,                           // Başlangıç pozisyonu
        vx: Math.cos(angle) * s,        // X yönü hız
        vy: Math.sin(angle) * s,        // Y yönü hız
        radius: 2 + Math.random() * 4,  // Rastgele boyut (2-6px)
        color,                          // Ana patlama rengi
        life: 0.4 + Math.random() * 0.5,  // 0.4-0.9 saniye yaşam
        maxLife: 0.9,                    // Maksimum yaşam (alpha hesaplama)
        drag: 0.94,                      // Hafif sürtünme
        shrink: 0.97,                    // Yavaş küçülme
        alpha: 1,                        // Mevcut alfa
        baseAlpha: 1,                    // Temel alfa çarpanı
        glow: true,                      // Parıltı efekti aktif
      });
    }

    // Merkez beyaz flash: Parlak patlama anı efekti
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 60,   // Yavaş rastgele hareket
        vy: (Math.random() - 0.5) * 60,
        radius: 6 + Math.random() * 8,    // Büyük beyaz parçacıklar
        color: '#ffffff',                  // Beyaz flash
        life: 0.15 + Math.random() * 0.1,  // Çok kısa yaşam (0.15-0.25sn)
        maxLife: 0.25,
        drag: 0.9,
        shrink: 0.9,                       // Hızlı küçülme
        alpha: 1,
        baseAlpha: 0.8,                    // Biraz daha soluk
        glow: true,
      });
    }
  }

  /**
   * Mineral toplama parlaması: Küçük, parlak parçacıklar
   * @param {number} x - Parlamanın merkezi X koordinatı
   * @param {number} y - Parlamanın merkezi Y koordinatı
   * @param {string} color - Parıltı rengi (varsayılan altın sarısı)
   */
  mineralSparkle(x, y, color = '#ffd700') {
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;  // Rastgele yön
      const s = 30 + Math.random() * 60;           // 30-90 px/san hız
      
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * s,
        vy: Math.sin(angle) * s,
        radius: 1.5 + Math.random() * 2,  // Küçük parçacıklar (1.5-3.5px)
        color,
        life: 0.3 + Math.random() * 0.3,   // 0.3-0.6 saniye
        maxLife: 0.6,
        drag: 0.93,
        shrink: 0.95,
        alpha: 1,
        baseAlpha: 0.9,
        glow: true,
      });
    }
  }

  /**
   * Roket itiş (thruster) ateş efekti: Nozuldan çıkan alev parçacıkları
   * @param {number} x - Roket nozulunun X koordinatı
   * @param {number} y - Roket nozulunun Y koordinatı
   * @param {number} angle - Roketin mevcut açısı (radyan)
   * @param {number} intensity - İtiş şiddeti 0-1 arası (varsayılan 1)
   */
  thruster(x, y, angle, intensity = 1) {
    // İtiş şiddetine bağlı partikül sayısı (2-5 arası)
    const count = Math.floor(2 + intensity * 3);
    
    for (let i = 0; i < count; i++) {
      const spread = 0.3;  // Açı yayılımı (yaklaşık 17°)
      // Roketin arkasına doğru (angle + PI) + rastgele sapma
      const a = angle + Math.PI + (Math.random() - 0.5) * spread;
      // Hız: itiş şiddetine bağlı (40-100 px/san)
      const s = (40 + Math.random() * 60) * intensity;
      
      // Aktif temaya göre renk paletini al
      const colors = this.getThrusterColors();
      
      this.particles.push({
        // Nozul pozisyonundan hafif rastgele ofset
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        radius: 2 + Math.random() * 3,  // 2-5px boyut
        // Rastgele renk paletinden seç
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.15 + Math.random() * 0.2,  // 0.15-0.35 saniye (kısa, ateş gibi)
        maxLife: 0.35,
        drag: 0.92,
        shrink: 0.93,
        alpha: 1,
        baseAlpha: 0.8,
        glow: true,
      });
    }
  }

  /**
   * Hasar alma kıvılcım efekti: Kırmızı parçacıklar saçılır
   * @param {number} x - Hasar noktası X koordinatı
   * @param {number} y - Hasar noktası Y koordinatı
   */
  damage(x, y) {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;  // Tam rastgele yön
      const s = 80 + Math.random() * 120;          // 80-200 px/san hız
      
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * s,
        vy: Math.sin(angle) * s,
        radius: 1 + Math.random() * 3,  // 1-4px boyut
        color: '#ff3860',                 // Kırmızı hasar rengi
        life: 0.3 + Math.random() * 0.4,  // 0.3-0.7 saniye
        maxLife: 0.7,
        drag: 0.93,
        shrink: 0.96,
        alpha: 1,
        baseAlpha: 1,
        glow: true,
      });
    }
  }

  /**
   * Power-up toplama patlaması: Çok sayıda renkli parçacık
   * @param {number} x - Patlama merkezi X koordinatı
   * @param {number} y - Patlama merkezi Y koordinatı
   * @param {string} color - Power-up'un rengi (varsayılan turkuaz)
   */
  powerupCollect(x, y, color = '#00e5ff') {
    for (let i = 0; i < 24; i++) {
      // Eşit aralıklı 24 yön (her 15° bir parçacık)
      const angle = (Math.PI * 2 * i) / 24;
      const s = 100 + Math.random() * 80;  // 100-180 px/san hız
      
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * s,
        vy: Math.sin(angle) * s,
        radius: 2 + Math.random() * 3,    // 2-5px boyut
        color,
        life: 0.5 + Math.random() * 0.3,  // 0.5-0.8 saniye (uzun soluklama)
        maxLife: 0.8,
        drag: 0.91,
        shrink: 0.96,
        alpha: 1,
        baseAlpha: 1,
        glow: true,
      });
    }
  }

  /**
   * Güçlü başlangıç boost efekti: Yoğun itiş parlaması
   * @param {number} x - Roket nozulunun X koordinatı
   * @param {number} y - Roket nozulunun Y koordinatı
   * @param {number} angle - Roketin mevcut açısı (radyan)
   */
  boostBurst(x, y, angle) {
    // Aktif temayı oku
    const theme = window.currentTheme || 'theme-neon';

    // Tema bazlı renk paleti
    let colors = ['#00e5ff', '#7df9ff', '#ffffff'];  // Neon
    if (theme === 'theme-red') {
      colors = ['#ff4040', '#ff9a3c', '#ffffff'];      // Kırmızı
    } else if (theme === 'theme-purple') {
      colors = ['#b266ff', '#d8b4fe', '#ffffff'];     // Mor
    }

    // Yoğun partikül saçımı (28 parçacık)
    for (let i = 0; i < 28; i++) {
      const spread = 0.65;  // Geniş açı yayılımı (yaklaşık 37°)
      const a = angle + Math.PI + (Math.random() - 0.5) * spread;
      const s = 120 + Math.random() * 180;  // 120-300 px/san hız

      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,  // Geniş ofset
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        radius: 2 + Math.random() * 5,    // 2-7px boyut
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.35 + Math.random() * 0.25,  // 0.35-0.6 saniye
        maxLife: 0.6,
        drag: 0.90,
        shrink: 0.92,
        alpha: 1,
        baseAlpha: 0.95,
        glow: true,
      });
    }
  }

  /**
   * Mermi ateşleme ışık patlaması (muzzle flash)
   * Merkez beyaz flash + küçük patlama parçacıkları
   * @param {number} x - Namlu ucunun X koordinatı
   * @param {number} y - Namlu ucunun Y koordinatı
   * @param {number} angle - Ateşleme açısı (radyan)
   */
  muzzleFlash(x, y, angle) {
    // Aktif temayı oku
    const theme = window.currentTheme || 'theme-neon';

    // Tema bazlı patlama renkleri
    let colors = ['#ffffff', '#00e5ff'];  // Neon
    if (theme === 'theme-red') {
      colors = ['#ffffff', '#ff4040'];     // Kırmızı
    } else if (theme === 'theme-purple') {
      colors = ['#ffffff', '#b266ff'];    // Mor
    }

    // 🔥 1) Büyük merkez flash: Parlak beyaz patlama anı
    this.particles.push({
      x, y,
      vx: 0,  // Flash sabit kalır
      vy: 0,
      radius: 10 + Math.random() * 6,  // 10-16px büyük flash
      color: '#ffffff',                // Saf beyaz
      life: 0.04,                      // Çok kısa (0.04 saniye)
      maxLife: 0.08,
      drag: 1,                         // Sürtünme yok (sabit kalır)
      shrink: 0.7,                     // Hızlı küçülme
      alpha: 1,
      baseAlpha: 1,
      glow: true,
    });

    // 🔥 2) Küçük patlama parçacıkları: Ateşleme yönünde saçılma
    for (let i = 0; i < 12; i++) {
      const spread = 0.6;  // Açı yayılımı (yaklaşık 34°)
      const a = angle + (Math.random() - 0.5) * spread;
      const speed = 120 + Math.random() * 120;  // 120-240 px/san

      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 2 + Math.random() * 3,  // 2-5px boyut
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.08 + Math.random() * 0.05,  // 0.08-0.13 saniye (çok kısa)
        maxLife: 0.15,
        drag: 0.88,
        shrink: 0.85,
        alpha: 1,
        baseAlpha: 1,
        glow: true,
      });
    }
  }

  /**
   * Tüm aktif partikülleri temizler (oyun durum değişikliklerinde kullanılır)
   */
  clear() {
    this.particles = [];
  }
}