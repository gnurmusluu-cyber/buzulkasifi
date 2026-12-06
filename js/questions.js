/**
 * Buzul Kâşifi — 9. Sınıf Veri Türleri 3 Seviyeli Soru Havuzu (42 Soru)
 * Seviye 1 (14 Temel Soru) -> Seviye 2 (14 Orta/Çeldiricili Soru) -> Seviye 3 (14 Uzman/Senaryo Sorusu)
 * Her seviyede 10 benzersiz soru (toplam 30 soru) ve tüm 6 veri türünü kapsayan dengeli dağılım!
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.QUESTION_POOL = [
  // =========================================================================
  // SEVİYE 1: DURGUN KIYI SULARI (14 Temel Soru)
  // =========================================================================
  {
    id: 't1_int_1', tier: 1, type: 'int',
    prompt: '25', context: 'Bir sepetteki elma sayısı',
    explanation: '25, ondalık kısmı olmayan ve matematiksel işlem yapılabilen bir Tam Sayı (int) verisidir.'
  },
  {
    id: 't1_int_2', tier: 1, type: 'int',
    prompt: '-120', context: 'Deniz seviyesinin altındaki derinlik (metre)',
    explanation: 'Negatif işaretli olsa da ondalık kısmı bulunmadığı için -120 bir Tam Sayı (Sayısal Veri) türüdür.'
  },
  {
    id: 't1_int_3', tier: 1, type: 'int',
    prompt: 'Öğrenci Sayısı (34)', context: '9-A sınıfındaki öğrenci mevcudu',
    explanation: 'Öğrenci sayısı kesirli olamayacağı ve sayısal hesaplamada kullanıldığı için Tam Sayı türüdür.'
  },
  {
    id: 't1_float_1', tier: 1, type: 'float',
    prompt: '3.14', context: 'Matematikteki Pi (π) sayısı sabiti',
    explanation: '3.14 sayısı kesirli/ondalıklı bir sayısal değer olduğu için Reel (Ondalıklı) veri türüdür.'
  },
  {
    id: 't1_float_2', tier: 1, type: 'float',
    prompt: '49.99', context: 'Kırtasiyedeki bir defterin ürün fiyatı (TL)',
    explanation: 'Kuruş/ondalık kısmı içeren ürün fiyatları Sayısal Veri (Reel/Ondalıklı) türünde saklanır.'
  },
  {
    id: 't1_float_3', tier: 1, type: 'float',
    prompt: 'Hava Sıcaklığı (24.5)', context: 'Günlük derece ölçümü (°C)',
    explanation: 'Ondalık hassasiyetle ölçülen 24.5 gibi sıcaklık değerleri Reel (Ondalıklı) sayı türüdür.'
  },
  {
    id: 't1_char_1', tier: 1, type: 'char',
    prompt: '"A"', context: 'Öğrencinin şube harfi',
    explanation: 'Tırnak içinde yalnızca tek bir harften oluşan "A" değeri Karakter (Tek Karakter) türündedir.'
  },
  {
    id: 't1_char_2', tier: 1, type: 'char',
    prompt: '"k"', context: 'Klavyeden basılan tek tuş verisi',
    explanation: 'Yalnızca tek bir küçük harf saklayan "k" verisi Karakter (char) veri türüdür.'
  },
  {
    id: 't1_str_1', tier: 1, type: 'string',
    prompt: '"Bilgisayar"', context: 'Birden fazla harften oluşan kelime',
    explanation: 'Birden fazla karakterin yan yana gelmesiyle oluşan "Bilgisayar" Karakter Dizisi (Metin) türüdür.'
  },
  {
    id: 't1_str_2', tier: 1, type: 'string',
    prompt: '"Antarktika Kâşifi"', context: 'Oyuncunun ekranda görünen unvanı',
    explanation: 'Birden fazla harf ve boşluktan oluşan metin ifadeleri Karakter Dizisi (Metin) türündedir.'
  },
  {
    id: 't1_bool_1', tier: 1, type: 'bool',
    prompt: 'Doğru (True)', context: 'Sınıfın ışığı açık mı?',
    explanation: 'Yalnızca Doğru (True) veya Yanlış (False) değerini alabilen veriler Mantıksal Veri (Boolean) türüdür.'
  },
  {
    id: 't1_bool_2', tier: 1, type: 'bool',
    prompt: 'Yanlış (False)', context: 'Oyun süresi bitti mi?',
    explanation: 'False (Yanlış) değeri iki durumlu karar mekanizmasını temsil eden Mantıksal Veri türüdür.'
  },
  {
    id: 't1_custom_1', tier: 1, type: 'custom',
    prompt: '21.04.2026', context: 'Tarih Bilgisi (Gün.Ay.Yıl)',
    explanation: 'Gün, ay ve yıl bileşenlerinden oluşan Tarih bilgisi Kullanıcı-Tanımlı (Özel) Veri Tipi örneğidir.'
  },
  {
    id: 't1_custom_2', tier: 1, type: 'custom',
    prompt: '14:30', context: 'Saat Bilgisi (Saat:Dakika)',
    explanation: 'Saat ve dakika biçimindeki zaman yapıları Kullanıcı-Tanımlı (Özel) Veri Tipi olarak tanımlanır.'
  },

  // =========================================================================
  // SEVİYE 2: FIRTINA BOĞAZI (14 Orta / Çeldiricili Soru)
  // =========================================================================
  {
    id: 't2_int_1', tier: 2, type: 'int',
    prompt: '0', context: 'Başlangıç puanı (Sıfır)',
    explanation: 'Sıfır (0), ondalık kısmı olmayan bir tam sayı olduğundan Sayısal Veri (Tam Sayı) türündedir.'
  },
  {
    id: 't2_int_2', tier: 2, type: 'int',
    prompt: '66578', context: 'Bir ilçenin toplam nüfusu',
    explanation: 'Nüfus değeri toplama/çıkarma gibi işlemlere uygun ve küsuratsız olduğu için Tam Sayı türüdür.'
  },
  {
    id: 't2_int_3', tier: 2, type: 'int',
    prompt: 'Doğum Yılı (2011)', context: 'Yaş hesaplamasında kullanılan yıl bilgisi',
    explanation: 'Doğum yılı ile çıkarma işlemi yapılıp yaş hesaplandığı ve kesirsiz olduğu için Tam Sayı türüdür.'
  },
  {
    id: 't2_float_1', tier: 2, type: 'float',
    prompt: '-56.23', context: 'Antarktika istasyonu sıcaklık ölçümü (°C)',
    explanation: 'Negatif ve ondalık basamaklı ölçüm değerleri Sayısal Veri (Reel/Ondalıklı) türündedir.'
  },
  {
    id: 't2_float_2', tier: 2, type: 'float',
    prompt: '0.0', context: 'Buzun erime noktası hassas ölçümü (°C)',
    explanation: 'Değeri sıfır olsa bile ondalık nokta (.0) taşıdığı için 0.0 bir Reel (Ondalıklı) sayı türüdür!'
  },
  {
    id: 't2_char_1', tier: 2, type: 'char',
    prompt: '"6"', context: 'Tırnak içinde verilmiş tek rakam sembolü',
    explanation: 'Tırnak içinde tek bir simge olarak yazılan "6", sayı değil Karakter (Tek Karakter) türündedir!'
  },
  {
    id: 't2_char_2', tier: 2, type: 'char',
    prompt: '"%"', context: 'Yüzde sembolü',
    explanation: 'Tek bir özel sembolden oluşan "%" değeri Karakter (Tek Karakter) veri türüdür.'
  },
  {
    id: 't2_char_3', tier: 2, type: 'char',
    prompt: 'Cinsiyet Kodu ("E" / "K")', context: 'Kayıt formundaki tek harflik kod',
    explanation: 'Tek bir harfle ifade edilen "E" veya "K" cinsiyet kodu Karakter (Tek Karakter) türüdür.'
  },
  {
    id: 't2_str_1', tier: 2, type: 'string',
    prompt: '"10654876542"', context: 'T.C. Kimlik Numarası',
    explanation: 'T.C. Kimlik No ile matematiksel işlem yapılmadığı için Karakter Dizisi (Metin) türüdür!'
  },
  {
    id: 't2_str_2', tier: 2, type: 'string',
    prompt: '"0532-5556633"', context: 'Telefon Numarası',
    explanation: 'Telefon numarası baştaki sıfırı koruması ve hesaplama yapılmaması nedeniyle Metin (Karakter Dizisi) türüdür!'
  },
  {
    id: 't2_str_3', tier: 2, type: 'string',
    prompt: '"06110"', context: 'Posta Kodu',
    explanation: 'Posta kodundaki baştaki 0 rakamının kaybolmaması ve işlem yapılmaması için Karakter Dizisi (Metin) seçilir!'
  },
  {
    id: 't2_bool_1', tier: 2, type: 'bool',
    prompt: 'Dersten Geçti mi? → True', context: 'Öğrenci başarı kontrol sonucu',
    explanation: 'Evet/Hayır veya Doğru/Yanlış şeklinde sonuçlanan kontroller Mantıksal Veri türünde saklanır.'
  },
  {
    id: 't2_bool_2', tier: 2, type: 'bool',
    prompt: 'Onay Durumu → False', context: 'Sözleşme onay kutucuğu durumu',
    explanation: 'Bir onayın verilip verilmediğini (True/False) tutan alanlar Mantıksal Veri türündedir.'
  },
  {
    id: 't2_custom_1', tier: 2, type: 'custom',
    prompt: '34 ABC 123', context: 'Araç Plakası (İl Kodu + Harf + Sayı)',
    explanation: 'Belirli kural ve alt bölümlerden oluşan Araç Plakası yapısı Kullanıcı-Tanımlı (Özel) Veri Tipidir.'
  },
  {
    id: 't2_custom_2', tier: 2, type: 'custom',
    prompt: 'Adres Bilgisi (Mahalle, Sokak, İl)', context: 'Çok alanlı ev adresi kaydı',
    explanation: 'İl, ilçe, mahalle ve kapı no gibi alt alanları birleştiren Adres yapısı Kullanıcı-Tanımlı (Özel) Veri Tipidir.'
  },

  // =========================================================================
  // SEVİYE 3: KÖPEK BALIĞI ÇUKURU (14 Uzman / Tuzaklı Senaryo Sorusu)
  // =========================================================================
  {
    id: 't3_int_1', tier: 3, type: 'int',
    prompt: '-273', context: 'Mutlak sıfırın tam sayı karşılığı (°C)',
    explanation: 'Negatif ve kesirsiz bir tam sayı olan -273 ile matematiksel işlem yapılabildiği için Tam Sayı türüdür.'
  },
  {
    id: 't3_int_2', tier: 3, type: 'int',
    prompt: 'Asansör Kat Numarası (-3)', context: 'Otopark katını gösteren tamsayı değeri',
    explanation: 'Kat numarası kesirsiz tam sayılarla (-3, 0, 5) ifade edilip karşılaştırıldığı için Tam Sayı türüdür.'
  },
  {
    id: 't3_float_1', tier: 3, type: 'float',
    prompt: '-0.05', context: 'Buzul kalınlığındaki günlük değişim (m)',
    explanation: 'Sıfıra çok yakın negatif ondalıklı bir ölçüm olan -0.05, Sayısal Veri (Reel/Ondalıklı) türündedir.'
  },
  {
    id: 't3_float_2', tier: 3, type: 'float',
    prompt: '88.75', context: 'Dönem sonu ağırlıklı not ortalaması',
    explanation: 'Not ortalaması ondalık kısım barındırdığından Sayısal Veri (Reel/Ondalıklı) türüyle tutulur.'
  },
  {
    id: 't3_char_1', tier: 3, type: 'char',
    prompt: '"#"', context: 'Sosyal medya etiket (diyez) işareti',
    explanation: '"#" tırnak içinde yalnızca tek bir özel simge olduğu için Karakter (Tek Karakter) türündedir.'
  },
  {
    id: 't3_char_2', tier: 3, type: 'char',
    prompt: '"@"', context: 'E-posta adresindeki tek ayırıcı sembol',
    explanation: 'Yalnızca tek bir simge barındıran "@" işareti Karakter (Tek Karakter) veri türüdür.'
  },
  {
    id: 't3_str_1', tier: 3, type: 'string',
    prompt: '"3.14"', context: 'Tırnak içine alınmış metin halindeki sayı!',
    explanation: 'Dikkat! Tırnak (" ") içine alınmış çok karakterli "3.14" artık sayı değil, Karakter Dizisi (Metin) türüdür!'
  },
  {
    id: 't3_str_2', tier: 3, type: 'string',
    prompt: '"True"', context: 'Tırnak işareti içine yazılmış "True" kelimesi!',
    explanation: 'Tuzak soru! Çift tırnak içine yazılan "True" mantıksal değer değil, 4 harfli bir Karakter Dizisi (Metin) olur!'
  },
  {
    id: 't3_str_3', tier: 3, type: 'string',
    prompt: '"TR0600001234567890"', context: 'Banka IBAN Numarası',
    explanation: 'Harf ve rakamların birleşiminden oluşan ve hesaplama yapılmayan IBAN, Karakter Dizisi (Metin) türüdür.'
  },
  {
    id: 't3_str_4', tier: 3, type: 'string',
    prompt: '"8690001234567"', context: 'Market ürünü barkod numarası',
    explanation: 'Barkod numaraları yalnızca rakamlardan oluşsa da matematiksel işlem yapılmadığı için Karakter Dizisi (Metin) türüdür!'
  },
  {
    id: 't3_bool_1', tier: 3, type: 'bool',
    prompt: 'Giriş Yetkisi Var mı? → False', context: 'Sistem güvenlik kontrol sonucu',
    explanation: 'Yetkinin var (True) veya yok (False) bilgisini taşıyan ikili durumlar Mantıksal Veri türündedir.'
  },
  {
    id: 't3_bool_2', tier: 3, type: 'bool',
    prompt: 'Ödev Teslim Edildi mi? → True', context: 'Ders takip sistemi teslim bayrağı',
    explanation: 'İki olasılıklı (yapıldı/yapılmadı) durumlar programlamada Mantıksal Veri (Boolean) ile gösterilir.'
  },
  {
    id: 't3_custom_1', tier: 3, type: 'custom',
    prompt: 'Konum {Enlem: 41.01, Boylam: 28.97}', context: 'GPS harita koordinat kaydı',
    explanation: 'Enlem ve boylam gibi birden fazla alanı tek pakette tutan GPS Konum verisi Kullanıcı-Tanımlı (Özel) Veri Tipidir.'
  },
  {
    id: 't3_custom_2', tier: 3, type: 'custom',
    prompt: 'Öğrenci Kaydı {Ad, No, Not}', context: 'Farklı veri türlerini birleştiren nesne',
    explanation: 'Birden fazla farklı veriyi (Ad, No, Not) tek bir yapıda toplayan kayıtlar Kullanıcı-Tanımlı (Özel) Veri Tipidir.'
  }
];

window.BuzulApp.shuffleArray = function (arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * 3 Seviye x 10 Soru = Toplam 30 soruluk artan zorluklu parkur destesi üretir.
 * Her seviyede 6 veri türünün tamamından en az 1 soru garanti edilir.
 * Seviye 1 & 2: 4 yüzen buzul seçeneği; Seviye 3: 5 yüzen buzul seçeneği!
 */
