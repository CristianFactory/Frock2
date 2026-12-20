# OILOAK — Revisión de Privacidad y Textos Legales (RGPD)

## 1. Estado de la política publicada

| Comprobación | Resultado |
|---|---|
| URL oficial | `https://cristianfactory.github.io/Frock2/privacy-policy.html` |
| Accesibilidad pública verificada | **HTTP/2 200** (`text/html; charset=utf-8`) vía GitHub Pages |
| Sincronización local | `docs/privacy-policy.html` y `public/privacy-policy.html` son **idénticos** |
| Referencias residuales a `FLOCK` | **0 ocurrencias** (comprobado en archivo local y en URL pública) |
| Identificación de la app | **OILOAK** (`app.oiloak.android`) |
| Responsable y contacto | **Cristian Martinez** · `cristianmartinez.app@gmail.com` |
| Fecha de actualización visible | `18 de diciembre de 2026` |

## 2. Cobertura real frente al código de OILOAK

| Tema exigido | Cubierto en `privacy-policy.html` | Correspondencia con el código |
|---|---|---|
| Almacenamiento local sin cuenta | Sí (Sección 2) | SQLite + Preferences + Filesystem (`Directory.Data/flock-photos/`). |
| Copias de seguridad manuales | Sí (Sección 3) | Exportación/importación JSON portable; no se envía al desarrollador. |
| Ubicación aproximada opcional | Sí (Sección 4) | `ACCESS_COARSE_LOCATION` solo si el usuario solicita detectar su zona en Meteorología. |
| Proveedores meteorológicos | Sí (Sección 4) | OpenWeatherMap, MET Norway y BigDataCloud (enlaces a sus políticas incluidos). |
| Publicidad recompensada Google AdMob | Sí (Sección 5) | Anuncios voluntarios solo en Android; explica IP, IDs publicitarios, interacciones y diagnósticos; enlaza a Google Privacy y Play Data Disclosure. |
| Consentimiento Google UMP | Sí (Sección 6) | Explica `requestConsentInfo`, formulario de consentimiento y opciones de privacidad desde Ajustes. |
| Notificaciones locales | Sí (Sección 7) | `POST_NOTIFICATIONS` y `RECEIVE_BOOT_COMPLETED` para recordatorios locales. |
| Comunicación a terceros / no venta | Sí (Sección 8) | Clarifica qué datos van a meteo, Google AdMob o servicios elegidos al exportar backups. |
| Conservación y eliminación | Sí (Sección 9) | Borrado desde la app, ajustes de Android o desinstalación. |
| Derechos RGPD y reclamaciones | Sí (Sección 11) | Acceso, rectificación, supresión, limitación, oposición, portabilidad y reclamación ante autoridad de control. |
| Menores | Sí (Sección 12) | Público general; no dirigida a menores. |
| Contacto directo | Sí (Secciones 1 y 14) | `cristianmartinez.app@gmail.com`. |

## 3. Observaciones menores (no bloqueantes)
1. **Doble enlace dentro de la app (`src/screens/SettingsScreen.tsx`)**:
   - Línea 927 enlaza a `https://cristianfactory.github.io/Frock2/privacy-policy.html` (la política oficial).
   - Línea 945 enlaza a `./privacy.html` (copia local estilizada para uso offline, también sin referencias a `FLOCK` y con el mismo correo de contacto).
   - *Recomendación opcional futura:* unificar textos y fecha de actualización si se modifica cualquiera de las dos.
2. **Confirmar correo de contacto público**: verificar antes de publicar que `cristianmartinez.app@gmail.com` esté activo y monitorizado para solicitudes RGPD y avisos de Google Play.
3. **Versión en otros idiomas (opcional)**: la política publicada está en español; es válida para Google Play si se enlaza como URL principal, y en el futuro puede añadirse una sección en inglés/francés si se espera alto tráfico internacional.
4. **No usar `flocksocial.app`**: verificado que no aparece en ninguna política ni archivo del proyecto.
