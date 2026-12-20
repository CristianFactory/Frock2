# OILOAK — Guía Android y preparación para Google Play

## Identidad de la aplicación

- Nombre: **OILOAK**
- Package ID / applicationId: `app.oiloak.android`
- Versión auditada: `1.0.0` (versionCode `1`)
- Tecnología: React + Vite + Capacitor 8.
- SDK auditado: minSdk 24, compileSdk 36, targetSdk 36.

No cambies el package ID, la clave de firma ni los secretos existentes. Antes de cada actualización publicada, incrementa versionCode siguiendo el procedimiento normal de Android.

## Identificadores AdMob

- App ID: `ca-app-pub-5760333663325751~9784636343`
- Rewarded Ad Unit ID: `ca-app-pub-5760333663325751/7482585256`
- Publisher ID: `pub-5760333663325751`

La integración auditada utiliza anuncios voluntarios recompensados. La configuración de colección concede un crédito por anuncio completado, diez créditos por desbloqueo y veinte créditos iniciales.

## Política de privacidad y app-ads.txt

Política pública:
https://cristianfactory.github.io/Frock2/privacy-policy.html

Archivo app-ads.txt público:
https://cristianfactory.github.io/Frock2/app-ads.txt

Contenido esperado de app-ads.txt:

```text
google.com, pub-5760333663325751, DIRECT, f08c47fec0942fa0
```

Los archivos de origen se mantienen en `docs/` y `public/`. La auditoría informó que ambas URL públicas respondían HTTP 200 y que app-ads.txt contenía la línea esperada. Esto no confirma por sí solo que AdMob haya reconocido el archivo.

**No utilizar flocksocial.app. No es un dominio del proyecto.**

## Consentimiento UMP

Se informó de un error UMP indicando que no hay formularios configurados para el App ID. Debe resolverse en AdMob > Privacidad y mensajes: crear, asociar al App ID correcto y publicar el formulario aplicable a las regiones de distribución. No es un problema que se deba intentar resolver cambiando los identificadores de la app.

## Permisos Android auditados

La auditoría identificó INTERNET, ACCESS_NETWORK_STATE, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED y ACCESS_COARSE_LOCATION. El SDK de Google Mobile Ads puede incorporar AD_ID mediante su manifiesto.

- INTERNET / ACCESS_NETWORK_STATE: conectividad para servicios opcionales y publicidad.
- POST_NOTIFICATIONS: recordatorios locales si el usuario los activa.
- RECEIVE_BOOT_COMPLETED: restauración de recordatorios tras reiniciar.
- ACCESS_COARSE_LOCATION: función meteorológica opcional.

Comprueba siempre el manifiesto fusionado de la versión final antes de describir los permisos en Play Console.

## Almacenamiento y funcionamiento offline

La auditoría describe SQLite local para registros de gestión, Preferences para ajustes y estado, y Filesystem para fotografías/copias. La aplicación no requiere cuenta para las funciones principales. Las consultas meteorológicas y los anuncios recompensados requieren conexión.

## Generación del Android App Bundle

El repositorio contiene el workflow:

`.github/workflows/android-release-aab.yml`

Este es el workflow destinado a generar el AAB firmado para Google Play. Utiliza los secretos de firma existentes `FLOCK_KEYSTORE_BASE64`, `FLOCK_KEYSTORE_PASSWORD`, `FLOCK_KEY_ALIAS` y `FLOCK_KEY_PASSWORD`. Los nombres históricos de los secretos no deben cambiarse como parte de esta documentación.

No se deben crear claves nuevas ni subir archivos keystore o propiedades de firma al repositorio. Ejecuta el workflow solo cuando el propietario lo solicite expresamente y después de revisar los cambios pendientes.

La auditoría del 20 de diciembre de 2026 informó que el workflow APK no estaba presente en el workspace revisado. No se debe asumir que existe un workflow APK independiente sin comprobarlo en GitHub.

## Lista de preparación para Google Play

1. Confirmar en AdMob el estado de app-ads.txt.
2. Crear y publicar el formulario UMP correspondiente.
3. Completar la ficha de Play Store y aportar icono, imagen destacada y capturas reales.
4. Completar App content, clasificación de contenido y Data safety con respuestas basadas en la versión final.
5. Confirmar el tipo y fecha de creación de la cuenta Play Console para determinar si se exige prueba cerrada.
6. Verificar la identidad del desarrollador y los datos de contacto.
7. Subir el AAB firmado y revisar los avisos de Play Console.

## Documentación ampliada

La documentación de preparación se encuentra en `docs/google-play/`:

- `AUDITORIA.md`
- `STORE-LISTING.md`
- `DATA-SAFETY.md`
- `APP-CONTENT.md`
- `PRIVACIDAD.md`
- `ADMOB.md`
- `RECURSOS-GRAFICOS.md`
- `CHECKLIST-PUBLICACION.md`

## Límites de esta guía

Esta documentación no certifica que Google haya aprobado la app, que AdMob haya validado app-ads.txt ni que UMP esté operativo. No se han ejecutado builds, tests, GitHub Actions ni procesos de publicación al preparar estos documentos.
