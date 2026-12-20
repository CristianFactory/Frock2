# OILOAK — Checklist Final de Publicación en Google Play Console

Lista ordenada por prioridad para completar la primera publicación de **OILOAK (`app.oiloak.android` · `1.0.0`)** sin errores evitables.

---

## Prioridad 1 — Bloqueantes externos (hacer antes de enviar a revisión)

- [ ] **AdMob UMP (RGPD)**: entrar en **AdMob → Privacidad y mensajes → Reglamentos europeos**, crear y **publicar** el mensaje vinculado a `ca-app-pub-5760333663325751~9784636343` con la URL `https://cristianfactory.github.io/Frock2/privacy-policy.html` (ver `ADMOB.md`).
- [ ] **Capturas de pantalla reales**: capturar entre 4 y 8 pantallas reales del teléfono en modo demostración/datos ficticios siguiendo `RECURSOS-GRAFICOS.md`.
- [ ] **Verificación de identidad y tipo de cuenta en Play Console**: comprobar si la cuenta está verificada y si es **personal creada tras el 13/11/2023** (en cuyo caso exigirá **prueba cerrada: ≥ 12 testers suscritos 14 días seguidos** antes de *Producción*).
- [ ] **Generar AAB firmado**: cuando estés listo, ejecutar manualmente en GitHub Actions el workflow **`.github/workflows/android-release-aab.yml`** (`OILOAK Android AAB`) y descargar el artefacto **`OILOAK-Android-AAB`** (`app-release.aab`).

---

## Prioridad 2 — Configuración dentro de Google Play Console

- [ ] **Crear la app** (o verificar la ficha existente): Nombre `OILOAK`, idioma predeterminado `es-ES`, tipo *Aplicación*, *Gratuita*.
- [ ] **Subir recursos gráficos listos**:
  - Icono `512 × 512`: `docs/google-play/assets/oiloak-play-icon-512x512.png`
  - Imagen destacada `1024 × 500`: `docs/google-play/assets/oiloak-feature-graphic-1024x500.png`
  - 4–8 capturas reales de teléfono.
- [ ] **Completar Ficha de Play Store** en los 4 idiomas usando `STORE-LISTING.md` (`es`, `fr`, `en`, `eu`).
- [ ] **Configurar Datos de contacto de la tienda**:
  - Correo: `cristianmartinez.app@gmail.com` (o el que decidas mostrar).
  - Sitio web del desarrollador: `https://cristianfactory.github.io/Frock2/`
- [ ] **Completar todos los formularios de Contenido de la aplicación** (ver `APP-CONTENT.md`):
  - [ ] Política de privacidad (`https://cristianfactory.github.io/Frock2/privacy-policy.html`).
  - [ ] Acceso a la aplicación (*sin acceso especial*).
  - [ ] Anuncios (*Sí, contiene anuncios*).
  - [ ] Público objetivo (*18+* recomendado; no dirigido a menores).
  - [ ] Clasificación de contenido (*cuestionario IARC*).
  - [ ] Seguridad de los datos (**Data Safety**, ver `DATA-SAFETY.md`).
  - [ ] Declaración de **ID de publicidad (`AD_ID`)** (*Sí — Publicidad/marketing, Análisis, Prevención de fraude*).
  - [ ] Revisar permisos sensibles fusionados al subir el primer `.aab`.
- [ ] **Seleccionar países y regiones** de distribución (tener presente que EEE/UK/CH requieren el mensaje UMP publicado).

---

## Prioridad 3 — Pruebas y validación final en dispositivo real

- [ ] Subir `app-release.aab` a **Pruebas internas** en Play Console y confirmar que Play acepta `app.oiloak.android`, `versionCode 1`, `versionName 1.0.0` y **API objetivo 36**.
- [ ] Instalar desde Google Play en un móvil Android físico y comprobar:
  - [ ] Arranque, icono con aire adecuado y sin referencias visibles a `FLOCK`.
  - [ ] Guía de bienvenida (9 pantallas, menú modular y tamaño S/M/L/XL).
  - [ ] Alta de huevos, gallinas, alimentación, autoconsumo, salud, clientes, pedidos (con vista de huevos disponibles) y estadísticas.
  - [ ] Persistencia tras cerrar y reabrir la app y funcionamiento en modo avión (offline).
  - [ ] Exportación e importación de copia de seguridad JSON.
  - [ ] Consentimiento UMP (sin error `Publisher misconfiguration`) + anuncio recompensado completo (`+1` crédito) + cierre anticipado (`0` créditos) + botón *Opciones de privacidad* en Ajustes.
  - [ ] Notificaciones locales opcionales y ubicación aproximada opcional del tiempo.
- [ ] Si la cuenta es personal nueva, completar **Prueba cerrada (mínimo 12 testers suscritos de forma continua durante 14 días)** y enviar la solicitud de acceso a *Producción*.

---

## Prioridad 4 — AdMob tras vincular la app

- [ ] En **AdMob → Aplicaciones → OILOAK**, vincular la ficha de Google Play una vez publicada o visible en prueba.
- [ ] Verificar que el bloque recompensado `ca-app-pub-5760333663325751/7482585256` esté activo.
- [ ] Comprobar el estado de **`app-ads.txt`** en AdMob Console (confirmar si valida `/Frock2/app-ads.txt` o si requiere publicarlo también en `https://cristianfactory.github.io/app-ads.txt`).

---

## Prioridad 5 — Tareas técnicas opcionales para futuras versiones (no bloqueantes para v1.0.0)

- [ ] Actualizar `ANDROID_PLAY_RELEASE.md` para documentar `ACCESS_COARSE_LOCATION`, `docs/app-ads.txt` y el workflow `android-release-aab.yml`.
- [ ] Valorar si mantener o unificar los dos enlaces de privacidad de `SettingsScreen.tsx` (URL pública vs `./privacy.html` local).
- [ ] Valorar actualizar el `User-Agent` de MET Norway en `weatherService.ts` con una URL pública real.
- [ ] Decidir si mantener `android:allowBackup="true"` y si activar `minifyEnabled true` (R8) en una futura versión `1.0.1+`.
- [ ] Añadir en GitHub `.github/workflows/android-release-apk.yml` si necesitas un workflow separado para APK (actualmente solo está presente `android-release-aab.yml` en este workspace).

---

## Recordatorio antes de futuras actualizaciones
Para cada nueva subida a Google Play después de la `1.0.0`:
1. Incrementar `versionCode` (1 → 2 → 3…) y `versionName` en `android/app/build.gradle`.
2. Usar **exactamente la misma clave de firma** (`FLOCK_KEYSTORE_*`).
3. Ejecutar `.github/workflows/android-release-aab.yml`.
