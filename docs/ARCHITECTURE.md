# Asa ve Kader — Mimari Plan (Taslak v0.1)

> Çalışma adı. Harry Potter evreninde geçen, tarayıcıda oynanan, hikâye seçimli ve sıra tabanlı taktik savaşlı bir rol yapma oyunu.
> İlham kaynakları: **Banner Saga** (kervan yolculuğu, kalıcı sonuçları olan seçimler, ızgara üzerinde sıra tabanlı savaş) ve **D&D** (d20 zarı, beceri kontrolleri, ırk ve sınıf yapısı).

---

## 1. Amaç

- Oyuncu bir **ırk** seçer ve hikâyenin başlangıcı, kapanan ya da açılan yollar ve ona nasıl davranılacağı bu seçime göre değişir.
  - Örnek: İnsan büyücü Hogwarts'a gidebilir. Goblin Gringotts'ta başlar. Yarı-dev büyücü toplumundan dışlanmış biri olarak başlar.
- Hikâye, oyuncunun yaptığı **seçimlerle** ilerler. Riskli seçimlerin sonucunu **d20 zarı** belirler.
- Savaşlar Banner Saga'daki gibi **ızgara üzerinde, sıra tabanlı ve taktiksel** olur.
- İlerleyen bölümlerde **partiye yoldaşlar katılır**. Yoldaşlar ölebilir, ayrılabilir ya da ihanet edebilir.

**Bu projede olmayacaklar:** çok oyunculu mod, gerçek zamanlı aksiyon, açık dünya.
**Başarısızlık sayılacak durumlar:** seçimlerin sonucu hiçbir şeyi değiştirmiyorsa, ya da zar sonuçları oyuncuya keyfi ve haksız geliyorsa.

---

## 2. Teknoloji (önerim)

| Katman | Seçim | Neden |
|---|---|---|
| Dil | **TypeScript** | Oyun durumu karmaşık, tipler hataları erken yakalar |
| Derleme | **Vite** | Hızlı geliştirme sunucusu, tarayıcıya statik çıktı |
| Oyun motoru | **Phaser 4** (4.2.x) | 2D sahneler, savaş ızgarası, animasyon ve ses |
| Arayüz | **Phaser üstünde HTML/CSS katmanı** (gerekirse Preact) | Diyalog kutuları, envanter ve menüler HTML ile daha kolay |
| Hikâye | **Ink (inkjs)** + Inky editörü | Dallanan hikâye için olgun bir dil; zar atma işlevi dışarıdan bağlanır |
| Durum | Tek merkezli `GameState` + olay yolu | Kayıt alma ve test kolaylığı |
| Kayıt | `localStorage` (JSON) ve dışa aktarma | Sunucu gerekmez |
| Test | **Vitest** | Zar, savaş kuralları ve durum mantığı birim testleriyle |

Alternatif olarak hikâye kendi JSON düğüm formatımızla da yazılabilir. Ink'i öneriyorum çünkü yazarken çok daha okunaklı ve hazır bir editörü var.

---

## 3. Üst Düzey Mimari

```
┌──────────────────────────────────────────────────────────┐
│                       UI Katmanı                         │
│  Ana menü · Irk seçimi · Diyalog · Zar paneli · Parti    │
│  ekranı · Envanter · Harita · Savaş HUD                  │
└───────────────▲───────────────────────────┬──────────────┘
                │ olaylar                   │ komutlar
┌───────────────┴───────────────────────────▼──────────────┐
│                   Oyun Akışı (SceneDirector)             │
│  Hikâye ⇄ Yolculuk ⇄ Savaş ⇄ Kamp  geçişlerini yönetir   │
└──┬──────────────┬──────────────┬──────────────┬──────────┘
   │              │              │              │
┌──▼─────┐  ┌─────▼─────┐  ┌─────▼─────┐  ┌─────▼──────┐
│Narrative│  │  Travel   │  │  Combat   │  │   Party    │
│ Engine  │  │  (Kervan) │  │  Engine   │  │ & Progress │
│ (Ink)   │  │           │  │  (Izgara) │  │            │
└──┬──────┘  └─────┬─────┘  └─────┬─────┘  └─────┬──────┘
   └───────────────┴──────┬───────┴──────────────┘
                   ┌──────▼──────┐
                   │    Core     │  GameState · Dice(d20) · RNG
                   │             │  EventBus · SaveSystem · Rules
                   └──────┬──────┘
                   ┌──────▼──────┐
                   │   Content   │  races/ units/ spells/ story/
                   │  (JSON+Ink) │  encounters/ items/ companions/
                   └─────────────┘
```

