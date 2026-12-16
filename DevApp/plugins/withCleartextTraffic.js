// plugins/withCleartextTraffic.js
// Yerel Wi-Fi üzerinden çalışan Python AI Copilot REST API'sine (http://192.168.x.x:8000)
// Android 9+ (API 28+) APK build'lerinde izin verilmesi için usesCleartextTraffic="true" ekler.
const { withAndroidManifest, AndroidConfig } = require('@expo/config-plugins');

module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (modConfig) => {
    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    mainApp.$['android:usesCleartextTraffic'] = 'true';
    return modConfig;
  });
};
