/*
============================================================
 ASTEROID MINER — Asteroid Modülü (asteroid.js)
============================================================

Bu modül, oyunun asteroid sistemini içerir:

İçerdiği bölümler:
- Asteroid Sınıfı: Düzensiz şekilli, dönen asteroid nesneleri
- Asteroid Fabrika Fonksiyonu: Rastgele konumdan asteroid spawn etme
- Boyut Sistemi: 3 boyut (large, medium, small)
- Parçalanma Sistemi: Büyük asteroidler ortaya bölünür
- Hasar ve Sağlık Sistemi: Can barı, vuruş flash efekti
- Manyetik Asteroid: Yüksek seviyede elektrik halkası efekti
- Boss Asteroid Desteği: Özel renk, sağlık, davranış

Boyut Parametreleri:
- large:  38px yarıçap, 2 can, 50 puan,  %90 mineral şansı
- medium: 22px yarıçap, 1 can,  25 puan,  %60 mineral şansı
- small:  11px yarıçap, 1 can,  10 puan,  %30 mineral şansı

Kullanılan teknolojiler:
- HTML5 Canvas API (2D rendering context)
- Düzensiz çokgen oluşturma (procedural generation)
- Renk interpolasyonu (hex → rgb lerp)
- Ekran sarması (wrap around)

Bağımlılıklar:
- game.js → spawnAsteroidSafe(), onAsteroidKilled()
- mineral.js → randomMineralType()

============================================================
*/

/**
 * asteroid.js — Asteroid sınıfı ve fabrika fonksiyonu
 * Boyutlar: large (büyük), medium (orta), small (küçük)
 */

// ============================================================
// 1) ASTEROID RENKLERİ (BOYUTA GÖRE)
// ============================================================
// Her asteroid boyutu için farklı renk paleti.
// fill: Dolgu rengi (ana gövde)
// stroke: Kenarlık rengi (çerçeve)
// glow: Glow efekti rengi (parıltı)
//
// Renkler kahverengi-tonlarında, taş/asteroid görünümü için.
// ============================================================
const ASTEROID_COLORS = {
  large:  { fill: '#8B4513', stroke: '#CD853F', glow: 'rgba(139,69,19,0.4)' },
  medium: { fill: '#A0522D', stroke: '#D2691E', glow: 'rgba(160,82,45,0.4)' },
  small:  { fill: '#B8860B', stroke: '#DAA520', glow: 'rgba(184,134,11,0.4)' },
};

// ============================================================
// 2) ASTEROID PARAMETRELERİ (BOYUTA GÖRE)
// ============================================================
// Her boyut için fizik ve oyun parametreleri:
//
// radius: Çarpışma yarıçapı (piksel)
// speed:  Taban hız (piksel/saniye)
// health: Can sayısı (vuruş sayısı)
// score:  Yok edildiğinde verilen puan
// mineralChance: Mineral düşürme olasılığı (0-1)
//
// Büyük asteroidler daha yavaş ama daha dayanıklı ve
// daha fazla mineral düşürür.
// ============================================================
const ASTEROID_PARAMS = {
  large:  { radius: 38, speed: 40,  health: 2, score: 50,  mineralChance: 0.9 },
  medium: { radius: 22, speed: 65,  health: 1, score: 25,  mineralChance: 0.6 },
  small:  { radius: 11, speed: 100, health: 1, score: 10,  mineralChance: 0.3 },
};

