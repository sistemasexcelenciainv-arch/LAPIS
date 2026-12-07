// Vercel Serverless Function: Gemini opcional para LAPIS.
// La clave se mantiene exclusivamente en variables de entorno del servidor.
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'Gemini no está configurado. LAPIS continuará con OCR local.'
    });
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); }
    catch { return res.status(400).json({ error: 'El cuerpo de la solicitud no es JSON válido.' }); }
  }
  const imageDataUrl = String(body.imageDataUrl || '');
  const mimeType = String(body.mimeType || 'image/jpeg').toLowerCase();
  const language = String(body.language || 'spa');

  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(imageDataUrl)) {
    return res.status(400).json({ error: 'La imagen no tiene un formato compatible.' });
  }
  if (imageDataUrl.length > 5_500_000) {
    return res.status(413).json({ error: 'La imagen es demasiado pesada para la interpretación avanzada.' });
  }

  const base64Data = imageDataUrl.split(',')[1];
  const languageNames = {
    spa: 'español', eng: 'inglés', fra: 'francés', por: 'portugués'
  };
  const targetLanguage = languageNames[language] || 'español';
  const prompt = `Analiza la fotografía de una lápida funeraria y transcribe únicamente lo que sea visible en ${targetLanguage}. No inventes ni completes letras, nombres o fechas que no puedas leer. Conserva N.N. y sus identificadores complementarios cuando aparezcan. Separa nombre, nacimiento, fallecimiento, edad y dedicatoria. Extrae códigos técnicos de ubicación como #FIL, #FILA, #GAL, #GA y #PA en codigoOriginal. Ignora fecha, hora y dirección de la marca de agua de la cámara al transcribir la inscripción. Si hay varios fallecidos, devuelve cada persona por separado. Si la placa muestra claramente una L independiente como marca de bóveda libre, usa estado Libre; no confundas una L dentro de una palabra con esa marca. Si un campo es incierto, déjalo vacío. Devuelve exclusivamente JSON válido con las propiedades textoTranscrito, codigoOriginal, serialManual, estado, personas e inscripcionCompleta.`;

  const schema = {
    type: 'OBJECT',
    properties: {
      textoTranscrito: { type: 'STRING' },
      codigoOriginal: { type: 'STRING' },
      serialManual: { type: 'STRING' },
      estado: { type: 'STRING', enum: ['Legible', 'Libre', 'Parcialmente legible', 'Pendiente de revisión'] },
      personas: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            nombre: { type: 'STRING' },
            nacimiento: { type: 'STRING' },
            fallecimiento: { type: 'STRING' },
            edad: { type: 'STRING' },
            dedicatoria: { type: 'STRING' }
          },
          required: ['nombre', 'nacimiento', 'fallecimiento', 'edad', 'dedicatoria']
        }
      },
      inscripcionCompleta: { type: 'STRING' }
    },
    required: ['textoTranscrito', 'codigoOriginal', 'serialManual', 'estado', 'personas', 'inscripcionCompleta']
  };

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 22000);

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: base64Data } }
            ]
          }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: schema
          }
        })
      }
    );

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : (upstream.status >= 500 ? 503 : 502);
      return res.status(status).json({
        error: status === 429
          ? 'La cuota de Gemini está temporalmente agotada.'
          : (data.error?.message || 'Gemini no pudo interpretar esta imagen.')
      });
    }

    const raw = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
    if (!raw) {
      return res.status(502).json({ error: 'Gemini no devolvió una transcripción utilizable.' });
    }

    let result;
    try {
      result = JSON.parse(raw.replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, ''));
    } catch {
      return res.status(502).json({ error: 'La respuesta de Gemini no tuvo el formato esperado.' });
    }

    return res.status(200).json({ result });
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    return res.status(503).json({
      error: timedOut ? 'Gemini superó el tiempo de espera.' : 'No se pudo conectar con Gemini.'
    });
  } finally {
    clearTimeout(timeout);
  }
}
