# OILOAK — Inventario de Recursos Gráficos para Google Play

Los nuevos recursos generados se han guardado de forma independiente en `docs/google-play/assets/` **sin modificar** los iconos ni recursos actuales de la aplicación.

---

## 1. Recursos YA LISTOS para subir a Google Play Console

| Recurso | Archivo | Dimensiones | Formato | Estado |
|---|---|---|---|---|
| **Icono de alta resolución** | `docs/google-play/assets/oiloak-play-icon-512x512.png` | `512 × 512 px` | PNG 8-bit sRGB **opaco** (`alpha=False`, ~11,8 KB) | **Listo** — Derivado directamente del icono oficial `public/pwa-maskable-512x512.png`. Cuadrado a sangre con fondo `#1B4D3E`, sin esquinas redondeadas transparentes (Google Play aplica su propia máscara). |
| **Imagen destacada (Feature Graphic)** | `docs/google-play/assets/oiloak-feature-graphic-1024x500.png` | `1024 × 500 px` | PNG 8-bit sRGB **opaco** (`alpha=False`, ~423 KB) | **Listo** — Identidad visual OILOAK (`#1B4D3E`, `#42B883`, `#FAF8F4`), emblema oficial y escena de gallinero con huevos frescos, sin `FLOCK` ni UI inventada. |

---

## 2. Recursos EXISTENTES en el repo que **NO** deben subirse a Google Play

| Archivo | Motivo |
|---|---|
| `public/pwa-512x512.png` | Tiene esquinas pre-redondeadas transparentes; Google Play rechaza o afea el recorte. Usa `docs/google-play/assets/oiloak-play-icon-512x512.png`. |
| `public/assets/aistudio/Interfaz_m_vil_FLOCK_para_granjas_av_colas_*.png` | Mockup antiguo con la marca **FLOCK**. No utilizar. |
| `public/assets/aistudio/Screenshot_2026-12-19-*.jpg` | Captura comparativa antigua de diagnóstico con marca **FLOCK**. No utilizar. |
| `public/assets/images/*.png` | 6 archivos placeholder de `1 × 1 px`. |

---

## 3. Capturas de pantalla **PENDIENTES** (debe realizarlas el propietario en la app real)

> Google Play exige entre **2 y 8 capturas reales de teléfono** (recomendable **6–8**). No se han inventado ni simulado pantallas para cumplir estrictamente con la autenticidad de la ficha.

### Especificaciones técnicas recomendadas
- **Formato:** PNG o JPEG (sin canal alfa).
- **Relación de aspecto:** `9:16` vertical (p. ej. **`1080 × 1920 px`** o **`1080 × 2400 px`**).
- **Tamaño máximo:** 8 MB por imagen.
- **Lado mínimo / máximo:** entre 320 px y 3.840 px.
- **Privacidad:** Activar **Modo demostración** en *Ajustes* (o usar datos ficticios) para no mostrar nombres ni teléfonos de clientes reales.
- **Configuración recomendada:** Tema **claro**, idioma **español**, tamaño de interfaz **S — 100 %**, barra de estado limpia.

### Lista de capturas recomendadas (en orden de subida)
1. `01-inicio-panel.png` — **Panel principal (Inicio)**: tarjetas modulares, huevos disponibles, tiempo y resumen diario.
2. `02-produccion-huevos.png` — **Registro / control de huevos**: gráfica mensual/semanal y existencias en unidades y docenas.
3. `03-gallinas-gallineros.png` — **Gestión de gallinas y gallineros**: grupos de aves y capacidad.
4. `04-alimentacion-agua.png` — **Alimentación y agua**: tipos de pienso y seguimiento de stock.
5. `05-autoconsumo.png` — **Autoconsumo / salud**: control de autoconsumo doméstico o cuidados/botiquín.
6. `06-clientes-pedidos.png` — **Clientes y pedidos**: lista de pedidos o modal de *Apuntar pedido* mostrando huevos disponibles.
7. `07-estadisticas.png` — **Estadísticas y beneficios**: evolución de producción, ingresos y gastos.
8. `08-coleccion-gallinas.png` — **Colección de gallinas**: álbum ilustrado de las 50 razas y saldo de créditos.

### Capturas de tableta (opcionales)
- Google Play solo las **exige** si publicas o promocionas diseño específico para tabletas (7" o 10"). Si deseas subirlas, se recomiendan 2–4 capturas reales con relación `16:9` o `16:10` (lado mínimo ≥ 1.080 px).

### Nota sobre el archivo de fondo auxiliar
- Para generar `oiloak-feature-graphic-1024x500.png` se guardó un fondo sin texto en `src/assets/images/oiloak_banner_bg_1797794614291.jpg`. No está importado en la aplicación ni altera ninguna pantalla.
