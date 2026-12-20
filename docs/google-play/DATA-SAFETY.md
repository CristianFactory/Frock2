# OILOAK — Guía para Seguridad de los Datos (Data Safety)

Basado directamente en la inspección del código real de OILOAK (`AndroidManifest.xml`, `src/core/ads/rewardedAdService.ts`, `src/core/weather/weatherService.ts`, `src/core/notifications/`, `src/core/database/` y `src/core/backup/`).

> **Importante:** No declares que «la aplicación no recopila ni comparte ningún dato». Aunque los datos de gestión del gallinero se guardan únicamente en local, **el SDK de Google Mobile Ads (AdMob) y los servicios meteorológicos opcionales sí transmiten datos a terceros**.

---

## 1. Separación real de datos en OILOAK

### A. Datos almacenados ÚNICAMENTE en el dispositivo (NO salen al desarrollador)
- Gallineros, grupos de gallinas, fichas individuales y fotografías (`Directory.Data/flock-photos/`).
- Registros de puesta de huevos, roturas y autoconsumo.
- Alimentación, stock de pienso, agua, salud, tratamientos y botiquín.
- Clientes, pedidos, entregas, ventas, pagos, ingresos, gastos y recordatorios.
- Ajustes de la app (idioma, tema, tamaño de interfaz S/M/L/XL, diseño modular), saldo de créditos y colección de 50 razas.
- Copias de seguridad JSON exportadas manualmente por el usuario (solo salen del dispositivo si el usuario decide compartirlas o guardarlas en otro servicio).
- **Motor:** SQLite nativo (`@capacitor-community/sqlite`), Preferences (`@capacitor/preferences`) y Filesystem (`@capacitor/filesystem`). **No hay cuentas de usuario ni servidor propio del desarrollador.**

### B. Datos transmitidos a proveedores externos (solo cuando se usa la función)
1. **Servicios meteorológicos (opcionales, desactivados hasta que el usuario los configura)** — `src/core/weather/weatherService.ts`:
   - **OpenWeatherMap** (`api.openweathermap.org`), **MET Norway** (`api.met.no`) y **BigDataCloud** (`api.bigdatacloud.net`).
   - Reciben las **coordenadas aproximadas redondeadas** (`roundCoord` a 3 decimales, ~100 m) o el nombre de la localidad buscada, además de datos técnicos de conexión (**dirección IP**).
   - El permiso `ACCESS_COARSE_LOCATION` solo se solicita si el usuario pulsa «Detectar mi zona ahora».
2. **Notificaciones locales** (`@capacitor/local-notifications`):
   - Se programan **únicamente en el dispositivo** (`POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`). No utilizan Firebase Cloud Messaging ni servidores push.

