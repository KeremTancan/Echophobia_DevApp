# Steam DevApp — Game Developer Analytics, Telemetry & AI Copilot

**Steam DevApp**, bağımsız oyun geliştiricileri ve stüdyolar için geliştirilmiş; **gerçek Steam OpenID 2.0 + Steam Guard** kimlik doğrulaması, **Steamworks Partner Financials API** canlı veri takibi, **oyun içi telemetri analizi**, **CRUD görev/bug takibi** ve **canlı AI Copilot** entegrasyonu sunan React Native (Expo) mobil uygulamasıdır.

---

## Temel Özellikler

- **Gerçek Steam OpenID 2.0 + Steam Guard Girişi**
  - Uygulama içi `WebView` (mobil) ve doğrudan yönlendirme (web) ile Valve'ın resmi `steamcommunity.com/openid/login` akışı.
  - Dönüş imzalarının (`openid.sig`) doğrudan Valve sunucusuna (`openid.mode=check_authentication`) doğrulatılması.
  - `AsyncStorage` ile oturum kalıcılığı ("Oturumu Açık Tut") ve Auth Guard rota koruması.
- **Sıkı Steamworks Partner Kimlik & Sahiplik Doğrulaması**
  - Geliştiriciler kendi **Steamworks Partner Financial Web API Key** anahtarını `Araçlar` sekmesinden bağlar; Valve üzerinden gerçek **Partner ID** ve **Partner Adı** doğrulanır.
  - Yeni oyun eklerken girilen AppID 3 katmanda kontrol edilir (`GetAppWishlistReporting`, Store `fullgame.appid` üst oyun bağlantısı ve `GetDetailedSales` paket listesi). Başkasına ait veya rastgele AppID'ler kesin olarak reddedilir.
- **Oyun Türüne Özel Canlı Steamworks Panelleri**
  - **Çıkış Öncesi (`Unreleased`):** Aktif Wishlist, tüm zamanlar ekleme/çıkarma, koruma oranı, platform (Win/Mac/Linux), bölgesel istek & dil dağılımı, 7 günlük trend ve lansman hedefi.
  - **Demo:** Toplam ücretsiz lisanslar, anlık oyuncu (CCU), son 7/30 gün aktivasyonları, Demo ➔ Ana Oyun dönüşüm oranı, bölgesel lisans dağılımı ve incelemeler.
  - **Playtest:** Kapalı beta test lisansları, anahtar partisi sayısı, anlık testçi (CCU), bölgesel aktivasyonlar.
  - **Tam Sürüm (`Released`):** Net & brüt gelir (USD), satılan birim, iade oranı, günlük/haftalık satışlar, wishlist, CCU ve incelemeler.
  - Tüm veriler `IPartnerFinancialsService` (`GetChangedDatesForPartner`, `GetDetailedSales`, `GetAppWishlistReporting`) uç noktalarından artımlı `AsyncStorage` önbelleklemesiyle canlı çekilir.
- **Tek Yenileme ile Global Senkronizasyon**
  - Merkezi `GameContext` mimarisi sayesinde herhangi bir ekranda aşağı çekerek yapılan yenileme (`Pull-to-Refresh`), tüm oyunların Steam verilerini ve telemetri verilerini aynı anda güncelleyerek bütün ekranları senkronize eder.
- **Oyun İçi Telemetri & Detay Ekranı**
  - Bulut telemetri akışıyla rol dengesi (Hunter/Runner), harita kazanma oranları, NLP maç özetleri (`FlatList`) ve parametreli **Maç Detay (`/match/[id]`)** ekranı.
- **Geliştirici Görev & Bug Takibi (Tam CRUD)**
  - `useDevTasks` özel hook'u ve `AsyncStorage` kalıcılığı ile Ekleme, Listeleme (`FlatList`), Arama, Filtreleme, Güncelleme, Tek Dokunuşla Durum Değiştirme ve Onaylı Silme.
- **Analiz Grafikleri & Canlı AI Copilot**
  - Yeniden kullanılabilir grafik bileşenleri (`AnalyticsCharts`, `CopilotVisualCard`) ve `/analytics` görselleştirme merkezi.
  - Harici Python AI Copilot REST API'sine (`POST /api/chat`, `/api/health`, `/api/sync`, `/api/reset`) bağlanabilen, çevrimdışı yedek mod destekli sohbet arayüzü.
- **Soft Navy Arayüz & Animasyonlu Kavisli Alt Menü**
  - Göz yormayan derin lacivert tema (`#0E1B2B`, `#152840`, `#30ACFF`, `#5A81B1`, `#44AD31`, `#ECA11F`, `#DC3C3C`).
  - `react-native-reanimated` ile yaylı (spring) kavisli alt navigasyon barı (`AnimatedTabBar`) ve ekran geçiş animasyonları.

---

## Teknoloji Yığını

