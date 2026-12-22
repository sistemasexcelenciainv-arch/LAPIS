
(function () {
    "use strict";

    let data = null;
    let modal = null;
    let selectedCemetery = "";
    let selectedPavilion = "";
    let selectedGallery = "";
    let selectedRow = "";
    let searchTerm = "";
    let selectedPersonType = "all";
    let currentUserRole = "";
    
    const normalizeSearchText = value => String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const esc = value => String(value ?? "").replace(
        /[&<>"']/g,
        c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[c]
    );

    function createModal() {
        if (modal) return;

        const style = document.createElement("style");
        style.textContent = `
            #lapisVaults {
                position: fixed;
                inset: 0;
                z-index: 950000;
                overflow-y: auto;
                background: #f4f7fb;
                color: #172033;
                font-family: Inter, Arial, sans-serif;
            }
            #lapisVaults * { box-sizing: border-box; }
            .lv-wrap {
                width: min(1150px, calc(100% - 30px));
                margin: auto;
                padding: 25px 0 50px;
            }
            .lv-header {
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:12px;
                margin-bottom:25px;
            }
            .lv-header h2 {
                margin:0;
                font-size:24px;
                font-weight:850;
            }
            .lv-muted { color:#7b879b; font-size:12px; }
            .lv-button {
                border:0;
                border-radius:10px;
                padding:11px 15px;
                background:#1d4ed8;
                color:white;
                font-weight:700;
                cursor:pointer;
            }
            .lv-button.secondary {
                background:white;
                color:#334155;
                border:1px solid #dce4ef;
            }
            .lv-panel {
                padding:20px;
                border:1px solid #e2e8f0;
                border-radius:18px;
                background:white;
                margin-bottom:18px;
            }
            .lv-filters {
                display:grid;
                grid-template-columns:repeat(4,1fr);
                gap:12px;
            }
            .lv-field label {
                display:block;
                margin-bottom:7px;
                font-size:11px;
                color:#64748b;
                font-weight:700;
            }
            .lv-field input,.lv-field select {
                width:100%;
                min-width:0;
                padding:12px;
                border:1px solid #dbe3ef;
                border-radius:10px;
                background:white;
                color:#172033;
                outline:none;
            }
            .lv-search { margin-top:15px; }
            .lv-summary {
                display:flex;
                justify-content:space-between;
                gap:10px;
                align-items:center;
                margin:20px 0 12px;
            }
            .lv-grid {
                display:grid;
                grid-template-columns:repeat(2,minmax(0,1fr));
                gap:14px;
            }
            .lv-card {
                padding:18px;
                border:1px solid #e1e8f2;
                border-radius:16px;
                background:white;
            }
            .lv-card-top {
                display:flex;
                justify-content:space-between;
                gap:8px;
                align-items:center;
            }
            .lv-serial {
                font-size:18px;
                font-weight:850;
                color:#17366b;
            }
            .lv-status {
                padding:5px 9px;
                border-radius:20px;
                font-size:10px;
                font-weight:800;
                background:#fef3c7;
                color:#92400e;
            }
            .lv-status.legible {
                background:#dcfce7;
                color:#166534;
            }
            .lv-status.ilegible {
                background:#fee2e2;
                color:#991b1b;
            }
            .lv-status.libre {
                background:#e2e8f0;
                color:#475569;
            }
            .lv-code {
                margin-top:8px;
                color:#64748b;
                font-size:11px;
                overflow-wrap:anywhere;
            }
            .lv-location {
                margin-top:13px;
                padding:10px;
                border-radius:10px;
                background:#f5f7fb;
                color:#475569;
                font-size:12px;
            }
            
.lv-photo-preview {
    display: block;
    width: 100%;
    max-height: 230px;
    object-fit: contain;
    margin-top: 13px;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #f8fafc;
    cursor: zoom-in;
}

.lv-photo-empty {
    margin-top: 12px;
    padding: 18px;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    color: #64748b;
    font-size: 12px;
    text-align: center;
}

.lv-pdf-btn {
    border: 1px solid #bfdbfe;
    background: #eff6ff;
    color: #1d4ed8;
    border-radius: 9px;
    padding: 9px 12px;
    font-weight: 750;
    cursor: pointer;
}

.lv-photo-link {
    display: block;
    cursor: zoom-in;
}

            .lv-details {
                margin-top:14px;
                padding-top:12px;
                border-top:1px solid #edf0f5;
                font-size:12px;
                line-height:1.7;
            }
            .lv-details summary {
                cursor:pointer;
                color:#2453a6;
                font-weight:800;
            }
            .lv-empty {
                padding:35px;
                text-align:center;
                background:white;
                border:1px dashed #cbd5e1;
                border-radius:16px;
                color:#64748b;
            }
            .lv-actions {
                display:flex;
                gap:8px;
                flex-wrap:wrap;
                margin-top:12px;
            }
            .lv-edit-btn {
                border:1px solid #cbd5e1;
                background:#eff6ff;
                color:#1d4ed8;
                border-radius:9px;
                padding:8px 11px;
                font-weight:750;
                cursor:pointer;
            }
            .lv-delete-btn {
    border: 1px solid #fecaca;
    background: #fff1f2;
    color: #b91c1c;
    border-radius: 9px;
    padding: 8px 11px;
    font-weight: 750;
    cursor: pointer;
}

.lv-delete-btn:disabled {
    opacity: .6;
    cursor: wait;
}
            .lv-editor {
                display:none;
                margin:14px 0;
                padding:18px;
                border:1px solid #bfdbfe;
                border-radius:14px;
                background:#eff6ff;
            }
            .lv-editor h3 {
                margin:0 0 14px;
                color:#17366b;
                font-size:16px;
            }
            .lv-form-grid {
                display:grid;
                grid-template-columns:repeat(2,minmax(0,1fr));
                gap:12px;
            }
            .lv-form-field label {
                display:block;
                margin-bottom:6px;
                color:#475569;
                font-size:11px;
                font-weight:800;
            }
            .lv-form-field input,
            .lv-form-field select,
            .lv-form-field textarea {
                width:100%;
                padding:10px 11px;
                border:1px solid #cbd5e1;
                border-radius:9px;
                background:white;
                color:#172033;
                font:inherit;
                font-size:13px;
            }
            .lv-form-field textarea {
                min-height:76px;
                resize:vertical;
            }
            .lv-form-wide { grid-column:1/-1; }
            .lv-editor-actions {
                display:flex;
                gap:9px;
                margin-top:14px;
            }
            .lv-filename-overlay {
                position:fixed;
                inset:0;
                z-index:960000;
                display:flex;
                align-items:center;
                justify-content:center;
                padding:18px;
                background:rgba(15,23,42,.58);
            }
            .lv-filename-dialog {
                width:min(460px,100%);
                padding:22px;
                border:1px solid #e2e8f0;
                border-radius:18px;
                background:#fff;
                box-shadow:0 24px 70px rgba(15,23,42,.28);
            }
            .lv-filename-dialog h3 {
                margin:0 0 7px;
                color:#172033;
                font-size:18px;
            }
            .lv-filename-dialog p {
                margin:0 0 16px;
                color:#64748b;
                font-size:13px;
                line-height:1.5;
            }
            .lv-filename-dialog label {
                display:block;
                margin-bottom:7px;
                color:#475569;
                font-size:12px;
                font-weight:800;
            }
            .lv-filename-dialog input {
                width:100%;
                padding:12px;
                border:1px solid #cbd5e1;
                border-radius:10px;
                color:#172033;
                background:#fff;
                font:inherit;
                font-size:14px;
                outline:none;
            }
            .lv-filename-dialog input:focus {
                border-color:#2563eb;
                box-shadow:0 0 0 3px rgba(37,99,235,.12);
            }
            .lv-filename-hint {
                margin-top:7px;
                color:#64748b;
                font-size:11px;
            }
            .lv-filename-error {
                display:none;
                margin-top:8px;
                color:#b91c1c;
                font-size:12px;
                font-weight:700;
            }
            .lv-filename-actions {
                display:flex;
                justify-content:flex-end;
                flex-wrap:wrap;
                gap:9px;
                margin-top:19px;
            }
            .lv-filename-actions button {
                border:0;
                border-radius:9px;
                padding:10px 14px;
                font-weight:750;
                cursor:pointer;
            }
            .lv-filename-cancel {
                color:#334155;
                background:#f1f5f9;
            }
            .lv-filename-confirm {
                color:#fff;
                background:#1d4ed8;
            }
            .lv-message {
                display:none;
                margin:12px 0;
                padding:11px 13px;
                border-radius:9px;
                font-size:12px;
                font-weight:700;
            }
            .lv-message.success {
                display:block;
                color:#166534;
                background:#dcfce7;
            }
            .lv-message.error {
                display:block;
                color:#991b1b;
                background:#fee2e2;
            }
            .lv-button:disabled,
            .lv-edit-btn:disabled {
                opacity:.6;
                cursor:wait;
            }
            @media(max-width:760px) {
                .lv-filters { grid-template-columns:repeat(2,1fr); }
                .lv-grid { grid-template-columns:1fr; }
                .lv-form-grid { grid-template-columns:1fr; }
                .lv-form-wide { grid-column:auto; }
                .lv-wrap { width:calc(100% - 22px); }
            }
        `;
        document.head.appendChild(style);

        modal = document.createElement("div");
        modal.id = "lapisVaults";
        modal.innerHTML = `
            <div class="lv-wrap">

                <header class="lv-header">
                    <div>
                        <h2>Consulta de bóvedas</h2>
                        <div class="lv-muted">
                            Inventario del cementerio
                        </div>
                    </div>
                    <button class="lv-button secondary"
                        id="lvClose">← Volver</button>
                </header>

                <section class="lv-panel">
                    <div class="lv-filters">

                        <div class="lv-field">
                            <label>CEMENTERIO</label>
                            <select id="lvCemetery"></select>
                        </div>

                        <div class="lv-field">
                            <label>PABELLÓN</label>
                            <select id="lvPavilion"></select>
                        </div>

                        <div class="lv-field">
                            <label>GALERÍA</label>
                            <select id="lvGallery"></select>
                        </div>

                        <div class="lv-field">
                            <label>FILA</label>
                            <select id="lvRow"></select>
                        </div>
                        <div class="lv-field">
    <label>TIPO DE FALLECIDO</label>
    <select id="lvPersonType">
        <option value="all">Todos</option>
        <option value="identified">Identificados</option>
        <option value="nn">No identificados (N.N.)</option>
    </select>
</div>

                    </div>

                    <div class="lv-field lv-search">
                        <label>BUSCAR EN TODOS LOS DATOS</label>
                        <input id="lvSearch"
                            placeholder="Ej. número oficial, serial, código, nombre, fecha o ubicación">
                    </div>
                </section>

                <div class="lv-summary">
                    <strong>Inventario de bóvedas</strong>
                    <span class="lv-muted" id="lvCount">Cargando...</span>
                </div>

                <div id="lvMessage" class="lv-message"
                    role="status" aria-live="polite"></div>

                <section id="lvEditor" class="lv-editor"></section>

                <div id="lvResults">
                    <div class="lv-empty">Cargando inventario...</div>
                </div>

            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelector("#lvClose")
            .addEventListener("click", close);

        modal.querySelector("#lvCemetery")
            .addEventListener("change", e => {
                selectedCemetery = e.target.value;
                selectedPavilion = "";
                selectedGallery = "";
                selectedRow = "";
                updateFilters();
                render();
            });

        modal.querySelector("#lvPavilion")
            .addEventListener("change", e => {
                selectedPavilion = e.target.value;
                selectedGallery = "";
                selectedRow = "";
                updateFilters();
                render();
            });

        modal.querySelector("#lvGallery")
            .addEventListener("change", e => {
                selectedGallery = e.target.value;
                selectedRow = "";
                updateFilters();
                render();
            });

        modal.querySelector("#lvRow")
            .addEventListener("change", e => {
                selectedRow = e.target.value;
                render();
            });
        modal.querySelector("#lvPersonType")
    .addEventListener("change", e => {
        selectedPersonType = e.target.value;
        render();
    });

        modal.querySelector("#lvSearch")
            .addEventListener("input", e => {
                searchTerm = e.target.value.trim().toLowerCase();
                render();
            });

        // Delegación de eventos para los botones de edición.
       
modal.addEventListener("click", async e => {
    // ELIMINAR FALLECIDO (SOLO ADMINISTRADORES)
    const deleteButton = e.target.closest("[data-lv-delete]");

    if (deleteButton) {
        await deleteFallecido(
            deleteButton.dataset.lvDelete,
            deleteButton
        );
        return;
    }
    // DESCARGAR PDF DE LA BÓVEDA
    const pdfButton = e.target.closest("[data-lv-pdf]");

    if (pdfButton) {
        await downloadVaultPdf(
            pdfButton.dataset.lvPdf,
            pdfButton
        );
        return;
    }

    // AGREGAR UN FALLECIDO A UNA BÓVEDA EXISTENTE
    const addPersonButton = e.target.closest("[data-lv-add-person]");
    if (addPersonButton) {
        openNewPersonForm(addPersonButton.dataset.lvAddPerson);
        return;
    }

    // EDITAR DATOS DE LA BÓVEDA O FALLECIDO
    const editButton = e.target.closest("[data-lv-edit]");

    if (!editButton) return;

    openEditor(
        editButton.dataset.lvEdit,
        editButton.dataset.lvId
    );
});


        modal.addEventListener("submit", async e => {
            const editForm = e.target.closest("#lvEditForm");
            const newPersonForm = e.target.closest("#lvNewPersonForm");
            if (!editForm && !newPersonForm) return;

            e.preventDefault();
            if (editForm) await saveEditor(editForm);
            else await saveNewPerson(newPersonForm);
        });
    }

    function locationRows() {
        return (data?.sepulturas || []).filter(v =>
            !selectedCemetery ||
            String(v.cementerio_id) === selectedCemetery
        );
    }

    function fillSelect(id, values, selected, label) {
        const select = modal.querySelector("#" + id);
        const previous = selected;

        select.innerHTML =
            `<option value="">Todos</option>` +
            values.map(v =>
                `<option value="${esc(v)}">${esc(v)}</option>`
            ).join("");

        if (values.some(v => String(v) === previous)) {
            select.value = previous;
        } else {
            select.value = "";
        }

        if (label) {
            select.setAttribute("aria-label", label);
        }
    }

    function updateFilters() {
        const cemeteries = data?.cementerios || [];
        const cemeterySelect = modal.querySelector("#lvCemetery");

        cemeterySelect.innerHTML = cemeteries.map(c =>
            `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`
        ).join("");

        if (!selectedCemetery && cemeteries.length) {
            selectedCemetery = String(cemeteries[0].id);
        }

        cemeterySelect.value = selectedCemetery;

        const rows = locationRows();

        const pavilions = [...new Set(
            rows.map(v => v.pabellon).filter(v => v != null)
        )].sort((a,b) => String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' }));

        fillSelect(
            "lvPavilion",
            pavilions,
            selectedPavilion,
            "Pabellón"
        );

        selectedPavilion =
            modal.querySelector("#lvPavilion").value;

        const pavilionRows = rows.filter(v =>
            !selectedPavilion ||
            String(v.pabellon) === selectedPavilion
        );

        const galleries = [...new Set(
            pavilionRows.map(v => v.galeria).filter(v => v != null)
        )].sort((a,b) => a-b);

        fillSelect(
            "lvGallery",
            galleries,
            selectedGallery,
            "Galería"
        );

        selectedGallery =
            modal.querySelector("#lvGallery").value;

        const galleryRows = pavilionRows.filter(v =>
            !selectedGallery ||
            String(v.galeria) === selectedGallery
        );

        const rowNumbers = [...new Set(
            galleryRows.map(v => v.fila).filter(v => v != null)
        )].sort((a,b) => a-b);

        fillSelect(
            "lvRow",
            rowNumbers,
            selectedRow,
            "Número de galería"
        );

        selectedRow = modal.querySelector("#lvRow").value;
    }

    function render() {
        if (!data) return;

        let records = locationRows();

        if (selectedPavilion) {
            records = records.filter(v =>
                String(v.pabellon) === selectedPavilion
            );
        }

        if (selectedGallery) {
            records = records.filter(v =>
                String(v.galeria) === selectedGallery
            );
        }

        if (selectedRow) {
            records = records.filter(v =>
                String(v.fila) === selectedRow
            );
        }

        const people = data.fallecidos || [];
        const photos = data.fotografias || [];
        // FILTRO POR TIPO DE FALLECIDO
if (selectedPersonType !== "all") {
    records = records.filter(v => {
        const associated = people.filter(p =>
            String(p.sepultura_id) === String(v.id)
        );

        return associated.some(p => {
            const isNN = p.es_nn === true ||
                /^N\.?N\.?$/i.test(
                    String(p.nombre_completo || "").trim()
                );

            return selectedPersonType === "nn"
                ? isNN
                : !isNN;
        });
    });
}

        if (searchTerm) {
            const terms = normalizeSearchText(searchTerm)
                .split(/\s+/)
                .filter(Boolean);

            records = records.filter(v => {
                const associated = people.filter(p =>
                    String(p.sepultura_id) === String(v.id)
                );
                const vaultPhotos = photos.filter(photo =>
                    String(photo.sepultura_id) === String(v.id)
                );
                const cemetery = (data.cementerios || []).find(c =>
                    String(c.id) === String(v.cementerio_id)
                );

                // Se indexan los nombres de los campos y sus valores para
                // permitir búsquedas por cualquier dato visible o relacionado.
                const searchableValues = [
                    "serial", v.serial,
                    "numero oficial", v.numero_oficial,
                    "numero de boveda", v.numero_oficial,
                    "codigo", v.codigo_original,
                    "codigo inventario", v.codigo_inventario,
                    "id boveda", v.id,
                    "cementerio", cemetery?.nombre,
                    "pabellon", v.pabellon,
                    "galeria", v.galeria,
                    "fila", v.fila,
                    "estado", v.estado,
                    "observaciones", v.observaciones,
                    ...associated.flatMap(p => [
                        "nombre", p.nombre_completo,
                        "identificador", p.identificador_complementario,
                        "fecha nacimiento", p.fecha_nacimiento,
                        "fecha fallecimiento", p.fecha_fallecimiento,
                        "edad", p.edad_inscrita,
                        "dedicatoria", p.dedicatoria,
                        "id fallecido", p.id,
                        p.es_nn === true ? "N.N. no identificado" : "persona identificada"
                    ]),
                    ...vaultPhotos.flatMap(photo => [
                        "fotografia", photo.tipo_fotografia,
                        photo.nombre_original,
                        photo.tipo_archivo,
                        "id fotografia", photo.id
                    ])
                ]
                    .map(normalizeSearchText)
                    .filter(Boolean);

                // Cada palabra puede coincidir en un campo diferente.
                // También se compara sin espacios para códigos con/sin guiones.
                return terms.every(term =>
                    searchableValues.some(value =>
                        value.includes(term) ||
                        value.replace(/\s+/g, "").includes(term)
                    )
                );
            });
        }

        modal.querySelector("#lvCount").textContent =
            records.length + " bóveda(s)";

        if (!records.length) {
            modal.querySelector("#lvResults").innerHTML = `
                <div class="lv-empty">
                    No encontramos bóvedas con esos filtros.
                </div>
            `;
            return;
        }

        modal.querySelector("#lvResults").innerHTML = `
            <div class="lv-grid">
                ${records.map(v => {
                    const associated = people.filter(p =>
                        p.sepultura_id === v.id
                    );

                    const images = photos.filter(p =>
                        p.sepultura_id === v.id
                    );

                    const status = String(v.estado || "")
                        .toLowerCase();

                    const statusClass =
                        status === "legible" ? "legible" :
                        status === "ilegible" ? "ilegible" :
                        status === "libre" ? "libre" : "";

                    return `
                        <article class="lv-card">

                            <div class="lv-card-top">
                                <div class="lv-serial">
                                    ${v.numero_oficial ? "N.º oficial " + esc(v.numero_oficial) : "Serial " + esc(v.serial)}
                                </div>
                                <span class="lv-status ${statusClass}">
                                    ${esc(v.estado)}
                                </span>
                            </div>

                            <div class="lv-code">
                                ${v.numero_oficial ? "Serial interno: " + esc(v.serial) : "Inventario: " + esc(v.codigo_inventario || "Sin código")}
                            </div>

                            <div class="lv-location">
                                Pabellón ${esc(v.pabellon)}
                                · Galería ${esc(v.galeria)}
                                · Fila ${esc(v.fila)}
                            </div>
                            
${(() => {
    const lapidaPhoto = images.find(photo =>
        String(photo.tipo_fotografia).toLowerCase() === "lapida"
    ) || images[0];

    return lapidaPhoto
        ? `
            <a class="lv-photo-link"
                href="/api/vault-photo?id=${encodeURIComponent(lapidaPhoto.id)}"
                target="_blank"
                rel="noopener">
                <img
                    class="lv-photo-preview"
                    src="/api/vault-photo?id=${encodeURIComponent(lapidaPhoto.id)}"
                    alt="Fotografía de la lápida ${esc(v.serial)}"
                    loading="lazy">
            </a>
            <div class="lv-muted">Fotografía de la lápida</div>
        `
        : `
            <div class="lv-photo-empty">
                No hay fotografía registrada.
            </div>
        `;
})()}


                            <details class="lv-details">
                                <summary>
                                    Ver ficha y datos asociados
                                </summary>

                                <p>
                                    <strong>Código original:</strong>
                                    ${esc(v.codigo_original || "No registrado")}
                                </p>

                                <p>
                                    <strong>Fallecidos:</strong>
                                    ${associated.length}
                                </p>

                                ${associated.length
                                    ? associated.map(p => `
                                       
<div>
    <strong>
        ${esc(p.nombre_completo)}
    </strong>

    ${p.es_nn === true ||
        /^N\.?N\.?$/i.test(String(p.nombre_completo || "").trim())
        ? `<span class="lv-status" style="margin-left:6px;background:#fef3c7;color:#92400e;">N.N. · No identificado</span>`
        : ""
    }

    ${p.identificador_complementario
        ? `<br><strong>Identificador complementario:</strong> ${esc(p.identificador_complementario)}`
        : ""
    }

    <br>
    Nacimiento:

                                            ${esc(p.fecha_nacimiento || "No registrado")}
                                            <br>
                                            Fallecimiento:
                                            ${esc(p.fecha_fallecimiento || "No registrado")}
                                            <br>
                                            Edad inscrita:
                                            ${esc(p.edad_inscrita || "No registrada")}
                                            ${p.dedicatoria
                                                ? `<br>Dedicatoria: ${esc(p.dedicatoria)}`
                                                : ""}
                                            <div class="lv-actions">

    <button type="button"
        class="lv-edit-btn"
        data-lv-edit="fallecido"
        data-lv-id="${esc(p.id)}">
        Editar datos del fallecido
    </button>

    ${currentUserRole === "administrador" ? `
        <button type="button"
            class="lv-delete-btn"
            data-lv-delete="${esc(p.id)}">
            🗑 Eliminar fallecido
        </button>
    ` : ""}

</div>
                                        </div>
                                        <hr>
                                    `).join("")
                                    : "<p>Sin personas asociadas.</p>"
                                }

                                ${String(v.estado || "").toLowerCase() !== "libre" ? `
                                    <div class="lv-actions">
                                        <button type="button" class="lv-edit-btn"
                                            data-lv-add-person="${esc(v.id)}">
                                            + Agregar fallecido
                                        </button>
                                    </div>
                                ` : ""}

                                <p>
                                    <strong>Fotografías registradas:</strong>
                                    ${images.length}
                                </p>

                                ${images.map(photo => `
                                    <p>
                                        ${esc(photo.tipo_fotografia)}
                                        · ${esc(photo.nombre_original || "Fotografía")}
                                    </p>
                                `).join("")}

                                ${v.observaciones
                                    ? `<p><strong>Observaciones:</strong> ${esc(v.observaciones)}</p>`
                                    : ""}

                               
<div class="lv-actions">

    <button type="button"
        class="lv-pdf-btn"
        data-lv-pdf="${esc(v.id)}">
        <i class="fas fa-file-pdf"></i>
        Descargar PDF
    </button>

    <button type="button"
        class="lv-edit-btn"
        data-lv-edit="sepultura"
        data-lv-id="${esc(v.id)}">
        Editar datos de la bóveda
    </button>

</div>

                            </details>
                        </article>
                    `;
                }).join("")}
            </div>
        `;
    }
    
    // ==========================================
    // LAPIS - GENERADOR PDF DE BOVEDAS
    // ==========================================

    async function getPhotoAsJpeg(photoId) {
        const response = await fetch(
            `/api/vault-photo?id=${encodeURIComponent(photoId)}`,
            {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        if (!response.ok) {
            throw new Error(
                "No fue posible recuperar la fotografía desde R2."
            );
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        try {
            const img = await new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () => reject(
                    new Error("No se pudo procesar la fotografía.")
                );
                image.src = url;
            });

            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;

            canvas.getContext("2d").drawImage(img, 0, 0);

            return {
                data: canvas.toDataURL("image/jpeg", 0.88),
                width: canvas.width,
                height: canvas.height
            };

        } finally {
            URL.revokeObjectURL(url);
        }
    }


    function sanitizePdfFilename(value) {
        return String(value ?? "")
            .replace(/[\u0000-\u001f<>:"/\\|?*]/g, "-")
            .replace(/\s+/g, " ")
            .trim()
            .replace(/\.pdf$/i, "")
            .replace(/[. -]+$/g, "")
            .replace(/^\s+|\s+$/g, "")
            .slice(0, 120)
            .trim();
    }

    function requestPdfFilename(suggestedName) {
        return new Promise(resolve => {
            const overlay = document.createElement("div");
            overlay.className = "lv-filename-overlay";
            overlay.innerHTML = [
                '<form class="lv-filename-dialog" role="dialog" aria-modal="true" aria-labelledby="lvFilenameTitle">',
                '<h3 id="lvFilenameTitle">Nombre del archivo PDF</h3>',
                '<p>Escribe cómo quieres que se llame el archivo antes de descargarlo.</p>',
                '<label for="lvPdfFilename">Nombre para guardar</label>',
                '<input id="lvPdfFilename" type="text" maxlength="120" autocomplete="off" value="',
                esc(suggestedName),
                '" placeholder="Escribe el nombre del PDF" />',
                '<div class="lv-filename-hint">La extensión .pdf se agregará automáticamente.</div>',
                '<div class="lv-filename-error" id="lvFilenameError">Escribe un nombre válido para el archivo.</div>',
                '<div class="lv-filename-actions">',
                '<button type="button" class="lv-filename-cancel">Cancelar</button>',
                '<button type="submit" class="lv-filename-confirm">Continuar y descargar</button>',
                '</div></form>'
            ].join("");
            document.body.appendChild(overlay);

            const form = overlay.querySelector("form");
            const input = overlay.querySelector("#lvPdfFilename");
            const error = overlay.querySelector("#lvFilenameError");
            let finished = false;

            const finish = value => {
                if (finished) return;
                finished = true;
                document.removeEventListener("keydown", onKeyDown);
                overlay.remove();
                resolve(value);
            };

            const onKeyDown = event => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    finish(null);
                }
            };

            form.addEventListener("submit", event => {
                event.preventDefault();
                const filename = sanitizePdfFilename(input.value);
                if (!filename) {
                    error.style.display = "block";
                    input.focus();
                    return;
                }
                finish(filename);
            });

            overlay.querySelector(".lv-filename-cancel")
                .addEventListener("click", () => finish(null));

            overlay.addEventListener("click", event => {
                if (event.target === overlay) finish(null);
            });

            document.addEventListener("keydown", onKeyDown);
            input.focus();
            input.select();
        });
    }

    async function downloadVaultPdf(vaultId, button) {

        const originalText = button.textContent;

        try {

            if (!window.jspdf || !window.jspdf.jsPDF) {
                throw new Error(
                    "La librería jsPDF no está disponible."
                );
            }

            // CONSULTAR DATOS ACTUALES

            const vault = (data?.sepulturas || []).find(v =>
                String(v.id) === String(vaultId)
            );

            if (!vault) {
                throw new Error("No se encontró la bóveda.");
            }

            const people = (data.fallecidos || []).filter(p =>
                String(p.sepultura_id) === String(vault.id)
            );

            const photos = (data.fotografias || []).filter(p =>
                String(p.sepultura_id) === String(vault.id)
            );

            const serial = vault.serial || "SEP-" + vault.id;
            const isNNPerson = person =>
                person?.es_nn === true ||
                /^N\.?\s*N\.?$/i.test(String(person?.nombre_completo || "").trim());

            const firstNNWithProtocol = people.find(person =>
                isNNPerson(person) &&
                String(person.identificador_complementario || "").trim()
            );
            const firstNNProtocol = firstNNWithProtocol
                ? String(firstNNWithProtocol.identificador_complementario).trim()
                : "";

            const suggestedSafeSerial = String(serial)
                .replace(/[^a-zA-Z0-9_-]/g, "_");
            const suggestedSafeProtocol = firstNNProtocol
                ? "_" + firstNNProtocol.replace(/[^a-zA-Z0-9_-]/g, "_")
                : "";
            const suggestedFilename = "LAPIS_" + suggestedSafeSerial + suggestedSafeProtocol;

            // Pedir el nombre antes de iniciar la generación del documento.
            const chosenFilename = await requestPdfFilename(suggestedFilename);
            if (chosenFilename === null) return;

            button.disabled = true;
            button.textContent = "Generando PDF...";

            const lapidaPhoto = photos.find(p =>
                String(p.tipo_fotografia).toLowerCase() === "lapida"
            ) || photos[0];

            const generalPhoto = photos.find(p =>
                ["boveda", "general"].includes(
                    String(p.tipo_fotografia).toLowerCase()
                )
            );

            button.disabled = true;
            button.textContent = "Generando PDF...";

            // RECUPERAR FOTOGRAFIAS PRIVADAS

            let lapidaImage = null;
            let generalImage = null;

            if (lapidaPhoto) {
                lapidaImage = await getPhotoAsJpeg(
                    lapidaPhoto.id
                );
            }

            if (generalPhoto) {
                generalImage = await getPhotoAsJpeg(
                    generalPhoto.id
                );
            }

            // CREAR DOCUMENTO

            const { jsPDF } = window.jspdf;

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4"
            });

            const pageW = 210;
            const pageH = 297;
            const margin = 15;
            const contentW = pageW - margin * 2;

            const location =
                `Pabellón ${vault.pabellon} · ` +
                `Galería ${vault.galeria} · ` +
                `Fila ${vault.fila}`;
// ENCABEZADO

            function header(title) {

                pdf.setFillColor(15, 23, 42);
                pdf.rect(0, 0, pageW, 27, "F");

                pdf.setTextColor(255, 255, 255);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(14);

                pdf.text(title, margin, 12);

                pdf.setFontSize(9);
                pdf.setFont("helvetica", "normal");

                pdf.text(serial, margin, 20);
            }

            // PIE DE PAGINA

            function footer() {

                pdf.setDrawColor(220, 226, 235);
                pdf.line(
                    margin,
                    285,
                    pageW - margin,
                    285
                );

                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(8);
                pdf.setTextColor(100, 116, 139);

                pdf.text(
                    "LAPIS - Sistema de inventario funerario",
                    margin,
                    291
                );
            }

            // AJUSTAR FOTOGRAFIA

            function addImage(image, y, maxHeight) {

                if (!image) return;

                const ratio = Math.min(
                    contentW / image.width,
                    maxHeight / image.height
                );

                const width = image.width * ratio;
                const height = image.height * ratio;

                pdf.addImage(
                    image.data,
                    "JPEG",
                    (pageW - width) / 2,
                    y,
                    width,
                    height
                );
            }

            // TEXTO CON SALTO AUTOMATICO

            function addParagraph(text, x, y, options = {}) {

                const fontSize = options.fontSize || 9;
                const maxWidth = options.maxWidth || contentW;

                pdf.setFontSize(fontSize);

                const lines = pdf.splitTextToSize(
                    String(text || ""),
                    maxWidth
                );

                pdf.text(lines, x, y);

                return y + lines.length * (fontSize * 0.45) + 3;
            }

            // ======================================
            // PAGINA 1 - IDENTIFICACION Y LAPIDA
            // ======================================

            header("FICHA INDIVIDUAL DE BOVEDA");

            let y = 38;

            pdf.setTextColor(30, 41, 59);

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(10);
            pdf.text("UBICACION FISICA", margin, y);

            y += 7;

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(10);

            y = addParagraph(location, margin, y);

            pdf.setFont("helvetica", "bold");
            pdf.text("Estado:", margin, y);

            pdf.setFont("helvetica", "normal");
            pdf.text(
                String(vault.estado || "No registrado"),
                margin + 18,
                y
            );

            y += 8;

            pdf.setFont("helvetica", "bold");
            pdf.text("Codigo original:", margin, y);

            pdf.setFont("helvetica", "normal");

            y = addParagraph(
                vault.codigo_original || "No registrado",
                margin + 31,
                y
            );

            pdf.setFont("helvetica", "bold");
            pdf.text("Codigo de inventario:", margin, y);

            pdf.setFont("helvetica", "normal");

            y = addParagraph(
                vault.codigo_inventario || "Sin codigo",
                margin + 43,
                y
            );

            y += 5;

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(11);

            pdf.text(
                "FOTOGRAFIA DE LA LAPIDA",
                margin,
                y
            );

            y += 6;

            pdf.setDrawColor(203, 213, 225);
            pdf.setFillColor(248, 250, 252);

            pdf.roundedRect(
                margin,
                y,
                contentW,
                125,
                3,
                3,
                "FD"
            );

            if (lapidaImage) {

                addImage(
                    lapidaImage,
                    y + 4,
                    117
                );

            } else {

                pdf.setFont("helvetica", "italic");
                pdf.setFontSize(10);
                pdf.setTextColor(100, 116, 139);

                pdf.text(
                    "No hay fotografia de lapida registrada.",
                    pageW / 2,
                    y + 63,
                    { align: "center" }
                );
            }

            // ======================================
            // PAGINA 2 - FALLECIDOS Y OBSERVACIONES
            // ======================================

            pdf.addPage();

            header("DATOS ASOCIADOS A LA BOVEDA");

            y = 39;

            pdf.setTextColor(30, 41, 59);
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(11);

            pdf.text(
                `FALLECIDOS REGISTRADOS: ${people.length} · N.N.: ${people.filter(isNNPerson).length}`,
                margin,
                y
            );

            y += 10;

            if (!people.length) {

                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(10);

                y = addParagraph(
                    "No hay fallecidos asociados a esta boveda.",
                    margin,
                    y
                );
            }

            for (let i = 0; i < people.length; i++) {

                const person = people[i];

                const esNN = isNNPerson(person);
                const protocoloNN = String(person.identificador_complementario || "").trim();

                const details = [
                    `Nacimiento: ${person.fecha_nacimiento || "No registrado"}`,
                    `Fallecimiento: ${person.fecha_fallecimiento || "No registrado"}`,
                    `Edad inscrita: ${person.edad_inscrita || "No registrada"}`
                ];

                if (y > 238) {
                    pdf.addPage();
                    header("DATOS DE FALLECIDOS");
                    y = 39;
                }

                pdf.setTextColor(6, 95, 70);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(10);

                y = addParagraph(
                    `${i + 1}. ${person.nombre_completo}`,
                    margin,
                    y
                );

                if (esNN) {
                    y = addParagraph(
                        `N.º de protocolo: ${protocoloNN || "No registrado"}`,
                        margin + 3,
                        y,
                        { fontSize: 9 }
                    );
                }
pdf.setTextColor(51, 65, 85);
                pdf.setFont("helvetica", "normal");

                for (const detail of details) {

                    y = addParagraph(
                        detail,
                        margin + 3,
                        y,
                        { fontSize: 9 }
                    );
                }

                if (person.dedicatoria) {

                    y = addParagraph(
                        `Dedicatoria: ${person.dedicatoria}`,
                        margin + 3,
                        y,
                        { fontSize: 9 }
                    );
                }

                y += 4;
            }

            // OBSERVACIONES

            if (vault.observaciones) {

                if (y > 260) {
                    pdf.addPage();
                    header("OBSERVACIONES");
                    y = 39;
                }

                pdf.setTextColor(30, 41, 59);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(10);

                pdf.text(
                    "OBSERVACIONES",
                    margin,
                    y
                );

                y += 7;

                pdf.setFont("helvetica", "normal");

                y = addParagraph(
                    vault.observaciones,
                    margin,
                    y,
                    { fontSize: 9 }
                );
            }

            // FOTOGRAFIA GENERAL OPCIONAL

            if (generalImage) {

                if (y > 155) {
                    pdf.addPage();
                    header("REGISTRO FOTOGRAFICO");
                    y = 40;
                }

                pdf.setTextColor(30, 41, 59);
                pdf.setFont("helvetica", "bold");
                pdf.setFontSize(10);

                pdf.text(
                    "FOTOGRAFIA GENERAL DE LA BOVEDA",
                    margin,
                    y
                );

                addImage(
                    generalImage,
                    y + 7,
                    95
                );
            }

            // NUMERACION DE PAGINAS

            const totalPages = pdf.internal.getNumberOfPages();

            for (let page = 1; page <= totalPages; page++) {

                pdf.setPage(page);

                footer();

                pdf.setFontSize(8);
                pdf.setTextColor(100, 116, 139);

                pdf.text(
                    `Pagina ${page} de ${totalPages}`,
                    pageW - margin,
                    291,
                    { align: "right" }
                );
            }

            // DESCARGAR

            pdf.save(chosenFilename + ".pdf");

            showMessage(
                `PDF de ${serial} generado correctamente.`,
                "success"
            );

        } catch (error) {

            console.error("[LAPIS PDF]", error);

            showMessage(
                error.message ||
                "No fue posible generar el PDF.",
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = originalText;
        }
    }

async function deleteFallecido(id, button) {

    if (currentUserRole !== "administrador") {
        showMessage(
            "No tienes permisos para eliminar registros.",
            "error"
        );
        return;
    }

    const person = (data?.fallecidos || []).find(
        p => String(p.id) === String(id)
    );

    if (!person) {
        showMessage(
            "No se encontró el fallecido.",
            "error"
        );
        return;
    }

    const confirmed = window.confirm(
        "¿ESTÁS SEGURO DE ELIMINAR ESTE REGISTRO?\n\n" +
        "Nombre: " + person.nombre_completo + "\n" +
        "ID: " + person.id + "\n\n" +
        "Esta acción no se puede deshacer."
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Eliminando...";

    try {
        const response = await fetch(
            "/api/fallecido-delete",
            {
                method: "DELETE",
                credentials: "same-origin",
                cache: "no-store",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ id })
            }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok || !result.success) {
            throw new Error(
                result.error || "No fue posible eliminar el registro."
            );
        }

        data.fallecidos = data.fallecidos.filter(
            p => String(p.id) !== String(id)
        );

        render();

        showMessage(
            "Registro eliminado correctamente.",
            "success"
        );

    } catch (error) {

        showMessage(
            error.message || "Error eliminando el registro.",
            "error"
        );

        button.disabled = false;
        button.textContent = "🗑 Eliminar fallecido";
    }
}

    function showMessage(message, type) {
        const box = modal.querySelector("#lvMessage");
        box.textContent = message;
        box.className = "lv-message " + (type || "success");
        box.style.display = "block";
    }

    function hideEditor() {
        const editor = modal.querySelector("#lvEditor");
        editor.style.display = "none";
        editor.innerHTML = "";
    }

    function openNewPersonForm(vaultId) {
        const editor = modal.querySelector("#lvEditor");
        const vault = (data?.sepulturas || []).find(item =>
            String(item.id) === String(vaultId)
        );

        if (!vault) {
            showMessage("No se encontró la bóveda seleccionada.", "error");
            return;
        }

        if (String(vault.estado || "").toLowerCase() === "libre") {
            showMessage("Esta bóveda está marcada como Libre. Edita primero su estado para agregar un fallecido.", "error");
            return;
        }

        editor.innerHTML =
            '<h3>Agregar fallecido a ' + esc(vault.serial || "la bóveda") + '</h3>' +
            '<p class="lv-muted">El nuevo registro quedará asociado a esta bóveda. La ubicación física no se modifica.</p>' +
            '<form id="lvNewPersonForm">' +
                '<input type="hidden" name="sepultura_id" value="' + esc(vault.id) + '">' +
                '<div class="lv-form-grid">' +
                    '<div class="lv-form-field"><label for="lvNewEsNN">Tipo de identificación *</label>' +
                    '<select id="lvNewEsNN" name="es_nn" required>' +
                        '<option value="false" selected>Persona identificada</option>' +
                        '<option value="true">No identificado (N.N.)</option>' +
                    '</select></div>' +
                    '<div class="lv-form-field lv-form-wide" id="lvNewNameWrap">' +
                        '<label for="lvNewNombre">Nombre completo *</label>' +
                        '<input id="lvNewNombre" name="nombre_completo" maxlength="250" required placeholder="Nombre completo del fallecido">' +
                    '</div>' +
                    '<div class="lv-form-field lv-form-wide" id="lvNewIdentifierWrap" style="display:none;">' +
                        '<label for="lvNewIdentifier">Identificador complementario</label>' +
                        '<input id="lvNewIdentifier" name="identificador_complementario" maxlength="150" placeholder="Serial, código o referencia">' +
                    '</div>' +
                    '<div class="lv-form-field"><label for="lvNewNacimiento">Fecha de nacimiento</label>' +
                        '<input id="lvNewNacimiento" name="fecha_nacimiento" maxlength="2000" placeholder="Año o fecha"></div>' +
                    '<div class="lv-form-field"><label for="lvNewFallecimiento">Fecha de fallecimiento</label>' +
                        '<input id="lvNewFallecimiento" name="fecha_fallecimiento" maxlength="2000" placeholder="Año o fecha"></div>' +
                    '<div class="lv-form-field"><label for="lvNewEdad">Edad inscrita</label>' +
                        '<input id="lvNewEdad" name="edad_inscrita" maxlength="2000" placeholder="Ej. 74 años"></div>' +
                    '<div class="lv-form-field lv-form-wide"><label for="lvNewDedicatoria">Dedicatoria</label>' +
                        '<textarea id="lvNewDedicatoria" name="dedicatoria" maxlength="2000" placeholder="Epitafio o dedicatoria familiar"></textarea></div>' +
                '</div>' +
                '<div class="lv-editor-actions">' +
                    '<button class="lv-button" id="lvNewPersonSave" type="submit">Guardar fallecido</button>' +
                    '<button class="lv-button secondary" id="lvNewPersonCancel" type="button">Cancelar</button>' +
                '</div>' +
            '</form>';

        editor.style.display = "block";

        const typeSelect = editor.querySelector("#lvNewEsNN");
        const nameInput = editor.querySelector("#lvNewNombre");
        const nameWrap = editor.querySelector("#lvNewNameWrap");
        const identifierWrap = editor.querySelector("#lvNewIdentifierWrap");

        typeSelect.addEventListener("change", () => {
            const isNN = typeSelect.value === "true";
            nameWrap.style.display = isNN ? "none" : "";
            identifierWrap.style.display = isNN ? "" : "none";
            nameInput.required = !isNN;
            nameInput.value = isNN ? "N.N." : "";
            editor.querySelector("#lvNewIdentifier").value = "";
        });

        editor.querySelector("#lvNewPersonCancel").addEventListener("click", hideEditor);
        editor.scrollIntoView({ behavior: "smooth", block: "center" });
        modal.querySelector("#lvMessage").style.display = "none";
    }

    function openEditor(type, id) {
        const editor = modal.querySelector("#lvEditor");

        const record = type === "sepultura"
            ? (data?.sepulturas || []).find(
                v => String(v.id) === String(id)
            )
            : (data?.fallecidos || []).find(
                p => String(p.id) === String(id)
            );

        if (!record) {
            showMessage(
                "No se encontró el registro que deseas editar.",
                "error"
            );
            return;
        }

        const isVault = type === "sepultura";
        const vaultCemetery = isVault
            ? (data?.cementerios || []).find(c => String(c.id) === String(record.cementerio_id))
            : null;
        const isSerafinVault = normalizeSearchText(vaultCemetery?.nombre || "").includes("serafin");

        const fields = isVault
            ? `
                <div class="lv-form-field">
                    <label for="lvCodigoOriginal">
                        Código original *
                    </label>
                    <input
                        id="lvCodigoOriginal"
                        name="codigo_original"
                        maxlength="120"
                        required
                        value="${esc(record.codigo_original || "")}">
                </div>

                <div class="lv-form-field ${isSerafinVault ? "hidden" : ""}">
                    <label for="lvCodigoInventario">
                        Código de inventario
                    </label>
                    <input
                        id="lvCodigoInventario"
                        name="codigo_inventario"
                        maxlength="120"
                        value="${esc(record.codigo_inventario || "")}">
                </div>

                <div class="lv-form-field ${isSerafinVault ? "" : "hidden"} lv-form-wide">
                    <label for="lvNumeroOficialEdit">Número oficial de bóveda *</label>
                    <input
                        id="lvNumeroOficialEdit"
                        name="numero_oficial"
                        maxlength="120"
                        ${isSerafinVault ? "required" : ""}
                        value="${esc(record.numero_oficial || "")}">
                </div>

                <div class="lv-form-field">
                    <label for="lvPabellonEdit">Pabellón *</label>
                    <input
                        id="lvPabellonEdit"
                        name="pabellon"
                        type="number"
                        min="1"
                        step="1"
                        required
                        value="${esc(record.pabellon)}">
                </div>

                <div class="lv-form-field">
                    <label for="lvGaleriaEdit">Galería *</label>
                    <input
                        id="lvGaleriaEdit"
                        name="galeria"
                        type="${isSerafinVault ? "text" : "number"}"
                        ${isSerafinVault ? 'maxlength="5" pattern="[A-Za-z]{1,5}" inputmode="text" autocapitalize="characters" placeholder="Ej. A, B, C"' : 'min="1" step="1" inputmode="numeric"'}
                        required
                        value="${esc(record.galeria)}">
                </div>

                <div class="lv-form-field">
                    <label for="lvFilaEdit">Fila *</label>
                    <input
                        id="lvFilaEdit"
                        name="fila"
                        type="number"
                        min="1"
                        step="1"
                        required
                        value="${esc(record.fila)}">
                </div>

                <div class="lv-form-field">
                    <label for="lvEstadoEdit">Estado *</label>
                    <select
                        id="lvEstadoEdit"
                        name="estado"
                        required>
                        ${["Pendiente","Legible","Ilegible","Libre"].map(s =>
                            `<option value="${s}" ${record.estado === s ? "selected" : ""}>${s}</option>`
                        ).join("")}
                    </select>
                </div>

                <div class="lv-form-field lv-form-wide">
                    <label for="lvObservacionesEdit">
                        Observaciones
                    </label>
                    <textarea
                        id="lvObservacionesEdit"
                        name="observaciones"
                        maxlength="5000">${esc(record.observaciones || "")}</textarea>
                </div>
            `
            : `
                
<div class="lv-form-field">
    <label for="lvEsNNEdit">Tipo de identificación</label>
    <select id="lvEsNNEdit" name="es_nn">
        <option value="false"
            ${record.es_nn === true ? "" : "selected"}>
            Identificado
        </option>
        <option value="true"
            ${record.es_nn === true ? "selected" : ""}>
            No identificado (N.N.)
        </option>
    </select>
</div>

<div class="lv-form-field lv-form-wide">
    <label for="lvNombreEdit">Nombre completo *</label>
    <input
        id="lvNombreEdit"
        name="nombre_completo"
        maxlength="250"
        required
        value="${esc(record.es_nn === true ? "N.N." : record.nombre_completo || "")}"
        ${record.es_nn === true ? "readonly" : ""}>
</div>

<div class="lv-form-field lv-form-wide"
    id="lvIdentifierEditWrap"
    style="${record.es_nn === true ? "" : "display:none;"}">

    <label for="lvIdentifierEdit">
        Identificador complementario
    </label>

    <input
        id="lvIdentifierEdit"
        name="identificador_complementario"
        maxlength="150"
        value="${esc(record.identificador_complementario || "")}"
        placeholder="Serial, código o referencia">
</div>


                <div class="lv-form-field">
                    <label for="lvNacimientoEdit">
                        Fecha de nacimiento
                    </label>
                    <input
                        id="lvNacimientoEdit"
                        name="fecha_nacimiento"
                        maxlength="2000"
                        value="${esc(record.fecha_nacimiento || "")}">
                </div>

                <div class="lv-form-field">
                    <label for="lvFallecimientoEdit">
                        Fecha de fallecimiento
                    </label>
                    <input
                        id="lvFallecimientoEdit"
                        name="fecha_fallecimiento"
                        maxlength="2000"
                        value="${esc(record.fecha_fallecimiento || "")}">
                </div>

                <div class="lv-form-field">
                    <label for="lvEdadEdit">Edad inscrita</label>
                    <input
                        id="lvEdadEdit"
                        name="edad_inscrita"
                        maxlength="2000"
                        value="${esc(record.edad_inscrita || "")}">
                </div>

                <div class="lv-form-field lv-form-wide">
                    <label for="lvDedicatoriaEdit">Dedicatoria</label>
                    <textarea
                        id="lvDedicatoriaEdit"
                        name="dedicatoria"
                        maxlength="2000">${esc(record.dedicatoria || "")}</textarea>
                </div>
            `;

        editor.innerHTML = `
            <h3>
                ${isVault
                    ? "Editar bóveda " + esc(record.serial || "")
                    : "Editar datos del fallecido"}
            </h3>

            <p class="lv-muted">
                Los cambios se guardarán en la base de datos de LAPIS.
            </p>

            <form id="lvEditForm">
                <input type="hidden" name="tipo" value="${type}">
                <input type="hidden" name="id" value="${esc(record.id)}">

                <div class="lv-form-grid">
                    ${fields}
                </div>

                <div class="lv-editor-actions">
                    <button
                        class="lv-button"
                        id="lvSaveButton"
                        type="submit">
                        Guardar cambios
                    </button>

                    <button
                        class="lv-button secondary"
                        type="button"
                        id="lvCancelButton">
                        Cancelar
                    </button>
                </div>
            </form>
        `;

        editor.style.display = "block";

        const galleryEditInput = editor.querySelector("#lvGaleriaEdit");
        if (galleryEditInput && isSerafinVault) {
            galleryEditInput.addEventListener("input", () => {
                galleryEditInput.value = galleryEditInput.value
                    .toUpperCase()
                    .replace(/[^A-Z]/g, "")
                    .slice(0, 5);
            });
        }

const nnEditSelect = editor.querySelector("#lvEsNNEdit");

if (nnEditSelect) {
    nnEditSelect.addEventListener("change", () => {
        const isNN = nnEditSelect.value === "true";

        const nameInput = editor.querySelector("#lvNombreEdit");
        const identifierWrap = editor.querySelector("#lvIdentifierEditWrap");

        nameInput.readOnly = isNN;

        if (isNN) {
            nameInput.value = "N.N.";
        } else if (nameInput.value.trim().toUpperCase() === "N.N.") {
            nameInput.value = "";
        }

        identifierWrap.style.display = isNN ? "" : "none";

        if (!isNN) {
            editor.querySelector("#lvIdentifierEdit").value = "";
        }
    });
}


        editor.querySelector("#lvCancelButton")
            .addEventListener("click", hideEditor);

        editor.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        modal.querySelector("#lvMessage").style.display = "none";
    }

    async function saveEditor(form) {
        const saveButton = form.querySelector("#lvSaveButton");
        const formData = new FormData(form);
        const payload = Object.fromEntries(formData.entries());
        if (payload.tipo === "fallecido") {
    payload.es_nn = payload.es_nn === "true";

    if (payload.es_nn) {
        payload.nombre_completo = "N.N.";
    } else {
        payload.identificador_complementario = "";
    }
}

        if (payload.tipo === "sepultura") {
            const editedVault = (data?.sepulturas || []).find(
                v => String(v.id) === String(payload.id)
            );
            const editedCemetery = (data?.cementerios || []).find(
                c => String(c.id) === String(editedVault?.cementerio_id)
            );
            const isSerafinVault = normalizeSearchText(editedCemetery?.nombre || "").includes("serafin");

            payload.pabellon = Number(payload.pabellon);
            payload.galeria = isSerafinVault
                ? String(payload.galeria ?? "").trim().toUpperCase()
                : Number(payload.galeria);
            payload.fila = Number(payload.fila);

            if (
                !Number.isSafeInteger(payload.pabellon) || payload.pabellon <= 0 ||
                !Number.isSafeInteger(payload.fila) || payload.fila <= 0 ||
                (isSerafinVault
                    ? !/^[A-Z]{1,5}$/.test(payload.galeria)
                    : !Number.isSafeInteger(payload.galeria) || payload.galeria <= 0)
            ) {
                showMessage(
                    isSerafinVault
                        ? "La galería de Serafín debe contener únicamente letras (A-Z)."
                        : "Pabellón, galería y fila deben ser números enteros positivos.",
                    "error"
                );
                return;
            }
        }

        saveButton.disabled = true;
        saveButton.textContent = "Guardando...";

        try {
            const response = await fetch("/api/record-update", {
                method: "PATCH",
                credentials: "same-origin",
                cache: "no-store",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json().catch(() => ({}));

            if (
                !response.ok ||
                !result.success ||
                !result.registro
            ) {
                throw new Error(
                    result.error ||
                    "No fue posible guardar los cambios."
                );
            }

            const collection = payload.tipo === "sepultura"
                ? data.sepulturas
                : data.fallecidos;

            const index = collection.findIndex(item =>
                String(item.id) === String(payload.id)
            );

            if (index === -1) {
                throw new Error(
                    "Se guardó en el servidor, pero no se pudo actualizar la ficha visible. Vuelve a abrir la consulta."
                );
            }

            collection[index] = {
                ...collection[index],
                ...result.registro
            };

            hideEditor();
            render();

            showMessage(
                result.message ||
                "Cambios guardados correctamente.",
                "success"
            );

        } catch (error) {
            showMessage(
                error.message ||
                "Error guardando los cambios.",
                "error"
            );

            saveButton.disabled = false;
            saveButton.textContent = "Guardar cambios";
        }
    }

    async function saveNewPerson(form) {
        const saveButton = form.querySelector("#lvNewPersonSave");
        const payload = Object.fromEntries(new FormData(form).entries());
        payload.es_nn = payload.es_nn === "true";

        if (payload.es_nn) {
            payload.nombre_completo = "N.N.";
        } else {
            payload.identificador_complementario = "";
        }

        saveButton.disabled = true;
        saveButton.textContent = "Guardando...";

        try {
            const response = await fetch("/api/record-update", {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.success || !result.registro) {
                throw new Error(result.error || "No fue posible agregar el fallecido.");
            }

            data.fallecidos = data.fallecidos || [];
            data.fallecidos.push(result.registro);
            hideEditor();
            render();
            showMessage(result.message || "Fallecido agregado correctamente.", "success");
        } catch (error) {
            showMessage(error.message || "Error agregando el fallecido.", "error");
            saveButton.disabled = false;
            saveButton.textContent = "Guardar fallecido";
        }
    }

    async function open(initialCemeteryId = "") {
        createModal();

        // El panel principal queda oculto mientras el módulo de bóvedas
        // está abierto; así solo existe una zona de desplazamiento.
        const dashboard = document.getElementById("lapisDashboard");
        if (dashboard) dashboard.style.display = "none";

        modal.style.display = "block";
        document.body.classList.add("overflow-hidden");
        hideEditor();

        modal.querySelector("#lvMessage").style.display = "none";

        modal.querySelector("#lvResults").innerHTML =
            '<div class="lv-empty">Cargando inventario...</div>';

        try {
            const response = await fetch("/api/vaults", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store"
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error ||
                    "Error consultando bóvedas."
                );
            }

            data = result;
            currentUserRole = result.funcionario?.rol || "";
            selectedCemetery = initialCemeteryId ? String(initialCemeteryId) : "";
            selectedPavilion = "";
            selectedGallery = "";
            selectedRow = "";
            searchTerm = "";

            modal.querySelector("#lvSearch").value = "";

            updateFilters();
            render();

        } catch (error) {
            modal.querySelector("#lvResults").innerHTML =
                `<div class="lv-empty">${esc(error.message)}</div>`;
        }
    }

    function close() {
        if (modal) {
            modal.style.display = "none";
        }

        const dashboard =
            document.getElementById("lapisDashboard");

        const back =
            document.getElementById("lapisBackDashboard");

        if (dashboard) {
            dashboard.style.display = "block";
            document.body.classList.add("overflow-hidden");
        }

        if (back) {
            back.style.display = "none";
        }
    }

    window.LAPISVaults = {
        open,
        close
    };

})();
