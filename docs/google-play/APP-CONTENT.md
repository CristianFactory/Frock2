# App content — guía para Google Play Console

Esta guía identifica las declaraciones que el propietario debe completar. Las opciones exactas pueden variar según el estado de la cuenta y la interfaz vigente de Play Console.

## 1. Política de privacidad

URL pública:
https://cristianfactory.github.io/Frock2/privacy-policy.html

Comprobar que la página carga sin autenticación y corresponde a la versión distribuida.

## 2. Anuncios

OILOAK integra anuncios de vídeo recompensados mediante Google AdMob. En la declaración de Play Console debe indicarse que la aplicación contiene anuncios. Que el usuario elija voluntariamente verlos no cambia esa respuesta.

## 3. Acceso a la aplicación

La aplicación no requiere crear una cuenta para las funciones principales, según la política y la auditoría. Si Play Console solicita instrucciones de acceso, indicar que no hay credenciales de demostración necesarias. Comprobar la versión final y cualquier función que pueda estar protegida.

## 4. Público objetivo y contenido

El propietario debe seleccionar el público objetivo real. No asumir que la aplicación está dirigida a niños. OILOAK es una herramienta de gestión de gallineros; decidir la franja de edad según el público al que se dirige comercialmente y las reglas de Play Families. Si se seleccionan menores, pueden aplicarse requisitos adicionales de anuncios, SDK y contenido.

## 5. Clasificación de contenido

Completar el cuestionario de clasificación IARC con respuestas veraces sobre:
- Contenido de la aplicación.
- Interacción entre usuarios (si existe).
- Contenido generado por usuarios (si existe).
- Ubicación compartida.
- Compras, anuncios y otros elementos que pregunte el formulario.

No asignar una clasificación por anticipado: la clasificación la determina el cuestionario.

## 6. Seguridad de los datos

Usar `DATA-SAFETY.md` como preparación. Declarar los datos tratados por la app y por SDK de terceros, no solo los datos que el desarrollador almacena en un servidor. Revisar la versión exacta de cada SDK.

## 7. Permisos sensibles y funciones

La auditoría identificó ACCESS_COARSE_LOCATION, POST_NOTIFICATIONS y RECEIVE_BOOT_COMPLETED, además de permisos de red. Explicar en la ficha o en los formularios correspondientes:
- Ubicación aproximada: función meteorológica opcional.
- Notificaciones: recordatorios locales que el usuario puede activar.
- Recepción del arranque: restauración/programación de recordatorios locales tras reiniciar.
- Internet/estado de red: servicios opcionales y anuncios.

No solicitar permisos que no sean necesarios. La ubicación no debe describirse como necesaria para gestionar el gallinero.

## 8. Contacto y ficha pública

Confirmar el correo de soporte público y cualquier sitio web que se vaya a mostrar. El correo que aparece en la política es cristianmartinez.app@gmail.com; confirmar que se desea utilizar también como contacto público de soporte.

## 9. Distribución y publicación

Seleccionar países/regiones, idiomas y precio conforme a la decisión del propietario. Revisar disponibilidad de la app, requisitos locales y declaraciones fiscales/comerciales que Play Console solicite.

## 10. Lista de comprobación

- [ ] URL de privacidad verificada.
- [ ] Declaración de anuncios marcada correctamente.
- [ ] Acceso a la app descrito correctamente.
- [ ] Público objetivo elegido conscientemente.
- [ ] Cuestionario IARC completado.
- [ ] Data safety contrastado con SDK y código.
- [ ] Permisos explicados y justificados.
- [ ] Correo de soporte confirmado.
- [ ] Países, idiomas y precio revisados.
