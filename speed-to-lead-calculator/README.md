# Speed-to-Lead Calculator

Lead magnet para vendors de bodas (Bodas.net / Hitched). Muestra cuánto dinero pierde
un vendor por responder tarde a las solicitudes de parejas, con CTA a Premium + UTM.

UI en inglés. Matemática pura en cliente (sin IA). Build estática para Vercel.

## Uso local

```bash
cd speed-to-lead-calculator
npm install
npm run dev
```

## Build + deploy

```bash
npm run build   # genera dist/
```

En Vercel: importa el repo (framework: Vite). Deploy estático automático.

## Dónde editar los datos

Todo lo editable está en `src/config.js`:

| Sección | Qué es |
| ------- | ------ |
| `RESPONSE_BENCHMARKS` | % de conversión por velocidad de respuesta. **Reemplaza con datos internos antes de publicar.** |
| `PREMIUM_CTA` | URL del upgrade a Premium + UTM params. |
| `PREMIUM_SOCIAL_PROOF` | Línea de prueba social bajo el CTA. |
| `RESULT_COPY` | Copy de cierre, por tramo de pérdida (high/medium/low). |

Categorías y mercados (moneda, sugerencia de ticket) en `src/data.js`.

## Notas

- Los benchmarks actuales son placeholders de referencia pública. Son lo único que
  toca datos sensibles de la empresa; viven solo en `CONFIG` y nunca se pasan a IA
  ni a servicios externos.
- Lógica pura en `src/lib/calc.js` (`calculate()`), testeable en Node sin navegador.
