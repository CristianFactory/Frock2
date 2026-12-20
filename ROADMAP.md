# OILOAK — Hoja de Ruta (Roadmap)

Aplicación Android offline para la gestión integral de gallineros domésticos y pequeñas explotaciones avícolas.

## Fases completadas

- **Fase 1 — Fundación y arquitectura**: Estructura modular Expo/React Native + TypeScript, SQLite offline (`expo-sqlite`) con migraciones versionadas, paleta OILOAK (claro/oscuro), internacionalización (ES, FR, EN, EU), Dashboard inicial y configuración de EAS Build.
- **Fase 2 — Gestión de gallineros y gallinas**: CRUD de gallineros, grupos y gallinas individuales (con foto, anilla única y estado), cambio de modalidad (`group` / `individual` / `hybrid`) sin pérdida de datos, bajas con motivo e historial (`flock_history`).
- **Fase 3 — Producción y control de huevos**: Registro diario rápido, calendario mensual, comparativas por gallinero/grupo, evolución semanal y control de inventario (`egg_inventory_movements`) sin negativos ni duplicados.
- **Fase 4 — Salud y cuidados**: Historial sanitario, tratamientos con dosis manual del usuario, vacunas/prevención con recordatorios, botiquín con uso explícito y alertas en Dashboard.
- **Fase 5 — Alimentación, agua y suministros**: Piensos, mezclas, compras vinculadas a `expenses` sin doble contabilización, consumos por gallinero/grupo/gallina, ajustes manuales, agua/limpieza y tareas periódicas.
- **Fase 6 — Economía, ventas y compradores**: Ventas por docenas/unidades (tarifa inicial `12 huevos = 2,50 €`), pedidos con reserva de stock, pagos parciales, deudas por comprador, gastos, beneficio neto y valor teórico de existencias.
- **Fase 7 — Estadísticas y rentabilidad**: Motor analítico puro sobre datos reales, coste/margen por huevo y docena, rentabilidad por gallinero y trazabilidad a registros origen.
- **Fase 8 — Copias de seguridad y exportación**: Copia completa JSON, restauración transaccional en SQLite (`v1`–`v7`, 20 tablas) con copia previa automática y rollback, importación sin duplicados y exportación CSV.
- **Fase 9 — Notificaciones y recordatorios**: Centro de avisos automáticos y personalizados con repetición, posponer, cancelar y notificaciones locales Android (`expo-notifications`).
- **Fase 10 — Ajustes y experiencia de usuario**: Nombre de explotación, moneda (`EUR`/`USD`/`GBP`), formato de fecha, unidad de medida, categorías/alimentos personalizados y revisión multidioma.
- **Fase 12 — Auditoría final y preparación Google Play**: Verificación técnica (`typecheck`, 30 tests en 10 archivos, bundle Android) y corrección de restauración SQLite completa.

## Pendientes para publicación en Google Play

1. Sustituir los iconos y splash de marcador en `assets/images/` por la iconografía definitiva de OILOAK.
2. Probar la APK `preview` en un dispositivo Android físico (SQLite nativo, galería/cámara, `StorageAccessFramework` y notificaciones locales).
3. Redactar y alojar la Política de Privacidad.
4. Preparar ficha de tienda y capturas de pantalla.
5. Generar el AAB de producción (`eas build --profile production --platform android`) y subirlo a Google Play Console.
6. *(Opcional futuro)* Activar AdMob en `src/core/ads/adConfig.ts` si se decide monetizar con anuncios.
