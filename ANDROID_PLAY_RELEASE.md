# OILOAK — Guía de Compilación Android (APK y AAB para Google Play)

Este proyecto está configurado con **Capacitor 8** sobre la aplicación **OILOAK** manteniendo intacta la versión PWA (`vite-plugin-pwa`).

## Identificadores y Configuración Nativa

- **Package ID (`applicationId`):** `app.oiloak.android`
- **Nombre de la aplicación:** `OILOAK`
- **Versión SDK:** `minSdkVersion 24` (Android 7.0) · `targetSdkVersion 36` / `compileSdkVersion 36` (Android 16)
- **AdMob App ID (`AndroidManifest.xml`):** `ca-app-pub-5760333663325751~9784636343`
- **AdMob Rewarded Video Unit ID:** `ca-app-pub-5760333663325751/7482585256`
  - **Tipo:** `rewarded_video` (solo anuncios voluntarios recompensados; sin banners ni intersticiales)
  - **Emplazamiento:** `collection_earn_credits` (modal voluntario de créditos)
  - **Consentimiento UMP (EEE/Reino Unido/Suiza):** `@capacitor-community/admob` incluye Google User Messaging Platform (`requestConsentInfo` / `showConsentForm` / `showPrivacyOptionsForm`). Si UMP no ha resuelto `canRequestAds === true`, `rewardedAdService.ts` bloquea la inicialización de AdMob y las solicitudes de anuncios sin bloquear el resto de OILOAK.
  - Nota: en entornos de desarrollo (`npm run dev`), `rewardedAdService.ts` usa automáticamente los IDs oficiales de prueba de Google AdMob; en compilaciones de producción (`import.meta.env.PROD`) utiliza los IDs reales de OILOAK.

## Requisitos en tu máquina local

En el entorno de generación web no hay JDK ni Android SDK instalados. Para compilar el APK de pruebas o el AAB firmado en tu ordenador necesitas:

1. **Node.js 22+** y **npm 10+**
2. **Java JDK 21** (incluido en Android Studio)
3. **Android Studio** con Android SDK Platform **API 36** y Android SDK Build-Tools instalados

## 1. Sincronizar el código web con Android

Cada vez que modifiques código React/TypeScript o recursos web:

```bash
npm install
npm run cap:sync
```

Esto ejecuta `npm run build` (generando `dist/`) y copia el paquete actualizado dentro de `android/app/src/main/assets/public` además de sincronizar los plugins nativos.

Para abrir el proyecto en Android Studio:

```bash
npm run cap:android
```

## 2. Generar un APK de depuración (pruebas internas)

Desde la carpeta `android/`:

```bash
cd android
./gradlew assembleDebug
```

El APK se generará en:
`android/app/build/outputs/apk/debug/app-debug.apk`

## 3. Configurar firma de lanzamiento y generar AAB para Google Play

**Nunca subas archivos `.keystore`, `.jks` ni `keystore.properties` al repositorio** (ya están excluidos en `.gitignore` y `android/.gitignore`).

### Paso A: Crear tu almacén de claves de lanzamiento (una sola vez)

```bash
keytool -genkey -v -keystore flock-release-key.keystore -alias flock -keyalg RSA -keysize 2048 -validity 10000
```

Guarda `flock-release-key.keystore` y sus contraseñas en un gestor de contraseñas seguro (si las pierdes, no podrás actualizar la app en Google Play a menos que uses Play App Signing).

### Paso B: Crear `android/keystore.properties`

Crea el archivo `android/keystore.properties` (ignorado por Git) con tus credenciales reales:

```properties
storeFile=flock-release-key.keystore
storePassword=TU_CONTRASEÑA_DEL_KEYSTORE
keyAlias=flock
keyPassword=TU_CONTRASEÑA_DE_LA_CLAVE
```

### Paso C: Compilar el Android App Bundle (.aab) firmado

```bash
npm run cap:sync
cd android
./gradlew bundleRelease
```

El bundle firmado listo para subir a Google Play Console estará en:
`android/app/build/outputs/bundle/release/app-release.aab`

