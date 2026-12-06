/**
 * Buzul Kâşifi: Veri Türleri Macerası — Yapılandırma, 3 Seviye Zorluk Sistemi ve Sabitler
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.CONFIG = {
  TEACHER_PIN: 'gg1234',
  TOTAL_LEVELS: 3,
  QUESTIONS_PER_LEVEL: 10,
  TOTAL_STEPS: 30, // 3 Seviye x 10 Soru
  MAX_LIVES: 3,
  BASE_POINTS: 100,
  SPEED_BONUS_MAX: 50,
  LEVEL_CLEAR_BONUS: 250,
  CLASS_ROOMS: ['9-A', '9-B', '9-C', '9-D', '9-E', '9-F'],

  LEVELS: [
    {
      level: 1,
      name: 'Durgun Kıyı Suları',
      shortName: 'Seviye 1',
      icon: '❄️',
      difficultyLabel: 'Başlangıç',
      themeClass: 'stage-level-1',
      timeLimitSec: 0,         // Süre sınırı yok (ısınma)
      choiceCount: 4,          // 4 yüzen buzul
      shuffleIntervalMs: 0,    // Buzullar sabit
      scoreMult: 1,
      challengeBadge: '🧊 Temel Veri Türleri • Süresiz Isınma',
      challengeDesc: 'Temel veri türlerini tanı ve 10 adımı geçerek Fırtına Boğazına ulaş!'
    },
    {
      level: 2,
      name: 'Fırtına Boğazı',
      shortName: 'Seviye 2',
      icon: '🌬️',
      difficultyLabel: 'Orta • Zorlayıcı',
      themeClass: 'stage-level-2',
      timeLimitSec: 15,        // 15 saniyede eriyen buz!
      choiceCount: 4,          // 4 hızlı dalgalanan buzul
      shuffleIntervalMs: 0,
      scoreMult: 1.25,
      challengeBadge: '⏱️ 15 sn Eriyen Buz + 🌊 Fırtına Dalgaları + Çeldiricili Sorular',
      challengeDesc: 'Dikkat! Artık her soru için 15 saniyen var; süre dolarsa altındaki buz eriyip kırılır ve suya düşersin!'
    },
    {
      level: 3,
      name: 'Köpek Balığı Çukuru',
      shortName: 'Seviye 3',
      icon: '🦈',
      difficultyLabel: 'Uzman • Çok Zor',
      themeClass: 'stage-level-3',
      timeLimitSec: 10,        // 10 saniyede hızlı eriyen buz!
      choiceCount: 5,          // 5 yüzen buzul seçeneği!
      shuffleIntervalMs: 4500, // Her 4.5 sn'de buzullar akıntıyla yer değiştirir!
      scoreMult: 1.5,
      challengeBadge: '⏱️ 10 sn Süre + 🔀 Yer Değiştiren 5 Buzul + 🦈 Hızlı Köpek Balıkları',
      challengeDesc: 'Final seviyesi! 5 buzul su akıntısıyla yer değiştiriyor ve buzun sadece 10 saniye dayanıyor. Buzul Kalesine ulaş!'
    }
  ],

  /**
   * Kalıcı Firebase Realtime Database Bağlantısı:
   * Tüm cihazlar ve farklı ağlardaki öğrenciler otomatik olarak bu bulut veritabanına bağlanır.
   */
  FIREBASE: {
    apiKey: '',
    authDomain: '',
    databaseURL: 'https://buzulkasifi-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'buzulkasifi',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  }
};

