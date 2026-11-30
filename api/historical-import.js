
"use strict";

const { getSupabaseAdmin } = require("./_lib/supabase-admin");
const {
  uploadPrivateObject,
  deletePrivateObject
} = require("./_lib/r2-storage");

const CEMENTERIO_ID = 1;
const CEMENTERIO_NOMBRE = "Cementerio Distrital del Sur";
const PABELLON = 29;
const GALERIA = 3;
const FILA = 1;
const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024;

function parseCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || "").split(";").map(part => {
      const i = part.indexOf("=");
      if (i < 0) return ["", ""];
      const key = part.slice(0, i).trim();
      const value = part.slice(i + 1).trim();
      try { return [key, decodeURIComponent(value)]; }
      catch { return [key, value]; }
    }).filter(([key]) => key)
  );
}

function fail(res, status, error) {
  return res.status(status).json({ success: false, error });
}

function cleanText(value, max = 2000) {
  if (value === null || value === undefined) return null;
  return String(value).trim().slice(0, max) || null;
}

function normalizeName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .replace(/\s+/g, " ")
    .trim();
}

function expectedPhotoName(serial) {
  const n = Number(String(serial).slice(-6));
  const page = String(Math.ceil(n / 3)).padStart(2, "0");
  const slot = String(((n - 1) % 3) + 1).padStart(2, "0");
  return `F1_G3_P29_lapida${page}_${slot}.jpg`;
}

function decodeJpeg(body) {
  if (!body || typeof body.photoBase64 !== "string") {
    throw new Error("No se recibió la fotografía.");
  }

  let encoded = body.photoBase64;
  const dataUrl = encoded.match(/^data:image\/jpeg;base64,([\s\S]+)$/i);

  if (encoded.startsWith("data:")) {
    if (!dataUrl) throw new Error("La fotografía no es un JPG válido.");
    encoded = dataUrl[1];
  }

  encoded = encoded.replace(/\s/g, "");

  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error("Contenido JPG inválido.");
  }

  const buffer = Buffer.from(encoded, "base64");

  if (!buffer.length || buffer.length > MAX_PHOTO_BYTES) {
    throw new Error("La fotografía supera el límite de 2.5 MB.");
  }

  if (
    buffer[0] !== 0xff ||
    buffer[1] !== 0xd8 ||
    buffer[2] !== 0xff
  ) {
    throw new Error("El archivo recibido no tiene firma JPG.");
  }

  return buffer;
}

function validatePeople(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 10) {
    throw new Error("La bóveda debe contener entre 1 y 10 personas.");
  }

  const seen = new Set();

  return input.map((person, index) => {
    if (!person || typeof person !== "object" || Array.isArray(person)) {
      throw new Error(`Registro de fallecido ${index + 1} inválido.`);
    }

    const name = cleanText(person.nombre_completo, 250);

    if (!name) {
      throw new Error(`Falta el nombre de la persona ${index + 1}.`);
    }

    const key = normalizeName(name);

    if (seen.has(key)) {
      throw new Error(`Nombre repetido dentro de la bóveda: ${name}`);
    }

    seen.add(key);

    return {
      nombre_completo: name,
      fecha_nacimiento: cleanText(person.fecha_nacimiento, 200),
      fecha_fallecimiento: cleanText(person.fecha_fallecimiento, 200),
      edad_inscrita: cleanText(person.edad_inscrita, 200),
      dedicatoria: cleanText(person.dedicatoria, 2000)
    };
  });
}

