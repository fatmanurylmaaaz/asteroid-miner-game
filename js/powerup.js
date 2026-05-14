/* =============================================================================
 * ASTEROID-MINER — Power-up Modülü (powerup.js)
 * =============================================================================
 * Bu modül, oyuncuya geçici avantajlar sağlayan power-up objelerini yönetir.
 * Asteroid patlamalarından düşen bu objeler: kalkan, mıknatıs, hızlı ateş ve
 * yakıt ikmali özellikleri sunar. Her power-up'un benzersiz görsel efekti ve
 * yaşam süresi vardır.
 * 
 * İçerdiği Özellikler:
 *   - POWERUP_DEFS: 4 farklı power-up türü tanımı (emoji, renk, parıltı)
 *   - PowerUp sınıfı: Fizik, animasyon, yaşam süresi ve render işlemleri
 *   - randomPowerupType(): Rastgele power-up seçimi
 * 
 * Kullanılan Teknolojiler:
 *   - HTML5 Canvas API: Dönen sekizgen çerçeve, parıltı efekti ve emoji render
 *   - JavaScript Class: ES6 sınıf yapısı ile modüler kod
 *   - Trigonometri: Dairesel hareket, sekizgen çizimi ve nabız animasyonu
 * ============================================================================= */

/**
 * Power-up türleri ve özellikleri
 * Her tür: emoji ikonu, ana renk, parıltı rengi ve UI etiketi içerir
 */
const POWERUP_DEFS = {
  // 🛡️ Kalkan: Geçici hasar koruması sağlar
  shield: { emoji: '🛡️', color: '#00e5ff', glowColor: 'rgba(0,229,255,0.6)', label: 'KALKAN' },

  // 🧲 Mıknatıs: Mineral çekim menzilini artırır
  magnet: { emoji: '🧲', color: '#ffd700', glowColor: 'rgba(255,215,0,0.6)',  label: 'MIKNATIS' },

  // ⚡ Hızlı Ateş: Ateş hızını artırır
  rapid:  { emoji: '⚡', color: '#ff6b35', glowColor: 'rgba(255,107,53,0.6)', label: 'HIZLI ATEŞ' },

  // ⛽ Yakıt: Roket yakıtını tamamen doldurur
  fuel:   { emoji: '⛽', color: '#23d160', glowColor: 'rgba(35,209,96,0.6)', label: 'YAKIT' },
};

/**
 * PowerUp Sınıfı
 * Oyuncuya geçici avantaj sağlayan, asteroid patlamasından düşen obje
 */
class PowerUp {
  /**
   * Yeni bir PowerUp örneği oluşturur
   * @param {number} x - Başlangıç X koordinatı (asteroid patlama noktası)
   * @param {number} y - Başlangıç Y koordinatı (asteroid patlama noktası)
   * @param {'shield'|'magnet'|'rapid'|'fuel'} type - Power-up türü
   */
  constructor(x, y, type) {
    // Pozisyon
    this.x = x;
    this.y = y;
    this.type = type;

    // Tür özelliklerini POWERUP_DEFS'dan al
    const def = POWERUP_DEFS[type];
    this.color = def.color;         // Ana çizim rengi
    this.glowColor = def.glowColor; // Parıltı rengi (RGBA)
    this.emoji = def.emoji;         // Görsel ikon (emoji)
    this.label = def.label;         // UI'da gösterilecek metin

    // Çarpışma ve çizim boyutu
    this.radius = 16;

    // Fizik: Patlama anında rastgele yöne yavaş sürüklenme
    const angle = Math.random() * Math.PI * 2;  // 0-360 derece rastgele açı
    this.vx = Math.cos(angle) * 25;             // X yönü hız (25 px/san sabit)
    this.vy = Math.sin(angle) * 25;             // Y yönü hız (25 px/san sabit)
    this.drag = 0.99;                           // Çok hafif sürtünme (yavaş kaybolma)

    // Animasyon değişkenleri
    this.anim = Math.random() * Math.PI * 2;    // Nabız animasyonu başlangıç fazı
    this.rotAngle = 0;                          // Sekizgen çerçeve dönüş açısı

    // Yaşam süresi: Ekranda 12-17 saniye kalır, sonra kaybolur
    this.life = 12 + Math.random() * 5;  // 12-17 saniye rastgele yaşam
    this.maxLife = this.life;            // Maksimum yaşam (alpha hesaplamaları için)
    this.alive = true;                   // Yaşam durumu flag'i
  }

