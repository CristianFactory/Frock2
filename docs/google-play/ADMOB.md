# OILOAK — Configuración de Google AdMob, `app-ads.txt` y Consentimiento UMP

## 1. Identificadores oficiales (verificados en código)

| Parámetro | Valor oficial | Ubicación en el repositorio |
|---|---|---|
| **Publisher ID** | `pub-5760333663325751` | `docs/app-ads.txt`, `public/app-ads.txt` |
| **App ID** | `ca-app-pub-5760333663325751~9784636343` | `android/app/src/main/AndroidManifest.xml`, `src/core/ads/adConfig.ts` |
| **Rewarded Ad Unit ID** | `ca-app-pub-5760333663325751/7482585256` | `src/core/ads/adConfig.ts` |
| **Formato integrado** | Exclusivamente **Vídeo recompensado** (`rewarded_video`) | Sin banners ni intersticiales |
| **Economía actual** | `+1` crédito por anuncio completado · `10` créditos por gallina · `20` créditos iniciales · `50` razas | `src/core/collection/collectionConfig.ts` |

> En desarrollo (`npm run dev`), `adConfig.ts` usa automáticamente los IDs oficiales de prueba de Google. En compilaciones de producción (`import.meta.env.PROD`) usa los IDs reales de OILOAK. **No modifiques estos identificadores.**

---

## 2. Estado de `app-ads.txt`

- **URL pública:** `https://cristianfactory.github.io/Frock2/app-ads.txt`
- **Archivo fuente en el repositorio:** `docs/app-ads.txt` (y copia idéntica en `public/app-ads.txt`).
- **Contenido exacto verificado:**
  ```
  google.com, pub-5760333663325751, DIRECT, f08c47fec0942fa0
  ```
- **Estado de accesibilidad:** **Verificado `HTTP/2 200` (`text/plain; charset=utf-8`)** en GitHub Pages.
- **Estado de validación en AdMob Console:** **PENDIENTE DE CONFIRMACIÓN POR EL PROPIETARIO.** *(Que el archivo responda `200` en GitHub Pages no confirma automáticamente que AdMob lo haya rastreado y marcado como «Autorizado»).*

### Importante sobre el dominio para `app-ads.txt`
- En la ficha de **Google Play Console → Configuración de la tienda → Datos de contacto → Sitio web**, introduce la URL del desarrollador en GitHub Pages: `https://cristianfactory.github.io/Frock2/` (no usar `flocksocial.app` ni inventar otro dominio).
- Una vez que OILOAK esté publicada o en prueba vinculada en Google Play y enlazada desde AdMob, el rastreador de AdMob buscará `app-ads.txt` en la raíz del dominio del desarrollador.
- **Matiz importante sobre subrutas de GitHub Pages (`github.io`):** Google AdMob busca `app-ads.txt` específicamente en el **subdominio completo** (`https://cristianfactory.github.io/app-ads.txt` vs `/Frock2/app-ads.txt`). Comprueba en **AdMob → Aplicaciones → OILOAK → app-ads.txt** si AdMob detecta automáticamente `/Frock2/app-ads.txt` o si requiere que el archivo también esté en el repositorio raíz de usuario `CristianFactory/cristianfactory.github.io` (`https://cristianfactory.github.io/app-ads.txt`). *No afirmes que está validado hasta que AdMob muestre estado verde / autorizado.*

---

## 3. Cómo solucionar el error de consentimiento UMP (acción manual en AdMob)

### Error detectado en dispositivo real
```
Publisher misconfiguration: Failed to read publisher's account configuration;
no form(s) configured for the input app ID.
Verify that you have configured one or more forms for this application and try again.
Received app ID: ca-app-pub-5760333663325751~9784636343.
```

### Causa real
El código de OILOAK (`rewardedAdService.ts`) llama correctamente a Google UMP (`requestConsentInfo()`). El error significa **únicamente** que en tu cuenta de Google AdMob **todavía no existe un formulario/mensaje RGPD publicado** asociado a la app `ca-app-pub-5760333663325751~9784636343`. **No requiere cambios de código.**

### Pasos exactos en AdMob Console
1. Inicia sesión en **https://apps.admob.com/** con la cuenta propietaria de `pub-5760333663325751`.
2. Ve a **Aplicaciones** y comprueba que existe **OILOAK** con ID `ca-app-pub-5760333663325751~9784636343` (cuando subas la app a Play Store, vincúlala desde *Configuración de la aplicación → Detalles de la tienda*).
3. En el menú izquierdo entra en **Privacidad y mensajes**.
4. Haz clic en **Reglamentos europeos (RGPD)** → **Crear mensaje** (o *Gestionar* si ya existe un borrador).
5. En **Seleccionar aplicaciones**, marca **OILOAK (`app.oiloak.android`)**.
6. En **URL de la política de privacidad**, introduce exactamente:
   ```
   https://cristianfactory.github.io/Frock2/privacy-policy.html
   ```
7. Configura el idioma principal (Español) y los idiomas adicionales deseados (Francés, Inglés).
8. Selecciona las opciones de consentimiento habituales (Consentir / Gestionar opciones; activar *No consentir* si procede según normativa europea) y revisa los socios publicitarios.
9. Pulsa **Publicar** *(asegúrate de que el estado pase a **Publicado / Activo**, no en borrador)*.
10. *(Opcional si distribuyes en EE. UU.)*: en **Privacidad y mensajes → Reglamentos estatales de EE. UU.**, crea y publica también el mensaje si corresponde.
11. Espera entre **15 y 30 minutos** (puede tardar un poco en propagarse) y prueba de nuevo en un teléfono Android real: al abrir *Conseguir créditos* o pulsar *Revisar privacidad*, UMP deberá cargar el formulario sin el error `Publisher misconfiguration`.

---

## 4. Tareas manuales pendientes en AdMob
- [ ] Confirmar que el mensaje **RGPD** esté **Publicado** y vinculado a `ca-app-pub-5760333663325751~9784636343`.
- [ ] Confirmar que el bloque recompensado `ca-app-pub-5760333663325751/7482585256` esté **Activo** (sin estado de prueba o pausa).
- [ ] Vincular OILOAK con su ficha de Google Play en **AdMob → Configuración de la aplicación** tras subir el primer AAB.
- [ ] Comprobar en **AdMob → Aplicaciones → Ver todas → app-ads.txt** si el archivo queda **Verificado/Autorizado** o si es necesario duplicar `app-ads.txt` en la raíz `cristianfactory.github.io`.
- [ ] Realizar una prueba real en móvil Android: aceptar consentimiento → ver vídeo completo (`+1` crédito) → cerrar vídeo antes de tiempo (`0` créditos) → reabrir *Opciones de privacidad* desde Ajustes.