// ============================================================
// 3) ASTEROID SINIFI
// ============================================================
// Düzensiz şekilli, dönen asteroid nesnesi.
//
// Özellikleri:
// - Procedural şekil oluşturma (8-12 köşeli çokgen)
// - Dönüş animasyonu (rotSpeed)
// - Hasar flash efekti (vurulunca beyazlar)
// - Sağlık çubuğu (büyük ve boss asteroidlerde)
// - Manyetik efekt (yüksek seviyede)
// - Ekran sarması (wrap around)
//
// Boss asteroid için özel özellikler:
// - isBoss: true
// - Özel renk, sağlık, davranış
// - Parçalanmaz (split() boş döner)
// ============================================================
class Asteroid {
  /**
   * @param {number} x - Başlangıç X koordinatı
   * @param {number} y - Başlangıç Y koordinatı
   * @param {'large'|'medium'|'small'} size - Asteroid boyutu
   * @param {number} angle - Hareket yönü (radyan)
   * @param {number} speedMult - Hız çarpanı (seviyeye göre artar)
   */
  constructor(x, y, size = 'large', angle = 0, speedMult = 1) {
    // Konum
    this.x = x;
    this.y = y;
    this.size = size;

    // Boyut parametrelerini uygula
    const p = ASTEROID_PARAMS[size];
    this.radius = p.radius;
    this.health = p.health;
    this.maxHealth = p.health;
    this.score = p.score;
    this.mineralChance = p.mineralChance;

    // ============================================================
    // 4) HAREKET
    // ============================================================
    // Hız: Boyutun taban hızı × speedMult (seviye çarpanı)
    // vx, vy: Hız vektörü (angle yönünde)
    // rotSpeed: Dönüş hızı (radyan/saniye), rastgele yön ve hız
    // rotation: Mevcut dönüş açısı
    // ============================================================
    const speed = p.speed * speedMult;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = (Math.random() - 0.5) * 1.5; // Dönüş hızı (radyan/s)
    this.rotation = Math.random() * Math.PI * 2;

    // ============================================================
    // 5) GÖRSEL — DÜZENSİZ ŞEKİL
    // ============================================================
    // _generateShape() ile procedural olarak oluşturulan
    // 8-12 köşeli düzensiz çokgen.
    // Her köşe: (angle, r) polar koordinatları
    // r: radius × (0.7 - 1.2) arası rastgele
    // ============================================================
    this.vertices = this._generateShape();

    // Renk paleti
    this.color = ASTEROID_COLORS[size];

    // ============================================================
    // 6) HASAR ANİMASYONU
    // ============================================================
    // hitFlash: 0-1 arası, vurulunca 1 olur ve zamanla azalır.
    // 1'e yakınken asteroid beyazlar (flash efekti).
    // _lerpColor() ile renk interpolasyonu yapılır.
    // ============================================================
    this.hitFlash = 0; // 0-1 arası, azalır

    // ============================================================
    // 7) MANYETİK ASTEROİD (YÜKSEK SEVİYE)
    // ============================================================
    // magnetic: true ise elektrik halkası efekti gösterilir.
    // magnetAngle: Halka animasyonu için sinüs dalgası zamanlayıcısı.
    // Seviye 7+ da spawnAsteroidSafe() tarafından aktif edilir.
    // ============================================================
    this.magnetic = false;
    this.magnetAngle = 0;

    // Aktif mi?
    this.alive = true;

    // ============================================================
    // 8) BOSS SİSTEMİ
    // ============================================================
    // isBoss: true ise özel davranışlar uygulanır:
    // - Parçalanmaz (split() boş döner)
    // - Özel renk (game.js tarafından atanır)
    // - Daha büyük sağlık çubuğu
    // - Daha fazla puan
    // ============================================================
    this.isBoss = false;
  }

  /**
   * Düzensiz çokgen şekli oluşturur.
   * 
   * İşleyiş:
   * 1. 8-12 arası rastgele köşe sayısı belirle
   * 2. Her köşe için eşit açı aralığı
   * 3. Her köşenin yarıçapı: radius × (0.7 - 1.2) rastgele
   * 4. Polar → Kartezyen koordinat dönüşümü
   * 
   * @returns {Array<{x:number, y:number}>} Köşe noktaları dizisi
   */
  _generateShape() {
    const vCount = 8 + Math.floor(Math.random() * 5); // 8-12 köşe
    const vertices = [];
    for (let i = 0; i < vCount; i++) {
      const angle = (Math.PI * 2 * i) / vCount;
      // Rastgele çıkıntılar
      const r = this.radius * (0.7 + Math.random() * 0.5);
      vertices.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    }
    return vertices;
  }

