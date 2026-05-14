/*
============================================================
 ASTEROID MINER — Roket Modülü (rocket.js)
============================================================

Bu modül, oyuncu roketini ve mermilerini içerir:

İçerdiği bölümler:
- Rocket Sınıfı: Oyuncu roketi (hareket, fizik, çizim)
- Bullet Sınıfı: Mermi (ateş, hareket, iz efekti)

Rocket Sınıfı Özellikleri:
- Gerçekçi uzay fiziği (momentum, ivme, dönme)
- Yakıt sistemi (tüketim, uyarı, yenileme)
- Can ve dokunulmazlık sistemi
- Power-up desteği (kalkan, mıknatıs, hızlı ateş)
- Motor izi (trail) efekti
- Tema bazlı renk desteği
- Ekran sarma (wrap around)

Bullet Sınıfı Özellikleri:
- Roket hızından devralma
- Tema bazlı renk ve glow
- İz (trail) efekti
- Ömür sayacı

Kullanılan teknolojiler:
- HTML5 Canvas API (2D rendering context)
- requestAnimationFrame entegrasyonu
- Tema sistemi entegrasyonu (CSS değişkenleri)

Bağımlılıklar:
- particles.js → ParticleSystem (thruster efektleri)

============================================================
*/

/**
 * rocket.js — Roket sınıfı
 * Gerçekçi uzay fiziği: momentum, ivme, dönme
 */

/**
 * Rocket Sınıfı
 * Oyuncunun kontrol ettiği uzay gemisi.
 * 
 * Fizik Özellikleri:
 * - THRUST: İtiş ivmesi (280 px/s²)
 * - ROTATE_SPEED: Dönüş hızı (3.2 rad/s)
 * - DRAG: Hava sürtünmesi (0.988, uzayda çok az)
 * - MAX_SPEED: Maksimum hız (400 px/s)
 * 
 * Durum Özellikleri:
 * - lives: Can sayısı (3)
 * - fuel: Yakıt seviyesi (0-1)
 * - invincible: Dokunulmazlık süresi (saniye)
 * - shielded: Kalkan aktif mi?
 * - magnetized: Mıknatıs aktif mi?
 * - rapidFire: Hızlı ateş aktif mi?
 * 
 * Görsel Özellikleri:
 * - thrustAnim: Alev animasyonu zamanlayıcısı
 * - trail: Motor izi partikül dizisi
 * - flameScale: Alev büyüklüğü (hıza bağlı)
 */
class Rocket {
  /**
   * @param {number} x - Başlangıç X koordinatı
   * @param {number} y - Başlangıç Y koordinatı
   */

