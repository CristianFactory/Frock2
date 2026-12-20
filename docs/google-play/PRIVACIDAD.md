# Privacidad y RGPD — preparación de OILOAK

## Política publicada

https://cristianfactory.github.io/Frock2/privacy-policy.html

La política identifica OILOAK y el paquete Android `app.oiloak.android`, al responsable indicado en el documento y un correo de contacto. Describe almacenamiento local, copias de seguridad, servicios meteorológicos, publicidad AdMob/UMP, notificaciones y derechos de privacidad.

## Principios que debe respetar la publicación

- Transparencia: explicar qué datos se procesan, con qué finalidad y qué proveedores intervienen.
- Minimización: pedir ubicación solo cuando el usuario utiliza la función meteorológica que la necesita.
- Elección: permitir usar las funciones principales sin habilitar meteorología ni iniciar anuncios recompensados.
- Seguridad: no incluir datos personales o copias de seguridad en registros públicos ni repositorios.
- Coherencia: mantener alineados política, Data safety, permisos Android y comportamiento real.

## Datos locales y copias

Los registros de gallinero se almacenan localmente. La aplicación permite exportar/importar copias de seguridad; el usuario debe comprender que una copia puede contener información de clientes y actividad. Cuando el usuario decide guardarla en un proveedor externo, se aplican también las condiciones de ese proveedor.

## Ubicación y meteorología

La ubicación es opcional. La política explica el uso de localidad manual o ubicación aproximada y la posible comunicación con OpenWeatherMap, MET Norway y BigDataCloud. Antes de publicar, comprobar el flujo exacto en código: proveedor invocado, datos enviados, permisos solicitados y momento de la solicitud.

## Publicidad y consentimiento

OILOAK integra anuncios recompensados de Google AdMob. En el EEE, Reino Unido y Suiza, configurar en AdMob los mensajes de consentimiento aplicables y las opciones de privacidad. El error comunicado de UMP (“no form(s) configured”) requiere crear/configurar y publicar el formulario correspondiente en AdMob; no se soluciona cambiando el texto de la política.

No afirmar que el consentimiento ya funciona hasta probarlo en dispositivos/regiones de prueba y verificar el estado del formulario en AdMob.

## Derechos y contacto

La política pública incluye el correo `cristianmartinez.app@gmail.com`. El propietario debe confirmar que está operativo y que puede atender solicitudes relacionadas con los datos que controla. Para datos tratados por Google u otros proveedores, orientar al usuario a los mecanismos de privacidad del proveedor cuando corresponda.

## Antes de publicar

- [ ] Comparar política con la compilación Android exacta.
- [ ] Confirmar proveedores meteorológicos realmente utilizados.
- [ ] Confirmar datos procesados por Google Mobile Ads y UMP.
- [ ] Confirmar si existen diagnósticos/telemetría de otras dependencias.
- [ ] Comprobar los enlaces externos y el correo de contacto.
- [ ] Mantener la misma URL en Play Console y en los materiales de soporte.
