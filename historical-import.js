
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const log = (message) => {
    const panel = $("log");
    panel.textContent += message + "\n";
    panel.scrollTop = panel.scrollHeight;
  };

  const readFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(
      new Error("No se pudo leer " + file.name)
    );

    reader.readAsDataURL(file);
  });

  const start = $("start");

  if (!start) {
    console.error("LAPIS: No se encontró el botón start.");
    return;
  }

  start.addEventListener("click", async () => {
    const manifestFile = $("manifest").files[0];
    const photoFiles = [...$("photos").files];

    $("log").textContent = "";
    $("bar").style.width = "0%";

    if (!manifestFile) {
      $("status").textContent = "Selecciona el manifiesto JSON.";
      return;
    }

    if (photoFiles.length !== 27) {
      $("status").textContent =
        "Debes seleccionar exactamente 27 fotografías JPG.";
      return;
    }

    start.disabled = true;

    try {
      const manifest = JSON.parse(await manifestFile.text());

      if (
        !Array.isArray(manifest.vaults) ||
        manifest.vaults.length !== 27
      ) {
        throw new Error(
          "El manifiesto debe contener exactamente 27 bóvedas."
        );
      }

      const photoMap = new Map(
        photoFiles.map(file => [file.name, file])
      );

      const processed = [];
      let completed = 0;

      for (const vault of manifest.vaults) {
        if (!/^BOV-\d{6}$/.test(vault.serial || "")) {
          throw new Error("Serial inválido: " + vault.serial);
        }

        const photo = photoMap.get(vault.photo_filename);

        if (!photo) {
          throw new Error(
            "No se encontró la fotografía: " +
            vault.photo_filename
          );
        }

        if (!Array.isArray(vault.people) || !vault.people.length) {
          throw new Error(
            vault.serial + " no tiene fallecidos asociados."
          );
        }

        const imageData = await readFile(photo);

        log("Procesando " + vault.serial + "...");

        const response = await fetch("/api/historical-import", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            serial: vault.serial,

            fallecidos: vault.people.map(person => ({
              nombre_completo: person.nombre_completo,
              fecha_nacimiento: person.fecha_nacimiento,
              fecha_fallecimiento: person.fecha_fallecimiento,
              edad_inscrita: person.edad_inscrita,
              dedicatoria: person.dedicatoria
            })),

            photoName: photo.name,
            photoMimeType: "image/jpeg",
            photoBase64: imageData
          })
        });

        let result;

        try {
          result = await response.json();
        } catch {
          throw new Error(
            vault.serial + ": El servidor no devolvió JSON válido."
          );
        }

        if (!response.ok || !result.success) {
  const detalle = result.detail
    ? " | DETALLE: " + result.detail
    : "";

  throw new Error(
    vault.serial + ": " +
    (result.error || "Error desconocido del servidor.") +
    detalle
  );
}

        processed.push(result);
        completed++;

        $("bar").style.width =
          (completed / 27 * 100) + "%";

        $("status").textContent =
          "Procesadas " + completed + " de 27 bóvedas.";

        log(
          vault.serial +
          " | Fallecidos nuevos: " +
          result.fallecidos_insertados +
          " | Ya existentes: " +
          result.fallecidos_ya_existentes +
          " | Fotografía registrada."
        );
      }

      $("status").textContent =
        "Importación finalizada: 27 bóvedas procesadas.";

      log("IMPORTACIÓN COMPLETADA.");

    } catch (error) {
      $("status").textContent =
        "Importación detenida. Revisa el error.";

      log("ERROR: " + error.message);

      console.error("LAPIS IMPORT:", error);

    } finally {
      start.disabled = false;
    }
  });

  console.log("LAPIS: Importador histórico cargado correctamente.");

})();