  constructor(x, y) {
    // ============================================================
    // 1) KONUM VE HIZ
    // ============================================================
    // x, y: Roketin ekran koordinatları (piksel)
    // vx, vy: Hız vektörü (piksel/saniye)
    // angle: Bakış açısı (radyan), -PI/2 = yukarı
    // ============================================================
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2; // Yukarı bakıyor

    // ====================================================================
    // 2) FİZİK PARAMETRELERİ
    // ====================================================================
    // THRUST: İtiş kuvveti (px/s²) — W/↑ tuşuna basıldığında uygulanır
    // ROTATE_SPEED: Dönüş hızı (rad/s) — A/D veya ←/→ tuşları
    // DRAG: Sürtünme katsayısı — Uzayda hava olmadığı için çok az (0.988)
    // MAX_SPEED: Maksimum hız sınırı — Aşılamaz
    // ====================================================================
    this.THRUST = 280;        // İvme (px/s²)
    this.ROTATE_SPEED = 3.2;  // Dönüş hızı (rad/s)
    this.DRAG = 0.988;        // Sürtünme (uzayda az)
    this.MAX_SPEED = 400;     // Maksimum hız

    // ============================================================
    // 3) BOYUT VE ÇARPIŞMA
    // ============================================================
    // radius: Çarpışma yarıçapı (piksel)
    // Asteroid ve diğer objelerle çarpışma kontrolünde kullanılır
    // ============================================================
    this.radius = 14;         // Çarpışma yarıçapı

    // ================================================================
    // 4) CAN VE DOKUNULMAZLIK
    // ================================================================
    // lives: Kalan can sayısı (3 ile başlar, 0'da ölür)
    // invincible: Hasar aldıktan sonraki dokunulmazlık süresi (saniye)
    //             Bu süre boyunca yanıp sönme efekti uygulanır
    // ================================================================
    this.lives = 3;
    this.invincible = 0;      // Kalan dokunulmazlık süresi

    // ====================================================================
    // 5) YAKIT SİSTEMİ
    // ====================================================================
    // fuel: Mevcut yakıt seviyesi (0.0 - 1.0 arası)
    // FUEL_BURN: İtiş başına saniyede tüketilen yakıt miktarı
    // fuelWarningTimer: Düşük yakıt uyarısı için geri sayım
    //
    // Yakıt bittiğinde itiş yapılamaz, roket sadece sürtünme ile yavaşlar.
    // Mineral toplama ile yakıt yenilenir.
    // ====================================================================
    this.fuel = 1.0;          // 0-1 arası
    this.FUEL_BURN = 0.04;    // İtiş başına yakıt tüketimi (saniye başına)
    this.fuelWarningTimer = 0;

    // ============================================================
    // 6) DURUM DEĞİŞKENLERİ
    // ============================================================
    // thrusting: Şu an itiş yapılıyor mu? (W/↑ tuşu basılı mı?)
    // alive: Roket hayatta mı? (false = öldü, game over)
    // ============================================================
    this.thrusting = false;
    this.alive = true;

    // ==================================================================
    // 7) POWER-UP DURUMLARI
    // ==================================================================
    // shielded: Kalkan aktif mi? (asteroid çarpmasını bir kez engeller)
    // shieldTimer: Kalan kalkan süresi (saniye)
    //
    // magnetized: Mıknatıs aktif mi? (mineralleri çeker)
    // magnetTimer: Kalan mıknatıs süresi (saniye)
    // MAGNET_RANGE: Çekim menzili (piksel, 350px)
    //
    // rapidFire: Hızlı ateş aktif mi? (ateş aralığı yarıya iner)
    // rapidFireTimer: Kalan hızlı ateş süresi (saniye)
    // ==================================================================
    this.shielded = false;
    this.shieldTimer = 0;

    // Mıknatıs
    this.magnetized = false;
    this.magnetTimer = 0;
    this.MAGNET_RANGE = 350;

    // Hız power-up (çift ateş)
    this.rapidFire = false;
    this.rapidFireTimer = 0;

    // ============================================================
    // 8) GÖRSEL EFEKTLER
    // ============================================================
    // thrustAnim: Alev animasyonu için sinüs dalgası zamanlayıcısı
    // trail: Motor izi partiküllerinin dizisi
    //        Her partikül: x, y, vx, vy, radius, life, maxLife
    // flameScale: Alev büyüklüğü (hıza bağlı olarak değişir)
    // ============================================================

    // Görsel: thruster animasyonu
    this.thrustAnim = 0;

    // Görsel: beyaz motor izi
    this.trail = [];
  }

  /**
   * Roket renklerini döndürür.
   * Tema sistemine göre glow ve vurgu renkleri değişir.
   * @returns {Object} Renk paleti (glow, body, stroke, wing, vb.)
   */
    getThemeColors() {
      return {
        glow: '#6ec1ff',          // hafif mavi glow
        body: '#38414a',         // koyu gri gövde
        stroke: '#b8c2cc',        // metal kenar
        wing: '#252b33',         // kanat
        wingStroke: '#94a3b8',
        cockpitFill: 'rgba(120,180,255,0.25)',
        cockpitStroke: 'rgba(180,220,255,0.6)',
        flame1: 'rgba(255,230,150,0.95)',  // alev
        flame2: 'rgba(255,140,60,0.8)',
        flame3: 'rgba(255,80,0,0)'
      };
    }

