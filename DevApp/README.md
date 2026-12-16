# Steam DevApp (`DevApp/`)

Expo SDK 58 ve React Native 0.88.2 ile geliştirilen Steam DevApp mobil uygulamasının kaynak kod dizinidir. Özellik listesi, mimari diyagram ve ilk kurulum adımları için kök dizindeki [`../README.md`](../README.md) dosyasına bakabilirsiniz.

## Komutlar

```bash
npm install
npx expo start -c
```

Diğer yardımcı komutlar:
- `npx tsc --noEmit` (TypeScript tip kontrolü)
- `npm run lint` (ESLint kontrolü)
- `npx expo install --check` (Expo paket uyumluluk kontrolü)
- `npx eas-cli build -p android --profile preview` (Telefona kurulabilir Android APK derlemesi)
