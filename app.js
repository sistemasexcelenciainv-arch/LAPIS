/**

 * Lector de Imágenes con OCR Gemini, Tesseract y PaddleOCR

 * - Lectura y relleno de ficha en 1 sola llamada (máxima velocidad)

 * - Escaneo paralelo del lote de hasta 10 lápidas

 * - Detección automática de placas con marca "L" como Bóveda Libre

 * - Exportación a Excel (.CSV) y PDF Individual de 2 Hojas

 */

document.addEventListener('DOMContentLoaded', () => {

    

    // ============================================

    // LAPIS - CORRECCIÓN DE FICHA Y CEMENTERIOS

    // ============================================

 

   

   

    // Compatibilidad con botones antiguos de Excel.

    ['btnCopyExcelRow', 'btnExportCsv'].forEach(id => {

        if (!document.getElementById(id)) {

            const button = document.createElement('button');

            button.id = id;

            button.type = 'button';

            button.hidden = true;

            button.style.display = 'none';

            document.body.appendChild(button);

        }

    });

 

        

// ============================================

// LAPIS - GUARDADO REAL DE BOVEDAS

// ============================================

 

 

// ============================================

// LAPIS - OPTIMIZACION Y GUARDADO DE BOVEDAS

// ============================================

 

// Optimiza la fotografía original del escáner antes de enviarla a R2.

async function optimizarFotoParaRegistro(imageSource) {

    const MAX_BYTES = 2.3 * 1024 * 1024;

    const MAX_DIMENSION = 2200;

 

    const image = new Image();

    image.src = imageSource;

 

    await new Promise((resolve, reject) => {

        image.onload = resolve;

        image.onerror = () => reject(

            new Error('No se pudo leer la fotografía del escáner.')

        );

    });

 

    const scale = Math.min(

        1,

        MAX_DIMENSION / Math.max(

            image.naturalWidth,

            image.naturalHeight

        )

    );

 

    let width = Math.max(1, Math.round(image.naturalWidth * scale));

    let height = Math.max(1, Math.round(image.naturalHeight * scale));

 

    for (let attempt = 0; attempt < 10; attempt++) {

        const canvas = document.createElement('canvas');

        canvas.width = width;

        canvas.height = height;

 

        const context = canvas.getContext('2d', { alpha: false });

 

        if (!context) {

            throw new Error('No fue posible preparar la fotografía.');

        }

 

        context.fillStyle = '#ffffff';

        context.fillRect(0, 0, width, height);

        context.drawImage(image, 0, 0, width, height);

 

        const quality = Math.max(

            0.40,

            0.86 - (attempt % 4) * 0.12

        );

 

        const blob = await new Promise(resolve => {

            canvas.toBlob(resolve, 'image/jpeg', quality);

        });

 

        if (blob && blob.size <= MAX_BYTES) {

            const dataUrl = await new Promise((resolve, reject) => {

                const reader = new FileReader();

 

                reader.onload = () => resolve(reader.result);

                reader.onerror = () => reject(

                    new Error('No se pudo preparar la fotografía optimizada.')

                );

 

                reader.readAsDataURL(blob);

            });

 

            return {

                dataUrl,

                size: blob.size,

                width,

                height

            };

        }

 

        // Reducir resolución progresivamente si todavía pesa demasiado.

        width = Math.max(700, Math.round(width * 0.82));

        height = Math.max(700, Math.round(height * 0.82));

    }

 

    throw new Error(

        'No se pudo reducir la fotografía al tamaño permitido. Prueba con otra imagen.'

    );

}

 

 

// ============================================

// LAPIS - GUARDADO REAL DE BOVEDAS

// ============================================

 

const btnSaveRecord = document.getElementById('btnSaveRecord');

// ============================================
// LAPIS - INDICADOR REAL DE GUARDADO
// ============================================

const recordSaveStatusBadge = document.getElementById('recordSaveStatusBadge');

function updateRecordSaveStatus(state) {
    if (recordSaveStatusBadge) {
        const states = {
            unsaved: {
                label: 'Sin guardar',
                classes: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200'
            },
            dirty: {
                label: 'Cambios sin guardar',
                classes: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200'
            },
            saving: {
                label: 'Guardando...',
                classes: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200'
            },
            saved: {
                label: 'Guardada',
                classes: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200'
            },
            error: {
                label: 'Error al guardar',
                classes: 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-200'
            }
        };
        const current = states[state] || states.unsaved;
        recordSaveStatusBadge.textContent = '● ' + current.label;
        recordSaveStatusBadge.className = current.classes;
        recordSaveStatusBadge.setAttribute('aria-live', 'polite');
        recordSaveStatusBadge.dataset.state = state;
    }

    // El estado se conserva por separado para cada fotografía del lote.
    if (typeof lapidasBatch !== 'undefined' &&
        typeof activeLapidaIndex !== 'undefined' &&
        activeLapidaIndex >= 0 &&
        lapidasBatch[activeLapidaIndex]) {
        const item = lapidasBatch[activeLapidaIndex];
        item.savedToDatabase = state === 'saved';
        if (item.ficha) item.ficha.savedToDatabase = state === 'saved';
    }
}

function lapisNombreCementerioSeleccionado() {
    const selector = document.getElementById('fieldCementerio');
    return String(selector?.selectedOptions?.[0]?.textContent || '').toLowerCase();
}

function lapisEsSerafinSeleccionado() {
    return lapisNombreCementerioSeleccionado().includes('seraf');
}

function lapisActualizarFormularioCementerio() {
    const isSerafin = lapisEsSerafinSeleccionado();
    if (fieldSerialManualWrap) fieldSerialManualWrap.classList.toggle('hidden', isSerafin);
    if (fieldNumeroOficialWrap) fieldNumeroOficialWrap.classList.toggle('hidden', !isSerafin);
    if (fieldNumeroOficial) fieldNumeroOficial.required = isSerafin;
    if (fieldCementerio) fieldCementerio.disabled = Boolean(fieldCementerio.value);
}

document.addEventListener('lapis:cemetery-selected', event => {
    const selected = event.detail || {};
    if (!fieldCementerio || !selected.id) return;
    window.LAPISSelectedCemetery = { id: String(selected.id), name: String(selected.name || '') };
    fieldCementerio.value = String(selected.id);
    lapisActualizarFormularioCementerio();
});

function syncCodigoOriginalFromLocation() {
    const pabellon = document.getElementById('fieldPabellon')?.value.trim() || '0';
    const galeria = document.getElementById('fieldGaleria')?.value.trim() || '0';
    const fila = document.getElementById('fieldFila')?.value.trim() || '0';
    const codigo = document.getElementById('fieldCodigoOriginal');

    if (!codigo) return;

    codigo.value = '#FILA/' + fila + ' #P' + pabellon + ' G' + galeria;
}

const excelFormSectionForSaveStatus = document.getElementById('excelFormSection');
if (excelFormSectionForSaveStatus) {
    ['input', 'change'].forEach(eventName => {
        excelFormSectionForSaveStatus.addEventListener(eventName, event => {
            if (event.target.matches('input, select, textarea')) {
                updateRecordSaveStatus('dirty');
            }
        });
    });
}

// La tarjeta física es compartida por todas las lápidas del lote.
function invalidateBatchSavesForSharedLocation() {
    if (Array.isArray(lapidasBatch)) {
        lapidasBatch.forEach(item => {
            item.savedToDatabase = false;
            if (item.ficha) item.ficha.savedToDatabase = false;
        });
    }
    updateRecordSaveStatus('dirty');
}

['fieldCementerio', 'fieldPabellon', 'fieldGaleria', 'fieldFila'].forEach(id => {
    const field = document.getElementById(id);
    if (!field) return;
    ['input', 'change'].forEach(eventName => {
        field.addEventListener(eventName, () => {
            if (id === 'fieldCementerio') lapisActualizarFormularioCementerio();
            if (id === 'fieldGaleria' && lapisEsSerafinSeleccionado()) field.value = field.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
            if (id !== 'fieldCementerio') syncCodigoOriginalFromLocation();
            // Cambiar la ubicación altera el destino de guardado de cada foto del lote.
            invalidateBatchSavesForSharedLocation();
        });
    });
});



 

if (btnSaveRecord) {

 

    btnSaveRecord.addEventListener('click', async () => {

 

        if (btnSaveRecord.disabled) return;

 

        saveCurrentPersonFromInputs();

 

        const cementerioId =

            document.getElementById('fieldCementerio').value;

 

        const pabellon =

            document.getElementById('fieldPabellon').value.trim();

 

        const galeria =

            document.getElementById('fieldGaleria').value.trim();

 

        const fila =

            document.getElementById('fieldFila').value.trim();

 

        const estado = fieldEstado.value;
        const isSerafin = lapisEsSerafinSeleccionado();
        const numeroOficial = fieldNumeroOficial?.value.trim() || '';

 

        // Recuperar la fotografía de la lápida activa del escáner.

        const lapidaActiva =

            lapidasBatch[activeLapidaIndex] || null;

 

        const imagenLapidaOriginal =

            lapidaActiva?.dataUrl || currentImageSource;

 

        const nombreImagenLapida =

            lapidaActiva?.name || 'lapida';

 

        if (!cementerioId || !pabellon || !galeria || !fila) {

            showToast(

                'Completa cementerio, pabellón, galería y fila.',

                'error'

            );

            return;

        }

 

        const galeriaNormalizada = isSerafin ? galeria.toUpperCase() : galeria;

        if (!/^[1-9]\d*$/.test(pabellon) || !/^[1-9]\d*$/.test(fila) ||
            (isSerafin ? !/^[A-Z]{1,5}$/.test(galeriaNormalizada) : !/^[1-9]\d*$/.test(galeriaNormalizada))) {

            showToast(

                isSerafin ? 'La galería de Serafín debe contener únicamente letras (A-Z).' : 'La ubicación debe contener números enteros positivos.',

                'error'

            );

            return;

        }

 

        if (isSerafin && !numeroOficial) {
            fieldNumeroOficialWrap?.classList.add('ring-2', 'ring-amber-400', 'rounded-xl');
            fieldNumeroOficial?.focus();
            showToast('Ingresa el número oficial asignado a esta bóveda de Serafín.', 'error');
            return;
        }

        if (!imagenLapidaOriginal) {

            showToast(

                'Primero carga la fotografía en el escáner.',

                'error'

            );

            return;

        }

 

        

const fallecidos = peopleRecords

    .map(persona => ({

        nombre_completo: persona.es_nn

            ? 'N.N.'

            : persona.nombre.trim(),

 

        es_nn: persona.es_nn === true,

 

        identificador_complementario:

            persona.es_nn === true

                ? persona.identificador_complementario || null

                : null,

 

        fecha_nacimiento: persona.nacimiento,

        fecha_fallecimiento: persona.fallecimiento,

        edad_inscrita: persona.edad,

        dedicatoria: persona.dedicatoria

    }))

    .filter(persona => persona.nombre_completo);

 

        if (estado === 'Libre' && fallecidos.length > 0) {

            showToast(

                'Una bóveda libre no puede tener fallecidos.',

                'error'

            );

            return;

        }

 

        if (estado !== 'Libre' && fallecidos.length === 0) {

            showToast(

                'Registra al menos un fallecido.',

                'error'

            );

            return;

        }

 

        const textoOriginal = btnSaveRecord.textContent;

 

        updateRecordSaveStatus('saving');

        btnSaveRecord.disabled = true;

        btnSaveRecord.textContent = 'Optimizando foto...';

 

        try {

 

            // Comprimir la fotografía del escáner automáticamente.

            const fotoOptimizada =

                await optimizarFotoParaRegistro(imagenLapidaOriginal);

 

            const nombreSeguro = nombreImagenLapida

                .replace(/\.[^.]+$/, '')

                .replace(/[^a-zA-Z0-9_-]/g, '_');

 

            const payload = {

                cementerio_id: cementerioId,

                pabellon: Number(pabellon),

                galeria: isSerafin ? galeriaNormalizada : Number(galeriaNormalizada),

                fila: Number(fila),

 

                codigo_original: fieldCodigoOriginal.value.trim(),

                codigo_inventario: isSerafin ? '' : fieldSerialManual.value.trim(),
                numero_oficial: isSerafin ? numeroOficial : null,

 

                estado: estado,

                observaciones: fieldInscripcionCompleta.value.trim(),

 

                fallecidos: fallecidos,

 

                photoBase64: fotoOptimizada.dataUrl,

                photoMimeType: 'image/jpeg',

                photoName: nombreSeguro + '.jpg'

            };

 

            console.log('[LAPIS] Fotografía optimizada:', {

                bytes: fotoOptimizada.size,

                width: fotoOptimizada.width,

                height: fotoOptimizada.height

            });

 

            btnSaveRecord.textContent = 'Guardando...';

 

            const response = await fetch('/api/record-create', {

                method: 'POST',

                credentials: 'same-origin',

                headers: {

                    'Content-Type': 'application/json'

                },

                body: JSON.stringify(payload)

            });

 

            const result = await response.json();

 

            if (!response.ok || !result.success) {

                throw new Error(

                    result.error || 'No fue posible guardar el registro.'

                );

            }

 

            updateRecordSaveStatus('saved');
            if (typeof saveActiveLapidaState === 'function') saveActiveLapidaState();

            console.log('[LAPIS] Registro confirmado:', result);

 

            showToast(

                isSerafin ? `Registro guardado. Número oficial: ${numeroOficial}` : `Registro guardado. Serial: ${result.sepultura.serial}`,

                'success'

            );

 

            console.log('[LAPIS] Bóveda:', result.sepultura);

            console.log('[LAPIS] Fallecidos:', result.fallecidos);

            console.log('[LAPIS] Fotografía:', result.fotografia);

 

        } catch (error) {

 

            updateRecordSaveStatus('error');

            console.error('[LAPIS] Error guardando registro:', error);

            showToast(error.message, 'error');

 

        } finally {

 

            btnSaveRecord.disabled = false;

            btnSaveRecord.textContent = textoOriginal;

 

        }

    });

}

 

// ============================================

// FIN DEL GUARDADO REAL DE BOVEDAS

// ============================================

 

 

    // ============================================

    // LAPIS - CARGA DE CEMENTERIOS TRAS AUTENTICAR

    // ============================================

 

    async function lapisCargarCementerios() {

 

        const selector = document.getElementById('fieldCementerio');

 

        if (!selector) {

            console.error('[LAPIS] No existe fieldCementerio.');

            return;

        }

 

        selector.innerHTML =

            '<option value="">Consultando cementerios...</option>';

 

        try {

 

            // La sesión ya fue validada por auth-ui.js.

            // No volver a llamar /api/auth-session aquí.

 

            const response = await fetch('/api/vaults', {

                method: 'GET',

                credentials: 'same-origin',

                cache: 'no-store'

            });

 

            const result = await response.json();

 

            if (!response.ok) {

                throw new Error(

                    result.error || 'Error consultando cementerios.'

                );

            }

 

            if (!Array.isArray(result.cementerios)) {

                throw new Error(

                    'La API no devolvió el listado de cementerios.'

                );

            }

 

            const activos = result.cementerios.filter(

                item => item.estado === true

            );

 

            selector.innerHTML = '';

 

            if (activos.length === 0) {

                selector.innerHTML =

                    '<option value="">No hay cementerios activos</option>';

                return;

            }

 

            const placeholder = document.createElement('option');

            placeholder.value = '';

            placeholder.textContent = 'Selecciona un cementerio';

 

            selector.appendChild(placeholder);

 

            activos.forEach(item => {

                const option = document.createElement('option');

                option.value = String(item.id);

                option.textContent = item.nombre;

                selector.appendChild(option);

            });

            const chosenCemetery = window.LAPISSelectedCemetery;
            if (chosenCemetery?.id && activos.some(item => String(item.id) === String(chosenCemetery.id))) {
                selector.value = String(chosenCemetery.id);
            }
            lapisActualizarFormularioCementerio();

            console.log(

                '[LAPIS] Cementerios cargados correctamente:',

                activos

            );

 

        } catch (error) {

 

            console.error('[LAPIS CEMENTERIOS]', error);

 

            selector.innerHTML =

                '<option value="">Error cargando cementerios</option>';

 

            showToast(

                'Error cargando cementerios: ' + error.message,

                'error'

            );

        }

    }

 

    // ESPERAR CONFIRMACION DE AUTENTICACION

// CARGA DE CEMENTERIOS DESPUÉS DE AUTENTICACIÓN

 

let lapisCementeriosCargados = false;

 

async function lapisIniciarCargaCementerios() {

    if (lapisCementeriosCargados) return;

 

    lapisCementeriosCargados = true;

 

    try {

        await lapisCargarCementerios();

    } catch (error) {

        lapisCementeriosCargados = false;

        console.error('[LAPIS] Error iniciando cementerios:', error);

    }

}

 

document.addEventListener('lapis:authenticated', () => {

    console.log('[LAPIS AUTH] Sesión confirmada.');

    lapisIniciarCargaCementerios();

});

 

    // ============================================

    // FIN DE LA CORRECCIÓN

    // ============================================

 

 

 

    // Referencias a elementos del DOM

    const dropZone = document.getElementById('dropZone');

    const fileInput = document.getElementById('fileInput');

    const emptyState = document.getElementById('emptyState');

    const previewContainer = document.getElementById('previewContainer');

    const imagePreview = document.getElementById('imagePreview');

    // Visualizador modal ampliado (independiente del OCR y del almacenamiento).
    const imageViewerModal = document.getElementById('imageViewerModal');
    const imageViewerImage = document.getElementById('imageViewerImage');
    const imageViewerViewport = document.getElementById('imageViewerViewport');
    const imageViewerTitle = document.getElementById('imageViewerTitle');
    const viewerZoomLabel = document.getElementById('viewerZoomLabel');
    const btnCloseImageViewer = document.getElementById('btnCloseImageViewer');
    const btnViewerZoomIn = document.getElementById('btnViewerZoomIn');
    const btnViewerZoomOut = document.getElementById('btnViewerZoomOut');
    const btnViewerZoomReset = document.getElementById('btnViewerZoomReset');

    const scannerLaser = document.getElementById('scannerLaser');

 

    // Controles de ajuste de imagen

    const imageAdjustmentsBar = document.getElementById('imageAdjustmentsBar');

    const brightnessSlider = document.getElementById('brightnessSlider');

    const contrastSlider = document.getElementById('contrastSlider');

    const brightnessVal = document.getElementById('brightnessVal');

    const contrastVal = document.getElementById('contrastVal');

    const btnRotate90 = document.getElementById('btnRotate90');

    const btnResetAdjustments = document.getElementById('btnResetAdjustments');

 

    // Selector de motores OCR

    const btnEngineAI = document.getElementById('btnEngineAI');

    const btnEngineClassic = document.getElementById('btnEngineClassic');

    let btnEngineHandwriting = document.getElementById('btnEngineHandwriting');

    const engineHint = document.getElementById('engineHint');

 

    // Mantiene compatibilidad si Vercel sirve un index.html anterior al app.js.

    // Sin este control, un addEventListener sobre null detiene todo el resto del OCR.

    if (!btnEngineHandwriting && btnEngineAI?.parentElement) {

        btnEngineHandwriting = document.createElement('button');

        btnEngineHandwriting.id = 'btnEngineHandwriting';

        btnEngineHandwriting.type = 'button';

        btnEngineHandwriting.dataset.engine = 'paddleocr';

        btnEngineHandwriting.className = btnEngineClassic?.className || 'engine-tab py-2 px-3 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 transition-all flex items-center justify-center gap-1.5 cursor-pointer';

        btnEngineHandwriting.textContent = 'Cursiva local';

        btnEngineAI.parentElement.appendChild(btnEngineHandwriting);

    }

 

    const cameraContainer = document.getElementById('cameraContainer');

    const cameraFeed = document.getElementById('cameraFeed');

    const btnStartCamera = document.getElementById('btnStartCamera');

    const btnCapturePhoto = document.getElementById('btnCapturePhoto');

    const btnStopCamera = document.getElementById('btnStopCamera');

 

    const btnLoadSample = document.getElementById('btnLoadSample');

    const btnLoadTechSample = document.getElementById('btnLoadTechSample');

    const btnOpenApiKeyModal = document.getElementById('btnOpenApiKeyModal');

    const apiKeyBtnLabel = document.getElementById('apiKeyBtnLabel');

    const apiKeyModal = document.getElementById('apiKeyModal');

    const btnCloseApiKeyModal = document.getElementById('btnCloseApiKeyModal');

    const btnCancelApiKey = document.getElementById('btnCancelApiKey');

    const btnSaveApiKey = document.getElementById('btnSaveApiKey');

    const btnRemoveApiKey = document.getElementById('btnRemoveApiKey');

    const personalApiKeyInput = document.getElementById('personalApiKeyInput');

    const btnScanNow = document.getElementById('btnScanNow');

    const progressWrapper = document.getElementById('progressWrapper');

    const progressBar = document.getElementById('progressBar');

    const progressPercent = document.getElementById('progressPercent');

    const statusText = document.getElementById('statusText');

 

    const extractedText = document.getElementById('extractedText');

    const wordCountBadge = document.getElementById('wordCountBadge');

    const liveBadge = document.getElementById('liveBadge');

    const languageSelect = document.getElementById('languageSelect');

 

    const btnCopy = document.getElementById('btnCopy');

    const copyLabel = document.getElementById('copyLabel');

    const btnDownload = document.getElementById('btnDownload');

    const btnClearAll = document.getElementById('btnClearAll');

 

    const btnSpeakToggle = document.getElementById('btnSpeakToggle');

    const btnStopSpeech = document.getElementById('btnStopSpeech');

    const speakLabel = document.getElementById('speakLabel');

    const iconPlay = document.getElementById('iconPlay');

    const iconPause = document.getElementById('iconPause');

 

    // Referencias de la Ficha Individual (Datos para Excel)

    const fichaSubtitleLabel = document.getElementById('fichaSubtitleLabel');

    const fichaStatusBadge = document.getElementById('fichaStatusBadge');

    const btnAutoFillFromText = document.getElementById('btnAutoFillFromText');

    const btnCopyExcelRow = document.getElementById('btnCopyExcelRow');

    const btnExportCsv = document.getElementById('btnExportCsv');

    const btnExportPdf = document.getElementById('btnExportPdf');

    const btnClearFicha = document.getElementById('btnClearFicha');

    const bovedaFileInput = document.getElementById('bovedaFileInput');

    const bovedaUploadLabel = document.getElementById('bovedaUploadLabel');

    const btnClearBoveda = document.getElementById('btnClearBoveda');

    const bovedaPreviewBox = document.getElementById('bovedaPreviewBox');

    const bovedaImagePreview = document.getElementById('bovedaImagePreview');

    const fieldCodigoOriginal = document.getElementById('fieldCodigoOriginal');
    const fieldCementerio = document.getElementById('fieldCementerio');

    const fieldSerialManual = document.getElementById('fieldSerialManual');
    const fieldNumeroOficial = document.getElementById('fieldNumeroOficial');
    const fieldSerialManualWrap = document.getElementById('fieldSerialManualWrap');
    const fieldNumeroOficialWrap = document.getElementById('fieldNumeroOficialWrap');

fieldNumeroOficial?.addEventListener('input', () => {
    if (fieldNumeroOficial.value.trim()) {
        fieldNumeroOficialWrap?.classList.remove('ring-2', 'ring-amber-400', 'rounded-xl');
    }
});

    const fieldEstado = document.getElementById('fieldEstado');

    const personSelector = document.getElementById('personSelector');

    const btnAddPerson = document.getElementById('btnAddPerson');

    const btnRemovePerson = document.getElementById('btnRemovePerson');

    const fieldNombreInscrito = document.getElementById('fieldNombreInscrito');

    const fieldTipoIdentificacion =

    document.getElementById('fieldTipoIdentificacion');

 

const nnIdentifierSection =

    document.getElementById('nnIdentifierSection');

 

const fieldTieneIdentificador =

    document.getElementById('fieldTieneIdentificador');

 

const nnIdentifierInputSection =

    document.getElementById('nnIdentifierInputSection');

 

const fieldIdentificadorComplementario =

    document.getElementById('fieldIdentificadorComplementario');

    const fieldNacimiento = document.getElementById('fieldNacimiento');

    const fieldFallecimiento = document.getElementById('fieldFallecimiento');

    const fieldEdadInscrita = document.getElementById('fieldEdadInscrita');

    const fieldDedicatoria = document.getElementById('fieldDedicatoria');

    const fieldInscripcionCompleta = document.getElementById('fieldInscripcionCompleta');

 

    const helperCanvas = document.getElementById('helperCanvas') || document.createElement('canvas');

 

    // Estado de la aplicación

    let currentImageSource = null;

    let bovedaImageSource = null;

    let mediaStream = null;

    let isScanning = false;

    let isSpeaking = false;

    let isPaused = false;

    let activeEngine = 'paddleocr';

    // Zoom del visualizador modal; no altera los píxeles usados por OCR ni los datos originales.
    let imageViewerZoom = 1;

    function updateImageViewerZoom() {
        if (!imageViewerImage || !viewerZoomLabel) return;
        imageViewerImage.style.transform = `rotate(${imgRotation}deg) scale(${imageViewerZoom})`;
        imageViewerImage.style.filter = `brightness(${imgBrightness}%) contrast(${imgContrast}%)`;
        viewerZoomLabel.textContent = `${Math.round(imageViewerZoom * 100)}%`;
    }

    function openImageViewer() {
        if (!currentImageSource || !imageViewerModal || !imageViewerImage) return;
        imageViewerImage.src = currentImageSource;
        const activeItem = lapidasBatch[activeLapidaIndex];
        imageViewerTitle.textContent = activeItem?.name || `Lápida ${activeLapidaIndex + 1}`;
        imageViewerZoom = 1;
        updateImageViewerZoom();
        imageViewerModal.classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        btnCloseImageViewer?.focus();
    }

    function closeImageViewer() {
        if (!imageViewerModal) return;
        imageViewerModal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        if (imageViewerImage) imageViewerImage.src = '';
        imagePreview?.focus?.();
    }

    imagePreview?.addEventListener('click', openImageViewer);
    imagePreview?.classList.add('cursor-zoom-in');
    btnCloseImageViewer?.addEventListener('click', closeImageViewer);
    btnViewerZoomIn?.addEventListener('click', () => {
        imageViewerZoom = Math.min(4, Math.round((imageViewerZoom + 0.25) * 100) / 100);
        updateImageViewerZoom();
    });
    btnViewerZoomOut?.addEventListener('click', () => {
        imageViewerZoom = Math.max(0.5, Math.round((imageViewerZoom - 0.25) * 100) / 100);
        updateImageViewerZoom();
    });
    btnViewerZoomReset?.addEventListener('click', () => {
        imageViewerZoom = 1;
        updateImageViewerZoom();
        if (imageViewerViewport) {
            imageViewerViewport.scrollTop = 0;
            imageViewerViewport.scrollLeft = 0;
        }
    });
    imageViewerModal?.addEventListener('click', (event) => {
        if (event.target === imageViewerModal) closeImageViewer();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && imageViewerModal && !imageViewerModal.classList.contains('hidden')) {
            closeImageViewer();
        }
    });

 

    // Worker persistente de Tesseract para evitar recargar diccionario en cada foto

    let cachedTesseractWorker = null;

    let cachedTesseractLang = null;

    const cachedPaddleOcrPromises = new Map();

 

    // Estado de Lote (Hasta 10 imágenes de lápidas independientes)

    const MAX_LAPIDAS = 10;

    let lapidasBatch = [];

    let activeLapidaIndex = -1;

 

    const batchTrayWrapper = document.getElementById('batchTrayWrapper');

    const batchCounterLabel = document.getElementById('batchCounterLabel');

    const batchThumbnailsGrid = document.getElementById('batchThumbnailsGrid');

    const btnScanAllBatch = document.getElementById('btnScanAllBatch');

    const btnAddMoreLapidas = document.getElementById('btnAddMoreLapidas');

 

    // Estado de ajustes visuales de imagen

    let imgBrightness = 100;

    let imgContrast = 100;

    let imgRotation = 0;

 

    // Estado estructurado de la Ficha Individual

    let peopleRecords = [

        { nombre: '', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }

    ];

    let activePersonIndex = 0;

 

    // --- GESTIÓN DE CLAVE API PERSONAL DE GEMINI ---

    const API_KEY_STORAGE = 'gemini_personal_api_key';

    function getGeminiApiKey() {

        return (localStorage.getItem(API_KEY_STORAGE) || '').trim();

    }

 

    function refreshApiKeyButtonUI() {

        const saved = getGeminiApiKey();

        if (saved) {

            apiKeyBtnLabel.textContent = 'API Gemini Activa';

            btnOpenApiKeyModal.className = 'inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-800 bg-emerald-100/90 hover:bg-emerald-200/80 border border-emerald-300 px-3.5 py-2 rounded-xl transition-all active:scale-95 cursor-pointer';

        } else {

            apiKeyBtnLabel.textContent = 'Clave API Gemini';

            btnOpenApiKeyModal.className = 'inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-900 bg-amber-100/90 hover:bg-amber-200/80 border border-amber-300 px-3.5 py-2 rounded-xl transition-all active:scale-95 cursor-pointer';

        }

    }

 

    btnOpenApiKeyModal.addEventListener('click', () => {

        personalApiKeyInput.value = getGeminiApiKey();

        apiKeyModal.classList.remove('hidden');

    });

    [btnCloseApiKeyModal, btnCancelApiKey].forEach(el => {

        el.addEventListener('click', () => apiKeyModal.classList.add('hidden'));

    });

    btnSaveApiKey.addEventListener('click', () => {

        const val = personalApiKeyInput.value.trim();

        if (!val) {

            showToast('Ingresa una clave API válida o pulsa "Borrar clave".', 'error');

            return;

        }

        localStorage.setItem(API_KEY_STORAGE, val);

        refreshApiKeyButtonUI();

        apiKeyModal.classList.add('hidden');

        showToast('Clave API personal guardada. Escaneo rápido activado.', 'success');

    });

    btnRemoveApiKey.addEventListener('click', () => {

        localStorage.removeItem(API_KEY_STORAGE);

        personalApiKeyInput.value = '';

        refreshApiKeyButtonUI();

        apiKeyModal.classList.add('hidden');

        showToast('Clave API personal eliminada.', 'info');

    });

    refreshApiKeyButtonUI();

 

    // --- FUNCIONES AUXILIARES DE UI ---

    function showToast(message, type = 'info') {

        const toast = document.getElementById('toastNotification');

        const toastMsg = document.getElementById('toastMessage');

        const toastIcon = document.getElementById('toastIcon');

        if (!toast || !toastMsg) return;

 

        toastMsg.textContent = message;

        if (toastIcon) {

            toastIcon.className = 'w-2 h-2 rounded-full ' + (

                type === 'error' ? 'bg-rose-400' :

                type === 'success' ? 'bg-emerald-400' : 'bg-sky-400'

            );

        }

        toast.classList.remove('translate-y-20', 'opacity-0');

        clearTimeout(window.__toastTimer);

        window.__toastTimer = setTimeout(() => {

            toast.classList.add('translate-y-20', 'opacity-0');

        }, 8000);

    }

 

    function updateWordCount() {

        const text = (extractedText.value || '').trim();

        const words = text ? text.split(/\s+/).length : 0;

        if (words > 0) {

            wordCountBadge.textContent = `${words} palabra${words === 1 ? '' : 's'}`;

            wordCountBadge.classList.remove('hidden');

        } else {

            wordCountBadge.classList.add('hidden');

        }

    }

 

    function updatePreviewTransformAndFilters() {

        brightnessVal.textContent = `${imgBrightness}%`;

        contrastVal.textContent = `${imgContrast}%`;

        imagePreview.style.filter = `brightness(${imgBrightness}%) contrast(${imgContrast}%)`;

        imagePreview.style.transform = `rotate(${imgRotation}deg)`;

    }

 

    brightnessSlider.addEventListener('input', (e) => {

        imgBrightness = Number(e.target.value);

        updatePreviewTransformAndFilters();

    });

 

    contrastSlider.addEventListener('input', (e) => {

        imgContrast = Number(e.target.value);

        updatePreviewTransformAndFilters();

    });

 

    // --- GESTIÓN DEL LOTE DE HASTA 10 LÁPIDAS INDEPENDIENTES ---

    function createEmptyFichaState() {

        return {

            codigoOriginal: '#FILA/0 #P0 G0',

            serialManual: '',

            estado: 'Legible',

           peopleRecords: [{

    nombre: '',

    es_nn: false,

    identificador_complementario: null,

    nacimiento: '',

    fallecimiento: '',

    edad: '',

    dedicatoria: ''

}],

        };

    }

 

    function saveActiveLapidaState() {

        if (activeLapidaIndex < 0 || !lapidasBatch[activeLapidaIndex]) return;

        saveCurrentPersonFromInputs();

        const item = lapidasBatch[activeLapidaIndex];

        item.brightness = imgBrightness;

        item.contrast = imgContrast;

        item.rotation = imgRotation;

        item.ficha = {

            codigoOriginal: fieldCodigoOriginal.value.trim() || '#FILA/0 #P0 G0',

            serialManual: fieldSerialManual.value.trim(),

            estado: fieldEstado.value,

            peopleRecords: JSON.parse(JSON.stringify(peopleRecords)),

            activePersonIndex: activePersonIndex,

            inscripcionCompleta: fieldInscripcionCompleta.value,

            extractedText: extractedText.value,

            isCompleted: fichaStatusBadge.textContent !== 'Pendiente',

            savedToDatabase: item.savedToDatabase === true || item.ficha?.savedToDatabase === true

        };

    }

 

    function renderBatchTray() {

        if (lapidasBatch.length === 0) {

            batchTrayWrapper.classList.add('hidden');

            fichaSubtitleLabel.textContent = 'FICHA INDIVIDUAL';

            return;

        }

        batchTrayWrapper.classList.remove('hidden');

        batchCounterLabel.textContent = `Lote: ${lapidasBatch.length} / ${MAX_LAPIDAS} lápidas (Viendo #${activeLapidaIndex + 1})`;

        fichaSubtitleLabel.textContent = `FICHA INDIVIDUAL — LÁPIDA #${activeLapidaIndex + 1} DE ${lapidasBatch.length}`;

        btnAddMoreLapidas.disabled = lapidasBatch.length >= MAX_LAPIDAS;

        btnAddMoreLapidas.classList.toggle('opacity-50', lapidasBatch.length >= MAX_LAPIDAS);

 

        batchThumbnailsGrid.innerHTML = '';

        lapidasBatch.forEach((item, idx) => {

            const isActive = idx === activeLapidaIndex;

            const cell = document.createElement('div');

            cell.className = `relative group aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${

                isActive ? 'border-brand-600 ring-2 ring-brand-500/30 scale-[1.03]' : 'border-slate-300/80 hover:border-brand-400 opacity-85 hover:opacity-100'

            }`;

            const isFreeVault = item.ficha?.estado === 'Libre';

            cell.title = `Lápida ${idx + 1}${isFreeVault ? ' (Libre - L)' : item.ficha?.isCompleted ? ' (Escaneada)' : ' (Pendiente)'}`;

 

            const img = document.createElement('img');

            img.src = item.dataUrl;

            img.alt = `Lápida ${idx + 1}`;

            img.className = 'w-full h-full object-cover bg-slate-900';

            cell.appendChild(img);

 

            const numBadge = document.createElement('span');

            numBadge.className = `absolute bottom-0.5 left-0.5 text-[9px] font-extrabold px-1 rounded ${

                isFreeVault ? 'bg-sky-600 text-white' :

                item.ficha?.isCompleted ? 'bg-emerald-600 text-white' : 'bg-slate-900/80 text-white'

            }`;

            numBadge.textContent = isFreeVault ? `${idx + 1}·L` : `${idx + 1}`;

            cell.appendChild(numBadge);

 

            const delBtn = document.createElement('button');

            delBtn.type = 'button';

            delBtn.innerHTML = '&times;';

            delBtn.title = 'Quitar del lote';

            delBtn.className = 'hidden group-hover:flex absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold items-center justify-center leading-none shadow';

            delBtn.addEventListener('click', (ev) => {

                ev.stopPropagation();

                removeLapidaFromBatch(idx);

            });

            cell.appendChild(delBtn);

 

            cell.addEventListener('click', () => {

                if (isScanning || idx === activeLapidaIndex) return;

                selectLapidaFromBatch(idx, false);

            });

 

            batchThumbnailsGrid.appendChild(cell);

        });

    }

 

    function selectLapidaFromBatch(index, autoScan = false) {

        if (index < 0 || index >= lapidasBatch.length) return;

        if (activeLapidaIndex >= 0 && activeLapidaIndex !== index && lapidasBatch[activeLapidaIndex]) {

            saveActiveLapidaState();

        }

 

        activeLapidaIndex = index;

        const item = lapidasBatch[index];

 

        stopCameraStream();

        currentImageSource = item.dataUrl;

        imagePreview.src = item.dataUrl;

        emptyState.classList.add('hidden');

        previewContainer.classList.remove('hidden');

        imageAdjustmentsBar.classList.remove('hidden');

        btnScanNow.disabled = false;

 

        imgBrightness = item.brightness ?? 100;

        imgContrast = item.contrast ?? 100;

        imgRotation = item.rotation ?? 0;

        brightnessSlider.value = imgBrightness;

        contrastSlider.value = imgContrast;

        updatePreviewTransformAndFilters();

 

        const f = item.ficha || createEmptyFichaState();

        // El número oficial pertenece a la bóveda de esta foto y nunca se hereda.
        if (fieldNumeroOficial) fieldNumeroOficial.value = '';
        fieldNumeroOficialWrap?.classList.remove('ring-2', 'ring-amber-400', 'rounded-xl');
        if (lapisEsSerafinSeleccionado()) {
            fieldNumeroOficialWrap?.classList.add('ring-2', 'ring-amber-400', 'rounded-xl');
        }

        fieldCodigoOriginal.value = f.codigoOriginal || '#FILA/0 #P0 G0';
        // La ubicación física es compartida por todas las fotos del lote.
        // Recalcular tras cargar la ficha evita restaurar el código predeterminado.
        syncCodigoOriginalFromLocation();

        fieldSerialManual.value = f.serialManual || '';

        fieldEstado.value = f.estado || 'Legible';

        peopleRecords = JSON.parse(JSON.stringify(f.peopleRecords || [{

    nombre: '',

    es_nn: false,

    identificador_complementario: null,

    nacimiento: '',

    fallecimiento: '',

    edad: '',

    dedicatoria: ''

}]));

        loadPersonIntoInputs(f.activePersonIndex || 0);

        fieldInscripcionCompleta.value = f.inscripcionCompleta || '';

        extractedText.value = f.extractedText || '';

        updateWordCount();

        updateFichaStatusBadge(Boolean(f.isCompleted), f.estado);
        updateRecordSaveStatus(item.savedToDatabase === true || f.savedToDatabase === true ? 'saved' : 'unsaved');

        renderBatchTray();

 

        if (autoScan) {

            runOCRProcess();

        }

    }

 

    function removeLapidaFromBatch(index) {

        if (isScanning) {

            showToast('Espera a que termine el escaneo para quitar una imagen.', 'info');

            return;

        }

 

        if (index < 0 || index >= lapidasBatch.length) return;

 

        const removingActive = index === activeLapidaIndex;

        if (activeLapidaIndex >= 0 && !removingActive) {

            saveActiveLapidaState();

        }

 

        lapidasBatch.splice(index, 1);

        if (lapidasBatch.length === 0) {

            activeLapidaIndex = -1;

            currentImageSource = null;

            imagePreview.src = '';

            extractedText.value = '';

            updateWordCount();

            previewContainer.classList.add('hidden');

            imageAdjustmentsBar.classList.add('hidden');

            emptyState.classList.remove('hidden');

            btnScanNow.disabled = true;

            fieldCodigoOriginal.value = '#FILA/0 #P0 G0';
            syncCodigoOriginalFromLocation();

            fieldSerialManual.value = '';
            if (fieldNumeroOficial) fieldNumeroOficial.value = '';

            fieldEstado.value = 'Legible';

            peopleRecords = [{ nombre: '', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            loadPersonIntoInputs(0);

            fieldInscripcionCompleta.value = '';

            updateFichaStatusBadge(false);
            updateRecordSaveStatus('unsaved');

            renderBatchTray();

            return;

        }

 

        if (removingActive) {

            const nextIndex = Math.min(index, lapidasBatch.length - 1);

            activeLapidaIndex = -1;

            selectLapidaFromBatch(nextIndex, false);

        } else {

            if (index < activeLapidaIndex) activeLapidaIndex -= 1;

            renderBatchTray();

        }

    }

 

    function readFileAsDataUrl(file) {

        return new Promise((resolve, reject) => {

            const reader = new FileReader();

            reader.onload = (ev) => resolve(ev.target.result);

            reader.onerror = reject;

            reader.readAsDataURL(file);

        });

    }

 

    async function addFilesToBatch(fileList, autoScanFirst = false) {

        if (isScanning) {

            showToast('Espera a que termine el escaneo para añadir imágenes.', 'info');

            return;

        }

 

        const validImages = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));

        if (validImages.length === 0) {

            showToast('Selecciona archivos de imagen válidos.', 'error');

            return;

        }

 

        const availableSlots = MAX_LAPIDAS - lapidasBatch.length;

        if (availableSlots <= 0) {

            showToast(`Ya alcanzaste el máximo de ${MAX_LAPIDAS} imágenes de lápidas.`, 'info');

            return;

        }

 

        const filesToLoad = validImages.slice(0, availableSlots);

        if (validImages.length > availableSlots) {

            showToast(`Solo se agregaron ${availableSlots} imágenes (máximo ${MAX_LAPIDAS} por lote).`, 'info');

        }

 

        if (activeLapidaIndex >= 0) {

            saveActiveLapidaState();

        }

 

        const startIdx = lapidasBatch.length;

        for (const file of filesToLoad) {

            const dataUrl = await readFileAsDataUrl(file);

            lapidasBatch.push({

                name: file.name,

                dataUrl,

                brightness: 100,

                contrast: 100,

                rotation: 0,

                ficha: createEmptyFichaState()

            });

        }

 

        selectLapidaFromBatch(startIdx, autoScanFirst);

        if (filesToLoad.length > 1) {

            showToast(`${filesToLoad.length} lápidas cargadas. Usa "Escanear Todas" para procesarlas en paralelo.`, 'success');

        }

    }

 

    // --- CARGA DE IMÁGENES ---

    function loadImageIntoPreview(dataUrl, autoScan = false) {

        if (isScanning) {

            showToast('Espera a que termine el escaneo para cambiar la imagen.', 'info');

            return;

        }

 

        if (activeLapidaIndex >= 0) {

            saveActiveLapidaState();

        }

        if (lapidasBatch.length >= MAX_LAPIDAS) {

            lapidasBatch[activeLapidaIndex] = {

                name: `Lapida_${activeLapidaIndex + 1}`,

                dataUrl,

                brightness: 100,

                contrast: 100,

                rotation: 0,

                ficha: createEmptyFichaState()

            };

            selectLapidaFromBatch(activeLapidaIndex, autoScan);

            return;

        }

        lapidasBatch.push({

            name: `Lapida_${lapidasBatch.length + 1}`,

            dataUrl,

            brightness: 100,

            contrast: 100,

            rotation: 0,

            ficha: createEmptyFichaState()

        });

        selectLapidaFromBatch(lapidasBatch.length - 1, autoScan);

    }

 

    btnAddMoreLapidas.addEventListener('click', () => {

        fileInput.value = '';

        fileInput.click();

    });

 

    // --- ESCANEO PARALELO DE TODAS LAS LÁPIDAS DEL LOTE ---

    btnScanAllBatch.addEventListener('click', async () => {

        if (isScanning || lapidasBatch.length === 0) return;

 

        const apiKey = activeEngine === 'gemini' ? getGeminiApiKey() : '';

        if (activeEngine === 'gemini' && !apiKey) {

            showToast('Configura primero tu "Clave API Gemini" arriba para escanear el lote.', 'error');

            apiKeyModal.classList.remove('hidden');

            return;

        }

 

        saveActiveLapidaState();

        isScanning = true;

        btnScanNow.disabled = true;

        btnScanAllBatch.disabled = true;

        scannerLaser.classList.remove('hidden');

        progressWrapper.classList.remove('hidden');

 

        const total = lapidasBatch.length;

        let completedCount = 0;

        let failedHandwritingCount = 0;

        const selectedLang = languageSelect.value;

 

        progressBar.style.width = '8%';

        progressPercent.textContent = '8%';

        statusText.lastChild.textContent = ` Escaneando ${total} lápidas...`;

 

        try {

            // Concurrencia de 2 para evitar bloqueos por límite de peticiones (429) en cuentas gratuitas

            const concurrency = activeEngine === 'gemini' ? 2 : 1;

            let cursor = 0;

 

            async function workerLoop() {

                while (cursor < total) {

                    const idx = cursor++;

                    const item = lapidasBatch[idx];

                    try {

                        const result = await processSingleLapidaItem(item, selectedLang);

                        item.ficha = result.ficha;

                    } catch (itemErr) {

                        console.warn(`No se pudo completar el OCR de la lápida #${idx + 1}:`, itemErr);

                        if (activeEngine === 'paddleocr' || activeEngine === 'cloudflare') {

                            failedHandwritingCount++;

                            const previousFicha = item.ficha || createEmptyFichaState();

                            item.ficha = { ...previousFicha, extractedText: '', inscripcionCompleta: '', isCompleted: false };

                        } else {

                            const fallbackText = await recognizeWithTesseractFast(item.dataUrl, selectedLang, false).catch(() => '');

                            item.ficha = buildFichaFromLocalText(fallbackText);

                        }

                    }

                    completedCount++;

 

                    const pct = Math.round((completedCount / total) * 100);

                    progressBar.style.width = `${pct}%`;

                    progressPercent.textContent = `${pct}%`;

                    statusText.lastChild.textContent = ` Completadas ${completedCount} de ${total} lápidas...`;

                    renderBatchTray();

                }

            }

 

            const workers = Array.from({ length: Math.min(concurrency, total) }, () => workerLoop());

            await Promise.all(workers);

 

            selectLapidaFromBatch(activeLapidaIndex >= 0 ? activeLapidaIndex : 0, false);

            if (failedHandwritingCount > 0) {

                showToast(`${failedHandwritingCount} imagen(es) no se pudieron leer con el motor seleccionado. Revisa la conexión e inténtalo de nuevo.`, 'error');

                liveBadge.textContent = `${total - failedHandwritingCount} de ${total} imágenes procesadas por el motor seleccionado`;

            } else {

                showToast(`¡Listo! ${total} lápidas procesadas y rellenadas.`, 'success');

                liveBadge.textContent = `Lote de ${total} lápidas completado`;

            }

        } catch (err) {

            console.error('Error escaneando lote:', err);

            showToast('Ocurrió un error al procesar algunas lápidas del lote.', 'error');

        } finally {

            isScanning = false;

            btnScanNow.disabled = false;

            btnScanAllBatch.disabled = false;

            scannerLaser.classList.add('hidden');

            setTimeout(() => progressWrapper.classList.add('hidden'), 800);

        }

    });

 

    fileInput.addEventListener('change', (e) => {

        if (!e.target.files || e.target.files.length === 0) return;

        addFilesToBatch(e.target.files, false);

    });

 

    // Descargar archivo CSV compatible con Excel (UTF-8 con BOM)

    btnExportCsv.addEventListener('click', () => {

        saveActiveLapidaState();

        const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;

        const headers = [

            'Lapida #',

            'Codigo original',

            'Serial manual',

            'Estado',

            'Persona inscrita',

            'Nombre inscrito',

            'Nacimiento',

            'Fallecimiento',

            'Edad inscrita',

            'Dedicatoria',

            'Observaciones'

        ];

        const csvLines = [headers.map(escapeCsv).join(',')];

 

        const itemsToExport = lapidasBatch.length > 0

            ? lapidasBatch

            : [{

                ficha: {

                    codigoOriginal: fieldCodigoOriginal.value.trim(),

                    serialManual: fieldSerialManual.value.trim(),

                    estado: fieldEstado.value,

                    peopleRecords,

                    inscripcionCompleta: fieldInscripcionCompleta.value

                }

            }];

 

        itemsToExport.forEach((item, lapidaIdx) => {

            const f = item.ficha || createEmptyFichaState();

            const personas = (f.peopleRecords && f.peopleRecords.length > 0)

                ? f.peopleRecords

                : [{ nombre: '', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            personas.forEach((p, idx) => {

                csvLines.push([

                    `Lápida ${lapidaIdx + 1}`,

                    f.codigoOriginal || '#FILA/0 #P0 G0',

                    f.serialManual || '',

                    f.estado || 'Legible',

                    `Persona ${idx + 1}`,

                    p.nombre,

                    p.nacimiento,

                    p.fallecimiento,

                    p.edad,

                    p.dedicatoria,

                    (f.inscripcionCompleta || '').replace(/\s+/g, ' ').trim()

                ].map(escapeCsv).join(','));

            });

        });

 

        const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });

        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');

        a.href = url;

        a.download = `fichas_excel_${new Date().toISOString().slice(0, 10)}.csv`;

        document.body.appendChild(a);

        a.click();

        document.body.removeChild(a);

        URL.revokeObjectURL(url);

        showToast(`Archivo .CSV descargado con ${itemsToExport.length} ficha(s).`, 'success');

    });

 

    btnRotate90.addEventListener('click', () => {

        imgRotation = (imgRotation + 90) % 360;

        updatePreviewTransformAndFilters();

    });

 

    btnResetAdjustments.addEventListener('click', () => {

        imgBrightness = 100;

        imgContrast = 100;

        imgRotation = 0;

        brightnessSlider.value = 100;

        contrastSlider.value = 100;

        updatePreviewTransformAndFilters();

    });

 

    dropZone.addEventListener('click', (e) => {

        if (!cameraContainer.classList.contains('hidden')) return;

        if (e.target.closest('button')) return;

        fileInput.value = '';

        fileInput.click();

    });

 

    ['dragenter', 'dragover'].forEach(evtName => {

        dropZone.addEventListener(evtName, (e) => {

            e.preventDefault();

            e.stopPropagation();

            dropZone.classList.add('border-brand-500', 'bg-brand-50/40');

        });

    });

 

    // --- SELECTOR DE MOTORES OCR Y TAMAÑO DE FUENTE ---

    function setEngine(engine) {

        activeEngine = engine;

        const selectedClass = 'engine-tab py-2 px-3 rounded-xl text-xs font-semibold bg-white text-brand-700 shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer';

        const idleClass = 'engine-tab py-2 px-3 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 transition-all flex items-center justify-center gap-1.5 cursor-pointer';

 

        [

            [btnEngineAI, 'gemini'],

            [document.getElementById('btnEngineCloudflare'), 'cloudflare'],

            [btnEngineClassic, 'tesseract'],

            [btnEngineHandwriting, 'paddleocr']

        ].forEach(([button, engineName]) => {

            button.className = engine === engineName ? selectedClass : idleClass;

        });

 

        const readyMessages = {

            gemini: 'Gemini multimodal listo. La imagen se envía a Gemini para su lectura.',

            cloudflare: 'OCR en nube listo. La imagen se analiza en Cloudflare Workers AI.',

            tesseract: 'OCR clásico local listo.',

            paddleocr: 'OCR español para cursiva listo. La lectura se procesa en este navegador.'

        };

        const helpMessages = {

            gemini: 'Gemini necesita una clave API y recibe la imagen para analizarla.',

            cloudflare: 'Procesamiento en servidor Cloudflare. No requiere GPU ni clave API en cada computador.',

            tesseract: 'Procesamiento local; funciona mejor con texto impreso.',

            paddleocr: 'La primera vez descarga el modelo. La imagen se procesa en este navegador y no requiere clave de Gemini.'

        };

        if (liveBadge) liveBadge.textContent = readyMessages[engine] || readyMessages.paddleocr;

        if (engineHint) engineHint.textContent = helpMessages[engine] || helpMessages.paddleocr;

    }

 

    document.querySelectorAll('.font-size-btn').forEach(btn => {

        btn.addEventListener('click', () => {

            const sizeClass = btn.getAttribute('data-font-size') || 'text-base';

            extractedText.classList.remove('text-sm', 'text-base', 'text-lg');

            extractedText.classList.add(sizeClass);

 

            document.querySelectorAll('.font-size-btn').forEach(b => {

                b.className = 'font-size-btn px-2 py-1 text-xs font-bold rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer';

            });

            btn.className = 'font-size-btn px-2 py-1 text-xs font-bold rounded-lg bg-white text-brand-700 shadow-2xs cursor-pointer';

        });

    });

 

    btnEngineAI.addEventListener('click', () => setEngine('gemini'));

    document.getElementById('btnEngineCloudflare')?.addEventListener('click', () => setEngine('cloudflare'));

    btnEngineClassic.addEventListener('click', () => setEngine('tesseract'));

    btnEngineHandwriting.addEventListener('click', () => setEngine('paddleocr'));

    // Si ya hay una clave Gemini configurada, usar reconocimiento multimodal
    // como motor predeterminado; conservar PaddleOCR como alternativa local.
    setEngine(getGeminiApiKey() ? 'gemini' : 'paddleocr');

    extractedText.addEventListener('input', updateWordCount);

 

    // --- GESTIÓN DE LA FICHA INDIVIDUAL (DATOS PARA EXCEL) ---

    

function saveCurrentPersonFromInputs() {

    if (!peopleRecords[activePersonIndex]) return;

 

    const esNN = fieldTipoIdentificacion.value === 'nn';

 

    peopleRecords[activePersonIndex] = {

        nombre: esNN ? 'N.N.' : fieldNombreInscrito.value.trim(),

 

        es_nn: esNN,

 

        identificador_complementario:

            esNN && fieldTieneIdentificador.value === 'si'

                ? fieldIdentificadorComplementario.value.trim()

                : null,

 

        nacimiento: fieldNacimiento.value.trim(),

        fallecimiento: fieldFallecimiento.value.trim(),

        edad: fieldEdadInscrita.value.trim(),

        dedicatoria: fieldDedicatoria.value.trim()

    };

}

 

 

    function renderPersonSelector() {

        personSelector.innerHTML = '';

        peopleRecords.forEach((p, idx) => {

            const opt = document.createElement('option');

            opt.value = String(idx);

           opt.textContent = p.nombre

    ? `Persona ${idx + 1} (${p.es_nn ? 'N.N.' : p.nombre})`

    : `Persona ${idx + 1}`;

            if (idx === activePersonIndex) opt.selected = true;

            personSelector.appendChild(opt);

        });

        btnRemovePerson.disabled = peopleRecords.length <= 1;

    }

 

    

function loadPersonIntoInputs(index) {

    activePersonIndex = index;

 

    const p = peopleRecords[index] || {};

 

    const esNN = p.es_nn === true;

 

    // Cargar clasificación sin disparar eventos de cambio.

    fieldTipoIdentificacion.value = esNN

        ? 'nn'

        : 'identificado';

 

    // Cargar nombre.

    fieldNombreInscrito.value = esNN

        ? 'N.N.'

        : (p.nombre || '');

 

    fieldNombreInscrito.readOnly = esNN;

 

    // Cargar identificador complementario.

    fieldTieneIdentificador.value =

        p.identificador_complementario ? 'si' : 'no';

 

    fieldIdentificadorComplementario.value =

        p.identificador_complementario || '';

 

    // Cargar los demás datos.

    fieldNacimiento.value = p.nacimiento || '';

    fieldFallecimiento.value = p.fallecimiento || '';

    fieldEdadInscrita.value = p.edad || '';

    fieldDedicatoria.value = p.dedicatoria || '';

 

    // Actualizar visualización.

    updateNNFieldsVisibility();

    renderPersonSelector();

}

 

function updateNNFieldsVisibility() {

    const esNN = fieldTipoIdentificacion.value === 'nn';

 

    nnIdentifierSection.classList.toggle('hidden', !esNN);

 

    fieldNombreInscrito.readOnly = esNN;

 

    if (esNN) {

        fieldNombreInscrito.value = 'N.N.';

    }

 

    const tieneIdentificador =

        esNN && fieldTieneIdentificador.value === 'si';

 

    nnIdentifierInputSection.classList.toggle(

        'hidden',

        !tieneIdentificador

    );

}

 

fieldTipoIdentificacion.addEventListener('change', () => {

    const esNN = fieldTipoIdentificacion.value === 'nn';

 

    if (esNN) {

        fieldNombreInscrito.value = 'N.N.';

        fieldTieneIdentificador.value = 'no';

        fieldIdentificadorComplementario.value = '';

    } else {

        fieldNombreInscrito.value = '';

        fieldTieneIdentificador.value = 'no';

        fieldIdentificadorComplementario.value = '';

    }

 

    updateNNFieldsVisibility();

    saveCurrentPersonFromInputs();

    renderPersonSelector();

});

 

fieldTieneIdentificador.addEventListener('change', () => {

    if (fieldTieneIdentificador.value === 'no') {

        fieldIdentificadorComplementario.value = '';

    }

 

    updateNNFieldsVisibility();

    saveCurrentPersonFromInputs();

});

 

fieldIdentificadorComplementario.addEventListener('input', () => {

    saveCurrentPersonFromInputs();

});

 

 

    function updateFichaStatusBadge(isCompleted, customEstado = null) {

        const currentEstado = customEstado || fieldEstado.value;

        if (isCompleted && currentEstado === 'Libre') {

            fichaStatusBadge.textContent = 'Bóveda Libre (L)';

            fichaStatusBadge.className = 'inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-900 border border-sky-200/80';

        } else if (isCompleted) {

            fichaStatusBadge.textContent = 'Autocompletado';

            fichaStatusBadge.className = 'inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200/80';

        } else {

            fichaStatusBadge.textContent = 'Pendiente';

            fichaStatusBadge.className = 'inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200/80';

        }

    }

 

    [fieldNombreInscrito, fieldNacimiento, fieldFallecimiento, fieldEdadInscrita, fieldDedicatoria].forEach(el => {

        el.addEventListener('input', () => {

            saveCurrentPersonFromInputs();

            renderPersonSelector();

        });

    });

 

    personSelector.addEventListener('change', (e) => {

        saveCurrentPersonFromInputs();

        loadPersonIntoInputs(Number(e.target.value));

    });

 

    btnAddPerson.addEventListener('click', () => {

        saveCurrentPersonFromInputs();

       peopleRecords.push({

    nombre: '',

    es_nn: false,

    identificador_complementario: null,

    nacimiento: '',

    fallecimiento: '',

    edad: '',

    dedicatoria: ''

});

        loadPersonIntoInputs(peopleRecords.length - 1);

        showToast(`Persona ${peopleRecords.length} añadida a la ficha.`, 'info');

    });

 

    btnRemovePerson.addEventListener('click', () => {

        if (peopleRecords.length <= 1) return;

        peopleRecords.splice(activePersonIndex, 1);

        const nextIdx = Math.max(0, activePersonIndex - 1);

        loadPersonIntoInputs(nextIdx);

        showToast('Persona eliminada de la ficha.', 'info');

    });

 

    // Parse the watermark separately from the engraved inscription.

    const WATERMARK_TOKEN_PATTERN = /#{0,2}\s*(?:FILA?|GAL|PA)\s*(?:[=/:]\s*)?\d+|#{0,2}\s*[PG]\s*\d+/gi;

 

    function extractWatermarkCode(rawText) {

        const tokens = [];

        const seen = new Set();

        for (const match of String(rawText || '').matchAll(WATERMARK_TOKEN_PATTERN)) {

            const token = match[0].trim().replace(/\s*([=/:])\s*/g, '$1').replace(/\s+/g, '').toUpperCase();

            if (token && !seen.has(token)) {

                seen.add(token);

                tokens.push(token);

            }

        }

 

        const hasFila = tokens.some(token => /^#{0,2}FILA?\s*[=/:]?\s*\d+$/i.test(token));

        const hasPositionAndGallery = tokens.some(token => /^#{0,2}P\d+$/i.test(token))

            && tokens.some(token => /^#{0,2}G\d+$/i.test(token));

        return hasFila || hasPositionAndGallery ? tokens.join(' ') : '';

    }

 

    function removePhotoWatermarkArtifacts(rawText) {

        return String(rawText || '').split(/\r?\n/).map(line => {

            if (/\b(?:Bogot[a\u00e1]|Calle|Carrera|Sur|Norte|Antonio\s+Nari[n\u00f1]o|D\.\s*C\.)/i.test(line)) return '';

            if (/\b\d{1,2}\s+(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic|jan|apr|aug|dec)\.?\s+\d{4}\s+\d{1,2}:\d{2}(?::\d{2})?/i.test(line)) return '';

            return line.replace(WATERMARK_TOKEN_PATTERN, ' ').trim();

        }).filter(Boolean).join('\n').trim();

    }

 

    // Ignore the photo watermark, camera address/date, and a niche's numeric label.

    function isFreeVaultMarker(rawText) {

        const body = removePhotoWatermarkArtifacts(rawText)

            .split(/\r?\n/)

            .filter(line => !/^\s*\d{1,5}\s*$/.test(line))

            .join(' ')

            .normalize('NFD')

            .replace(/[\u0300-\u036f]/g, '')

            .replace(/[^A-Za-z]/g, '')

            .toUpperCase();

        return body === 'L' || body === 'LIBRE';

    }

 

    // Extractor inteligente local (devuelve objeto estructurado sin tocar el DOM directamente)

    // Extracción local de varias personas. Admite identificadores en la misma línea
    // o en la línea inmediatamente siguiente, como suele ocurrir en OCR de placas.
    function extractMultiplePeopleFromLocalText(inscriptionText) {
        const lines = (inscriptionText || '').split(/\r?\n/)
            .map(line => line.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
        const people = [];
        const seen = new Set();
        const ignored = /^(ACCION DE|ACCION|GRACIAS A|BENDITAS ALMAS|ALMAS POR|POR LOS|FAVORES RECIBIDOS|OFRECE|RECUERDO DE|EN MEMORIA DE|SIEMPRE ESTARAS|NUESTRO CORAZON|DESCANSA EN PAZ)$/i;
        const codeOnly = /^(\d{2,6}(?:[/-]\d{2,4})?)$/;
        const normalize = value => value.toLocaleUpperCase('es-CO').replace(/[.·]/g, '.').trim();

        const addPerson = (person) => {
            const name = (person.nombre || '').trim();
            const identifier = (person.identificador_complementario || '').trim();
            const key = normalize(name) + '|' + identifier;
            if (!name || seen.has(key)) return;
            seen.add(key);
            people.push({
                nombre: name,
                es_nn: person.es_nn === true,
                identificador_complementario: person.es_nn ? (identifier || null) : null,
                nacimiento: '',
                fallecimiento: '',
                edad: '',
                dedicatoria: ''
            });
        };

        const isNameLine = value => {
            const line = normalize(value);
            if (ignored.test(line) || line.length < 5 || line.length > 65) return false;
            if (/\d/.test(line) || /^(N\s*\.?\s*N\s*\.?)(\s|$)/i.test(line)) return false;
            const words = line.split(/\s+/);
            return words.length >= 2 && words.length <= 5
                && words.every(word => /^[A-ZÁÉÍÓÚÜÑ'’.-]+$/.test(word));
        };

        for (let i = 0; i < lines.length; i++) {
            const line = normalize(lines[i]);

            // N.N. con género e identificador juntos o separados en líneas consecutivas.
            const nnInline = line.match(/^N\s*\.?\s*N\s*\.?\s*(?:(HOMBRE|MASCULINO|MUJER|FEMENINO)\s*)?(\d{2,6}(?:[/-]\d{2,4})?)?$/i);
            if (nnInline) {
                let identifier = nnInline[2] || '';
                if (!identifier && lines[i + 1] && codeOnly.test(normalize(lines[i + 1]))) {
                    identifier = normalize(lines[i + 1]);
                    i++;
                }
                addPerson({ nombre: 'N.N.', es_nn: true, identificador_complementario: identifier });
                continue;
            }

            // Nombre e identificador en la misma línea.
            const namedInline = line.match(/^([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ'’.-]*(?:\s+[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ'’.-]*){1,4})\s+(\d{2,6}(?:[/-]\d{2,4})?)$/);
            if (namedInline && !ignored.test(namedInline[1].trim())) {
                addPerson({ nombre: namedInline[1].trim(), es_nn: false });
                continue;
            }

            // Nombre en una línea e identificador en la siguiente.
            if (isNameLine(line) && lines[i + 1] && codeOnly.test(normalize(lines[i + 1]))) {
                addPerson({ nombre: line, es_nn: false });
                i++;
                continue;
            }

            // OCR puede separar el nombre en dos líneas y dejar el código junto al segundo apellido.
            if (isNameLine(line) && lines[i + 1]) {
                const next = normalize(lines[i + 1]);
                const trailingCode = next.match(/^([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ'’.-]*(?:\s+[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ'’.-]*){0,3})\s+(\d{2,6}(?:[/-]\d{2,4})?)$/);
                if (trailingCode) {
                    const combined = line + ' ' + trailingCode[1].trim();
                    if (isNameLine(combined) && !ignored.test(combined)) {
                        addPerson({ nombre: combined, es_nn: false });
                        i++;
                    }
                }
            }
        }

        return people.length >= 2 || (people.length === 1 && people[0].es_nn === true) ? people : [];
    }

    function buildFichaFromLocalText(rawText) {

        const text = (rawText || '').trim();

        const ficha = createEmptyFichaState();

        if (!text) return ficha;

 

        const watermarkCode = extractWatermarkCode(text);

        if (watermarkCode) ficha.codigoOriginal = watermarkCode;

        const inscriptionText = removePhotoWatermarkArtifacts(text);

        // Priorizar múltiples registros solo cuando cada persona tiene un patrón explícito.
        const multiplePeople = extractMultiplePeopleFromLocalText(inscriptionText);
        // Un único N.N. explícito también debe convertirse en un registro estructurado.
        if (multiplePeople.length >= 2 || (multiplePeople.length === 1 && multiplePeople[0].es_nn === true)) {
            ficha.peopleRecords = multiplePeople;
            ficha.estado = 'Legible';
            ficha.inscripcionCompleta = inscriptionText;
            ficha.extractedText = text;
            ficha.isCompleted = true;
            return ficha;
        }

 

        if (isFreeVaultMarker(text)) {

            ficha.estado = 'Libre';

            ficha.peopleRecords = [{ nombre: 'LIBRE (B\u00f3veda disponible)', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            ficha.inscripcionCompleta = inscriptionText || 'L';

            ficha.extractedText = text;

            ficha.isCompleted = true;

            return ficha;

        }

 

        const serialMatch = inscriptionText.match(/(?:\bSerial\b|\bRef\.?)\s*:?\s*([A-Z0-9\-\/]+)|\bN(?:[\u00b0\u00ba]|o)\.?(?=\s|[:#]|\d)\s*[:#]?\s*([A-Z0-9\-\/]+)|\bN\.(?=\s|[:#]|\d)\s*[:#]?\s*([A-Z0-9\-\/]+)/i);

        if (serialMatch) ficha.serialManual = (serialMatch[1] || serialMatch[2] || serialMatch[3]).trim();

 

        let nacimiento = '';

        let fallecimiento = '';

        const nacMatch = inscriptionText.match(/(?:N\.|Nac\.?|Nacimiento|\*)\s*:?\s*(\d{1,2}\s*[-\u2013\u2014\/.]\s*[A-Za-z\u00c0-\u024f0-9]+\.?\s*[-\u2013\u2014\/.]\s*\d{2,4}|\d{4})/i);

        const falMatch = inscriptionText.match(/(?:F\.|Fall\.?|Fallecimiento|\+|\u2020|Q\.E\.P\.D\.?)\s*:?\s*(\d{1,2}\s*[-\u2013\u2014\/.]\s*[A-Za-z\u00c0-\u024f0-9]+\.?\s*[-\u2013\u2014\/.]\s*\d{2,4}|\d{4})/i);

        if (nacMatch) nacimiento = nacMatch[1].trim();

        if (falMatch) fallecimiento = falMatch[1].trim();

 

        if (!nacimiento && !fallecimiento) {

            const rangeMatch = inscriptionText.match(/\b(1[89]\d{2}|20[0-2]\d)\s*[-\u2013\u2014]\s*(1[89]\d{2}|20[0-2]\d)\b/);

            if (rangeMatch) {

                nacimiento = rangeMatch[1];

                fallecimiento = rangeMatch[2];

            }

        }

 

        if (!nacimiento && !fallecimiento) {

            const dateMatches = inscriptionText.match(/\b\d{1,2}\s*[-\u2013\u2014/.]\s*(?:\d{1,2}|[A-Za-z\u00c0-\u024f]+\.?)\s*[-\u2013\u2014/.]\s*\d{2,4}\b|\b\d{1,2}\s+[A-Za-z\u00c0-\u024f]+\.?\s+\d{2,4}\b|\b\d{4}\b/gi) || [];

            if (dateMatches.length === 2) {

                nacimiento = dateMatches[0].trim();

                fallecimiento = dateMatches[1].trim();

            }

        }

 

        const edadMatch = inscriptionText.match(/(?:Edad\s*:?\s*)?(\d{1,3}\s*a[\u00f1n]os)/i);

        const dedMatch = inscriptionText.match(/(Recuerdo de[^\n]+|En memoria de[^\n]+|Descansa en paz[^\n]*|Siempre te recordaremos[^\n]*|Con amor[^\n]*)/i);

        const lines = inscriptionText.split('\n').map(line => line.trim()).filter(Boolean);

        const fieldLines = lines.map(line => line

            .replace(/(?:Nacimiento|Nac\.?|Fallecimiento|Fall\.?|Edad)\s*:?\s*/gi, ' ')

            .replace(/[\*+\u2020]/g, ' ')

            .replace(/\b\d{1,2}\s*[-\u2013\u2014/.]\s*(?:\d{1,2}|[A-Za-z\u00c0-\u024f]+\.?)\s*[-\u2013\u2014/.]\s*\d{2,4}\b|\b\d{1,2}\s+[A-Za-z\u00c0-\u024f]+\.?\s+\d{2,4}\b|\b\d{4}\b/gi, ' ')

            .replace(/\s+/g, ' ')

            .trim()).filter(Boolean);

        let nombre = '';

        const nameSkipPattern = /^(Serial\b|Ref\b|Nac\b|Fall\b|Nacimiento\b|Fallecimiento\b|Edad\b|Recuerdo\b|En memoria\b|Descansa en paz\b|Siempre te recordaremos\b|Con amor\b|Padre y abuelo\b)/i;

        for (const line of fieldLines) {

            if (nameSkipPattern.test(line)) continue;

            if (/^[\*+\u2020\d]/.test(line)) continue;

            if (line.length >= 4 && /[A-Za-z\u00c0-\u024f]{3,}/.test(line)) {

                nombre = line;

                break;

            }

        }

 

        const dedicationLines = fieldLines.filter(line => line !== nombre

            && !/^(?:Serial\b|Ref\b|N[\u00b0\u00ba o]?\s*[:.]?\s*\d|Nac\b|Fall\b|Nacimiento\b|Fallecimiento\b|Edad\b)/i.test(line)

            && !/^\d+$/.test(line)

            && /[A-Za-z\u00c0-\u024f]{3,}/.test(line));

        const dedicatoria = dedicationLines.join(' ').trim() || (dedMatch ? dedMatch[1].trim() : '');

        ficha.peopleRecords = [{

            nombre,

            nacimiento,

            fallecimiento,

            edad: edadMatch ? edadMatch[1] : '',

            dedicatoria

        }];

        ficha.estado = 'Legible';

        ficha.inscripcionCompleta = inscriptionText;

        ficha.extractedText = text;

        ficha.isCompleted = true;

        return ficha;

    }

 

    function buildFichaFromGeminiObject(parsed, fallbackText) {

        const base = buildFichaFromLocalText(fallbackText);

        if (!parsed || typeof parsed !== 'object') return base;

 

        if (parsed.codigoOriginal && parsed.codigoOriginal.trim()) {

            base.codigoOriginal = extractWatermarkCode(parsed.codigoOriginal) || parsed.codigoOriginal.trim();

        }

        if (parsed.serialManual) base.serialManual = parsed.serialManual.trim();

 

        const aiEstado = (parsed.estado || '').trim();

        const firstNombre = Array.isArray(parsed.personas) && parsed.personas[0]

            ? (parsed.personas[0].nombre || '').trim()

            : '';

        if (/^libre$/i.test(aiEstado) || /^l$/i.test(firstNombre) || isFreeVaultMarker(fallbackText)) {

            base.estado = 'Libre';

            base.peopleRecords = [{ nombre: 'LIBRE (B\u00f3veda disponible)', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            const freeText = parsed.inscripcionCompleta || fallbackText || 'L - B\u00f3veda Libre';

            base.inscripcionCompleta = removePhotoWatermarkArtifacts(freeText) || 'L';

            base.isCompleted = true;

            return base;

        }

 

        if (Array.isArray(parsed.personas) && parsed.personas.length > 0) {

            base.peopleRecords = parsed.personas.map(person => {
                const rawName = String(person.nombre || '').trim();
                const esNN = person.esNN === true ||
                    /^N\s*\.?\s*N\s*\.?(?:\s+(?:HOMBRE|MASCULINO|MUJER|FEMENINO))?$/i.test(rawName);

                return {
                    nombre: esNN ? 'N.N.' : rawName,
                    es_nn: esNN,
                    identificador_complementario: esNN
                        ? (String(person.identificadorComplementario || '').trim() || null)
                        : null,
                    nacimiento: String(person.nacimiento || '').trim(),
                    fallecimiento: String(person.fallecimiento || '').trim(),
                    edad: String(person.edad || '').trim(),
                    dedicatoria: String(person.dedicatoria || '').trim()
                };
            });

        }

        if (parsed.inscripcionCompleta) {

            base.inscripcionCompleta = removePhotoWatermarkArtifacts(parsed.inscripcionCompleta) || parsed.inscripcionCompleta.trim();

        }

        base.isCompleted = true;

        return base;

    }

 

    function applyFichaObjectToDOM(ficha) {

        fieldCodigoOriginal.value = ficha.codigoOriginal || '#FILA/0 #P0 G0';

        fieldSerialManual.value = ficha.serialManual || '';

        fieldEstado.value = ficha.estado || 'Legible';

       peopleRecords = JSON.parse(JSON.stringify(ficha.peopleRecords || [{

    nombre: '',

    es_nn: false,

    identificador_complementario: null,

    nacimiento: '',

    fallecimiento: '',

    edad: '',

    dedicatoria: ''

}]));

        loadPersonIntoInputs(0);

        fieldInscripcionCompleta.value = ficha.inscripcionCompleta || '';

        updateFichaStatusBadge(Boolean(ficha.isCompleted), ficha.estado);

    }

 

    btnAutoFillFromText.addEventListener('click', () => {

        const txt = extractedText.value.trim();

        if (!txt) {

            showToast('No hay texto transcrito para rellenar la ficha.', 'info');

            return;

        }

        const ficha = buildFichaFromLocalText(txt);

        applyFichaObjectToDOM(ficha);
        updateRecordSaveStatus('dirty');

        saveActiveLapidaState();

        renderBatchTray();

        showToast('Ficha rellenada desde el texto actual.', 'success');

    });

 

    btnCopyExcelRow.addEventListener('click', () => {

        saveActiveLapidaState();

        const codigo = fieldCodigoOriginal.value.trim() || '#FILA/0 #P0 G0';

        const serial = fieldSerialManual.value.trim();

        const estado = fieldEstado.value;

        const inscripcion = (fieldInscripcionCompleta.value || '').replace(/\s+/g, ' ').trim();

 

        const rows = peopleRecords.map((p, idx) => [

            codigo,

            serial,

            estado,

            `Persona ${idx + 1}`,

            p.nombre,

            p.nacimiento,

            p.fallecimiento,

            p.edad,

            p.dedicatoria,

            inscripcion

        ].join('\t'));

 

        const textToCopy = rows.join('\n');

        const tempTa = document.createElement('textarea');

        tempTa.value = textToCopy;

        document.body.appendChild(tempTa);

        tempTa.select();

        try {

            document.execCommand('copy');

            showToast('Fila(s) copiadas para pegar directo en Excel (Ctrl+V).', 'success');

        } catch (err) {

            showToast('No se pudo copiar la fila.', 'error');

        }

        document.body.removeChild(tempTa);

    });

 

    // --- GESTIÓN DE IMAGEN DE LA BÓVEDA (PARA HOJA 2 DEL PDF INDIVIDUAL) ---

    bovedaFileInput.addEventListener('change', (e) => {

        const file = e.target.files?.[0];

        if (!file) return;

        const reader = new FileReader();

        reader.onload = (ev) => {

            bovedaImageSource = ev.target.result;

            bovedaImagePreview.src = bovedaImageSource;

            bovedaPreviewBox.classList.remove('hidden');

            btnClearBoveda.classList.remove('hidden');

            bovedaUploadLabel.textContent = 'Cambiar Foto Bóveda';

            showToast('Imagen de la bóveda cargada para la hoja 2 del PDF.', 'success');

        };

        reader.readAsDataURL(file);

    });

 

    btnClearBoveda.addEventListener('click', () => {

        bovedaImageSource = null;

        bovedaFileInput.value = '';

        bovedaImagePreview.src = '';

        bovedaPreviewBox.classList.add('hidden');

        btnClearBoveda.classList.add('hidden');

        bovedaUploadLabel.textContent = 'Subir Foto Bóveda';

    });

 

    function normalizeImageForPdf(dataUrl) {

        return new Promise((resolve, reject) => {

            const img = new Image();

            img.crossOrigin = 'anonymous';

            img.onload = () => {

                const canvas = document.createElement('canvas');

                canvas.width = img.naturalWidth || 800;

                canvas.height = img.naturalHeight || 600;

                const ctx = canvas.getContext('2d');

                ctx.drawImage(img, 0, 0);

                resolve({

                    pngDataUrl: canvas.toDataURL('image/png'),

                    width: canvas.width,

                    height: canvas.height

                });

            };

            img.onerror = reject;

            img.src = dataUrl;

        });

    }

 

    // Nombre personalizado para el PDF generado desde el escáner.
    function sanitizeScannerPdfFilename(value) {
        return String(value ?? "")
            .replace(/[\u0000-\u001f<>:"/\\|?*]/g, "-")
            .replace(/\s+/g, " ")
            .replace(/\.pdf$/i, "")
            .replace(/[. ]+$/g, "")
            .trim()
            .slice(0, 120)
            .trim();
    }

    function requestScannerPdfFilename(suggestedName) {
        return new Promise(resolve => {
            const overlay = document.createElement("div");
            overlay.setAttribute("role", "presentation");
            Object.assign(overlay.style, {
                position: "fixed", inset: "0", zIndex: "999999",
                display: "flex", alignItems: "center", justifyContent: "center",
                padding: "18px", background: "rgba(15,23,42,.58)"
            });

            const form = document.createElement("form");
            form.setAttribute("role", "dialog");
            form.setAttribute("aria-modal", "true");
            form.setAttribute("aria-labelledby", "lapisScannerFilenameTitle");
            Object.assign(form.style, {
                width: "min(460px,100%)", padding: "22px",
                border: "1px solid #e2e8f0", borderRadius: "18px",
                background: "#fff", color: "#172033",
                boxShadow: "0 24px 70px rgba(15,23,42,.28)"
            });

            const title = document.createElement("h3");
            title.id = "lapisScannerFilenameTitle";
            title.textContent = "Nombre del archivo PDF";
            Object.assign(title.style, { margin: "0 0 7px", fontSize: "18px", fontWeight: "700" });

            const description = document.createElement("p");
            description.textContent = "Escribe cómo quieres que se llame el PDF antes de descargarlo.";
            Object.assign(description.style, { margin: "0 0 16px", color: "#64748b", fontSize: "13px" });

            const label = document.createElement("label");
            label.htmlFor = "lapisScannerPdfFilename";
            label.textContent = "Nombre para guardar";
            Object.assign(label.style, { display: "block", marginBottom: "7px", fontSize: "12px", fontWeight: "800" });

            const input = document.createElement("input");
            input.id = "lapisScannerPdfFilename";
            input.type = "text";
            input.maxLength = 120;
            input.autocomplete = "off";
            input.value = suggestedName;
            input.placeholder = "Escribe el nombre del PDF";
            Object.assign(input.style, {
                boxSizing: "border-box", width: "100%", padding: "12px",
                border: "1px solid #cbd5e1", borderRadius: "10px",
                color: "#172033", background: "#fff", font: "inherit"
            });

            const hint = document.createElement("p");
            hint.textContent = "La extensión .pdf se agregará automáticamente.";
            Object.assign(hint.style, { margin: "7px 0 0", color: "#64748b", fontSize: "11px" });

            const error = document.createElement("p");
            error.textContent = "Escribe un nombre válido para el archivo.";
            error.hidden = true;
            Object.assign(error.style, { margin: "8px 0 0", color: "#b91c1c", fontSize: "12px", fontWeight: "700" });

            const actions = document.createElement("div");
            Object.assign(actions.style, { display: "flex", justifyContent: "flex-end", gap: "9px", marginTop: "19px" });

            const cancel = document.createElement("button");
            cancel.type = "button";
            cancel.textContent = "Cancelar";
            Object.assign(cancel.style, { border: "0", borderRadius: "9px", padding: "10px 14px", fontWeight: "700", cursor: "pointer", color: "#334155", background: "#f1f5f9" });

            const submit = document.createElement("button");
            submit.type = "submit";
            submit.textContent = "Continuar y descargar";
            Object.assign(submit.style, { border: "0", borderRadius: "9px", padding: "10px 14px", fontWeight: "700", cursor: "pointer", color: "#fff", background: "#1d4ed8" });

            actions.append(cancel, submit);
            form.append(title, description, label, input, hint, error, actions);
            overlay.appendChild(form);
            document.body.appendChild(overlay);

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
                const filename = sanitizeScannerPdfFilename(input.value);
                if (!filename) {
                    error.hidden = false;
                    input.focus();
                    return;
                }
                finish(filename);
            });
            cancel.addEventListener("click", () => finish(null));
            overlay.addEventListener("click", event => {
                if (event.target === overlay) finish(null);
            });
            document.addEventListener("keydown", onKeyDown);
            input.focus();
            input.select();
        });
    }

    // --- GENERACIÓN DE PDF INDIVIDUAL DE 2 HOJAS ---

    btnExportPdf.addEventListener('click', async () => {

        if (!window.jspdf || !window.jspdf.jsPDF) {

            showToast('La librería PDF aún está cargando, intenta en un segundo.', 'error');

            return;

        }

 

        saveActiveLapidaState();

        const { jsPDF } = window.jspdf;

        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

        const pageW = doc.internal.pageSize.getWidth();

        const pageH = doc.internal.pageSize.getHeight();

        const margin = 14;

        const contentW = pageW - margin * 2;

 

        const activeItem = (activeLapidaIndex >= 0 && lapidasBatch[activeLapidaIndex])

            ? lapidasBatch[activeLapidaIndex]

            : {

                dataUrl: currentImageSource,

                ficha: {

                    codigoOriginal: fieldCodigoOriginal.value.trim() || '#FILA/0 #P0 G0',

                    serialManual: fieldSerialManual.value.trim(),

                    estado: fieldEstado.value,

                    peopleRecords,

                    inscripcionCompleta: fieldInscripcionCompleta.value.trim() || extractedText.value.trim()

                }

            };

 

        const f = activeItem.ficha || createEmptyFichaState();

        const codigoActual = f.codigoOriginal || '#FILA/0 #P0 G0';

        const lapidaLabel = activeLapidaIndex >= 0 ? `Lápida #${activeLapidaIndex + 1}` : 'Ficha Individual';

        const safeCode = codigoActual.replace(/[^a-zA-Z0-9_-]/g, '_');
        const lapidaNumSuffix = activeLapidaIndex >= 0 ? `_lapida${activeLapidaIndex + 1}` : '';
        const suggestedPdfName = `ficha_individual_${safeCode || 'registro'}${lapidaNumSuffix}`;
        const chosenPdfName = await requestScannerPdfFilename(suggestedPdfName);
        if (chosenPdfName === null) return;

 

        try {

            // ================= HOJA 1: PLACA INDIVIDUAL + DATOS =================

            doc.setFillColor(15, 23, 42);

            doc.rect(0, 0, pageW, 24, 'F');

            doc.setTextColor(255, 255, 255);

            doc.setFont('helvetica', 'bold');

            doc.setFontSize(14);

            doc.text(`FICHA INDIVIDUAL — ${lapidaLabel.toUpperCase()}`, margin, 11);

            doc.setFont('helvetica', 'normal');

            doc.setFontSize(9);

            doc.text(`Código: ${codigoActual}   |   Serial: ${f.serialManual || 'N/A'}   |   Estado: ${f.estado || 'Legible'}`, margin, 18);

 

            let cursorY = 30;

 

            doc.setTextColor(30, 41, 59);

            doc.setFont('helvetica', 'bold');

            doc.setFontSize(10);

            doc.text('1. FOTOGRAFÍA DE LA PLACA', margin, cursorY);

            cursorY += 3;

 

            const placaBoxH = 74;

            doc.setDrawColor(203, 213, 225);

            doc.setFillColor(248, 250, 252);

            doc.roundedRect(margin, cursorY, contentW, placaBoxH, 2, 2, 'FD');

 

            if (activeItem.dataUrl) {

                const placaNorm = await normalizeImageForPdf(activeItem.dataUrl);

                const ratio = Math.min((contentW - 6) / placaNorm.width, (placaBoxH - 6) / placaNorm.height);

                const drawW = placaNorm.width * ratio;

                const drawH = placaNorm.height * ratio;

                const offsetX = margin + (contentW - drawW) / 2;

                const offsetY = cursorY + (placaBoxH - drawH) / 2;

                doc.addImage(placaNorm.pngDataUrl, 'PNG', offsetX, offsetY, drawW, drawH);

            } else {

                doc.setTextColor(148, 163, 184);

                doc.setFont('helvetica', 'italic');

                doc.setFontSize(10);

                doc.text('Sin imagen de placa cargada', pageW / 2, cursorY + placaBoxH / 2, { align: 'center' });

            }

 

            cursorY += placaBoxH + 8;

 

            doc.setTextColor(30, 41, 59);

            doc.setFont('helvetica', 'bold');

            doc.setFontSize(10);

            doc.text('2. INFORMACIÓN TRANSCRITA Y DATOS PARA EXCEL', margin, cursorY);

            cursorY += 4;

 

            doc.setFillColor(241, 245, 249);

            doc.roundedRect(margin, cursorY, contentW, 14, 2, 2, 'F');

            doc.setFontSize(9);

            doc.setTextColor(51, 65, 85);

            doc.setFont('helvetica', 'bold');

            doc.text('Código original:', margin + 3, cursorY + 5.5);

            doc.setFont('helvetica', 'normal');

            doc.text(codigoActual, margin + 32, cursorY + 5.5);

 

            doc.setFont('helvetica', 'bold');

            doc.text('Serial manual:', margin + 3, cursorY + 11);

            doc.setFont('helvetica', 'normal');

            doc.text(f.serialManual || '—', margin + 32, cursorY + 11);

 

            doc.setFont('helvetica', 'bold');

            doc.text('Estado:', margin + 105, cursorY + 5.5);

            doc.setFont('helvetica', 'normal');

            doc.text(f.estado || 'Legible', margin + 120, cursorY + 5.5);

            cursorY += 18;

 

            const personasList = f.peopleRecords || [];

            personasList.forEach((p, pIdx) => {

                if (cursorY > pageH - 55) return;

                doc.setDrawColor(203, 213, 225);

                doc.setFillColor(255, 255, 255);

                doc.roundedRect(margin, cursorY, contentW, 29, 2, 2, 'FD');

 

                doc.setFont('helvetica', 'bold');

                doc.setFontSize(9.5);

                doc.setTextColor(6, 95, 70);

                doc.text(`Persona ${pIdx + 1}: ${p.nombre || '(Sin nombre registrado)'}`, margin + 3, cursorY + 6);

 

                doc.setFontSize(8.8);

                doc.setTextColor(51, 65, 85);

                doc.setFont('helvetica', 'bold');

                doc.text('Nacimiento:', margin + 3, cursorY + 12.5);

                doc.setFont('helvetica', 'normal');

                doc.text(p.nacimiento || '—', margin + 24, cursorY + 12.5);

 

                doc.setFont('helvetica', 'bold');

                doc.text('Fallecimiento:', margin + 65, cursorY + 12.5);

                doc.setFont('helvetica', 'normal');

                doc.text(p.fallecimiento || '—', margin + 89, cursorY + 12.5);

 

                doc.setFont('helvetica', 'bold');

                doc.text('Edad:', margin + 132, cursorY + 12.5);

                doc.setFont('helvetica', 'normal');

                doc.text(p.edad || '—', margin + 143, cursorY + 12.5);

 

                doc.setFont('helvetica', 'bold');

                doc.text('Dedicatoria:', margin + 3, cursorY + 19);

                doc.setFont('helvetica', 'normal');

                const dedLines = doc.splitTextToSize(p.dedicatoria || '—', contentW - 28);

                doc.text(dedLines.slice(0, 2), margin + 24, cursorY + 19);

 

                cursorY += 32;

            });

 

            doc.setFont('helvetica', 'bold');

            doc.setFontSize(9.5);

            doc.setTextColor(30, 41, 59);

            doc.text('Observaciones:', margin, cursorY + 2);

            cursorY += 5;

 

            const inscText = (f.inscripcionCompleta || f.extractedText || '').trim() || 'Sin texto transcrito.';

            const inscLines = doc.splitTextToSize(inscText, contentW - 6);

            const boxHeight = Math.min(pageH - cursorY - 16, Math.max(24, inscLines.length * 4.5 + 8));

 

            doc.setFillColor(248, 250, 252);

            doc.setDrawColor(203, 213, 225);

            doc.roundedRect(margin, cursorY, contentW, boxHeight, 2, 2, 'FD');

            doc.setFont('helvetica', 'normal');

            doc.setFontSize(9);

            doc.setTextColor(30, 41, 59);

            doc.text(inscLines, margin + 3, cursorY + 6);

 

            doc.setFontSize(8);

            doc.setTextColor(100, 116, 139);

            doc.text(`Página 1 de 2 — ${lapidaLabel} (${codigoActual})`, margin, pageH - 8);

 

            // ================= HOJA 2: FOTOGRAFÍA DE LA BÓVEDA =================

            doc.addPage();

            const titular = personasList[0]?.nombre || 'Sin titular registrado';

 

            doc.setFillColor(15, 23, 42);

            doc.rect(0, 0, pageW, 24, 'F');

            doc.setTextColor(255, 255, 255);

            doc.setFont('helvetica', 'bold');

            doc.setFontSize(14);

            doc.text('REGISTRO FOTOGRÁFICO DE LA BÓVEDA', margin, 11);

            doc.setFont('helvetica', 'normal');

            doc.setFontSize(9);

            doc.text(`Ubicación: ${codigoActual}   |   Titular: ${titular}`, margin, 18);

 

            const bovedaTop = 32;

            const bovedaBoxH = pageH - bovedaTop - 18;

            doc.setDrawColor(203, 213, 225);

            doc.setFillColor(248, 250, 252);

            doc.roundedRect(margin, bovedaTop, contentW, bovedaBoxH, 3, 3, 'FD');

 

            if (bovedaImageSource) {

                const bovedaNorm = await normalizeImageForPdf(bovedaImageSource);

                const ratio2 = Math.min((contentW - 8) / bovedaNorm.width, (bovedaBoxH - 8) / bovedaNorm.height);

                const drawW2 = bovedaNorm.width * ratio2;

                const drawH2 = bovedaNorm.height * ratio2;

                const offsetX2 = margin + (contentW - drawW2) / 2;

                const offsetY2 = bovedaTop + (bovedaBoxH - drawH2) / 2;

                doc.addImage(bovedaNorm.pngDataUrl, 'PNG', offsetX2, offsetY2, drawW2, drawH2);

            } else {

                doc.setTextColor(100, 116, 139);

                doc.setFont('helvetica', 'bold');

                doc.setFontSize(11);

                doc.text('No se adjuntó fotografía de la bóveda.', pageW / 2, bovedaTop + bovedaBoxH / 2 - 4, { align: 'center' });

                doc.setFont('helvetica', 'normal');

                doc.setFontSize(9.5);

                doc.text('Usa el botón "Subir Foto Bóveda" en la ficha antes de generar el PDF.', pageW / 2, bovedaTop + bovedaBoxH / 2 + 4, { align: 'center' });

            }

 

            doc.setFontSize(8);

            doc.setTextColor(100, 116, 139);

            doc.text(`Página 2 de 2 — Vista General de la Bóveda (${codigoActual})`, margin, pageH - 8);

 

            doc.save(chosenPdfName + '.pdf');

            showToast(`PDF individual descargado (${lapidaLabel} + Bóveda).`, 'success');

        } catch (pdfErr) {

            console.error('Error al generar PDF:', pdfErr);

            showToast('Hubo un problema al generar el archivo PDF.', 'error');

        }

    });

 

    ['dragleave', 'drop'].forEach(evtName => {

        dropZone.addEventListener(evtName, (e) => {

            e.preventDefault();

            e.stopPropagation();

            dropZone.classList.remove('border-brand-500', 'bg-brand-50/40');

        });

    });

 

    dropZone.addEventListener('drop', (e) => {

        if (!e.dataTransfer?.files || e.dataTransfer.files.length === 0) {

            showToast('Por favor suelta archivos de imagen válidos.', 'error');

            return;

        }

        addFilesToBatch(e.dataTransfer.files, false);

    });

 

    // --- GESTIÓN DE CÁMARA EN VIVO ---

    function stopCameraStream() {

        if (mediaStream) {

            mediaStream.getTracks().forEach(track => track.stop());

            mediaStream = null;

        }

        cameraFeed.srcObject = null;

        cameraContainer.classList.add('hidden');

    }

 

    btnStartCamera.addEventListener('click', async () => {

        try {

            stopCameraStream();

            mediaStream = await navigator.mediaDevices.getUserMedia({

                video: { facingMode: 'environment' },

                audio: false

            });

            cameraFeed.srcObject = mediaStream;

            emptyState.classList.add('hidden');

            previewContainer.classList.add('hidden');

            imageAdjustmentsBar.classList.add('hidden');

            cameraContainer.classList.remove('hidden');

        } catch (err) {

            console.error('Error al acceder a la cámara:', err);

            showToast('No se pudo acceder a la cámara. Verifica los permisos.', 'error');

        }

    });

 

    btnStopCamera.addEventListener('click', () => {

        stopCameraStream();

        if (currentImageSource) {

            previewContainer.classList.remove('hidden');

            imageAdjustmentsBar.classList.remove('hidden');

        } else {

            emptyState.classList.remove('hidden');

        }

    });

 

    btnCapturePhoto.addEventListener('click', () => {

        if (!cameraFeed.videoWidth) return;

        helperCanvas.width = cameraFeed.videoWidth;

        helperCanvas.height = cameraFeed.videoHeight;

        const ctx = helperCanvas.getContext('2d');

        ctx.drawImage(cameraFeed, 0, 0, helperCanvas.width, helperCanvas.height);

        const capturedDataUrl = helperCanvas.toDataURL('image/png');

        loadImageIntoPreview(capturedDataUrl, false);

        showToast('Foto capturada y escaneando...', 'success');

    });

 

    // --- GENERADOR DE IMAGEN DE EJEMPLO EN TIPOGRAFÍA CURSIVA ---

    btnLoadSample.addEventListener('click', async () => {

        stopSpeech();

        languageSelect.value = 'spa';

 

        try {

            await document.fonts.ready;

        } catch (e) {}

 

        const width = 920;

        const height = 620;

        helperCanvas.width = width;

        helperCanvas.height = height;

        const ctx = helperCanvas.getContext('2d');

 

        const gradient = ctx.createLinearGradient(0, 0, width, height);

        gradient.addColorStop(0, '#fdfaf3');

        gradient.addColorStop(1, '#f4ede0');

        ctx.fillStyle = gradient;

        ctx.fillRect(0, 0, width, height);

 

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';

        ctx.lineWidth = 1;

        for (let lineY = 165; lineY <= 530; lineY += 58) {

            ctx.beginPath();

            ctx.moveTo(65, lineY);

            ctx.lineTo(width - 65, lineY);

            ctx.stroke();

        }

 

        ctx.strokeStyle = '#cbd5e1';

        ctx.lineWidth = 2;

        ctx.strokeRect(28, 28, width - 56, height - 56);

 

        ctx.fillStyle = '#1e293b';

        ctx.font = "600 44px 'Dancing Script', cursive";

        ctx.fillText('Crónicas del Tiempo y la Memoria', 68, 98);

 

        ctx.strokeStyle = '#3b82f6';

        ctx.lineWidth = 2;

        ctx.beginPath();

        ctx.moveTo(68, 114);

        ctx.lineTo(540, 114);

        ctx.stroke();

 

        ctx.fillStyle = '#0f172a';

        ctx.font = "600 34px 'Dancing Script', cursive";

        const cursiveLines = [

            'En las antiguas bibliotecas de los Andes, cada manuscrito',

            'guardaba secretos escritos con tinta ferrogálica y pluma.',

            'La caligrafía inclinada requería paciencia, pulso firme',

            'y un profundo amor por las palabras que perduran.',

            'Hoy, la inteligencia artificial permite descifrar cada trazo',

            'con absoluta claridad y devolverle su voz a la historia.'

        ];

 

        let y = 162;

        cursiveLines.forEach(line => {

            ctx.fillText(line, 68, y);

            y += 58;

        });

 

        const sampleDataUrl = helperCanvas.toDataURL('image/png');

        loadImageIntoPreview(sampleDataUrl, false);

        showToast('Ejemplo en tipografía cursiva generado y escaneando...', 'info');

    });

 

    // --- GENERADOR DE IMAGEN DE EJEMPLO CON ETIQUETAS TÉCNICAS (#FILA/0 #P0 G0) ---

    btnLoadTechSample.addEventListener('click', () => {

        stopSpeech();

        languageSelect.value = 'spa';

 

        const width = 860;

        const height = 480;

        helperCanvas.width = width;

        helperCanvas.height = height;

        const ctx = helperCanvas.getContext('2d');

 

        ctx.fillStyle = '#f8fafc';

        ctx.fillRect(0, 0, width, height);

 

        ctx.strokeStyle = '#1e293b';

        ctx.lineWidth = 4;

        ctx.strokeRect(24, 24, width - 48, height - 48);

 

        ctx.fillStyle = '#0f172a';

        ctx.font = "700 32px 'Inter', monospace";

        ctx.fillText('#FILA/0 #P0 G0', 54, 82);

 

        ctx.strokeStyle = '#cbd5e1';

        ctx.lineWidth = 2;

        ctx.beginPath();

        ctx.moveTo(54, 102);

        ctx.lineTo(width - 54, 102);

        ctx.stroke();

 

        ctx.fillStyle = '#0f172a';

        ctx.font = "700 38px 'Inter', sans-serif";

        ctx.fillText('MARÍA ELENA MENDOZA DE ROJAS', 54, 165);

 

        ctx.fillStyle = '#334155';

        ctx.font = "600 26px 'Inter', sans-serif";

        ctx.fillText('Nac. 14/05/1942  —  Fall. 22/09/2021', 54, 222);

        ctx.fillText('Edad: 79 años', 54, 268);

 

        ctx.fillStyle = '#475569';

        ctx.font = "italic 600 28px 'Dancing Script', cursive";

        ctx.fillText('Recuerdo de sus hijos y nietos que nunca te olvidan.', 54, 338);

        ctx.fillText('Descansa en paz.', 54, 382);

 

        const techDataUrl = helperCanvas.toDataURL('image/png');

        loadImageIntoPreview(techDataUrl, false);

        showToast('Ficha de ejemplo #FILA/0 #P0 G0 generada y escaneando...', 'info');

    });

 

    // --- PIPELINE RÁPIDO DE OPTIMIZACIÓN DE IMAGEN EN CANVAS ---

    function prepareFastImageDataUrl(imageSrc, options = {}) {

        const {

            brightness = 100,

            contrast = 100,

            rotation = 0,

            maxDimension = 1280,

            applyAdaptivePreprocess = false

        } = options;

 

        return new Promise((resolve, reject) => {

            const img = new Image();

            img.crossOrigin = 'anonymous';

            img.onload = () => {

                const isRotated = (rotation % 180 !== 0);

                const rawW = isRotated ? img.naturalHeight : img.naturalWidth;

                const rawH = isRotated ? img.naturalWidth : img.naturalHeight;

 

                const longestSide = Math.max(rawW, rawH);

                const scaleFactor = longestSide > maxDimension ? (maxDimension / longestSide) : 1;

 

                const canvas = document.createElement('canvas');

                canvas.width = Math.max(1, Math.round(rawW * scaleFactor));

                canvas.height = Math.max(1, Math.round(rawH * scaleFactor));

                const ctx = canvas.getContext('2d');

 

                ctx.save();

                ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;

                ctx.translate(canvas.width / 2, canvas.height / 2);

                ctx.rotate((rotation * Math.PI) / 180);

                ctx.drawImage(

                    img,

                    (-img.naturalWidth * scaleFactor) / 2,

                    (-img.naturalHeight * scaleFactor) / 2,

                    img.naturalWidth * scaleFactor,

                    img.naturalHeight * scaleFactor

                );

                ctx.restore();

 

                if (applyAdaptivePreprocess) {

                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

                    const data = imageData.data;

                    const w = canvas.width;

                    const h = canvas.height;

                    const gray = new Uint8ClampedArray(w * h);

                    let sum = 0;

 

                    for (let i = 0, p = 0; i < data.length; i += 4, p++) {

                        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

                        gray[p] = lum;

                        sum += lum;

                    }

                    const threshold = (sum / (w * h)) * 0.86;

                    for (let i = 0, p = 0; i < data.length; i += 4, p++) {

                        const v = gray[p];

                        const enhanced = v < threshold - 22 ? 0 : v > threshold + 18 ? 255 : Math.round(((v - (threshold - 22)) / 40) * 255);

                        data[i] = enhanced;

                        data[i + 1] = enhanced;

                        data[i + 2] = enhanced;

                    }

                    ctx.putImageData(imageData, 0, 0);

                    resolve({ dataUrl: canvas.toDataURL('image/png'), mimeType: 'image/png' });

                } else {

                    resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.80), mimeType: 'image/jpeg' });

                }

            };

            img.onerror = reject;

            img.src = imageSrc;

        });

    }

 


    // --- MOTOR OCR EN NUBE: CLOUDFLARE WORKERS AI ---
    async function extractAndFillWithCloudflareSingleCall(fastImgObj, langCode) {
        const langMap = { spa: 'español', eng: 'inglés', fra: 'francés', por: 'portugués' };
        const targetLanguage = langMap[langCode] || 'español';
        const prompt = `Analiza esta fotografía de una lápida o placa funeraria. El idioma principal es ${targetLanguage}.
Prioridades:
1. Transcribe los nombres completos de cada persona fallecida, conservando exactamente la ortografía visible.
2. Identifica N.N. únicamente cuando aparezca explícitamente NN, N.N., N N o "no identificado". Nunca conviertas nombres reales en N.N.
3. En placas con columnas "Noticia Criminal", "Protocolo Necropsia" y "Fecha Necropsia", lee el número que aparece DEBAJO de "Protocolo Necropsia". Inclúyelo literalmente en textoTranscrito e inscripcionCompleta. No lo confundas con el número de Noticia Criminal ni con el número de placa.
4. Lee fechas y dedicatorias solo si son legibles. No inventes ni completes texto dudoso.
5. Si hay varias personas, devuelve una entrada por persona. No combines nombres.
6. No confundas códigos de ubicación (#PA, #GAL, #FIL) con nombres ni con el número de protocolo.
Devuelve ÚNICAMENTE JSON válido, sin Markdown, con esta estructura:
{"textoTranscrito":"","codigoOriginal":"","serialManual":"","estado":"Legible","personas":[{"nombre":"","esNN":false,"identificadorComplementario":"","nacimiento":"","fallecimiento":"","edad":"","dedicatoria":""}],"inscripcionCompleta":""}
Usa cadenas vacías cuando un dato no aparezca. Usa estado "Parcialmente legible" cuando haya datos importantes dudosos.`;

        const response = await fetch('/api/vault-photo?mode=ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ imageDataUrl: fastImgObj.dataUrl })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || `Cloudflare AI respondió HTTP ${response.status}`);

        const raw = String(payload.text || '').trim();
        const match = raw.match(/\{[\s\S]*\}/);
        if (!match) throw new Error('Cloudflare no devolvió una ficha estructurada. Reintenta con una foto más nítida.');

        let parsed;
        try { parsed = JSON.parse(match[0]); }
        catch { throw new Error('La respuesta de Cloudflare no llegó en formato JSON válido.'); }

        const text = String(parsed.textoTranscrito || parsed.inscripcionCompleta || raw).trim();
        const ficha = buildFichaFromGeminiObject(parsed, text);
        ficha.extractedText = text;
        return { text, ficha, usage: payload.usage || null };
    }

    // --- MOTOR 1 ULTRARRÁPIDO: LECTURA + ESTRUCTURACIÓN CON TIMEOUT DE 18S ---

    async function extractAndFillWithGeminiSingleCall(fastImgObj, langCode, apiKey) {

        const langMap = {

            spa: 'español',

            eng: 'inglés',

            fra: 'francés',

            por: 'portugués'

        };

        const targetLanguage = langMap[langCode] || 'español';

        const base64Data = fastImgObj.dataUrl.split(',')[1];

 

        // Gemini 3.8 Flash es el modelo estable para la API Developer actual.
        const candidateModels = ['gemini-3.8-flash'];

        const prompt = `Actúa como transcriptor documental especializado en inscripciones funerarias. Lee la fotografía completa en ${targetLanguage}, respetando el orden y los saltos de línea. Transcribe literalmente lo visible: nombres completos, nombres parcialmente legibles, fechas, edades, dedicatorias, seriales y códigos impresos o superpuestos.

REGLAS DE EXACTITUD:
- No inventes, completes ni corrijas apellidos, fechas, números o palabras que no sean legibles. Si un fragmento no puede leerse, conserva el fragmento reconocible y marca la duda en la transcripción con [ilegible].
- No confundas una inicial, una letra dentro de un nombre ni parte de una dedicatoria con una marca de bóveda libre.
- Solo usa estado="Libre" cuando exista una L independiente que identifique claramente la bóveda como libre, después de separar los códigos de ubicación y demás texto.
- Extrae códigos como #FILA/0 #P0 G0 o ##FIL=2 #GAL=1 #PA=29 en codigoOriginal, no como nombre ni como observación.
- Registra TODAS las personas visibles, una por objeto en personas. No unas dos personas en un solo nombre.
- Cuando la inscripción indique explícitamente N.N., N N, NN o "no identificado", devuelve nombre="N.N." y esNN=true. Si aparece un identificador complementario junto al N.N., cópialo exactamente en identificadorComplementario; si no existe o no se lee, déjalo vacío. No clasifiques como N.N. a una persona identificada.
- Conserva los nombres incompletos como aparecen; no los conviertas en N.N.
- Usa cadenas vacías para los campos que no aparezcan. No deduzcas fechas de nacimiento o fallecimiento a partir de una edad.
- Usa estado="Parcialmente legible" si hay información importante que no puede leerse con seguridad.

Devuelve únicamente el objeto JSON solicitado, con la transcripción íntegra y los campos estructurados.`;

 

        const payload = {

            contents: [{

                role: "user",

                parts: [

                    { text: prompt },

                    {

                        inlineData: {

                            mimeType: fastImgObj.mimeType,

                            data: base64Data

                        }

                    }

                ]

            }],

            generationConfig: {

                temperature: 0.1,

                responseMimeType: "application/json",

                responseSchema: {

                    type: "OBJECT",

                    properties: {

                        textoTranscrito: { type: "STRING" },

                        codigoOriginal: { type: "STRING" },

                        serialManual: { type: "STRING" },

                        estado: { type: "STRING" },

                        personas: {

                            type: "ARRAY",

                            items: {

                                type: "OBJECT",

                                properties: {

                                    nombre: { type: "STRING" },

                                    esNN: { type: "BOOLEAN" },

                                    identificadorComplementario: { type: "STRING" },

                                    nacimiento: { type: "STRING" },

                                    fallecimiento: { type: "STRING" },

                                    edad: { type: "STRING" },

                                    dedicatoria: { type: "STRING" }

                                },

                                required: ["nombre", "esNN", "identificadorComplementario", "nacimiento", "fallecimiento", "edad", "dedicatoria"]

                            }

                        },

                        inscripcionCompleta: { type: "STRING" }

                    },

                    required: ["textoTranscrito", "codigoOriginal", "serialManual", "estado", "personas", "inscripcionCompleta"]

                }

            }

        };

 

        let response = null;

        let lastApiError = '';

 

        for (const modelName of candidateModels) {

            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

            const controller = new AbortController();

            const timeoutId = setTimeout(() => controller.abort(), 30000);

 

            try {

                const res = await fetch(apiUrl, {

                    method: 'POST',

                    headers: { 'Content-Type': 'application/json' },

                    body: JSON.stringify(payload),

                    signal: controller.signal

                });

 

                if (res.ok) {

                    response = res;

                    break;

                }

 

                const errData = await res.json().catch(() => ({}));

                lastApiError = errData?.error?.message || `HTTP ${res.status}`;

                // Si el modelo devuelve 404 (no disponible), intenta el siguiente modelo automáticamente

                if (res.status !== 404) {

                    throw new Error(lastApiError);

                }

            } catch (fetchErr) {

                if (fetchErr.name === 'AbortError') {

                    throw new Error('Gemini tardó más de 30 segundos. Comprueba tu conexión o vuelve a intentar con una foto más nítida.');

                }

                if (!lastApiError.includes('404') && !fetchErr.message.includes('no longer available')) {

                    throw fetchErr;

                }

            } finally {

                clearTimeout(timeoutId);

            }

        }

 

        if (!response || !response.ok) {

            throw new Error(lastApiError || 'No se pudo conectar con los modelos de Gemini.');

        }

 

        const result = await response.json();

        const jsonStr = result?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

        const parsed = JSON.parse(jsonStr);

        const text = (parsed.textoTranscrito || '').trim();

        const ficha = buildFichaFromGeminiObject(parsed, text);

        ficha.extractedText = text;

        return { text, ficha };

    }

 

    // --- MOTOR 2: OCR CLÁSICO CON TESSERACT.JS CON WORKER EN CACHÉ ---

    async function recognizeWithTesseractFast(processedDataUrl, langCode, updateProgress = true) {

        if (!cachedTesseractWorker || cachedTesseractLang !== langCode) {

            if (cachedTesseractWorker) {

                await cachedTesseractWorker.terminate().catch(() => {});

            }

            cachedTesseractWorker = await Tesseract.createWorker(langCode, 1, {

                logger: (m) => {

                    if (!updateProgress) return;

                    if (m.status === 'recognizing text') {

                        const pct = Math.min(98, Math.round(25 + m.progress * 73));

                        progressBar.style.width = `${pct}%`;

                        progressPercent.textContent = `${pct}%`;

                        statusText.lastChild.textContent = ' Analizando trazos...';

                    }

                }

            });

            await cachedTesseractWorker.setParameters({

                tessedit_pageseg_mode: Tesseract.PSM.AUTO,

                preserve_interword_spaces: '1'

            });

            cachedTesseractLang = langCode;

        }

 

        const { data: { text } } = await cachedTesseractWorker.recognize(processedDataUrl);

        return text.trim();

    }

 

    // OCR de escritura a mano en español. El modelo se descarga una vez y procesa la imagen en el navegador.

    async function getPaddleOcrEngine(langCode = 'spa') {

        const langMap = { spa: 'es', eng: 'en', fra: 'fr', por: 'pt' };

        const modelLanguage = langMap[langCode] || 'es';

        if (!cachedPaddleOcrPromises.has(modelLanguage)) {

            const enginePromise = import('https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm')

                .then(({ PaddleOCR }) => {

                    if (!PaddleOCR) throw new Error('No se encontró el motor PaddleOCR.');

                    return PaddleOCR.create({

                        lang: modelLanguage,

                        ocrVersion: 'PP-OCRv6',

                        ortOptions: {

                            backend: 'wasm',

                            wasmPaths: 'https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/',

                            numThreads: window.crossOriginIsolated
                                ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))
                                : 1,

                            simd: true

                        }

                    });

                })

                .catch((error) => {

                    cachedPaddleOcrPromises.delete(modelLanguage);

                    throw new Error(`No se pudo cargar el OCR local. Revisa tu conexión e inténtalo de nuevo. ${error.message}`);

                });

            cachedPaddleOcrPromises.set(modelLanguage, enginePromise);

        }

        return cachedPaddleOcrPromises.get(modelLanguage);

    }

 

    async function recognizeWithPaddleOcr(imageDataUrl, langCode = 'spa', updateProgress = false) {

        if (updateProgress) statusText.lastChild.textContent = ' Cargando OCR local para cursiva...';

        const ocr = await getPaddleOcrEngine(langCode);

        const image = await new Promise((resolve, reject) => {

            const element = new Image();

            element.onload = () => resolve(element);

            element.onerror = () => reject(new Error('No se pudo preparar la imagen para el OCR local.'));

            element.src = imageDataUrl;

        });

 

        if (updateProgress) statusText.lastChild.textContent = ' Leyendo las líneas visibles de la imagen...';

        const [result] = await ocr.predict(image);

        const items = Array.isArray(result?.items) ? result.items : [];

        const lines = items

            .map(item => {
                const points = Array.isArray(item?.poly) ? item.poly : [];
                const ys = points.map(point => Array.isArray(point) ? Number(point[1]) : Number(point?.y)).filter(Number.isFinite);
                const xs = points.map(point => Array.isArray(point) ? Number(point[0]) : Number(point?.x)).filter(Number.isFinite);
                return {
                    text: String(item?.text || '').trim(),
                    top: ys.length ? Math.min(...ys) : Number.POSITIVE_INFINITY,
                    left: xs.length ? Math.min(...xs) : Number.POSITIVE_INFINITY
                };
            })
            .filter(item => item.text)
            // Orden de lectura: arriba-abajo y, a igual altura, izquierda-derecha.
            .sort((a, b) => (a.top - b.top) || (a.left - b.left));

 

        return lines.map(item => item.text).join('\n').trim();

    }

 

    // Procesa un elemento individual del lote (usado tanto por individual como por lote paralelo)

    async function processSingleLapidaItem(item, selectedLang) {

        const apiKey = activeEngine === 'gemini' ? getGeminiApiKey() : '';

        if (activeEngine === 'cloudflare') {
            const fastImg = await prepareFastImageDataUrl(item.dataUrl, {
                brightness: item.brightness ?? 100,
                contrast: item.contrast ?? 100,
                rotation: item.rotation ?? 0,
                maxDimension: 1280,
                applyAdaptivePreprocess: false
            });
            return await extractAndFillWithCloudflareSingleCall(fastImg, selectedLang);
        } else if (activeEngine === 'gemini' && apiKey) {

            const fastImg = await prepareFastImageDataUrl(item.dataUrl, {

                brightness: item.brightness ?? 100,

                contrast: item.contrast ?? 100,

                rotation: item.rotation ?? 0,

                maxDimension: 1536,

                applyAdaptivePreprocess: false

            });

            return await extractAndFillWithGeminiSingleCall(fastImg, selectedLang, apiKey);

        } else if (activeEngine === 'paddleocr') {

            const handwritingImage = await prepareFastImageDataUrl(item.dataUrl, {

                brightness: item.brightness ?? 100,

                contrast: item.contrast ?? 100,

                rotation: item.rotation ?? 0,

                maxDimension: 1800,

                applyAdaptivePreprocess: false

            });

            const text = await recognizeWithPaddleOcr(handwritingImage.dataUrl, selectedLang);

            return { text, ficha: buildFichaFromLocalText(text) };

        } else {

            const adaptiveImg = await prepareFastImageDataUrl(item.dataUrl, {

                brightness: item.brightness ?? 100,

                contrast: item.contrast ?? 100,

                rotation: item.rotation ?? 0,

                maxDimension: 1280,

                applyAdaptivePreprocess: true

            });

            const text = await recognizeWithTesseractFast(adaptiveImg.dataUrl, selectedLang, false);

            const ficha = buildFichaFromLocalText(text);

            return { text, ficha };

        }

    }

 

    // --- ORQUESTADOR DE RECONOCIMIENTO ÓPTICO INDIVIDUAL ---

    async function runOCRProcess() {

        if (!currentImageSource || isScanning) return;

 

        const apiKey = activeEngine === 'gemini' ? getGeminiApiKey() : '';

        if (activeEngine === 'gemini' && !apiKey) {

            showToast('Falta tu Clave API de Gemini: pégala en el botón verde superior para leer cursiva.', 'error');

            liveBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Configura tu Clave API Gemini arriba para activar IA';

            apiKeyModal.classList.remove('hidden');

            return;

        }

 

        isScanning = true;

        stopSpeech();

        const selectedLang = languageSelect.value;

 

        btnScanNow.disabled = true;

        scannerLaser.classList.remove('hidden');

        progressWrapper.classList.remove('hidden');

        progressBar.style.width = '20%';

        progressPercent.textContent = '20%';

        statusText.lastChild.textContent = ' Optimizando imagen...';

        liveBadge.textContent = activeEngine === 'gemini'
            ? 'Gemini multimodal analizando la imagen...'
            : activeEngine === 'cloudflare'
                ? 'Cloudflare Workers AI analizando la imagen en la nube...'
                : activeEngine === 'paddleocr'
                    ? 'OCR español local leyendo la imagen...'
                    : 'OCR clásico local procesando la imagen...';

 

        try {

            let finalExtracted = '';

            let finalFicha = null;

 

            if (activeEngine === 'cloudflare') {

                const cloudImgObj = await prepareFastImageDataUrl(currentImageSource, {
                    brightness: imgBrightness,
                    contrast: imgContrast,
                    rotation: imgRotation,
                    maxDimension: 1280,
                    applyAdaptivePreprocess: false
                });

                progressBar.style.width = '45%';
                progressPercent.textContent = '45%';
                statusText.lastChild.textContent = ' Analizando en Cloudflare Workers AI...';

                const res = await extractAndFillWithCloudflareSingleCall(cloudImgObj, selectedLang);
                finalExtracted = res.text;
                finalFicha = res.ficha;

                progressBar.style.width = '100%';
                progressPercent.textContent = '100%';

            } else if (activeEngine === 'gemini') {

                const fastImgObj = await prepareFastImageDataUrl(currentImageSource, {

                    brightness: imgBrightness,

                    contrast: imgContrast,

                    rotation: imgRotation,

                    maxDimension: 1536,

                    applyAdaptivePreprocess: false

                });

                progressBar.style.width = '55%';

                progressPercent.textContent = '55%';

                statusText.lastChild.textContent = ' Transcribiendo y rellenando ficha...';

 

                try {

                    const res = await extractAndFillWithGeminiSingleCall(fastImgObj, selectedLang, apiKey);

                    finalExtracted = res.text;

                    finalFicha = res.ficha;

                    progressBar.style.width = '100%';

                    progressPercent.textContent = '100%';

                } catch (aiErr) {

                    console.error('Error con Gemini API:', aiErr);

                    showToast(`Aviso IA: ${aiErr.message}`, 'error');

                    liveBadge.textContent = `Error API: ${aiErr.message.slice(0, 48)}`;

                    return;

                }

            } else if (activeEngine === 'paddleocr') {

                const handwritingImage = await prepareFastImageDataUrl(currentImageSource, {

                    brightness: imgBrightness,

                    contrast: imgContrast,

                    rotation: imgRotation,

                    maxDimension: 1800,

                    applyAdaptivePreprocess: false

                });

                progressBar.style.width = '40%';

                progressPercent.textContent = '40%';

                finalExtracted = await recognizeWithPaddleOcr(handwritingImage.dataUrl, selectedLang, true);

                finalFicha = buildFichaFromLocalText(finalExtracted);

                progressBar.style.width = '100%';

                progressPercent.textContent = '100%';

            } else {

                const adaptiveImgObj = await prepareFastImageDataUrl(currentImageSource, {

                    brightness: imgBrightness,

                    contrast: imgContrast,

                    rotation: imgRotation,

                    maxDimension: 1400,

                    applyAdaptivePreprocess: true

                });

                progressBar.style.width = '30%';

                progressPercent.textContent = '30%';

                finalExtracted = await recognizeWithTesseractFast(adaptiveImgObj.dataUrl, selectedLang, true);

                finalFicha = buildFichaFromLocalText(finalExtracted);

                progressBar.style.width = '100%';

                progressPercent.textContent = '100%';

            }

 

            if (finalExtracted) {

                extractedText.value = finalExtracted;

                updateWordCount();

                if (finalFicha) {

                    applyFichaObjectToDOM(finalFicha);

                }

                saveActiveLapidaState();

                renderBatchTray();

                if (finalFicha?.estado === 'Libre') {

                    showToast('Placa con "L" detectada: marcada automáticamente como Bóveda Libre.', 'info');

                    liveBadge.textContent = 'Bóveda Libre (L) detectada';

                } else if (activeEngine === 'paddleocr') {

                    showToast('OCR local completado. Revisa nombres y fechas antes de exportar.', 'success');

                    liveBadge.textContent = 'OCR español local completado';

                } else {

                    showToast('¡Texto transcrito y ficha rellenada al instante!', 'success');

                    liveBadge.textContent = 'Transcripción y Ficha completadas';

                }

            } else {

                extractedText.value = '';

                updateWordCount();

                showToast('No se detectó texto legible. Prueba ajustar brillo/contraste.', 'error');

                liveBadge.textContent = 'Sin texto detectado';

            }

 

        } catch (error) {

            console.error('Error en el proceso OCR:', error);

            const errorMessage = error?.message || 'No se pudo procesar la imagen.';

            showToast(errorMessage.length > 120 ? `${errorMessage.slice(0, 117)}...` : errorMessage, 'error');

            liveBadge.textContent = 'Error en el escaneo';

        } finally {

            isScanning = false;

            btnScanNow.disabled = false;

            scannerLaser.classList.add('hidden');

            setTimeout(() => {

                progressWrapper.classList.add('hidden');

            }, 600);

        }

    }

 

    btnScanNow.addEventListener('click', runOCRProcess);

 

    languageSelect.addEventListener('change', () => {

        stopSpeech();

        // Cambiar el idioma no debe iniciar un escaneo ni consumir recursos automáticamente.

    });

 

    // --- LECTURA EN VOZ ALTA (TEXT-TO-SPEECH) ---

    function updateSpeechUI(state) {

        if (state === 'playing') {

            iconPlay.classList.add('hidden');

            iconPause.classList.remove('hidden');

            speakLabel.textContent = 'Pausar';

            btnStopSpeech.classList.remove('hidden');

        } else if (state === 'paused') {

            iconPlay.classList.remove('hidden');

            iconPause.classList.add('hidden');

            speakLabel.textContent = 'Reanudar';

            btnStopSpeech.classList.remove('hidden');

        } else {

            iconPlay.classList.remove('hidden');

            iconPause.classList.add('hidden');

            speakLabel.textContent = 'Escuchar';

            btnStopSpeech.classList.add('hidden');

        }

    }

 

    function stopSpeech() {

        if ('speechSynthesis' in window) {

            window.speechSynthesis.cancel();

        }

        isSpeaking = false;

        isPaused = false;

        updateSpeechUI('stopped');

    }

 

    btnSpeakToggle.addEventListener('click', () => {

        if (!('speechSynthesis' in window)) {

            showToast('Tu navegador no soporta lectura en voz alta.', 'error');

            return;

        }

 

        const textToRead = extractedText.value.trim();

        if (!textToRead) {

            showToast('No hay texto para leer. Escanea o escribe algo primero.', 'info');

            return;

        }

 

        if (isSpeaking && !isPaused) {

            window.speechSynthesis.pause();

            isPaused = true;

            updateSpeechUI('paused');

            return;

        }

 

        if (isSpeaking && isPaused) {

            window.speechSynthesis.resume();

            isPaused = false;

            updateSpeechUI('playing');

            return;

        }

 

        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(textToRead);

        const selectedOption = languageSelect.options[languageSelect.selectedIndex];

        utterance.lang = selectedOption.getAttribute('data-tts') || 'es-ES';

        utterance.rate = 1.0;

 

        utterance.onstart = () => {

            isSpeaking = true;

            isPaused = false;

            updateSpeechUI('playing');

        };

 

        utterance.onend = () => {

            isSpeaking = false;

            isPaused = false;

            updateSpeechUI('stopped');

        };

 

        utterance.onerror = () => {

            isSpeaking = false;

            isPaused = false;

            updateSpeechUI('stopped');

        };

 

        window.speechSynthesis.speak(utterance);

    });

 

    btnStopSpeech.addEventListener('click', stopSpeech);

 

    // --- COPIAR Y DESCARGAR TEXTO ---

    btnCopy.addEventListener('click', () => {

        const text = extractedText.value;

        if (!text.trim()) {

            showToast('No hay texto para copiar.', 'info');

            return;

        }

 

        extractedText.select();

        extractedText.setSelectionRange(0, 99999);

        try {

            document.execCommand('copy');

            copyLabel.textContent = '¡Copiado!';

            showToast('Texto copiado al portapapeles.', 'success');

            setTimeout(() => {

                copyLabel.textContent = 'Copiar';

            }, 2000);

        } catch (err) {

            showToast('No se pudo copiar el texto.', 'error');

        }

        window.getSelection().removeAllRanges();

    });

 

    btnDownload.addEventListener('click', () => {

        const text = extractedText.value.trim();

        if (!text) {

            showToast('No hay texto para descargar.', 'info');

            return;

        }

 

        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });

        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');

        a.href = url;

        a.download = `lectura_ocr_${new Date().toISOString().slice(0,10)}.txt`;

        document.body.appendChild(a);

        a.click();

        document.body.removeChild(a);

        URL.revokeObjectURL(url);

        showToast('Archivo .TXT descargado.', 'success');

    });

 

    // --- LIMPIAR DATOS DE LA FICHA, CONSERVANDO LA UBICACIÓN FÍSICA ---
    btnClearFicha?.addEventListener('click', () => {
        const confirmed = window.confirm(
            'Se limpiarán los datos de esta ficha y la fotografía adicional de la bóveda. ' +
            'Se conservarán el cementerio, pabellón, galería y fila. ¿Deseas continuar?'
        );

        if (!confirmed) return;

        fieldCodigoOriginal.value = '#FILA/0 #P0 G0';
        syncCodigoOriginalFromLocation();
        fieldSerialManual.value = '';
        if (fieldNumeroOficial) fieldNumeroOficial.value = '';
        fieldEstado.value = 'Legible';

        peopleRecords = [{
            nombre: '',
            es_nn: false,
            identificador_complementario: null,
            nacimiento: '',
            fallecimiento: '',
            edad: '',
            dedicatoria: ''
        }];

        loadPersonIntoInputs(0);
        fieldInscripcionCompleta.value = '';
        updateFichaStatusBadge(false);
        updateRecordSaveStatus('dirty');

        bovedaImageSource = null;
        bovedaFileInput.value = '';
        bovedaImagePreview.src = '';
        bovedaPreviewBox.classList.add('hidden');
        btnClearBoveda.classList.add('hidden');
        bovedaUploadLabel.textContent = 'Subir Foto Bóveda';

        // Actualizar también la ficha activa del lote, si existe.
        saveActiveLapidaState();

        showToast(
            'Datos de la ficha limpiados. La ubicación física se conservó.',
            'success'
        );
    });

    // --- LIMPIAR TODO ---

    btnClearAll.addEventListener('click', () => {

        stopSpeech();

        stopCameraStream();

        lapidasBatch = [];

        activeLapidaIndex = -1;

        renderBatchTray();

        currentImageSource = null;

        fileInput.value = '';

        imagePreview.src = '';

        extractedText.value = '';

        updateWordCount();

 

        imgBrightness = 100;

        imgContrast = 100;

        imgRotation = 0;

        brightnessSlider.value = 100;

        contrastSlider.value = 100;

        updatePreviewTransformAndFilters();

 

        previewContainer.classList.add('hidden');

        imageAdjustmentsBar.classList.add('hidden');

        emptyState.classList.remove('hidden');

        btnScanNow.disabled = true;

 

        fieldCodigoOriginal.value = '#FILA/0 #P0 G0';
        syncCodigoOriginalFromLocation();

        fieldSerialManual.value = '';

        fieldEstado.value = 'Legible';

        peopleRecords = [{

    nombre: '',

    es_nn: false,

    identificador_complementario: null,

    nacimiento: '',

    fallecimiento: '',

    edad: '',

    dedicatoria: ''

}];

        loadPersonIntoInputs(0);

        fieldInscripcionCompleta.value = '';

        updateFichaStatusBadge(false);

 

        bovedaImageSource = null;

        bovedaFileInput.value = '';

        bovedaImagePreview.src = '';

        bovedaPreviewBox.classList.add('hidden');

        btnClearBoveda.classList.add('hidden');

        bovedaUploadLabel.textContent = 'Subir Foto Bóveda';

 

        updateRecordSaveStatus('unsaved');

        setEngine(activeEngine);

         showToast('Área de trabajo y ficha limpias.', 'info');

    });

});
