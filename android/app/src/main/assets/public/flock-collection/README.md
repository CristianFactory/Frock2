# OILOAK — Colección de 50 Razas de Gallinas («Mi colección de gallinas»)

Paquete autónomo de contenidos y recursos visuales preparado para integrarse en **OILOAK** (Android / Capacitor / Expo / Web) sin alterar la aplicación actual ni su base de datos.

## Estructura de archivos

- `breeds.json`: Archivo maestro con las 50 razas reales (`chicken_001` .. `chicken_050`), campos estructurados compatibles con el esquema solicitado y textos completos en los 5 idiomas (**es, fr, en, eu, pt**).
- `locales/{es,fr,en,eu,pt}.json`: Paquetes de idioma separados listos para importar en módulos i18n o recursos Android.
- `illustrations/chicken_001.png` .. `chicken_050.png`: 50 ilustraciones individuales en PNG transparente (600×600, sin textos ni marcas de agua, recortadas desde las láminas originales).
- `preview.html`: Vista previa interactiva independiente del álbum coleccionable (filtros, buscador, progreso desbloqueadas/pendientes, cambio de 5 idiomas, modo claro/oscuro y ficha ampliada «Descubrir»).

## Distribución por categorías (50 razas)

- `ponedora`: 10 razas
- `doble_proposito`: 11 razas
- `ornamental`: 14 razas
- `rustica`: 5 razas
- `tradicional`: 10 razas

## Notas sobre datos

Las cifras de peso adulto y capacidad de puesta anual se expresan como rangos orientativos, ya que varían según la línea genética, alimentación, estación y condiciones de crianza.