  /**
   * Roketi günceller (her frame çağrılır).
   * 
   * İşleyiş:
   * 1. Klavye girişlerini oku (dönüş, itiş)
   * 2. Fizik hesaplamaları (ivme, sürtünme, hız sınırlama)
   * 3. Konum güncelleme ve ekran sarması
   * 4. Power-up sayaçlarını güncelle
   * 5. Motor izi (trail) oluştur ve güncelle
   * 
   * @param {number} dt - Delta time (saniye)
   * @param {Object} keys - Basılı tutulan tuşların durumu
   * @param {number} W - Canvas genişliği
   * @param {number} H - Canvas yüksekliği
   * @param {ParticleSystem} particles - Partikül sistemi (thruster efektleri için)
   */
  update(dt, keys, W, H, particles) {
    if (!this.alive) return;

    // ============================================================
    // 9) DÖNÜŞ KONTROLÜ
    // ============================================================
    // A/D veya ←/→ tuşları ile roket döndürülür.
    // ROTATE_SPEED * dt ile açı değişimi hesaplanır.
    // ============================================================
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
      this.angle -= this.ROTATE_SPEED * dt;
    }
    if (keys['ArrowRight'] || keys['d'] || keys['D']) {
      this.angle += this.ROTATE_SPEED * dt;
    }

    // ============================================================
    // 10) İTİŞ KONTROLÜ
    // ============================================================
    // W/↑ tuşu basılı ve yakıt varsa itiş uygulanır.
    // İtiş roketin baktığı yönde (angle) THRUST kuvveti uygulanır.
    // Yakıt tüketimi: FUEL_BURN * dt
    // 
    // İtiş yapıldığında:
    // - thruster partikül efekti oluşturulur
    // - alev animasyonu güncellenir
    // ============================================================
    const canThrust = keys['ArrowUp'] || keys['w'] || keys['W'];
    this.thrusting = canThrust && this.fuel > 0;

    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * this.THRUST * dt;
      this.vy += Math.sin(this.angle) * this.THRUST * dt;
      this.fuel = Math.max(0, this.fuel - this.FUEL_BURN * dt);
      this.thrustAnim += dt * 20;