async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(res, 405, "Método no permitido.");
  }

  const origin = req.headers.origin;

  if (origin && req.headers.host) {
    try {
      if (new URL(origin).host.toLowerCase() !== req.headers.host.toLowerCase()) {
        return fail(res, 403, "Origen no autorizado.");
      }
    } catch {
      return fail(res, 403, "Origen inválido.");
    }
  }

  const token = parseCookies(req).lapis_access_token;

  if (!token) {
    return fail(res, 401, "Inicia sesión nuevamente en LAPIS.");
  }

  let body = req.body;

  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return fail(res, 400, "El JSON recibido no es válido.");
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail(res, 400, "Solicitud inválida.");
  }

  const serial = String(body.serial || "").trim();

  if (!/^BOV-0000(0[1-9]|1[0-9]|2[0-7])$/.test(serial)) {
    return fail(res, 400, "Serial fuera de las 27 bóvedas de esta migración.");
  }

  const photoName = String(body.photoName || "").trim();
  const expected = expectedPhotoName(serial);

  if (photoName !== expected) {
    return fail(res, 400, `${serial}: se esperaba ${expected}.`);
  }

  let people;
  let imageBuffer;

  try {
    people = validatePeople(body.fallecidos);
    imageBuffer = decodeJpeg(body);
  } catch (error) {
    return fail(res, 400, error.message);
  }

  let uploadedKey = null;

  try {
    const db = getSupabaseAdmin();

    const { data: authData, error: authError } =
      await db.auth.getUser(token);

    if (authError || !authData?.user) {
      return fail(res, 401, "La sesión no es válida.");
    }

    const { data: funcionario, error: funcionarioError } = await db
      .from("funcionarios")
      .select("username, rol, activo")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (funcionarioError) throw funcionarioError;

    if (!funcionario || !funcionario.activo ||
        funcionario.rol !== "administrador") {
      return fail(res, 403, "Se requiere un administrador activo.");
    }

    const { data: cemetery, error: cemeteryError } = await db
      .from("cementerios")
      .select("id, nombre, estado")
      .eq("id", CEMENTERIO_ID)
      .maybeSingle();

    if (cemeteryError) throw cemeteryError;

    if (!cemetery || cemetery.nombre !== CEMENTERIO_NOMBRE ||
        !cemetery.estado) {
      return fail(res, 409, "El cementerio histórico no coincide.");
    }

    const expectedInventory = `CDS-P29-G03-F01-${serial.slice(-3)}`;

    const { data: vault, error: vaultError } = await db
      .from("sepulturas")
      .select("id, serial, cementerio_id, codigo_inventario, pabellon, galeria, fila")
      .eq("serial", serial)
      .maybeSingle();

    if (vaultError) throw vaultError;

    if (!vault) {
      return fail(res, 404, `No existe la bóveda ${serial}.`);
    }

    if (
      Number(vault.cementerio_id) !== CEMENTERIO_ID ||
      Number(vault.pabellon) !== PABELLON ||
      Number(vault.galeria) !== GALERIA ||
      Number(vault.fila) !== FILA ||
      vault.codigo_inventario !== expectedInventory
    ) {
      return fail(res, 409, `${serial}: ubicación o código de inventario incorrecto.`);
    }

    const { data: currentPeople, error: currentPeopleError } = await db
      .from("fallecidos")
      .select("id, nombre_completo")
      .eq("sepultura_id", vault.id);

    if (currentPeopleError) throw currentPeopleError;

    const existingNames = new Set(
      (currentPeople || []).map(p => normalizeName(p.nombre_completo))
    );

    const newPeople = people.filter(
      p => !existingNames.has(normalizeName(p.nombre_completo))
    );

    const alreadyPresent = people.length - newPeople.length;

    const { data: currentPhotos, error: photosError } = await db
      .from("sepultura_fotos")
      .select("id, archivo_r2, nombre_original")
      .eq("sepultura_id", vault.id)
      .eq("tipo_fotografia", "lapida")
      .limit(1);

    if (photosError) throw photosError;

    const existingPhoto = currentPhotos?.[0];

    if (existingPhoto && existingPhoto.nombre_original !== photoName) {
      return fail(res, 409,
        `${serial}: ya existe una fotografía diferente. No se reemplazó.`);
    }

    let photoRegistered = Boolean(existingPhoto);
    let inserted = 0;

    if (!photoRegistered) {
      uploadedKey = `sepulturas/${vault.id}/historico/${photoName}`;

      await uploadPrivateObject({
        key: uploadedKey,
        body: imageBuffer,
        contentType: "image/jpeg"
      });
    }

    if (newPeople.length) {
      const { data: insertedRows, error: insertError } = await db
        .from("fallecidos")
        .insert(newPeople.map(person => ({
          sepultura_id: vault.id,
          ...person
        })))
        .select("id");

      if (insertError) throw insertError;

      inserted = (insertedRows || []).length;
    }

    if (!photoRegistered) {
      const { error: photoInsertError } = await db
        .from("sepultura_fotos")
        .insert({
          sepultura_id: vault.id,
          tipo_fotografia: "lapida",
          archivo_r2: uploadedKey,
          nombre_original: photoName,
          tipo_archivo: "image/jpeg",
          tamano_bytes: imageBuffer.length
        });

      if (photoInsertError) throw photoInsertError;

      photoRegistered = true;
      uploadedKey = null;
    }

    return res.status(200).json({
      success: true,
      serial,
      fallecidos_insertados: inserted,
      fallecidos_ya_existentes: alreadyPresent,
      fotografia_registrada: photoRegistered,
      fotografia_preexistente: Boolean(existingPhoto)
    });

  } catch (error) {
    console.error("[LAPIS HISTORICAL IMPORT]", {
      serial,
      message: error.message,
      code: error.code,
      details: error.details
    });

    if (uploadedKey) {
      try {
        await deletePrivateObject(uploadedKey);
      } catch (cleanupError) {
        console.error("[LAPIS R2 CLEANUP]", cleanupError.message);
      }
    }

    return res.status(500).json({
      success: false,
      error: "No se pudo completar la importación.",
      detail: error.message
    });
  }
}

handler.config = {
  api: {
    bodyParser: {
      sizeLimit: "4mb"
    }
  }
};

module.exports = handler;
