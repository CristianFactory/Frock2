# Checklist de publicación — OILOAK

Usar esta lista como control operativo. No marcar una casilla hasta comprobarla en la consola o en el archivo correspondiente.

## A. Proyecto y versión

- [x] Package ID auditado: `app.oiloak.android`.
- [x] Nombre auditado: OILOAK.
- [x] Versión auditada: 1.0.0 / versionCode 1.
- [x] Target SDK 36 y compile SDK 36 informados.
- [x] Workflow AAB localizado.
- [ ] Confirmar que la versión final a subir es el AAB firmado correcto.
- [ ] Confirmar Play App Signing y guardar de forma segura las credenciales de carga.
- [ ] Incrementar versionCode para futuras actualizaciones, nunca para esta auditoría documental.

## B. Privacidad y publicidad

- [x] Política pública accesible: https://cristianfactory.github.io/Frock2/privacy-policy.html
- [x] app-ads.txt público accesible según comprobación HTTP informada: https://cristianfactory.github.io/Frock2/app-ads.txt
- [ ] Confirmar en AdMob que app-ads.txt ha sido rastreado y reconocido.
- [ ] Crear y publicar el formulario UMP aplicable al EEE/Reino Unido/Suiza.
- [ ] Probar consentimiento y opciones de privacidad.
- [ ] Verificar IDs de AdMob en la versión final.
- [ ] Completar Data safety según código y SDK incluidos.

## C. Ficha de Play Store

- [ ] Nombre y descripción revisados en los idiomas publicados.
- [ ] Categoría y etiquetas seleccionadas.
- [ ] Correo de soporte confirmado.
- [ ] Icono de ficha 512 × 512 definitivo.
- [ ] Imagen destacada 1024 × 500.
- [ ] Al menos dos capturas reales de teléfono.
- [ ] Capturas sin datos personales y sin referencias a FLOCK.

## D. App content

- [ ] Política de privacidad añadida.
- [ ] Declaración de anuncios: contiene anuncios.
- [ ] Acceso a la app explicado.
- [ ] Público objetivo elegido.
- [ ] Cuestionario de clasificación de contenido completado.
- [ ] Data safety enviado y coherente con la política.
- [ ] Permisos y funciones sensibles explicados.
- [ ] Países, regiones e idiomas seleccionados.

## E. Pruebas y cuenta

- [ ] Verificar tipo de cuenta: personal u organización.
- [ ] Verificar fecha de creación de la cuenta.
- [ ] Comprobar en Play Console si se exige prueba cerrada.
- [ ] Si aplica, cumplir el número y duración de testers indicados por Play Console.
- [ ] Completar verificación de identidad y datos del desarrollador.

## F. Publicación

- [ ] Revisar todos los avisos y errores de Play Console.
- [ ] Subir el Android App Bundle firmado.
- [ ] Revisar países, precio y disponibilidad.
- [ ] Enviar a revisión solo cuando todos los apartados estén completos.
- [ ] Comprobar el resultado de la revisión y atender cualquier incidencia.

## Bloqueos prioritarios conocidos

1. UMP: no hay formulario configurado/publicado para el App ID, según el error comunicado.
2. Recursos gráficos: falta imagen destacada y capturas limpias; icono de ficha requiere revisión.
3. Confirmaciones externas: estado de app-ads.txt en AdMob y posible requisito de prueba cerrada.
4. Data safety: requiere verificación final contra los SDK y la compilación que se publique.

**No se ha publicado ni enviado ninguna versión a Google Play mediante esta checklist.**