  /**
   * Power-up'un fiziksel durumunu günceller (her frame çağrılır)
   * @param {number} dt - Delta time (saniye cinsinden geçen süre)
   */
  update(dt) {
    // Pozisyonu hıza göre güncelle
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    
    // Çok hafif sürtünme uygula (neredeyse durmadan süzülme)
    this.vx *= this.drag;
    this.vy *= this.drag;
    
    // Nabız animasyonunu ilerlet (2 rad/san hızla)
    this.anim += dt * 2;
    
    // Sekizgen çerçeveyi yavaşça döndür (1.5 rad/san)
    this.rotAngle += dt * 1.5;

    // Yaşam süresini azalt
    this.life -= dt;
    if (this.life <= 0) {
      this.alive = false;  // Yaşam süresi doldu, objeyi temizle
    }
  }

  /**
   * Power-up'u canvas üzerine çizer (daire + sekizgen + emoji + parıltı)
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D bağlamı
   */
  draw(ctx) {
    // Son 3 saniyede yanıp sönme efekti (kaybolmadan önce uyarı)
    // life * 5 hızında yanıp sön, çift sayılı adımlarda çizim atla
    if (this.life < 3 && Math.floor(this.life * 5) % 2 === 0) return;

    // Nabız efekti: Boyutu sinüs dalgasıyla değiştir (%15 büyüyüp küçülür)
    const pulse = 1 + Math.sin(this.anim) * 0.15;
    const r = this.radius * pulse;  // Nabza göre boyutlandırılmış yarıçap

    ctx.save();
    ctx.translate(this.x, this.y);  // Power-up pozisyonuna git
    ctx.rotate(this.rotAngle);      // Sekizgen çerçeveyi döndür

    // Dış halka (parıltılı dairesel çerçeve)
    ctx.shadowBlur = 20 * pulse;    // Parıltı büyüklüğü nabza bağlı
    ctx.shadowColor = this.glowColor;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);  // Tam daire
    ctx.stroke();

    // İç dolgu (yarı saydam koyu arka plan)
    ctx.fillStyle = `rgba(3,4,10,0.8)`;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);  // Biraz küçük iç daire
    ctx.fill();

    // Dönen sekizgen çerçeve (dekoratif geometrik şekil)
    ctx.strokeStyle = `${this.color}44`;  // %27 opaklık (hex alpha: 44)
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      // 8 köşe için eşit açı aralıkları (45°)
      const a = (Math.PI * 2 * i) / 8;
      // Köşe koordinatları (daire içine sığan sekizgen)
      const px = Math.cos(a) * (r - 4);
      const py = Math.sin(a) * (r - 4);
      // İlk köşe moveTo, diğerleri lineTo
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Emoji ikonunu çiz (dönüşü engelle - emoji dik kalsın)
    ctx.rotate(-this.rotAngle);       // Dönüşü sıfırla
    ctx.shadowBlur = 0;               // Emojiye parıltı uygulama
    ctx.font = `${Math.floor(r)}px serif`;  // Yarıçapa göre font boyutu
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.emoji, 0, 1);  // 1px aşağı ofset (görsel hizalama)

    ctx.restore();
  }
}

/**
 * Rastgele power-up türü seçer (kalkan, mıknatıs veya hızlı ateş)
 * Yakıt power-up'u bu fonksiyonla değil, özel durumlarda oluşturulur
 * @returns {'shield'|'magnet'|'rapid'} Seçilen power-up türü
 */
function randomPowerupType() {
  // Üç ana power-up türünden birini seç
  const types = ['shield', 'magnet', 'rapid'];
  return types[Math.floor(Math.random() * types.length)];
}
