# Data safety — análisis previo de OILOAK

**Importante:** este documento es una guía de análisis, no una declaración ya presentada ni una garantía de que Google clasifique automáticamente cada dato de una forma concreta. La declaración debe reflejar el comportamiento de la versión exacta enviada y las prácticas de todos los SDK integrados.

## Arquitectura y datos propios

La aplicación no requiere una cuenta ni un servidor propio para su gestión ordinaria. Según la auditoría, los registros de gallinero se guardan en SQLite local; ajustes y estado en Preferences; fotografías y archivos en el sistema de archivos del dispositivo.

Los datos introducidos por el usuario pueden incluir:
- Información de gallinas, grupos y gallineros.
- Producción y recogida de huevos.
- Alimentación, agua, salud y cuidados.
- Autoconsumo.
- Clientes, pedidos, entregas, pagos, gastos e ingresos.
- Fotografías, recordatorios, preferencias y progreso de colección.

El almacenamiento local por sí solo no equivale a recopilación o transmisión al desarrollador. Sin embargo, las copias exportadas pueden contener datos personales y, si el usuario las comparte con otro proveedor, ese proveedor puede tratarlas.

## Tratamientos de terceros identificados en la política

### Google Mobile Ads / AdMob
La política informa que el SDK publicitario puede tratar dirección IP, identificadores de dispositivo o publicitarios, interacciones con anuncios e información de diagnóstico. Revisar la declaración de Google Play SDK Index y la sección Data safety aplicable a la versión exacta de Google Mobile Ads SDK incorporada en el AAB.

Comprobar específicamente:
- Si se recopilan o comparten identificadores de dispositivo u otros identificadores.
- Si se procesan datos de actividad/interacción con anuncios.
- Datos de diagnóstico y registros.
- Dirección IP y datos aproximados de ubicación derivados.
- Finalidades: publicidad, medición, prevención de fraude y seguridad.
- Si los datos se cifran en tránsito y si existe mecanismo de solicitud de eliminación aplicable.

No marcar una respuesta basándose únicamente en que los anuncios son voluntarios: el carácter voluntario del anuncio no elimina el tratamiento de datos del SDK.

### Google UMP
UMP gestiona el consentimiento y las opciones de privacidad. Revisar qué información procesa el SDK y cómo se presenta el consentimiento en las regiones correspondientes. No confundir la interfaz de consentimiento con una garantía de que no se recopilan datos.

### Meteorología y geocodificación
La función meteorológica es opcional. La política identifica OpenWeatherMap, MET Norway y BigDataCloud y explica que puede enviarse una localidad o coordenadas y datos técnicos como la IP. Determinar en el código de la versión final qué proveedor recibe cada solicitud, si se utiliza ubicación del dispositivo o localidad manual y si las coordenadas se transmiten a terceros.

### Notificaciones
Las notificaciones son recordatorios locales. Confirmar que no se usa un servicio push remoto y que los datos de programación permanecen en el dispositivo.

## Matriz preliminar para rellenar en Play Console

| Tipo de dato / actividad | Evidencia y decisión pendiente |
|---|---|
| Datos personales introducidos en registros | Guardado local según arquitectura auditada. Confirmar si algún campo o exportación se transmite fuera del dispositivo. |
| Fotos y archivos | Almacenamiento local. Confirmar si se comparten mediante servicios externos o solo por acción del usuario. |
| Ubicación aproximada | Permiso ACCESS_COARSE_LOCATION. Determinar si se obtiene ubicación del dispositivo, cuándo se solicita y a qué proveedor se envía. |
| Identificadores de dispositivo/publicidad | Revisar el manifiesto combinado y la documentación/versión del SDK de AdMob. |
| Interacciones con anuncios | Revisar declaración del SDK de Google Mobile Ads y las opciones de consentimiento. |
| Diagnósticos | Revisar declaración del SDK y datos de fallos efectivamente transmitidos. |
| Dirección IP | Puede ser recibida por servicios externos al realizar solicitudes de red; revisar cada proveedor y el SDK. |
| Datos de notificaciones | Recordatorios locales; confirmar ausencia de push remoto. |

## Preguntas que deben resolverse antes de enviar

1. ¿Qué versión exacta del SDK de Google Mobile Ads queda incluida en el AAB?
2. ¿Qué datos y finalidades declara Google para esa versión en su formulario oficial de Data safety?
3. ¿La ubicación aproximada se solicita solo al activar meteorología? ¿Se transmite al proveedor o se usa localmente?
4. ¿Qué proveedores se invocan realmente en la compilación final?
5. ¿Se transmiten diagnósticos o informes de fallos por alguna dependencia?
6. ¿Se comparte algún dato con terceros además de los servicios descritos?
7. ¿Qué medidas de cifrado en tránsito aplican a cada conexión?
8. ¿Existe alguna solicitud de eliminación que deba ofrecerse, dado que no hay cuenta?

## Regla de cumplimentación

Completar Data safety con las respuestas exactas que correspondan a los SDK y al comportamiento real. Si no puede determinarse una respuesta, no adivinar: revisar documentación del proveedor, dependencias y tráfico de la versión de producción antes de enviar. La política de privacidad y el formulario deben ser coherentes.
