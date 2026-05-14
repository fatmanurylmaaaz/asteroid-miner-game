/* =============================================================================
 * ASTEROID-MINER — Mineral Modülü (mineral.js)
 * =============================================================================
 * Bu modül, asteroid patladığında saçılan toplanabilir mineral objelerini 
 * yönetir. Her mineralin türüne göre farklı puan, yakıt değeri ve görünümü 
 * vardır. Roket mıknatıs gücüyle mineralleri kendine çekebilir.
 * 
 * İçerdiği Özellikler:
 *   - MINERAL_TYPES: Demir, Gümüş, Altın ve nadir Mor Kristal türleri
 *   - Mineral sınıfı: Fizik, çekim, yaşam süresi ve render işlemleri
 *   - randomMineralType(): Ağırlıklı rastgele mineral dağılımı
 * 
 * Kullanılan Teknolojiler:
 *   - HTML5 Canvas API: 2D mineral çizimi (döndürme, parıltı efekti)
 *   - JavaScript Class: ES6 sınıf yapısı ile modüler kod
 *   - Trigonometri: Mıknatıs çekim kuvveti ve elmas şekli çizimi
 * ============================================================================= */

/**
 * Mineral türleri ve özellikleri
 * Her tür: renk, parıltı rengi, etiket, puan, yakıt değeri ve boyut içerir
 */
const MINERAL_TYPES = {
  // ⚪ Demir: En yaygın, düşük değerli mineral
  iron:    { color: '#aaaaaa', glowColor: '#cccccc', label: '⬜ Demir',  points: 5,   fuel: 0.06, size: 5 },

  // 🔵 Gümüş: Orta sıklıkta, orta değerli mineral
  silver:  { color: '#4fc3f7', glowColor: '#81d4fa', label: '🔵 Gümüş', points: 15,  fuel: 0.12, size: 6 },

  // 🟡 Altın: Nadir, yüksek değerli mineral
  gold:    { color: '#ffd700', glowColor: '#ffec6e', label: '🟡 Altın',  points: 40,  fuel: 0.22, size: 7 },

  // 💜 Mor Kristal: Çok nadir, en değerli özel mineral
  crystal: { color: '#b266ff', glowColor: '#f0b3ff', label: '💜 Mor Kristal', points: 250, fuel: 1.00, size: 10 },
};

/**
 * Mineral Sınıfı
 * Asteroid patlaması sonucu oluşan, roket tarafından toplanabilen obje
 */
class Mineral {
  /**
   * Yeni bir Mineral örneği oluşturur
   * @param {number} x - Başlangıç X koordinatı (asteroid patlama noktası)
   * @param {number} y - Başlangıç Y koordinatı (asteroid patlama noktası)
   * @param {'iron'|'silver'|'gold'|'crystal'} type - Mineral türü
   */
  constructor(x, y, type = 'iron') {
    // Pozisyon
    this.x = x;
    this.y = y;
    this.type = type;

    // Tür özelliklerini MINERAL_TYPES'dan al
    const t = MINERAL_TYPES[type];
    this.color = t.color;           // Ana renk
    this.glowColor = t.glowColor;   // Parıltı/ışık rengi
    this.points = t.points;         // Toplandığında verilen puan
    this.fuel = t.fuel;             // Toplandığında eklenen yakıt miktarı
    this.radius = t.size;           // Çizim boyutu

    // Fizik: Patlama anında rastgele yöne fırlatma
    const angle = Math.random() * Math.PI * 2;  // 0-360 derece rastgele açı
    const speed = 30 + Math.random() * 80;      // 30-110 piksel/saniye hız
    this.vx = Math.cos(angle) * speed;          // X yönü hız bileşeni
    this.vy = Math.sin(angle) * speed;          // Y yönü hız bileşeni
    this.drag = 0.97;                           // Hava sürtünmesi (yavaşlama)

    // Görsel: Dönme animasyonu
    this.rotation = Math.random() * Math.PI * 2;    // Başlangıç dönüş açısı
    this.rotSpeed = (Math.random() - 0.5) * 3;      // Dönme hızı (-1.5 ile 1.5 rad/san)

    // Yaşam süresi: Ekranda 8-12 saniye kalır, sonra kaybolur
    this.life = 8 + Math.random() * 4;  // 8-12 saniye rastgele yaşam
    this.maxLife = this.life;           // Maksimum yaşam (alpha hesaplamaları için)
    this.alive = true;                  // Yaşam durumu flag'i
    
    // Nabız animasyonu: Parıltı efekti için sinüs dalgası
    this.pulseAnim = Math.random() * Math.PI * 2;
  }