**Temel ilke:** Oyun kuralları (`core`, `combat`) Phaser'a bağımlı değil, saf TypeScript olarak yazılır. Bu sayede test edilebilir. Phaser yalnızca ekrana çizer. Oyunun içeriği (ırklar, büyüler, hikâye) koddan ayrı veri dosyalarında tutulur.

---

## 4. Modüller

### 4.1 Core
- **`Dice`** — `d20()`, `roll("2d6+3")`, avantajlı ve dezavantajlı atış (iki zar atılır, yüksek ya da düşük olan alınır).
- **`RNG`** — Tohumlu rastgele sayı üreteci. Kayıt dosyasına yazılır, böylece "kaydet ve yeniden dene" ile zar sonucu değiştirilemez. Bu bir ayar olarak açılıp kapatılabilir.
- **`GameState`** — oyuncu, parti, kaynaklar, bayraklar, ilişkiler, mevcut bölüm ve RNG durumu.
- **`EventBus`** — modüllerin birbirine doğrudan bağlanmadan haberleşmesi için: `checkRolled`, `companionJoined`, `unitDied`, …
- **`SaveSystem`** — otomatik kayıt (bölüm başında ve savaş öncesinde), 3 kayıt yuvası, sürüm alanı ve eski kayıtları yeni sürüme taşıma.