      // Thruster partikülleri (nozzle pozisyonundan)
      const nozzleX = this.x - Math.cos(this.angle) * 16;
      const nozzleY = this.y - Math.sin(this.angle) * 16;
      particles.thruster(nozzleX, nozzleY, this.angle, 0.6 + Math.sin(this.thrustAnim) * 0.4);
    }

    // ============================================================
    // 11) HIZ SINIRLAMA VE SÜRTÜNME
    // ============================================================
    // Hız MAX_SPEED'i aşarsa normalize edilir.
    // Sürtünme (DRAG) her frame hızı azaltır (uzayda çok az).
    // ============================================================
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > this.MAX_SPEED) {
      this.vx = (this.vx / speed) * this.MAX_SPEED;
      this.vy = (this.vy / speed) * this.MAX_SPEED;
    }

    // Sürtünme
    this.vx *= this.DRAG;
    this.vy *= this.DRAG;

    // ============================================================
    // 12) KONUM GÜNCELLEME VE EKRAN SARMASI
    // ============================================================
    // Roket ekran dışına çıkarsa karşı taraftan girer (wrap around).
    // Bu sayede sonsuz uzay hissiyatı yaratılır.
    // ============================================================
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Ekran sarması
    if (this.x < 0) this.x = W;
    else if (this.x > W) this.x = 0;
    if (this.y < 0) this.y = H;
    else if (this.y > H) this.y = 0;

    // ============================================================
    // 13) DOKUNULMAZLIK SAYACI
    // ============================================================
    // Hasar alındıktan sonra invincible süresi boyunca
    // yanıp sönme efekti uygulanır (çizimde kontrol edilir).
    // ============================================================
    if (this.invincible > 0) {
      this.invincible -= dt;
      if (this.invincible < 0) this.invincible = 0;
    }

    // ============================================================
    // 14) POWER-UP SAYAÇLARI
    // ============================================================
    // Tüm aktif power-up'ların kalan sürelerini güncelle.
    // Süre dolduğunda power-up pasif hale gelir.
    // ============================================================
    if (this.shielded) {
      this.shieldTimer -= dt;
      if (this.shieldTimer <= 0) this.shielded = false;
    }
    if (this.magnetized) {
      this.magnetTimer -= dt;
      if (this.magnetTimer <= 0) this.magnetized = false;
    }
    if (this.rapidFire) {
      this.rapidFireTimer -= dt;
      if (this.rapidFireTimer <= 0) this.rapidFire = false;
    }

    // Yakıt uyarı timer
    if (this.fuel < 0.2) {
      this.fuelWarningTimer -= dt;
    }

    // ======================================================================
    // 15) MOTOR İZİ (TRAIL) OLUŞTURMA
    // ======================================================================
    // İtiş yapıldığında nozzle pozisyonundan duman partikülleri oluşturulur.
    // Hız arttıkça alev büyüklüğü (flameScale) artar.
    // Her partikül: x, y, vx, vy, radius, life, maxLife
    // ======================================================================
    const nozzleX = this.x - Math.cos(this.angle) * 16;
    const nozzleY = this.y - Math.sin(this.angle) * 16;

    if (this.thrusting) {

      const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

      // hız arttıkça alev büyüsün
      this.flameScale = 0.7 + (speed / this.MAX_SPEED) * 0.8;

      this.trail.push({
        x: nozzleX + (Math.random() - 0.5) * 6,
        y: nozzleY + (Math.random() - 0.5) * 6,
        vx: -Math.cos(this.angle) * 20 + (Math.random() - 0.5) * 20,
        vy: -Math.sin(this.angle) * 20 + (Math.random() - 0.5) * 20,
        radius: 1.5 + Math.random() * 2,
        life: 0.8,
        maxLife: 0.8
      });
    }

    // ============================================================
    // 16) MOTOR İZİNİ GÜNCELLE
    // ============================================================
    // Her partikülün ömrünü azalt, konumunu güncelle, büyüt.
    // Ömrü dolan partikülleri kaldır.
    // Maksimum 45 partikül tut (performans için).
    // ============================================================
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const p = this.trail[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.radius += dt * 5;

      if (p.life <= 0) {
        this.trail.splice(i, 1);
      }
    }

    // Çok uzamasın
    if (this.trail.length > 45) {
      this.trail.shift();
    }
  }

  /**
   * Rokete hasar verir.
   * 
   * İşleyiş:
   * 1. Dokunulmazlık kontrolü (hasar alamaz)
   * 2. Kalkan kontrolü (kalkan varsa kırılır, hasar alınmaz)
   * 3. Can azaltma
   * 4. Dokunulmazlık verme (2.5 saniye)
   * 
   * @returns {boolean} — true: roket öldü, false: hayatta
   */
  takeDamage() {
    if (this.invincible > 0) return false;
    if (this.shielded) {
      this.shielded = false;
      this.shieldTimer = 0;
      this.invincible = 1.5;
      return false;
    }
    this.lives--;
    this.invincible = 2.5; // 2.5 saniye dokunulmazlık
    if (this.lives <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  /**
   * Yakıt yeniler.
   * @param {number} amount - Eklenecek yakıt miktarı (0-1 arası)
   */
  addFuel(amount) {
    this.fuel = Math.min(1.0, this.fuel + amount);
  }

  /**
   * Power-up uygular.
   * 
   * Desteklenen türler:
   * - 'shield': 8 saniyelik kalkan (bir çarpışmayı engeller)
   * - 'magnet': 6 saniyelik mıknatıs (mineralleri çeker)
   * - 'rapid': 7 saniyelik hızlı ateş (ateş aralığı yarıya iner)
   * 
   * @param {'shield'|'magnet'|'rapid'} type - Power-up türü
   */
  applyPowerup(type) {
    if (type === 'shield') {
      this.shielded = true;
      this.shieldTimer = 8; // 8 saniye
    } else if (type === 'magnet') {
      this.magnetized = true;
      this.magnetTimer = 6;
    } else if (type === 'rapid') {
      this.rapidFire = true;
      this.rapidFireTimer = 7;
    }
  }

  /**
   * Aktif power-up listesini metin olarak döndürür.
   * HUD'da gösterilmek üzere kullanılır.
   * 
   * @returns {string} — Örn: "🛡️ 5.2s  🧲 3.1s  ⚡ 6.0s"
   */
  getPowerupText() {
    const parts = [];
    if (this.shielded) parts.push(`🛡️ ${this.shieldTimer.toFixed(1)}s`);
    if (this.magnetized) parts.push(`🧲 ${this.magnetTimer.toFixed(1)}s`);
    if (this.rapidFire) parts.push(`⚡ ${this.rapidFireTimer.toFixed(1)}s`);
    return parts.join('  ');
  }

  /**
   * Roketi canvas'a çizer.
   * 
   * Çizim sırası (arka plandan ön plana):
   * 1. Motor izi (trail) — duman efekti
   * 2. Kalkan halkası (shielded ise)
   * 3. Mıknatıs menzili (magnetized ise)
   * 4. Thruster alevi (thrusting ise)
   * 5. Roket gövdesi (üçgen + detaylar)
   * 6. Kanatlar
   * 7. Metal panel detayları
   * 8. Vida/perçin noktaları
   * 9. Kokpit camı
   * 10. Nozul
   * 
   * Dokunulmazlık durumunda yanıp sönme uygulanır.
   * 
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
   */
  draw(ctx) {
    // 🚀 Dumanlı motor izi
    // ============================================================
    // 17) MOTOR İZİNİ ÇİZ (TRAIL)
    // ============================================================
    // Dumanlı motor izi — itiş yapıldığında oluşan partiküller.
    // Her partikülün opaklığı ömrüne bağlı olarak azalır.
    // ============================================================
    ctx.save();

    for (const p of this.trail) {
      const alpha = Math.pow(p.life / p.maxLife, 1.2) * 0.25;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(230,230,230,1)';
      ctx.shadowBlur = 6;
      ctx.shadowColor = 'rgba(255,255,255,0.5)';

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.restore();

    if (!this.alive) return;

    const colors = this.getThemeColors();

    // Dokunulmazlıkta yanıp sön
    // ============================================================
    // 18) DOKUNULMAZLIK YANIP SÖNME EFEKTİ
    // ============================================================
    // Hasar alındıktan sonra 2.5 saniye boyunca roket yanıp söner.
    // Math.floor(invincible * 8) % 2 === 0 kontrolü ile
    // her 8 frame'de bir çizim atlanır.
    // ============================================================
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + Math.PI / 2); // Modeli düzelt

    // Kalkan halkası
    // ============================================================
    // 19) KALKAN HALKASI (SHIELD)
    // ============================================================
    // Kalkan aktifse mavi, yanıp sönen bir halka çizilir.
    // Sinüs dalgası ile opaklık değişimi sağlanır.
    // ============================================================
    if (this.shielded) {
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00e5ff';
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.5 + Math.sin(Date.now() * 0.005) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mıknatıs halkası
    // ==============================================================
    // 20) MIKNATIS MENZİLİ (MAGNET)
    // ==============================================================
    // Mıknatıs aktifse altın rengi, kesik çizgili bir daire çizilir.
    // MAGNET_RANGE (350px) yarıçapında mineralleri çeker.
    // ==============================================================
    if (this.magnetized) {
      ctx.shadowBlur = 2;
      ctx.shadowColor = '#ffd700';
      ctx.strokeStyle = `rgba(255,215,0,0.3)`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, this.MAGNET_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Thruster alevi
    // ============================================================
    // 21) THRUSTER ALEVİ
    // ============================================================
    // İtiş yapıldığında roketin arkasında alev efekti çizilir.
    // flameScale (hıza bağlı) ve sinüs dalgası ile titreme efekti.
    // Linear gradient: Beyaz → Turuncu → Şeffaf
    // ============================================================
    if (this.thrusting) {
      const flicker = (this.flameScale || 1) * (0.7 + Math.sin(this.thrustAnim) * 0.3);
      // Dış alev
      ctx.shadowBlur = 20;
      ctx.shadowColor = 'rgba(180,200,220,0.25)';
      const flameGrad = ctx.createLinearGradient(0, 8, 0, 8 + 20 * flicker);
      flameGrad.addColorStop(0, colors.flame1);
      flameGrad.addColorStop(0.5, colors.flame2);
      flameGrad.addColorStop(1, colors.flame3);
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-5, 8);
      ctx.lineTo(0, 8 + 22 * flicker);
      ctx.lineTo(5, 8);
      ctx.closePath();
      ctx.fill();
    }

    // Roket gövdesi
    // ============================================================
    // 22) ROKET GÖVDESİ
    // ============================================================
    // Ana gövde: Üçgen şeklinde, gradient dolgulu
    // Linear gradient: Üst parlak → Orta → Alt koyu
    // Metal kenarlık (stroke) ile çerçevelenmiş
    // ============================================================
    ctx.shadowBlur = 10;
    ctx.shadowColor = colors.glow;

    // Ana gövde (üçgen + detaylar)
    const bodyGrad = ctx.createLinearGradient(0, -16, 0, 10);
    bodyGrad.addColorStop(0, '#8b949e');   // üst parlak
    bodyGrad.addColorStop(0.5, '#4b5563'); // orta
    bodyGrad.addColorStop(1, '#1f2933');   // alt koyu

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = 'rgba(200,210,220,0.6)';
    ctx.lineWidth = 1.5;

    // Gövde
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(10, 8);
    ctx.lineTo(6, 10);
    ctx.lineTo(-6, 10);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kanatlar
    // ============================================================
    // 23) KANATLAR
    // ============================================================
    // Sol ve sağ kanatlar — üçgen şeklinde, gövdeden ayrı renk
    // Kanatlar rokete aerodinamik görünüm kazandırır
    // ============================================================
    ctx.fillStyle = colors.wing;
    ctx.strokeStyle = colors.wingStroke;
    ctx.lineWidth = 1;

    // Sol kanat
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(-14, 12);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sağ kanat
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(14, 12);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metal panel detayları
    // ============================================================
    // 24) METAL PANEL DETAYLARI
    // ============================================================
    // Roket gövdesindeki panel çizgileri ve detaylar.
    // Opaklığı düşük beyaz çizgiler ile metal plaka görünümü.
    // ============================================================
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(220, 230, 240, 0.35)';
    ctx.lineWidth = 0.5;

    // Orta gövde çizgisi
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 8);
    ctx.stroke();

    // Sol panel çizgisi
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(-6, 6);
    ctx.stroke();

    // Sağ panel çizgisi
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(6, 6);
    ctx.stroke();

    // Küçük yatay panel çizgileri
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(5, -1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4, 5);
    ctx.lineTo(4, 5);
    ctx.stroke();

    // Küçük vida / perçin noktaları
    // ============================================================
    // 25) VİDA / PERÇİN NOKTALARI
    // ============================================================
    // Metal panelleri birleştiren küçük perçin noktaları.
    // 4 adet, gövde üzerine yerleştirilmiş.
    // ============================================================
    ctx.fillStyle = 'rgba(230, 240, 255, 0.55)';
    [
      [-5, 1],
      [5, 1],
      [-4, 7],
      [4, 7]
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, 0.8, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, -8, 2, 1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kokpit cam
    // ============================================================
    // 26) KOKPİT CAMI
    // ============================================================
    // Roketin üst kısmındaki oval cam.
    // Linear gradient: Üst parlak → Alt koyu
    // Stroke ile cam kenarlığı
    // ============================================================
    const cockpitGrad = ctx.createLinearGradient(-3, -10, 3, 0);
    cockpitGrad.addColorStop(0, 'rgba(200,230,255,0.7)');
    cockpitGrad.addColorStop(1, 'rgba(80,120,180,0.2)');
    ctx.fillStyle = cockpitGrad;
    ctx.strokeStyle = colors.cockpitStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -5, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nozul
    // ============================================================
    // 27) NOZUL
    // ============================================================
    // Roketin alt kısmındaki motor çıkışı.
    // Dikdörtgen şeklinde, koyu renkli.
    // ============================================================
    ctx.fillStyle = '#334';
    ctx.strokeStyle = '#556';
    ctx.lineWidth = 1;
    ctx.fillRect(-4, 8, 8, 3);
    ctx.strokeRect(-4, 8, 8, 3);

    ctx.restore();
  }
}

/**
 * Mermi Sınıfı
 * Roketin ateşlediği mermi.
 */
class Bullet {
  /**
   * @param {number} x - Başlangıç X koordinatı
   * @param {number} y - Başlangıç Y koordinatı
   * @param {number} angle - Ateşleme açısı (radyan)
   * @param {number} rocketVx - Roketten devralınan X hızı
   * @param {number} rocketVy - Roketten devralınan Y hızı
   */
  constructor(x, y, angle, rocketVx = 0, rocketVy = 0) {
    this.x = x;
    this.y = y;
    const BULLET_SPEED = 550;
    // Roket hızından %30 devralma (gerçekçi fizik)
    this.vx = Math.cos(angle) * BULLET_SPEED + rocketVx * 0.3;
    this.vy = Math.sin(angle) * BULLET_SPEED + rocketVy * 0.3;
    this.radius = 3;
    this.alive = true;
    this.life = 1.8; // Saniye
    this.trail = []; // İz noktaları
  }

  /**
   * Aktif temaya göre mermi renkleri döndürür.
   * 
   * Tema renkleri:
   * - theme-red: Kırmızı glow ve iz
   * - theme-purple: Mor glow ve iz
   * - theme-neon (varsayılan): Cyan glow ve iz
   * 
   * @returns {Object} Renk paleti (glow, core, trail)
   */
  getThemeColors() {
    const theme = window.currentTheme || 'theme-neon';

    if (theme === 'theme-red') {
      return {
        glow: '#ff5a5a',
        core: '#ffffff',
        trail: '#ff4040'
      };
    }

    if (theme === 'theme-purple') {
      return {
        glow: '#c084ff',
        core: '#ffffff',
        trail: '#b266ff'
      };
    }

    // Varsayılan: neon
    return {
      glow: '#00e5ff',
      core: '#ffffff',
      trail: '#00e5ff'
    };
  }

    /**
   * Mermiyi günceller (her frame çağrılır).
   * 
   * İşleyiş:
   * 1. İz noktası ekle (trail)
   * 2. Konum güncelle
   * 3. Ömür azalt
   * 4. Ekran dışı kontrolü
   * 
   * @param {number} dt - Delta time (saniye)
   * @param {number} W - Canvas genişliği
   * @param {number} H - Canvas yüksekliği
   */
  update(dt, W, H) {
    // İz noktası ekle
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 6) this.trail.shift();

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.alive = false;

    // Ekran dışına çıkarsa yok et
    if (this.x < -20 || this.x > W + 20 || this.y < -20 || this.y > H + 20) {
      this.alive = false;
    }
  }

    /**
   * Mermiyi canvas'a çizer.
   * 
   * Çizim sırası:
   * 1. İz (trail) — eski konumlar, opaklık azalarak
   * 2. Glow efekti — tema rengine göre
   * 3. Ana mermi — beyaz çekirdek
   * 
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
   */
  draw(ctx) {
    const colors = this.getThemeColors();

    // İz çiz
    for (let i = 0; i < this.trail.length; i++) {
      const alpha = (i / this.trail.length) * 0.5;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colors.trail;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, this.radius * 0.5 * (i / this.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Mermi
    ctx.shadowBlur = 8;
    ctx.shadowColor = colors.glow;
    ctx.fillStyle = colors.core;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    
    // İç parlaklık
    ctx.fillStyle = colors.glow;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
