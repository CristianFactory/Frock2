# OILOAK — Contenido de la Aplicación (Google Play Console)

Guía paso a paso para completar cada sección de **Política → Contenido de la aplicación** en Google Play Console.

> Se distingue explícitamente qué información **ya está verificada**, qué debe **confirmar el propietario**, qué se **obtiene desde Play Console** y qué **falta preparar**.

---

## 1. Información de la aplicación
- **Nombre:** `OILOAK` *(ya definido)*
- **Package ID:** `app.oiloak.android` *(ya definido)*
- **Idioma predeterminado:** Español (España) — `es-ES` *(ya definido)*
- **Aplicación o juego:** **Aplicación**
- **Gratuita o de pago:** **Gratuita**
- **Declaraciones del programa:** Aceptar las políticas de desarrollador y leyes de exportación (acción del propietario en Play Console).

## 2. Ficha de Play Store
- Usar los textos revisados de `docs/google-play/STORE-LISTING.md` (español, francés, inglés y euskera).
- Subir `docs/google-play/assets/oiloak-play-icon-512x512.png` y `docs/google-play/assets/oiloak-feature-graphic-1024x500.png`.
- **Pendiente del propietario:** Capturar y subir 4–8 capturas reales de teléfono (ver `docs/google-play/RECURSOS-GRAFICOS.md`).

## 3. Política de privacidad
- **URL ya verificada y pública:** `https://cristianfactory.github.io/Frock2/privacy-policy.html`
- Responde `HTTP/2 200` y está alineada con `docs/privacy-policy.html`.

## 4. Acceso a la aplicación
- **Respuesta:** **Todas las funcionalidades están disponibles sin acceso especial** (no requiere inicio de sesión, cuenta, contraseña ni códigos).
- OILOAK funciona íntegramente sin registrarse y sin conexión.

## 5. Anuncios
- **Respuesta:** **Sí, mi aplicación contiene anuncios.**
- **Motivo:** La versión Android muestra **vídeos recompensados voluntarios** de Google AdMob (`ca-app-pub-5760333663325751/7482585256`) exclusivamente en la sección de colección para obtener `+1` crédito. No hay banners ni intersticiales.

## 6. Público objetivo y contenido
- **Público objetivo recomendado:** **18+** (o **16–17 y 18+** / **13+** si el propietario lo prefiere).
- **NO seleccionar menores de 13 años** salvo que se quiera cumplir la Política de Familias de Google Play y configurar anuncios aptos para niños (no es el propósito actual de OILOAK, que es una herramienta de gestión de gallineros).
- **¿Podría atraer involuntariamente a niños?** Responder **No** (es una app de gestión avícola y contabilidad de pequeños gallineros).

## 7. Clasificación de contenido (Cuestionario IARC)
- **Correo electrónico para notificaciones IARC:** `cristianmartinez.app@gmail.com` *(confirmar en Play Console)*.
- **Categoría del cuestionario:** **Utilidad, productividad, comunicación u otros**.
- **Respuestas basadas en el contenido real de la app:**
  - Violencia, sangre, contenido sexual, lenguaje soez, drogas, apuestas con dinero real: **No**.
  - Interacción directa entre usuarios / chat / contenido generado públicamente: **No**.
  - Compras digitales dentro de la app con dinero real: **No** (los créditos se consiguen solo viendo anuncios voluntarios o con el bono inicial de 20 créditos).
  - Compartir ubicación física precisa en tiempo real con otros usuarios: **No** (solo ubicación aproximada opcional para consultar el tiempo).
- *El resultado exacto de la clasificación (PEGI, ESRB, etc.) lo emite IARC automáticamente al enviar el cuestionario en Play Console.*

## 8. Seguridad de los datos (Data Safety)
- Seguir las respuestas detalladas en `docs/google-play/DATA-SAFETY.md`.

## 9. ID de publicidad (`AD_ID`)
- **¿Tu aplicación utiliza un ID de publicidad?** **Sí.**
- **Motivo:** El SDK de Google Mobile Ads (`@capacitor-community/admob`) incluye `com.google.android.gms.permission.AD_ID` en el manifiesto compilado.
- **Finalidades a marcar:** **Publicidad o marketing** · **Análisis** · **Prevención de fraude, seguridad y cumplimiento**.

## 10. Permisos sensibles
- `ACCESS_COARSE_LOCATION`: ubicación aproximada **opcional** para la previsión meteorológica del corral (el usuario puede denegarla y usar ciudad manual). No se usa `ACCESS_FINE_LOCATION` ni ubicación en segundo plano (`ACCESS_BACKGROUND_LOCATION`).
- `POST_NOTIFICATIONS`: recordatorios **locales** opcionales (Android 13+).
- `RECEIVE_BOOT_COMPLETED`: reprogramar recordatorios locales tras reiniciar el móvil.
- No se solicitan permisos de cámara, galería completa, contactos, SMS, llamadas, micrófono, almacenamiento total ni servicios en primer plano.
- **Confirmar en Play Console** que no aparece ninguna declaración inesperada de permisos fusionados por plugins de Capacitor al subir el primer `.aab`.

## 11. Otras declaraciones de Play Console (rápidas)
| Apartado | Respuesta real |
|---|---|
| Aplicaciones de noticias | **No** |
| Seguimiento de contactos COVID-19 / estado | **No** |
| Aplicaciones gubernamentales | **No** |
| Funciones financieras (banca, préstamos, cripto, pagos reales) | **No** (solo anotación contable local del corral) |
| Aplicaciones de salud (humana) | **No** (las notas de salud son veterinarias/domésticas del gallinero) |

## 12. Países, regiones y precio
- **Precio:** **Gratuita** (una vez publicada como gratuita no puede cambiarse a de pago).
- **Países y regiones:** **Confirmar por el propietario** (p. ej. España y resto de países de la UE/EEE, Francia, Portugal, Latinoamérica y países angloparlantes; recuerda que si distribuyes en EEE/UK/CH es imprescindible haber publicado el formulario UMP/RGPD en AdMob).

## 13. Pruebas internas, cerradas y producción
- **Pruebas internas:** Recomendado subir primero el `app-release.aab` a la pista *Pruebas internas* (hasta 100 testers, sin revisión previa completa) para verificar instalación, anuncios, consentimiento UMP y permisos fusionados.
- **Pruebas cerradas (requisito condicional):**
  - En Google Play, las cuentas **personales creadas después del 13 de noviembre de 2023** deben superar una **prueba cerrada con al menos 12 testers suscritos de forma continua durante 14 días** antes de poder solicitar acceso a *Producción*.
  - Las cuentas de **organización** (y las personales anteriores a esa fecha) están **exentas**.
  - **Acción del propietario:** Comprobar en el *Panel de control* de Play Console si aparece el bloque *Producción* bloqueado pidiendo 12 testers / 14 días.
- **Verificación de identidad del desarrollador:** Debe completarse dentro de Play Console si aún está pendiente (dato privado de la cuenta; no visible desde el repositorio).