window.BuzulApp.DATA_TYPES = {
  int: {
    id: 'int',
    label: 'Sayısal Veri (Tam Sayı)',
    shortLabel: 'Tam Sayı',
    badge: 'int',
    icon: '🔢',
    color: '#38bdf8',
    accent: '#0284c7',
    hint: 'Kesirsiz pozitif, negatif veya sıfır tam sayılar'
  },
  float: {
    id: 'float',
    label: 'Sayısal Veri (Reel/Ondalıklı)',
    shortLabel: 'Reel / Ondalıklı',
    badge: 'float',
    icon: '🌡️',
    color: '#2dd4bf',
    accent: '#0d9488',
    hint: 'Nokta veya virgüllü ondalıklı sayılar'
  },
  char: {
    id: 'char',
    label: 'Karakter (Tek Karakter)',
    shortLabel: 'Karakter',
    badge: 'char',
    icon: '🔤',
    color: '#f472b6',
    accent: '#db2777',
    hint: 'Tırnak içindeki yalnızca tek harf, rakam veya sembol'
  },
  string: {
    id: 'string',
    label: 'Karakter Dizisi (Metin)',
    shortLabel: 'Metin (String)',
    badge: 'string',
    icon: '📝',
    color: '#a78bfa',
    accent: '#7c3aed',
    hint: 'Metinler ve matematiksel işlem yapılmayan kod/numaralar'
  },
  bool: {
    id: 'bool',
    label: 'Mantıksal Veri',
    shortLabel: 'Mantıksal',
    badge: 'bool',
    icon: '⚡',
    color: '#fbbf24',
    accent: '#d97706',
    hint: 'Yalnızca Doğru (True) veya Yanlış (False) değerleri'
  },
  custom: {
    id: 'custom',
    label: 'Kullanıcı-Tanımlı (Özel) Veri Tipi',
    shortLabel: 'Özel Veri Tipi',
    badge: 'struct',
    icon: '🗂️',
    color: '#fb923c',
    accent: '#ea580c',
    hint: 'Tarih, saat, adres, plaka gibi özel/bileşik yapılar'
  }
};

window.BuzulApp.PENGUIN_OPTIONS = {
  colors: [
    { id: 'classic', name: 'Klasik Antarktika Siyahı', body: '#1e293b', dark: '#0f172a', wing: '#334155', swatch: '#1e293b' },
    { id: 'ice', name: 'Buz Mavisi', body: '#0284c7', dark: '#075985', wing: '#38bdf8', swatch: '#0284c7' },
    { id: 'coral', name: 'Mercan Pembesi', body: '#f43f5e', dark: '#be123c', wing: '#fb7185', swatch: '#f43f5e' },
    { id: 'lavender', name: 'Lavanta Moru', body: '#8b5cf6', dark: '#5b21b6', wing: '#a78bfa', swatch: '#8b5cf6' },
    { id: 'gold', name: 'Altın Sarısı', body: '#eab308', dark: '#a16207', wing: '#facc15', swatch: '#eab308' }
  ],
  hats: [
    { id: 'none', name: 'Şapkasız', icon: '✖️' },
    { id: 'beanie', name: 'Ponponlu Kış Beresi', icon: '🧶' },
    { id: 'explorer', name: 'Kâşif Şapkası', icon: '🧭' },
    { id: 'crown', name: 'Kral Tacı', icon: '👑' },
    { id: 'headphones', name: 'Kulaklık', icon: '🎧' },
    { id: 'viking', name: 'Viking Miğferi', icon: '🛡️' }
  ],
  glasses: [
    { id: 'none', name: 'Gözlüksüz', icon: '✖️' },
    { id: 'pilot', name: 'Pilot Gözlüğü', icon: '🥽' },
    { id: 'pixel', name: 'Piksel Güneş Gözlüğü', icon: '🕶️' },
    { id: 'heart', name: 'Kalp Gözlük', icon: '💖' },
    { id: 'monocle', name: 'Monokl', icon: '🧐' }
  ],
  accessories: [
    { id: 'none', name: 'Aksesuarsız', icon: '✖️' },
    { id: 'scarf', name: 'Çizgili Atkı', icon: '🧣' },
    { id: 'bowtie', name: 'Kırmızı Papyon', icon: '🎀' },
    { id: 'cape', name: 'Süper Kahraman Pelerini', icon: '🦸' },
    { id: 'medal', name: 'Madalya', icon: '🏅' }
  ]
};

window.BuzulApp.BADGES = {
  flawless: {
    id: 'flawless',
    name: 'Kusursuz Kâşif',
    icon: '💎',
    desc: 'Hiç suya düşmeden 3 seviyeyi (30 soruyu) tamamladı!'
  },
  lightning: {
    id: 'lightning',
    name: 'Şimşek Penguen',
    icon: '⚡',
    desc: 'Sınıfta 3 seviyeyi en hızlı bitiren ilk 3 öğrenciden biri!'
  },
  comboMaster: {
    id: 'comboMaster',
    name: 'Kombo Ustası',
    icon: '🔥',
    desc: 'En uzun doğru serisiyle buzları eritti!'
  },
  sharkTamer: {
    id: 'sharkTamer',
    name: 'Köpek Balığı Terbiyecisi',
    icon: '🦈',
    desc: 'Suya düşmesine rağmen pes etmeden 3. seviye sonundaki kaleye ulaştı!'
  }
};