  /**
   * Asteroidi günceller (her frame çağrılır).
   * 
   * İşleyiş:
   * 1. Konum güncelleme (vx, vy ile)
   * 2. Dönüş güncelleme (rotSpeed ile)
   * 3. Hasar flash sönümleme (hitFlash azalt)
   * 4. Ekran sarması (wrap around)
   * 
   * @param {number} dt - Delta time (saniye)
   * @param {number} W - Canvas genişliği
   * @param {number} H - Canvas yüksekliği
   */
  update(dt, W, H) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.rotSpeed * dt;

    // Hasar flash sönümle
    if (this.hitFlash > 0) {
      this.hitFlash -= dt * 5;
      if (this.hitFlash < 0) this.hitFlash = 0;
    }

    // Ekran sarması
    const margin = this.radius + 10;
    if (this.x < -margin) this.x = W + margin;
    else if (this.x > W + margin) this.x = -margin;
    if (this.y < -margin) this.y = H + margin;
    else if (this.y > H + margin) this.y = -margin;
  }

  /**
   * Asteroidi canvas'a çizer.
   * 
   * Çizim sırası (arka plandan ön plana):
   * 1. Parıltı efekti (shadowBlur + glow)
   * 2. Düzensiz çokgen (vertices)
   * 3. Hasar flash (vurulunca beyazlaşma)
   * 4. Manyetik halka (magnetic ise)
   * 5. Sağlık çubuğu (büyük/boss ve maxHealth > 1)
   * 
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
   */
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    // Parıltı
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color.glow;

    // Hasar flash: beyaza çekiyor
    let fillColor = this.color.fill;
    let strokeColor = this.color.stroke;
    if (this.hitFlash > 0) {
      fillColor = this._lerpColor(this.color.fill, '#ffffff', this.hitFlash);
      strokeColor = '#ffffff';
    }

    // Şekil çiz
    ctx.beginPath();
    ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
    for (let i = 1; i < this.vertices.length; i++) {
      ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
    }
    ctx.closePath();

    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Manyetik: elektrik halkası
    if (this.magnetic) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.3 + Math.sin(this.magnetAngle) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6 + Math.sin(this.magnetAngle * 2) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sağlık çubuğu
    if ((this.size === 'large' || this.isBoss) && this.maxHealth > 1) {
      const barW = this.radius * 1.5;
      const barH = 4;
      const barX = -barW / 2;
      const barY = this.radius + 6;
      ctx.fillStyle = 'rgba(255,56,96,0.3)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = '#ff3860';
      ctx.fillRect(barX, barY, barW * (this.health / this.maxHealth), barH);
    }

    ctx.restore();
  }

  /**
   * Asteroide hasar verir.
   * 
   * İşleyiş:
   * 1. Can azalt (health -= dmg)
   * 2. Flash efekti tetikle (hitFlash = 1)
   * 3. Can 0 veya altına düştüyse öldür
   * 
   * @param {number} dmg - Hasar miktarı (varsayılan 1)
   * @returns {boolean} — true: asteroid öldü, false: hayatta
   */
  hit(dmg = 1) {
    this.health -= dmg;
    this.hitFlash = 1;
    if (this.health <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  /**
   * İki renk arasında interpolasyon yapar (hex → rgb).
   * 
   * Kullanım: Hasar flash efekti için asteroid rengini
   * beyaza doğru gradyanla değiştirir.
   * 
   * @param {string} hex1 - Başlangıç rengi (hex formatında)
   * @param {string} hex2 - Hedef renk (hex formatında)
   * @param {number} t - İnterpolasyon faktörü (0-1 arası)
   * @returns {string} — rgb(...) formatında renk
   */
  _lerpColor(hex1, hex2, t) {
    const r1 = parseInt(hex1.slice(1, 3), 16);
    const g1 = parseInt(hex1.slice(3, 5), 16);
    const b1 = parseInt(hex1.slice(5, 7), 16);
    const r2 = parseInt(hex2.slice(1, 3), 16);
    const g2 = parseInt(hex2.slice(3, 5), 16);
    const b2 = parseInt(hex2.slice(5, 7), 16);
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const b = Math.round(b1 + (b2 - b1) * t);
    return `rgb(${r},${g},${b})`;
  }

  /**
   * Büyük asteroid parçalandığında orta asteroidler üretir.
   * 
   * İşleyiş:
   * 1. Boss asteroid ise boş döner (parçalanmaz)
   * 2. Büyük değilse boş döner
   * 3. 2 adet orta asteroid oluştur
   * 4. Her biri rastgele yönde, %20 daha hızlı
   * 
   * @param {number} speedMult - Hız çarpanı (seviyeye göre)
   * @returns {Asteroid[]} - Oluşturulan çocuk asteroidler
   */
  split(speedMult = 1) {

    // Boss asteroid parçalanmaz
    if (this.isBoss) return [];

    if (this.size !== 'large') return [];
    const children = [];
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      children.push(new Asteroid(
        this.x + Math.cos(angle) * 20,
        this.y + Math.sin(angle) * 20,
        'medium',
        angle,
        speedMult * 1.2
      ));
    }
    return children;
  }
}