window.BuzulApp.buildThreeLevelDeck = function () {
  const pool = window.BuzulApp.QUESTION_POOL;
  const allTypes = Object.keys(window.BuzulApp.DATA_TYPES);
  const perLevel = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL || 10;
  const levelsCfg = window.BuzulApp.CONFIG.LEVELS;

  const distractorMap = {
    int: ['float', 'string', 'char', 'custom', 'bool'],
    float: ['int', 'string', 'custom', 'bool', 'char'],
    char: ['string', 'int', 'bool', 'custom', 'float'],
    string: ['int', 'char', 'custom', 'float', 'bool'],
    bool: ['string', 'char', 'int', 'custom', 'float'],
    custom: ['string', 'int', 'float', 'bool', 'char']
  };

  const fullDeck = [];
  const usedIds = new Set();

  levelsCfg.forEach((lvlCfg) => {
    const tierNum = lvlCfg.level;
    const tierPool = pool.filter((q) => q.tier === tierNum && !usedIds.has(q.id));
    const chosen = [];

    // Guarantee at least 1 question from each of the 6 data types in every level
    allTypes.forEach((type) => {
      const candidates = window.BuzulApp.shuffleArray(tierPool.filter((q) => q.type === type));
      if (candidates.length > 0) {
        chosen.push(candidates[0]);
        usedIds.add(candidates[0].id);
      }
    });

    // Fill up to 10 questions from the remaining questions of this tier
    const leftovers = window.BuzulApp.shuffleArray(tierPool.filter((q) => !usedIds.has(q.id)));
    while (chosen.length < perLevel && leftovers.length > 0) {
      const next = leftovers.shift();
      chosen.push(next);
      usedIds.add(next.id);
    }

    // Fallback from overall pool if needed
    if (chosen.length < perLevel) {
      const fallback = window.BuzulApp.shuffleArray(pool.filter((q) => !usedIds.has(q.id)));
      while (chosen.length < perLevel && fallback.length > 0) {
        const next = fallback.shift();
        chosen.push(next);
        usedIds.add(next.id);
      }
    }

    const levelQuestions = window.BuzulApp.shuffleArray(chosen).map((q, idx) => {
      const choiceCount = lvlCfg.choiceCount || 4;
      const wrongCount = Math.min(choiceCount - 1, allTypes.length - 1);
      const priorityWrong = window.BuzulApp.shuffleArray(
        (distractorMap[q.type] || allTypes).filter((t) => t !== q.type)
      );
      const choices = window.BuzulApp.shuffleArray([q.type, ...priorityWrong.slice(0, wrongCount)]);
      return {
        ...q,
        level: tierNum,
        levelIndex: idx, // 0..9
        choices
      };
    });

    fullDeck.push(...levelQuestions);
  });

  return fullDeck;
};

// Backwards-compatible alias
window.BuzulApp.buildQuestionDeck = window.BuzulApp.buildThreeLevelDeck;
