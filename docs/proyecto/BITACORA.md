# Bitácora Técnica — Alerta Vertidos

## [2027-01-01] — Conexión a Firebase `alerta-vertidos` (Blaze) y Preparación de Despliegue Vercel
- Configurado `.firebaserc` apuntando al proyecto Firebase independiente `alerta-vertidos` (plan Blaze activo y reglas desplegadas por el usuario).
- Endurecido `vercel.json` con `framework: "vite"`, `buildCommand`, `outputDirectory`, rewrite SPA excluyendo `/api/*` y cabeceras de seguridad HTTP (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

## [2027-01-01] — Inicialización del MVP (Fases 0, 1 y 2)
- Creado repositorio independiente `/home/ruben/dev/alerta-vertidos` con arquitectura **JS Vanilla + Vite 7 + Tailwind CSS + PWA + Leaflet nativo + Firebase v12 + jsPDF**.
- Configurados emuladores locales (`demo-alerta-vertidos`: Auth `9099`, Firestore `8089`, Storage `9199`, UI `4001`), reglas de seguridad con separación RGPD (`privateEvidence`), proxy serverless `api/geo-enrich.js` (Catastro + CartoCiudad IGN), flujo con/sin cuenta y privacidad anónimo/nombre por reporte, piloto oficial de Elche (`03065`) y generador de Dossieres PDF/GeoJSON para Margalló y ARBA Elx.