### 4.2 Zar ve Beceri Kontrolü (d20)
```
sonuç = d20 + yetenek_modu + (yetkinlik ? yetkinlik_bonusu : 0) + durum_bonusları
sonuç ≥ DC  → başarı
Doğal 20    → kritik başarı (ekstra ödül veya ayrı bir dal)
Doğal 1     → kritik başarısızlık (ek bedel)
```
- **Yetenekler (D&D'den uyarlanmış):** Güç, Çeviklik, Dayanıklılık, Zekâ, Sezgi, Karizma.
- **Büyücülük becerileri:** Karşı Savunma, Tılsımlar, Biçim Değiştirme, İksir, Bitkibilim, Kehanet, Okklümensi, Ruh Okuma, Gizlilik, İkna, Gözdağı, Sihirli Yaratıklar.
- **Zor (DC) seviyeleri:** 5 çok kolay · 10 kolay · 15 orta · 20 zor · 25 çok zor.
- **Parti yardımı:** Uygun yeteneği olan bir yoldaş partideyse oyuncu avantajla atar.
- **Arayüz:** Zar atılmadan önce DC, bonuslar ve başarı şansı yüzdesi gösterilir. Ardından zar animasyonla atılır. Oyuncu riski bilerek seçim yapmalı.
- Ink tarafında şöyle kullanılır:
  ```ink
  * [Kapıyı Alohomora ile aç (Tılsımlar, DC 15)]
      ~ temp r = skill_check("charms", 15)
      { r >= 1: -> kapi_acildi }
      { r == 2: -> kapi_acildi_kritik }
      -> alarm_caldi
  ```

### 4.3 Irklar ve Kader (Origin) Sistemi
Her ırk bir veri dosyasıdır (`content/races/*.json`):
```jsonc
{
  "id": "human_wizard",
  "name": "İnsan Büyücü",
  "statBonuses": { "int": 1, "cha": 1 },
  "subOrigins": ["safkan", "melez", "muggle_dogumlu"],
  "startingStory": "origin_human",          // Ink knot
  "traits": ["asa_kullanimi", "hogwarts_mektubu"],
  "factionStanding": { "bakanlik": 10, "goblinler": 0, "kentaurlar": -5 },
  "lockedPaths": [],
  "uniquePaths": ["hogwarts_arc"]
}
```

İlk ırk listesi (öneri):

| Irk | Başlangıç ve kader | Özel yolu | Kapalı / zor yolu |
|---|---|---|---|
| **İnsan Büyücü** (safkan, melez veya Muggle doğumlu) | Hogwarts mektubu gelir | Hogwarts bölümü, Bakanlık kariyeri | Alt kökene göre: Muggle doğumlu olan safkan cemiyetlerine girmekte zorlanır |
| **Yarı-Dev** | Dışlanmış biri olarak dağlarda ya da bir köyde başlar | Dev kabileleriyle diplomasi | Bakanlık önyargılıdır, ikna DC'leri yüksektir |
| **Goblin** | Gringotts'ta bir yazman ya da isyancı | Goblin isyanları, asasız büyü ve demircilik | Asa kullanamaz, büyücüler güvenmez |
| **Ev Cini** | Bir safkan ailesine bağlı olarak başlar | Özgürlük bölümü ve gizli bilgilere erişim | Efendisinin emirlerine karşı Karizma kontrolü yapması gerekir |
| **Kentaur** | Yasak Orman'daki sürüde | Yıldız kehaneti ve orman ittifakı | Büyücü işlerine karışmak sürüde sürgünle cezalandırılabilir |
| **Veela soylu** | Fransa'dan ya da Bulgaristan'dan gelir | Beauxbatons yolu, cazibe yetenekleri | Öfkelenme mekaniği risklidir |

- Her ırk **en az bir benzersiz bölüm** açar. Ana hikâyede ise ortak "kavşak" noktalarında yolları birleşir. Bu yapıya "elmas yapısı" deniyor ve içerik üretimini makul düzeyde tutuyor.
- Irk seçimi bir kerelik bir etiket değildir. `race` bayrağı Ink hikâyesinin her yerinde okunabilir: diyaloglar, fiyatlar ve tepkiler buna göre değişir.

### 4.4 Narrative Engine
- **inkjs** derlenmiş `.ink.json` dosyalarını çalıştırır.
- Ink'e bağlanan dış işlevler: `skill_check(skill, dc)`, `has_companion(id)`, `add_companion(id)`, `remove_companion(id)`, `give_item(id)`, `change_resource(id, n)`, `start_battle(encounterId)`, `faction(id, n)`.
- Ink'teki `# bg:hogsmeade_night`, `# portrait:hagrid_young`, `# music:tense` gibi etiketler sahne görsellerini ve müziği değiştirir.
- Banner Saga tarzı sunum: geniş ve elle çizilmiş görünümlü bir arka plan, alt kısımda diyalog, yanda konuşanın portresi ve seçenekler.

### 4.5 Travel (Kervan / Yolculuk)
Banner Saga'daki kervan mantığının büyücü dünyasına uyarlanması:
- **Kaynaklar:**
  - **Erzak** (yolculuk sırasında azalır, bitince moral düşer)
  - **Galleon** (alışveriş)
  - **Moral** (savaşta bonus ya da ceza verir)
  - **Şöhret** (seviye atlamak ve eşya almak için kullanılır)
- Haritada düğümler arasında yolculuk edilir. Yolda rastgele ya da senaryolu olaylar çıkar: Ink'ten kısa olaylar, zar kontrolleri ve pusular.
- **Kamp:** dinlenme (moral ve can yenileme, karşılığında erzak harcanır), yoldaşlarla konuşma, eğitim ve iksir hazırlama.

### 4.6 Combat Engine (Izgaralı Taktik Savaş)
- Kare ızgara (örneğin 10×10). Engeller ve yükseltiler olabilir.
- **Sıra düzeni:** Banner Saga'daki gibi taraflar sırayla oynar (oyuncu, düşman, oyuncu…). Bir tarafta az birim kaldığında o birimler daha sık sıra alır. Bu da "son kalan birimi avlama" stratejisini mümkün kılar. Alternatif olarak D&D'deki gibi inisiyatif zarı da kullanılabilir. Önerim Banner Saga usulü.
- **Birim değerleri:**
  - Can
  - Zırh Sınıfı (AC)
  - **Büyü Gücü:** her turda ya da savaşta harcanır ve büyüleri besler (Banner Saga'daki İrade'nin karşılığı)
  - Hareket
  - Yetenek modları
- **Saldırı:** `d20 + saldırı bonusu` ile hedefin AC'si karşılaştırılır. İsabet ederse hasar zarı atılır.
- **Büyüler** (`content/spells/*.json`): menzil, alan, kurtarma atışı, hasar ve etki.
  - Örnekler: *Expelliarmus* hedefi silahsızlandırır. *Stupefy* sersemletir (kurtarma atışı Dayanıklılık, DC 13). *Protego* kalkan kurar. *Petrificus Totalus* hedefi felç eder.
  - Affedilmez Lanetler hikâyede kalıcı sonuçlar doğurur (bayrak açılır).
- **Kurtarma atışları:** büyünün etkisine karşı `d20 + mod ≥ büyünün DC'si`.
- **Kalıcılık:** Savaşta yere düşen yoldaş "yaralı" olur ve birkaç gün savaşamaz. Bazı hikâye savaşlarında ise kalıcı olarak ölebilir.
- Savaş mantığı (`CombatState`, `resolveAction()`) saf TypeScript'tir. Phaser yalnızca bunu ekrana çizer. İleride bir yapay zekâ rakibi için de aynı kurallar kullanılır.
- **Düşman yapay zekâsı:** basit bir puanlama sistemi. Olası her hareket ve saldırı için beklenen hasar, risk ve hedef önceliği hesaplanır.

### 4.7 Party & Progression
- **Yoldaşlar** (`content/companions/*.json`): ırk, sınıf, katılma koşulları, sadakat ve kişisel görev.
  ```jsonc
  { "id": "auror_moody_apprentice", "joinCondition": "flag:saved_auror && faction.bakanlik>=20",
    "leaveCondition": "flag:used_unforgivable", "loyalty": 50 }
  ```
- **Sadakat:** Oyuncunun seçimleri yoldaşın değerleriyle uyuşursa artar, uyuşmazsa düşer. Düşük sadakat ayrılmaya ya da ihanete yol açar.
- **Seviye:** Şöhret harcanarak birim seviye atlar. Seviye başına bir yetenek puanı ve yeni bir büyü ya da beceri yetkinliği kazanılır.
- **Parti sınırı:** savaşa en fazla 6 birim girer. Kervanda daha fazla yoldaş bulunabilir.
- **Ekipman:** her birimin bir asası (çekirdek ve ağaç türüne göre küçük bonuslar), bir cübbesi (AC) ve bir aksesuarı olur.

### 4.8 SceneDirector (Oyun Akışı)
Oyundaki durumlar ve geçişler:
```
MainMenu → RaceSelect → OriginStory(Ink) → [Story ⇄ Travel ⇄ Camp ⇄ Battle] → ChapterEnd → … → Ending
```
Ink hikâyesi `start_battle("pusu_01")` çağırdığında savaş başlar. Savaş bittiğinde sonuç (`won`, `lost` ya da `fled`) Ink'e geri döner ve hikâye o noktadan devam eder.

---

## 5. Klasör Yapısı

```
harrypotterbrowsergame/
├─ docs/ARCHITECTURE.md
├─ public/assets/        # arka planlar, portreler, sprite'lar, sesler
├─ content/
│  ├─ races/*.json
│  ├─ companions/*.json
│  ├─ units/*.json
│  ├─ spells/*.json
│  ├─ items/*.json
│  ├─ encounters/*.json  # savaş haritaları ve düşman dizilişleri
│  └─ story/*.ink        # derleme sonrası *.ink.json
├─ src/
│  ├─ core/              # dice, rng, state, eventBus, save, rules
│  ├─ narrative/         # inkjs sarmalayıcı ve dış işlev bağları
│  ├─ travel/
│  ├─ combat/            # grid, turnOrder, actions, ai (saf TypeScript)
│  ├─ party/             # companions, loyalty, progression
│  ├─ scenes/            # Phaser sahneleri: Menu, RaceSelect, Story, Travel, Battle, Camp
│  ├─ ui/                # HTML diyalog, zar paneli, envanter
│  └─ main.ts
├─ tests/                # vitest testleri
└─ package.json
```

---

## 6. Yol Haritası

| Aşama | Kapsam | Hedef |
|---|---|---|
| **M0 Temel** | Vite, TypeScript ve Phaser iskeleti; `Dice`, `RNG`, `GameState`, kayıt sistemi ve testleri | Zar sistemi testten geçiyor |
| **M1 Dikey dilim** | 2 ırk (İnsan, Goblin), birer kısa köken bölümü, 3 zar kontrolü, 1 savaş | Baştan sona oynanabilen 15 dakikalık bir bölüm |
| **M2 Savaş derinliği** | 10 büyü, düşman yapay zekâsı, yükselti, yaralanma, savaş sonrası ekran | Taktik olarak ilginç savaşlar |
| **M3 Kervan ve parti** | Harita yolculuğu, kaynaklar, kamp, 3 yoldaş, sadakat ve seviye sistemi | Banner Saga hissi oturuyor |
| **M4 İçerik** | 6 ırkın hepsi, birinci perde (Hogwarts yolu dahil), 2–3 farklı son | Tam bir birinci perde |
| **M5 Cila** | Ses, müzik, animasyonlar, erişilebilirlik ve dengeleme | Yayınlanabilir sürüm |

---

## 7. Kararlarım (değiştirebilirsin)

1. **Dönem:** Önerim Birinci Büyücü Savaşı dönemi (1970'ler). Bu dönemde ana kitap karakterleri henüz sahnede değil, dolayısıyla resmî hikâyeyle çelişmeden özgürce yazabiliriz. Hogwarts, Bakanlık ve Ölüm Yiyenler bu dönemde de mevcut.
2. **Sıra düzeni:** Banner Saga usulü (taraflar sırayla). D&D'deki inisiyatif zarı kullanılmayacak.
3. **Hikâye dili:** Ink.
4. **Zar adaleti:** Tohumlu RNG kullanılacak, yani kayıt yükleyerek zar sonucunu değiştirmek mümkün olmayacak. Bu bir ayar olarak kapatılabilir.
5. **Görseller:** Orijinal sanat kullanılacak (yapay zekâyla ya da elle çizilmiş görseller). Film görselleri ve müzikleri kullanılmayacak.

## 8. Açık Sorular

- Oyun ne kadar uzun olacak? (Örneğin birinci perde 2–3 saat mi?)
- Ana karakter partideki birimlerden biri olarak savaşa giriyor mu, yoksa savaşı dışarıdan yöneten bir lider mi?
- Kalıcı ölüm ne kadar sert olacak: her savaşta mı, yalnızca hikâye savaşlarında mı?
- Arayüz dili yalnızca Türkçe mi olacak, yoksa İngilizce desteği (i18n) de gerekiyor mu?

## 9. Telif Hakkı Notu

Harry Potter evreni Warner Bros. ve J.K. Rowling'in fikri mülkiyetidir. Bu proje **ticari olmayan bir hayran oyunu** olarak kalmalı, resmî logo, film görselleri ya da müzikleri kullanmamalıdır. İleride oyunu yayınlamak istersen evreni özgün bir büyü dünyasına dönüştürmek gerekir. Mimari buna hazırdır: tüm içerik `content/` klasöründe tutulduğu için yalnızca veriyi değiştirmek yeterli olur.
