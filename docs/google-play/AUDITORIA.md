# OILOAK — Auditoría Técnica y de Publicación para Google Play

**Fecha de auditoría:** 20 de diciembre de 2026  
**Repositorio:** `https://github.com/CristianFactory/Frock2` (rama `main`)  
**Nombre comercial:** `OILOAK`  
**Package ID (`applicationId` / `namespace`):** `app.oiloak.android`  
**Versión actual:** `versionName "1.0.0"` · `versionCode 1`  
**Tecnología:** React 19 + Vite 8 + Capacitor 8 (Android + PWA)

---

## 1. Estado general

| Área | Estado | Resumen verificado en el código |
|---|---|---|
| Identidad Android (`OILOAK` / `app.oiloak.android`) | Correcto | Coincide en `capacitor.config.ts`, `android/app/build.gradle`, `android/app/src/main/assets/capacitor.config.json`, `strings.xml` y `MainActivity.java`. |
| SDK Android (`min` / `compile` / `target`) | Correcto | `minSdkVersion 24`, `compileSdkVersion 36`, `targetSdkVersion 36` en `android/variables.gradle`. Cumple API 36 obligatorio en Google Play desde el 31 de agosto de 2026. |
| Permisos Android (`AndroidManifest.xml`) | Correcto | Declara solo `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` y `ACCESS_COARSE_LOCATION` (+ `AD_ID` que añade el SDK de AdMob en compilación). |
| Navegación, zoom y adaptación pantalla | Correcto | `MainActivity.java` fija `setTextZoom(100)`, `configChanges` gestiona rotación/teclado/tamaño, `StatusBar.overlaysWebView = false`, `Keyboard.resize = body`, y la app incluye escalado global S / M / L / XL. |
| Marca visible `FLOCK → OILOAK` | Correcto | No quedan referencias visibles a la marca **FLOCK** en `src/i18n/`, `index.html`, `vite.config.ts`, `metadata.json` ni recursos Android. (La palabra inglesa *flock* solo aparece como sustantivo común «rebaño/manada» en `en`). |
| Almacenamiento local y offline | Correcto | SQLite nativo (`@capacitor-community/sqlite`), Preferences (`@capacitor/preferences`) y Filesystem (`Directory.Data/flock-photos/`). Sin cuentas ni servidor propio del desarrollador. |
| Política de privacidad pública | Verificado en vivo | `https://cristianfactory.github.io/Frock2/privacy-policy.html` responde `HTTP/2 200` (`text/html; charset=utf-8`), idéntica a `docs/privacy-policy.html` y `public/privacy-policy.html`, con `0` menciones a `flock`. |
| Archivo `app-ads.txt` público | Verificado en vivo (sin confirmar en AdMob) | `https://cristianfactory.github.io/Frock2/app-ads.txt` responde `HTTP/2 200` (`text/plain; charset=utf-8`) con la línea exacta `google.com, pub-5760333663325751, DIRECT, f08c47fec0942fa0`. Falta confirmación real en AdMob Console. |
| AdMob UMP (consentimiento RGPD) | **Bloqueante externo** | Error reportado en dispositivo real: `Publisher misconfiguration: no form(s) configured for the input app ID`. Requiere publicar el mensaje RGPD en **AdMob Console → Privacidad y mensajes**. |
| Workflow AAB firmado | Preparado | `.github/workflows/android-release-aab.yml` compila `./gradlew bundleRelease`, verifica firma/certificado (`jarsigner` + `keytool`), valida estructura y paquete con `bundletool-all-1.18.3.jar`, y publica `OILOAK-Android-AAB`. |
| Workflow APK separado | Discrepancia en workspace | En este snapshot de workspace solo existe `.github/workflows/android-release-aab.yml`; no está presente `.github/workflows/android-release-apk.yml`. No se ha creado ni modificado ninguno. |
| Icono Play Store (`512 × 512`) | **Listo** | Generado en `docs/google-play/assets/oiloak-play-icon-512x512.png` (PNG RGB opaco, sin esquinas redondeadas). |
| Imagen destacada (`1024 × 500`) | **Listo** | Generada en `docs/google-play/assets/oiloak-feature-graphic-1024x500.png` (PNG RGB opaco, identidad OILOAK). |
| Capturas reales de teléfono (4–8) | **Pendiente manual** | No pueden generarse sin emulador/navegador real ni deben inventarse. Deben capturarse desde la app real OILOAK (modo demostración o datos ficticios). |