Recuerda incrementar `versionCode` y `versionName` en `android/app/build.gradle` antes de cada nueva versión publicada.

## 4. Permisos declarados en `AndroidManifest.xml`

Solo se declaran los permisos estrictamente necesarios:
- `INTERNET` y `ACCESS_NETWORK_STATE`: necesarios para cargar anuncios recompensados voluntarios de AdMob cuando haya conexión. Toda la gestión de granja y colección funciona offline.
- `POST_NOTIFICATIONS`: necesario en Android 13+ para mostrar recordatorios locales si el usuario los activa voluntariamente.
- `RECEIVE_BOOT_COMPLETED`: permite conservar los recordatorios locales programados tras reiniciar el dispositivo.

## 5. Arquitectura de Almacenamiento Nativo (Android)

- **SQLite nativo (`@capacitor-community/sqlite`, esquema v11):** gallineros, grupos, gallinas, historial, producción de huevos, autoconsumo, roturas, clientes, pedidos, ventas, pagos, gastos, planes de entrega, salud, botiquín, alimentación, agua y recordatorios.
- **Capacitor Preferences:** ajustes, idioma, tema, diseño del Dashboard, preferencias de notificaciones, créditos, colección de razas y estado de migración (`flock:sqlite_migration_v1`, conservando una copia de seguridad previa).
- **Capacitor Filesystem (`Directory.Data/flock-photos/`):** fotografías redimensionadas a máximo `1024px` (JPEG); en SQLite (`hens.photo_uri`) solo se almacena la ruta relativa, nunca Base64.

## 6. Lista previa antes de enviar a Google Play Console

1. Subir y verificar el archivo `public/app-ads.txt` en la web del desarrollador asociada a la ficha de Google Play.
2. En **Google AdMob Console > Privacidad y mensajes**, publicar el mensaje de consentimiento **RGPD / Reglamentos europeos (EEE, Reino Unido y Suiza)** (y, si distribuyes en EE. UU., el mensaje estatal correspondiente) vinculando tu URL pública de Política de Privacidad para que el SDK UMP muestre el formulario cuando corresponda.
3. Verificar el estado del ID de aplicación (`ca-app-pub-5760333663325751~9784636343`) y bloque bonificado (`ca-app-pub-5760333663325751/7482585256`) y enlazar la app con Google Play una vez subida la primera versión de pruebas.
4. Completar en **Google Play Console > Contenido de la aplicación**:
   - **Política de privacidad:** URL pública accesible con detalle sobre almacenamiento local de granja, notificaciones opcionales, ubicación aproximada opcional del tiempo y publicidad voluntaria con Google AdMob + UMP.
   - **Anuncios:** declarar que la app **contiene anuncios** (vídeos recompensados voluntarios).
   - **ID de publicidad (`AD_ID`):** declarar **Sí** y marcar «Publicidad o marketing» (el SDK de Google Mobile Ads combina `com.google.android.gms.permission.AD_ID` en el manifiesto compilado).
   - **Seguridad de los datos (Data Safety):** declarar los datos tratados por el SDK de Google Mobile Ads (identificadores de dispositivo / publicidad, interacciones con anuncios y diagnósticos de la app para publicidad/análisis) indicando que los datos de granja se guardan únicamente en local en el dispositivo (salvo copia JSON exportada manualmente por el usuario o consulta meteorológica aproximada opcional).
5. Probar en un dispositivo Android físico (incluida prueba con geografía EEE en UMP):
   - Persistencia de datos tras cerrar completamente y reabrir la app.
   - Migración de Preferences → SQLite sin pérdida de datos y fotos visibles en `flock-photos/`.
   - Exportación e importación de copias de seguridad JSON (con fotos portables).
   - Consentimiento UMP: aceptar, rechazar/limitar (bloquea solicitudes de anuncios) y reabrir «Opciones de privacidad de anuncios» desde **Ajustes**.
   - Anuncio bonificado completo (`+1` crédito) y cierre anticipado (`0` créditos).
   - Notificaciones locales diarias y semanales (L/X/V/D) con la app cerrada y su detención inmediata al desbloquear una nueva gallina.
