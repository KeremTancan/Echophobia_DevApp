# Steam DevApp

Bağımsız oyun geliştiricilerinin Steamworks verilerini, oyun içi maç telemetrisini, geliştirme görevlerini ve yerel AI Copilot sohbetini telefondan takip edebilmesi için React Native (Expo SDK 58) ve TypeScript ile hazırlanmış mobil uygulama.

Kendi geliştirdiğimiz *Echophobia* projesinde demo/playtest süreçlerini bilgisayardan uzakken takip etme ihtiyacından ortaya çıkmıştır; kodun içinde herhangi bir kişisel API anahtarı veya sabit oyun ID'si yer almaz, her geliştirici kendi Steam hesabı ve Partner anahtarıyla kullanabilir.

## Neler Yapabiliyor?

- **Steam OpenID 2.0 + Steam Guard ile Giriş:** Uygulama içi gizli `WebView` üzerinden doğrudan Valve'ın giriş sayfası açılır. Şifre uygulamaya gelmez; dönen imzalı parametreler Valve sunucusundan (`openid.mode=check_authentication`) doğrulanmadan oturum açılmaz.
- **Partner Sahiplik Kontrolü:** Geliştirici `Araçlar` sekmesinden kendi Steamworks Partner Finansal API anahtarını bağlar. Yeni oyun eklerken girilen `AppID` üç aşamalı kontrolden geçirilir (`GetAppWishlistReporting`, demo üst oyun eşleşmesi ve `GetDetailedSales` paket listesi); başka stüdyolara ait oyunların eklenmesine izin verilmez.
- **Oyun Türüne Göre Değişen Steamworks Panelleri:** Çıkış öncesi (`unreleased`), `demo`, `playtest` ve tam sürüm (`released`) uygulamalar için farklı metrikler ve sekmeler gösterilir. Kapanmış geçmiş günler `AsyncStorage` içinde saklanarak sonraki yenilemelerde yalnızca değişen günler ve bugün canlı çekilir.
- **Tek Hareketle Tüm Uygulamayı Yenileme:** Herhangi bir ekranda aşağı çekerek yenileme yapıldığında merkezi `GameContext` üzerinden tüm oyunların Steam ve telemetri verileri aynı anda güncellenir.
- **Telemetri ve Maç Detayı:** Buluttaki maç JSON kayıtları artımlı olarak indirilir, `FlatList` ile filtrelenip listelenir. Seçilen maçın detayına (`/match/[id]`) girilip tek dokunuşla o maça bağlı yeni denge görevi oluşturulabilir.
- **Görev ve Hata Takibi (CRUD):** `useDevTasks` kancası ve `AsyncStorage` ile ekleme, arama, kategori/durum filtreleme, düzenleme ve onaylı silme.
- **AI Copilot ve Grafik Merkezi:** Yerel Wi-Fi üzerinden çalışan Python FastAPI Copilot sunucusuna (`/api/health`, `/api/chat`, `/api/sync`, `/api/reset`) bağlanıp sohbet içinde sütun grafiği, tablo ve KPI kartları gösterebilir. Sunucu kapalıysa eldeki verilerle çevrimdışı yedek modda yanıt verir.

## Kullanılan Teknolojiler

| Bölüm | Paket / Araç |
| :--- | :--- |
| Çatı | React Native `0.88.2`, Expo SDK `58`, React `19.3.0` |
| Dil ve Kontrol | TypeScript `6.0`, ESLint `9` (`eslint-config-expo`) |
| Navigasyon | Expo Router `~58.0` (`Tabs`, `Stack`, dinamik `/match/[id]`) |
| Animasyon | `react-native-reanimated` `4.7.1`, `react-native-gesture-handler` |
| Giriş | `react-native-webview` `14.0.1` (Steam OpenID 2.0) |
| Yerel Depolama | `@react-native-async-storage/async-storage` `2.2.0` |
| İkon ve Arayüz | `@expo/vector-icons`, `react-native-safe-area-context` |

## Klasör Yapısı

