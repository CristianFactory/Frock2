# AdMob y app-ads.txt — OILOAK

## Identificadores oficiales

- **AdMob App ID:** `ca-app-pub-5760333663325751~9784636343`
- **Rewarded Ad Unit ID:** `ca-app-pub-5760333663325751/7482585256`
- **Publisher ID:** `pub-5760333663325751`

No sustituir estos identificadores ni utilizar identificadores pertenecientes a otros proyectos.

## Formato publicitario

La integración documentada es exclusivamente de anuncios de vídeo recompensados. La recompensa se concede solo tras la confirmación de finalización:
- 1 anuncio completado = 1 crédito.
- 10 créditos = desbloqueo de una gallina.
- Créditos iniciales configurados: 20.

No se deben describir banners o intersticiales como formatos integrados si no existen.

## app-ads.txt

Archivo del repositorio:
- `docs/app-ads.txt`
- `public/app-ads.txt`

Contenido exacto:

```text
google.com, pub-5760333663325751, DIRECT, f08c47fec0942fa0
```

URL pública en GitHub Pages:
https://cristianfactory.github.io/Frock2/app-ads.txt

La auditoría informó que la URL responde HTTP 200 y contiene la línea exacta. Esto confirma accesibilidad pública, no que AdMob haya rastreado o autorizado el archivo.

**Dominio ajeno expresamente descartado:** no usar `flocksocial.app`. No es un dominio del proyecto.

## Configuración en AdMob que debe completar el propietario

1. Acceder a AdMob con la cuenta propietaria de la aplicación.
2. Comprobar que la app Android corresponde a `app.oiloak.android` y al App ID indicado.
3. Configurar el sitio web del desarrollador en los detalles de la app con la URL de GitHub Pages que se haya decidido usar y que AdMob acepte.
4. Comprobar el estado de app-ads.txt en AdMob después del rastreo.
5. Resolver cualquier advertencia del rastreador sin cambiar el Publisher ID ni el contenido autorizado.

## Consentimiento UMP

Se informó del error:

`Publisher misconfiguration: Failed to read publisher's account configuration; no form(s) configured for the input app ID.`

La causa indicada es que no hay un formulario configurado/publicado para el App ID recibido. En AdMob > Privacidad y mensajes:
1. Crear el mensaje de consentimiento aplicable a las regiones de distribución.
2. Asociarlo a la aplicación OILOAK / App ID correcto.
3. Revisar los proveedores de tecnología publicitaria y las opciones de privacidad.
4. Publicar el mensaje.
5. Probar el flujo en entorno de prueba y confirmar que UMP permite solicitar anuncios cuando corresponde.

No declarar resuelto el error hasta verificarlo en AdMob y en la aplicación.

## Política de privacidad

https://cristianfactory.github.io/Frock2/privacy-policy.html

Mantener esta URL coherente en AdMob, Play Console y documentación pública.
