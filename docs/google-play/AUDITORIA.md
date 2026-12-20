# Auditoría de preparación — OILOAK

**Repositorio:** CristianFactory/Frock2 · **Rama auditada:** main  
**Fecha:** 20 de diciembre de 2026  
**Alcance:** revisión documental basada en la auditoría técnica comunicada y en los archivos inspeccionados. No sustituye una validación dentro de Play Console o AdMob.

## Resumen ejecutivo

La identidad Android y la integración básica de AdMob están configuradas de forma coherente. La aplicación usa Capacitor 8, React y Vite; el package ID es `app.oiloak.android`, el nombre es OILOAK y la versión inspeccionada es 1.0.0 (versionCode 1). El SDK objetivo y de compilación es 36; minSdk es 24.

El archivo de autorización publicitaria y la política de privacidad están publicados mediante GitHub Pages. Su accesibilidad HTTP se informó como comprobada, pero la aceptación del archivo por el rastreador de AdMob debe confirmarse en la cuenta.

## Verificado en los archivos

- `capacitor.config.ts`, Gradle, configuración Android empaquetada y recursos de nombre: identidad OILOAK / `app.oiloak.android`.
- `android/variables.gradle`: minSdk 24, compileSdk 36, targetSdk 36.
- `AndroidManifest.xml`: permisos INTERNET, ACCESS_NETWORK_STATE, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED y ACCESS_COARSE_LOCATION; el SDK de anuncios puede añadir AD_ID mediante su manifiesto.
- App ID AdMob: `ca-app-pub-5760333663325751~9784636343`.
- Rewarded Ad Unit ID: `ca-app-pub-5760333663325751/7482585256`.
- Configuración de recompensas: un crédito por anuncio completado, diez créditos por desbloqueo, veinte créditos iniciales.
- `docs/app-ads.txt` y `public/app-ads.txt`: línea de publisher coincidente.
- `docs/privacy-policy.html` y `public/privacy-policy.html`: política de OILOAK.
- Workflow AAB presente: `.github/workflows/android-release-aab.yml`.

## Pendientes que requieren acción del propietario

1. Crear y publicar en AdMob el mensaje de consentimiento aplicable al EEE/Reino Unido/Suiza para el App ID correcto; el error UMP comunicado indica que no hay formulario configurado.
2. Confirmar en AdMob que el archivo app-ads.txt aparece reconocido/ autorizado. La respuesta HTTP 200 solo demuestra que el archivo es accesible.
3. Completar recursos de ficha: imagen destacada 1024×500 e, idealmente, entre 4 y 8 capturas reales de teléfono. No reutilizar el mockup antiguo de FLOCK.
4. Revisar el icono de ficha: usar un original cuadrado de 512×512 sin esquinas redondeadas preaplicadas. El recurso maskable existente puede servir de base tras comprobar el arte.
5. Completar Data safety y App content según el comportamiento efectivo de los SDK y de las funciones activadas.
6. Confirmar el tipo y fecha de creación de la cuenta Play Console para determinar el requisito de prueba cerrada.
7. Elegir y verificar el correo de soporte que se mostrará públicamente.

## Observaciones no bloqueantes

- La auditoría previa informó de que `ANDROID_PLAY_RELEASE.md` estaba desactualizado; se actualiza con esta documentación.
- La auditoría previa informó que en el workspace solo se encontró el workflow AAB. No se debe asumir que existe un workflow APK.
- Se detectó una referencia de privacidad duplicada en SettingsScreen y recursos auxiliares placeholder; no se modifican en esta fase.
- La política de privacidad describe los tratamientos conocidos; debe compararse con la versión final y con las declaraciones de cada SDK antes de enviar Data safety.

## Fuera de alcance

No se han generado APK/AAB, no se han ejecutado builds, tests ni GitHub Actions y no se han modificado código, identificadores, secretos o configuración de anuncios. Esta carpeta contiene documentación de preparación, no una aprobación de Google.