```text
Echophobia_DevApp/
├── README.md
├── reports/                          # Proje sonuç raporu (PDF, DOCX, HTML)
└── DevApp/
    ├── .npmrc                        # EAS ile uyumlu legacy-peer-deps=false ayarı
    ├── app.json                      # İkon, splash, Android klavye ve eklenti ayarları
    ├── eas.json                      # EAS Build profilleri (preview APK / production)
    ├── assets/images/                # icon.png, adaptive-icon.png, splash-icon.png, favicon.png
    ├── plugins/
    │   └── withCleartextTraffic.js   # Yerel ağdaki Copilot HTTP sunucusu için Android izni
    └── src/
        ├── app/
        │   ├── _layout.tsx           # Kök Stack, Auth Guard ve Provider'lar
        │   ├── index.tsx             # Oturum durumuna göre başlangıç yönlendirmesi
        │   ├── login.tsx             # Steam OpenID 2.0 + Steam Guard giriş ekranı
        │   ├── tasks.tsx             # Görev ve hata takibi (CRUD)
        │   ├── analytics.tsx         # Grafik merkezi
        │   ├── match/[id].tsx        # Maç detay ekranı
        │   └── (tabs)/
        │       ├── _layout.tsx       # 5 sekmeli alt menü yerleşimi
        │       ├── index.tsx         # Genel Bakış
        │       ├── steam.tsx         # Steamworks metrik ve tabloları
        │       ├── telemetry.tsx     # Telemetri maç listesi
        │       ├── copilot.tsx       # AI Copilot sohbet ekranı
        │       └── more.tsx          # Steam profili, Partner API anahtarı ve çıkış
        ├── components/               # AnimatedTabBar, HeaderBar, AnalyticsCharts, CopilotVisualCard
        ├── constants/theme.ts        # Koyu lacivert renk paleti (#0E1B2B)
        ├── context/                  # AuthContext, GameContext
        ├── hooks/useDevTasks.ts      # Görev CRUD hook'u
        ├── services/                 # steamAuthService, steamService, telemetryService, copilotService
        └── types/models.ts           # Ortak TypeScript tip tanımları
```

## Kurulum ve Çalıştırma

Önce bağımlılıkları kurup Expo geliştirme sunucusunu başlatabilirsiniz:

```bash
git clone https://github.com/KeremTancan/Echophobia_DevApp.git
cd Echophobia_DevApp/DevApp
npm install
npx expo start -c
```

Terminalde çıkan QR kodu Expo Go ile okutarak telefonda açabilir veya `w` tuşuyla web sürümünü görebilirsiniz.

İlk açılışta yapılacaklar:
1. **Steam ile Giriş Yap** ekranından kendi Steam hesabınız ve Steam Guard ile oturum açın.
2. **Araçlar** sekmesinden Steamworks Partner Finansal API anahtarınızı (`partner.steamgames.com` > *Users & Permissions* > *Manage Groups*) doğrulayıp kaydedin.
3. Üst çubuktaki **Oyun Ekle** penceresinden kendi hesabınıza ait `AppID` değerini girip doğrulayın.
4. Yerel AI Copilot'u kullanmak isterseniz aynı Wi-Fi ağındaki sunucu adresini (`http://192.168.x.x:8000`) Copilot ekranındaki sunucu ayarından girin.

## Android APK Derleme (EAS Build)

`DevApp/eas.json` içindeki `preview` profili doğrudan telefona kurulabilir APK üretecek şekilde ayarlanmıştır:

```bash
cd DevApp
npx eas-cli login
npx eas-cli build -p android --profile preview
```

## Tip ve Lint Kontrolü

```bash
cd DevApp
npx tsc --noEmit
npm run lint
```

## Rapor ve Lisans

Projenin TÜBİTAK 2209-A formatında hazırlanmış dönem sonu raporu [`reports/Steam_DevApp_Proje_Raporu.pdf`](reports/Steam_DevApp_Proje_Raporu.pdf) dosyasındadır. Kod tabanı MIT lisansı ile sunulmaktadır ([`DevApp/LICENSE`](DevApp/LICENSE)).