### C. Datos recopilados/compartidos por SDK de terceros (Google Mobile Ads / AdMob + UMP)
Según la [documentación oficial de Google para Data Safety de Mobile Ads SDK](https://developers.google.com/admob/android/privacy/play-data-disclosure), la versión Android integra `@capacitor-community/admob@8.5.1` (Google Mobile Ads SDK + UMP), que puede recopilar y compartir automáticamente al inicializar/solicitar anuncios o consentimiento:
- **Dirección IP** (que puede utilizarse para estimar la **ubicación aproximada**).
- **Identificadores del dispositivo u otros identificadores** (incluido el **ID de publicidad de Android**, `AD_ID`, y otros IDs de instancia/SDK).
- **Interacciones con la aplicación / anuncios** (impresiones, toques, finalización de anuncio recompensado).
- **Registros de fallos y diagnósticos / rendimiento** (métricas técnicas del SDK de anuncios y prevención de fraude).

*(En la versión web/PWA no se ejecuta el SDK nativo de AdMob).*

---

## 2. Respuestas guía para el formulario Data Safety de Play Console

### Preguntas iniciales
| Pregunta | Respuesta recomendada | Motivo real |
|---|---|---|
| ¿Tu aplicación recopila o comparte alguno de los tipos de datos de usuario obligatorios? | **Sí** | Por el SDK de Google Mobile Ads (AdMob/UMP) y, opcionalmente, la consulta meteorológica. |
| ¿Todos los datos de usuario recopilados por tu aplicación se cifran en tránsito? | **Sí** | Todas las llamadas (`api.openweathermap.org`, `api.met.no`, `api.bigdatacloud.net`, Google Mobile Ads y UMP) usan **HTTPS/TLS**. |
| ¿Ofreces una forma para que los usuarios soliciten la eliminación de sus datos? | Revisar según texto vigente de Play Console (no hay cuentas de usuario) | OILOAK **no permite crear cuentas**; todos los datos de gestión se borran desde la app o desinstalándola / borrando datos de Android. Los datos del SDK de Google se gestionan vía Google/UMP. |

### Tipos de datos a marcar

#### 1. Ubicación → **Ubicación aproximada**
- **¿Recopilado?** Sí (opcional — función meteorológica y estimación general por IP del SDK de AdMob).
- **¿Compartido?** Sí (con Google Mobile Ads y, si el usuario activa la meteo, con el proveedor meteorológico correspondiente).
- **¿Tratado de forma efímera?** No (AdMob puede retener registros según su política; en OILOAK se guarda localmente en caché 3 h para la previsión).
- **¿Obligatorio u opcional?** **Opcional** (el usuario puede denegar el permiso de ubicación y/o no usar el tiempo; la meteo también admite ciudad manual).
- **Finalidad:** Funcionalidad de la aplicación (previsión meteorológica) · Publicidad o marketing y Prevención de fraude/seguridad (AdMob).

#### 2. Actividad en la aplicación → **Interacciones con la aplicación**
- **¿Recopilado y compartido?** Sí (SDK de Google Mobile Ads: visualización, interacción y finalización de anuncios recompensados).
- **¿Obligatorio u opcional?** Depende del consentimiento y de si el usuario inicia anuncios recompensados en Android (se recomienda marcar según la guía oficial vigente de Google Mobile Ads; revisar al final si el SDK inicializa UMP/Ads automáticamente).
- **Finalidad:** Publicidad o marketing · Análisis · Prevención de fraude, seguridad y cumplimiento.

#### 3. Información y rendimiento de la aplicación → **Registros de fallos** y **Diagnósticos**
- **¿Recopilado y compartido?** Sí (SDK de Google Mobile Ads / UMP).
- **Finalidad:** Análisis · Prevención de fraude, seguridad y cumplimiento · Funcionalidad de la aplicación (publicidad).

#### 4. Identificadores del dispositivo u otros identificadores
- **¿Recopilado y compartido?** Sí (Google Mobile Ads SDK: `AD_ID` / IDs de dispositivo y app).
- **Finalidad:** Publicidad o marketing · Análisis · Prevención de fraude, seguridad y cumplimiento.

### Tipos de datos que **NO** deben marcarse (salvo que cambie la app)
- Nombre, correo electrónico, dirección física, teléfono del usuario (no hay registro de cuenta ni envío al desarrollador). *(Los datos de clientes que el propio usuario escribe se guardan solo localmente en el dispositivo).*
- Fotos y vídeos (se guardan solo en `Directory.Data/flock-photos/` en el dispositivo; no se suben a servidores).
- Datos financieros de usuario (no hay compras dentro de la app ni pasarelas de pago; las ventas anotadas son registros locales).
- Contactos, SMS, micrófono, salud del usuario.

> **Importante:** Antes de enviar el formulario, contrasta las casillas exactas con la versión más reciente de la guía oficial de Google:  
> `https://developers.google.com/admob/android/privacy/play-data-disclosure`
> porque Google exige declarar el comportamiento del SDK de Mobile Ads incluido en el AAB.