| Katman | Teknoloji |
| :--- | :--- |
| Framework | React Native `0.88.2` + Expo SDK `58` |
| Dil | TypeScript `6.0` |
| Navigasyon | Expo Router `~58.0` (Tabs + Stack + Dinamik Route `/match/[id]`) |
| Animasyon | `react-native-reanimated` `4.7` |
| Yerel Depolama | `@react-native-async-storage/async-storage` |
| Steam Giriş | `react-native-webview` (OpenID 2.0) |
| İkon & Arayüz | `@expo/vector-icons` (Ionicons), `react-native-safe-area-context` |
| Kalite | ESLint 9 (`eslint-config-expo`), TypeScript `tsc --noEmit` |

---

## Proje Mimarisi

```text
DevApp/
├── app.json                      # Expo uygulama yapılandırması
├── eas.json                      # EAS Build profilleri (development / preview APK / production)
└── src/
    ├── app/
    │   ├── _layout.tsx           # Root Stack, Auth Guard & Provider sarmalayıcıları
    │   ├── index.tsx             # Oturum durumuna göre başlangıç yönlendiricisi
    │   ├── login.tsx             # Gerçek Steam OpenID 2.0 + Steam Guard giriş ekranı
    │   ├── tasks.tsx             # Geliştirici Görev & Bug Takibi (Tam CRUD)
    │   ├── analytics.tsx         # Analiz & Veri Grafikleri Merkezi
    │   ├── match/[id].tsx        # Dinamik parametreli Maç Detay ekranı
    │   └── (tabs)/
    │       ├── _layout.tsx       # Animasyonlu alt sekme düzeni
    │       ├── index.tsx         # Genel Bakış (Dashboard)
    │       ├── steam.tsx         # Oyun türüne özel canlı Steamworks ekranı
    │       ├── telemetry.tsx     # Telemetri Motoru & NLP maç listesi
    │       ├── copilot.tsx       # Canlı AI Copilot & etkileşimli grafikler
    │       └── more.tsx          # Steam Profili, Partner API Key & Çıkış
    ├── components/
    │   ├── AnimatedTabBar.tsx    # Reanimated kavisli yüzen alt menü
    │   ├── AnalyticsCharts.tsx   # Yeniden kullanılabilir grafik bileşeni
    │   ├── CopilotVisualCard.tsx # AI Copilot yanıt grafik/tablo kartı
    │   ├── HeaderBar.tsx         # SafeArea üst bar + Partner doğrulamalı oyun CRUD
    │   └── KPICard.tsx           # KPI kart bileşeni
    ├── constants/theme.ts        # Soft Steam Navy renk paleti
    ├── context/
    │   ├── AuthContext.tsx       # Steam OpenID oturum yönetimi
    │   └── GameContext.tsx       # Merkezi oyun, Steam & telemetri veri deposu
    ├── hooks/
    │   └── useDevTasks.ts        # Görev CRUD özel hook'u
    ├── services/
    │   ├── steamAuthService.ts   # Steam OpenID 2.0 & Valve imza doğrulaması
    │   ├── steamService.ts       # Valve Partner Financials, Store & Sahiplik API
    │   ├── telemetryService.ts   # Artımlı bulut telemetri motoru
    │   └── copilotService.ts     # AI Copilot REST API istemcisi
    └── types/models.ts           # Merkezi TypeScript arayüzleri
```

---

## Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükleyin
```bash
cd DevApp
npm install
```

### 2. Geliştirme Sunucusunu Başlatın
```bash
npx expo start -c
```
- **Android / iOS (Expo Go):** Terminalde oluşan QR kodu Expo Go uygulaması ile okutun.
- **Web:** Terminalde `w` tuşuna basın veya `npm run web` çalıştırın.

### 3. İlk Kullanım Adımları
1. Uygulama açıldığında **Steam ile Giriş Yap** butonuna basarak Steam hesabınız ve Steam Guard ile oturum açın.
2. **Araçlar** sekmesinden kendi **Steamworks Partner Financial Web API Key** anahtarınızı doğrulayıp bağlayın (`partner.steamgames.com` ➔ *Users & Permissions* ➔ *Manage Groups*).
3. Üst çubuktaki **Oyun Ekle** menüsünden kendi Partner hesabınıza ait **AppID** değerlerini doğrulayarak ekleyin.

---

## Build Alma (Android APK / Production)

Proje **Expo Application Services (EAS)** ile bulut derlemeye hazırdır:

```bash
cd DevApp
npm install -g eas-cli
eas login

# Doğrudan telefona kurulabilir Android APK üretmek için:
eas build -p android --profile preview

# Google Play Store için imzalı AAB üretmek için:
eas build -p android --profile production
```

---

## Kod Doğrulama

```bash
cd DevApp
npx tsc --noEmit
npm run lint
```

## Lisans

Bu proje MIT lisansı altında sunulmaktadır. Detaylar için [`DevApp/LICENSE`](DevApp/LICENSE) dosyasına bakabilirsiniz.
