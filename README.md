# LAPIS · Escáner OCR

Escáner de lápidas con procesamiento local prioritario y apoyo multimodal opcional.

## Flujo híbrido

1. PaddleOCR local realiza la primera lectura.
2. LAPIS calcula una puntuación heurística sobre el texto y los campos detectados.
3. Si la lectura local es débil, Tesseract realiza una segunda lectura selectiva.
4. Si sigue siendo débil y Gemini está configurado, el servidor solicita una interpretación multimodal.
5. Si Gemini no está configurado, no hay conexión, se agota la cuota o se supera el tiempo de espera, LAPIS conserva el resultado local y permite continuar.
6. El operador revisa y confirma los datos antes de utilizarlos.

La puntuación mostrada es una heurística de enrutamiento, no una probabilidad estadística de exactitud.

## Configuración segura de Gemini en Vercel

En el proyecto de Vercel que despliega este repositorio, agrega:

- `GEMINI_API_KEY`: clave creada en Google AI Studio.
- `GEMINI_MODEL` (opcional): modelo Gemini compatible con `generateContent`. El valor predeterminado es `gemini-3.8-flash`.

Después de guardar las variables, realiza un nuevo despliegue. La clave no se introduce en la interfaz, no se guarda en `localStorage` y no se envía desde el navegador. El endpoint `/api/lapis-gemini` la lee desde el entorno del servidor.

**Importante:** Gemini sigue sujeto a cuotas, límites de velocidad y condiciones del plan de Google. Esta integración no elimina esos límites; evita que una cuota agotada detenga el OCR local.

## Consideraciones

- PaddleOCR y Tesseract descargan sus recursos/modelos en el navegador y requieren conexión la primera vez.
- El OCR local no garantiza la lectura correcta de cursivas, placas deterioradas o texto parcialmente cubierto.
- La detección de calidad es orientativa; los datos dudosos deben revisarse.
- No se registra en logs el contenido de las imágenes enviado a Gemini.
