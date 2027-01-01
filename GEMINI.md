# Reglas Operativas — Alerta Vertidos

1. **Aislamiento total de Firebase:** Este proyecto usa su propio proyecto Firebase (`alerta-vertidos` / emulador `demo-alerta-vertidos`). **Prohibido** conectar o reutilizar credenciales de `arba-elx-siembra` (`sembrador-arba-elx`).
2. **Privacidad RGPD por diseño:**
   - Nunca exponer `reporterId` ni email en la UI pública; mostrar `"Ciudadano anónimo"` salvo que el usuario elija `privacyMode: 'named'`.
   - Fotos públicas siempre comprimidas en `<canvas>` para eliminar EXIF.
   - Evidencia sensible (matrículas, personas, facturas) exclusivamente en `privateEvidence/{reportId}` y `/private-evidence/{uid}/{reportId}/*`.
3. **Arquitectura JS Vanilla + Vite (cero frameworks UI):**
   - Prohibido usar `innerHTML` con datos de usuario o APIs; usar exclusivamente `el()` de `src/core/dom.js`.
   - Toda la comunicación reactiva pasa por `src/core/store.js`.
4. **Ramas:** `main` estable; validar siempre `npm run test:rules`, `npm run test:run` y `npm run build` antes de publicar.