// ============================================================
// 9) ASTEROID FABRİKA FONKSİYONU (SPAWN ASTEROID)
// ============================================================
// Rastgele bir ekran kenarından asteroid oluşturur.
// 
// İşleyiş:
// 1. Rastgele kenar seç (üst, sağ, alt, sol)
// 2. Kenarın dışında rastgele konum belirle
// 3. Rokete doğru temel açı hesapla (atan2)
// 4. Yayılma açısı (spread) ekle — rokete doğru ama tam değil
// 5. Yeni Asteroid oluştur ve döndür
// 
// Bu fonksiyon game.js tarafından çağrılır:
// - spawnAsteroidSafe(): Güvenli mesafede spawn
// - spawnBossAsteroid(): Boss asteroid spawn
// 
// @param {number} W - Canvas genişliği
// @param {number} H - Canvas yüksekliği
// @param {'large'|'medium'|'small'} size - Asteroid boyutu
// @param {number} speedMult - Hız çarpanı (seviyeye göre)
// @param {number} rocketX - Roket X (yön için)
// @param {number} rocketY - Roket Y (yön için)
// @returns {Asteroid} - Oluşturulan asteroid
// ============================================================
/**
 * Rastgele kenar noktasından asteroid oluştur
 * @param {number} W
 * @param {number} H
 * @param {'large'|'medium'|'small'} size
 * @param {number} speedMult
 * @param {number} rocketX - Rokete doğru hafif yönlendir
 * @param {number} rocketY
 * @returns {Asteroid}
 */
function spawnAsteroid(W, H, size, speedMult, rocketX, rocketY) {
  // Rastgele kenar seç
  const side = Math.floor(Math.random() * 4);
  let x, y;
  const margin = 60;
  switch (side) {
    case 0: x = Math.random() * W; y = -margin; break;
    case 1: x = W + margin; y = Math.random() * H; break;
    case 2: x = Math.random() * W; y = H + margin; break;
    case 3: x = -margin; y = Math.random() * H; break;
  }

  // Rokete doğru hafif açı + rastgelelik
  const baseAngle = Math.atan2(rocketY - y, rocketX - x);
  const spread = Math.PI * 0.6; // Yayılma açısı
  const angle = baseAngle + (Math.random() - 0.5) * spread;

  return new Asteroid(x, y, size, angle, speedMult);
}
