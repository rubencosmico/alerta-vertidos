# Arquitectura — Alerta Vertidos

- **Frontend:** JS Vanilla (ES Modules) + Vite 7 + Tailwind CSS 3.4 + `vite-plugin-pwa` (Workbox offline-first). Sin frameworks UI.
- **Estado y DOM seguro:** Mini store pub/sub (`src/core/store.js`), router SPA (`src/core/router.js` para `/` y `/v/{id}`) y helper DOM anti-XSS (`src/core/dom.js` con `textContent`).
- **Cartografía:** Leaflet nativo con Ortofoto PNOA (IGN España) por defecto, Esri World Imagery y OSM (`src/utils/mapLayers.js`).
- **Offline-First:** Caché persistente Firestore (`persistentLocalCache`) + cola IndexedDB multifoto (`src/utils/db.js`, `src/utils/offlineQueue.js`) con enriquecimiento diferido `/api/geo-enrich`.
- **Backend / BaaS:** Proyecto Firebase independiente (`demo-alerta-vertidos` en emulador local: Auth `9099`, Firestore `8089`, Storage `9199`).
- **Proxy Geoespacial:** Vercel Serverless Function `api/geo-enrich.js` (Catastro `Consulta_RCCOOR` + CartoCiudad IGN `reverseGeocode`, sin CORS).
- **Colecciones Firestore:** `reports`, `reports/{id}/events`, `privateEvidence`, `dossiers`, `municipalities`, `users`, `admins`.
- **Enrutamiento Oficial (Piloto Elche `03065`):** WhatsApp UTE Elche (`680 363 774`), WhatsApp OMAC (`966 658 050`), portal municipal, UMA (`966 658 092` / `policia@elche.es`), CHS (DIR3 `EA0043800`), Ayto. Elche (DIR3 `L01030651`), SEPRONA (`seprona@guardiacivil.org` / `062` / AlertCops) y REC (`https://reg.redsara.es`).
