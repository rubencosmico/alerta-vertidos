# Alerta Vertidos

PWA offline-first en **JS Vanilla + Vite + Tailwind + Leaflet (Ortofoto PNOA IGN) + Firebase** para mapear vertidos ilegales en caminos rurales y barrancos, evitar duplicados (`+1`), enriquecer cada punto con Catastro/IGN, enrutar avisos a los canales oficiales existentes y generar dossieres PDF + GeoJSON para denuncias formales agrupadas (piloto **Elche / Elx** con **Margalló – Ecologistes en Acció** y **ARBA Elx**).

## Desarrollo local con emuladores

```bash
npm install
cp .env.example .env.local
# Terminal 1: Firebase Emulators (Auth 9099, Firestore 8089, Storage 9199, UI 4001)
npm run emulators
# Terminal 2: Vite Dev Server
npm run dev
```

## Verificación

```bash
npm run test:rules
npm run test:run
npm run build
```

## Conexión a Firebase de producción

Cuando crees el proyecto independiente en Firebase Console, rellena `VITE_FIREBASE_CONFIG` en `.env.local` (y en Vercel) y pon `VITE_USE_EMULATORS=false`. **No uses nunca el proyecto `arba-elx-siembra`.**