    /**
   * Mineralin fiziksel durumunu günceller (her frame çağrılır)
   * @param {number} dt - Delta time (saniye cinsinden geçen süre)
   */
  update(dt) {
    // Pozisyonu hıza göre güncelle
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Sürtünme uygula (yavaş yavaş durmasını sağla)
    this.vx *= this.drag;
    this.vy *= this.drag;

    // Dönüş açısını güncelle
    this.rotation += this.rotSpeed * dt;

    // Nabız animasyonunu ilerlet (3 rad/san hızla)
    this.pulseAnim += dt * 3;

    // Yaşam süresini azalt
    this.life -= dt;
    if (this.life <= 0) {
      this.alive = false;  // Yaşam süresi doldu, objeyi temizle
    }
  }

  /**
   * Mıknatıs gücüyle minerali rokete doğru çeker
   * @param {number} tx - Hedef X koordinatı (roket pozisyonu)
   * @param {number} ty - Hedef Y koordinatı (roket pozisyonu)
   * @param {number} dt - Delta time
   */
  attractTo(tx, ty, dt) {
    // Rokete olan mesafeyi hesapla
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Çok yakınsa çekim uygulama (çarpışma zaten yakalanacak)
    if (dist < 5) return;

    // Mıknatıs çekim kuvveti: Uzak olsa bile belirgin çekim sağlar
    const pullForce = 1200;

    // Birim vektörle çekim kuvvetini uygula
    this.vx += (dx / dist) * pullForce * dt;
    this.vy += (dy / dist) * pullForce * dt;

    // Rokete yaklaştıkça (120px içinde) ekstra çekim gücü
    if (dist < 120) {
      this.vx += (dx / dist) * pullForce * 0.7 * dt;
      this.vy += (dy / dist) * pullForce * 0.7 * dt;
    }

    // Maksimum hız sınırı: Aşırı hızlanmayı önle
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > 900) {
      this.vx = (this.vx / speed) * 900;
      this.vy = (this.vy / speed) * 900;
    }
  }

    /**
   * Minerali canvas üzerine çizer (elmas şekli + parıltı efekti)
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D bağlamı
   */
  draw(ctx) {
    // Son 2 saniyede yanıp sönme efekti (kaybolmadan önce uyarı)
    // life * 6 hızında yanıp sön, çift sayılı adımlarda çizim atla
    if (this.life < 2 && Math.floor(this.life * 6) % 2 === 0) return;

    // Nabız efekti: Boyutu sinüs dalgasıyla değiştir (%20 büyüyüp küçülür)
    const pulse = 1 + Math.sin(this.pulseAnim) * 0.2;

    ctx.save();
    ctx.translate(this.x, this.y);    // Mineral pozisyonuna git
    ctx.rotate(this.rotation);        // Mevcut dönüş açısını uygula

    // Dış parıltı efekti (glow)
    ctx.shadowBlur = 12 * pulse;      // Parıltı büyüklüğü nabza bağlı
    ctx.shadowColor = this.glowColor; // Türün parıltı rengi

    // Elmas şekli çizimi (4 köşeli)
    ctx.fillStyle = this.color;
    ctx.strokeStyle = this.glowColor;
    ctx.lineWidth = 1;
    const r = this.radius * pulse;    // Nabza göre boyutlandırılmış yarıçap

    ctx.beginPath();
    ctx.moveTo(0, -r);        // Üst köşe
    ctx.lineTo(r * 0.7, 0);   // Sağ köşe
    ctx.lineTo(0, r);         // Alt köşe
    ctx.lineTo(-r * 0.7, 0);  // Sol köşe
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // İç parlaklık (üst yarısı daha aydınlık görünür)
    ctx.fillStyle = `rgba(255,255,255,0.4)`;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);   // Üst iç köşe
    ctx.lineTo(r * 0.3, 0);    // Sağ iç köşe
    ctx.lineTo(0, r * 0.5);    // Alt iç köşe
    ctx.lineTo(-r * 0.3, 0);   // Sol iç köşe
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Ağırlıklı rastgele mineral türü seçer
 * Dağılım: %52 Demir, %30 Gümüş, %15 Altın, %3 Mor Kristal
 * @returns {'iron'|'silver'|'gold'|'crystal'} Seçilen mineral türü
 */
function randomMineralType() {
  const r = Math.random();  // 0.0 - 1.0 arası rastgele sayı

  // %3 olasılıkla çok nadir mor kristal
  if (r < 0.03) return 'crystal';

  // %52 olasılıkla demir (0.03 - 0.55 aralığı)
  if (r < 0.55) return 'iron';
  
  // %30 olasılıkla gümüş (0.55 - 0.85 aralığı)
  if (r < 0.85) return 'silver';
  
  // Kalan %15 olasılıkla altın (0.85 - 1.0 aralığı)
  return 'gold';
}
