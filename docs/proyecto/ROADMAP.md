# Roadmap — Alerta Vertidos

- [x] **Fase 0 — Cimientos y Aislamiento:** Repositorio independiente `/home/ruben/dev/alerta-vertidos`, JS Vanilla + Vite + Tailwind + PWA, emuladores locales (`demo-alerta-vertidos`), reglas Firestore/Storage con privacidad RGPD y suite de tests.
- [x] **Fase 1 — MVP Captura y Mapa Abierto (Piloto Elche):** Mapa PNOA con filtros y zonas calientes, captura en 15 s (offline, 1–3 fotos sin EXIF, privacidad anónimo/nombre, evidencia privada RGPD, deduplicación `< 50 m`), proxy `/api/geo-enrich` y ficha pública `/v/{id}`.
- [x] **Fase 2 — Motor de Acción, Verificación y Dossieres:** Enlaces 1-toque Elche (UTE, OMAC, SEPRONA, AlertCops, `062`/`112`), verificación comunitaria de limpieza/reincidencia, detección de zonas calientes y generador de Dossier PDF + GeoJSON + texto `EXPONGO/SOLICITO` para **Margalló** y **ARBA Elx**.
- [ ] **Conexión a Firebase de producción y despliegue Vercel.**
- [ ] **Fase 3 — Apertura Multi-Municipio (España):** Directorio colaborativo editable (incluyendo *Línea Verde*, portales locales y códigos DIR3).
- [ ] **Fase 4 — App Nativa (Capacitor iOS/Android).**