---

## 2. Problemas reales vs. recomendaciones

### Bloqueantes antes de solicitar publicación
1. **Publicar el mensaje de consentimiento RGPD (UMP) en Google AdMob Console** para `ca-app-pub-5760333663325751~9784636343`. Sin él, UMP devuelve `no form(s) configured` en EEE/Reino Unido/Suiza y los anuncios recompensados no se solicitan (por diseño seguro de `rewardedAdService.ts`).
2. **Obtener entre 4 y 8 capturas reales de teléfono** de OILOAK (sin reutilizar el mockup antiguo de `FLOCK` presente en `public/assets/aistudio/`).
3. **Ejecutar el workflow AAB firmado** (`.github/workflows/android-release-aab.yml`) cuando el propietario decida compilar y descargar el artefacto `OILOAK-Android-AAB`.
4. **Completar verificaciones en Play Console y AdMob Console**:
   - Tipo y fecha de creación de cuenta en Play Console (para saber si aplica la prueba cerrada obligatoria de **12 testers / 14 días**).
   - Verificación de identidad del desarrollador.
   - Vinculación de la app con Google Play en AdMob y comprobación real de `app-ads.txt`.

### Discrepancias documentales y mejoras opcionales (no bloqueantes para publicar)
- **`ANDROID_PLAY_RELEASE.md`**: omite `ACCESS_COARSE_LOCATION` en su listado de permisos, menciona `public/app-ads.txt` en lugar de `docs/app-ads.txt` y no documenta el workflow `.github/workflows/android-release-aab.yml`.
- **Doble enlace de privacidad en `src/screens/SettingsScreen.tsx`**: incluye tanto `https://cristianfactory.github.io/Frock2/privacy-policy.html` (línea 927) como `./privacy.html` local (línea 945).
- **`User-Agent` en `src/core/weather/weatherService.ts`**: envía `OILOAK/1.0 (https://app.oiloak.android; app.oiloak.android)` a MET Norway. Funciona como identificador, aunque en el futuro convendría usar una URL pública real (p. ej. la de GitHub Pages) y un correo de contacto.
- **Activos auxiliares antiguos**: `public/assets/images/` contiene 6 PNG placeholder de `1 × 1 px`; `public/favicon.ico` tiene formato interno JPEG (`933 × 933`); `public/assets/aistudio/` contiene un mockup antiguo llamado `Interfaz_m_vil_FLOCK_para_granjas_av_colas_...png`. No afectan al AAB compilado de forma visible para el usuario de la app, pero **no deben usarse** en la ficha de Google Play.
- **`android:allowBackup="true"`** en `AndroidManifest.xml`: permite copias automáticas de Android (Auto Backup). Aceptable para apps locales, aunque conviene tenerlo presente en soporte/privacidad.
- **`minifyEnabled false`** en `android/app/build.gradle`: sin ofuscación/reducción R8 en `release`. Opcional para futuras versiones si se desea reducir el peso del AAB.
- **Archivo auxiliar de fondo**: `src/assets/images/oiloak_banner_bg_1797794614291.jpg` se generó únicamente para componer la imagen destacada `docs/google-play/assets/oiloak-feature-graphic-1024x500.png` y no está importado en la app. No se ha eliminado ningún archivo existente.

---

## 3. Verificaciones técnicas realizadas (solo lectura)
- `capacitor.config.ts` vs `android/app/src/main/assets/capacitor.config.json`: coherentes (`app.oiloak.android`, `OILOAK`).
- `android/app/build.gradle`: `namespace = "app.oiloak.android"`, `applicationId "app.oiloak.android"`, `versionCode 1`, `versionName "1.0.0"`, `signingConfigs.release` lee `android/keystore.properties`.
- `android/gradle/wrapper/gradle-wrapper.properties`: Gradle `8.14.3` con AGP `8.13.0` (`android/build.gradle`).
- `src/core/ads/adConfig.ts`: IDs de producción exactos y conmutación automática a IDs de prueba solo en `development`/`test` (nunca en producción).
- `src/core/collection/collectionConfig.ts`: `totalBreeds: 50`, `unlockCostCredits: 10`, `initialCredits: 20`, `rewardedAdCredits: 1`.
