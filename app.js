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

 

        if (![pabellon, galeria, fila].every(

            value => /^[1-9]\d*$/.test(value)

        )) {

            showToast(

                'La ubicación debe contener números enteros positivos.',

                'error'

            );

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

                galeria: Number(galeria),

                fila: Number(fila),

 

                codigo_original: fieldCodigoOriginal.value.trim(),

                codigo_inventario: fieldSerialManual.value.trim(),

 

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

 

            console.log('[LAPIS] Registro confirmado:', result);

 

            showToast(

                `Registro guardado. Serial: ${result.sepultura.serial}`,

                'success'

            );

 

            console.log('[LAPIS] Bóveda:', result.sepultura);

            console.log('[LAPIS] Fallecidos:', result.fallecidos);

            console.log('[LAPIS] Fotografía:', result.fotografia);

 

        } catch (error) {

 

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

    const fieldSerialManual = document.getElementById('fieldSerialManual');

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

 

    const helperCanvas = document.getElementById('helperCanvas');

 

    // Estado de la aplicación

    let currentImageSource = null;

    let bovedaImageSource = null;

    let mediaStream = null;

    let isScanning = false;

    let isSpeaking = false;

    let isPaused = false;

    const btnEngineVL = document.getElementById('btnEngineVL');
    const btnEngineCloud = document.getElementById('btnEngineCloud');
    let activeEngine = 'cloudflare';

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
        setEngine('cloudflare');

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

            isCompleted: !['Pendiente','Revisar OCR'].includes(fichaStatusBadge.textContent)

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

        fieldCodigoOriginal.value = f.codigoOriginal || '#FILA/0 #P0 G0';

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

            fieldSerialManual.value = '';

            fieldEstado.value = 'Legible';

            peopleRecords = [{ nombre: '', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            loadPersonIntoInputs(0);

            fieldInscripcionCompleta.value = '';

            updateFichaStatusBadge(false);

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
        const ocrErrors = [];

        const selectedLang = languageSelect.value;

 

        progressBar.style.width = '8%';

        progressPercent.textContent = '8%';

        statusText.lastChild.textContent = ` Escaneando ${total} lápidas...`;

 

        try {

            // Concurrencia de 2 para evitar bloqueos por límite de peticiones (429) en cuentas gratuitas

            const concurrency = 1;

            let cursor = 0;

 

            async function workerLoop() {

                while (cursor < total) {

                    const idx = cursor++;

                    const item = lapidasBatch[idx];

                    try {

                        const result = await processSingleLapidaItem(item, selectedLang);
                        item.ocrError = '';

                        const previous = item.ficha || {};
                        item.ficha = {...result.ficha, extractedText:result.text, codigoOriginal:result.ficha.codigoOriginal === '#FILA/0 #P0 G0' ? (previous.codigoOriginal || result.ficha.codigoOriginal) : result.ficha.codigoOriginal, serialManual:previous.serialManual || result.ficha.serialManual};
                        if (activeEngine === 'gemini' || activeEngine === 'paddleocr' || activeEngine === 'paddlevl' || activeEngine === 'cloudflare') focusedOcrCache.set(item,{text:result.text,ficha:JSON.parse(JSON.stringify(result.ficha))});

                    } catch (itemErr) {

                        console.warn(`No se pudo completar el OCR de la lápida #${idx + 1}:`, itemErr);

                        if (activeEngine === 'gemini' || activeEngine === 'paddleocr' || activeEngine === 'paddlevl' || activeEngine === 'cloudflare') {

                            failedHandwritingCount++;
                            ocrErrors.push({idx:idx+1,message:describeOcrFailure(itemErr)});
                            item.ocrError = describeOcrFailure(itemErr);

                            const previousFicha = item.ficha || createEmptyFichaState();

                            item.ficha = { ...previousFicha, estado:'Pendiente de revisión', isCompleted: false };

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

                showToast(`${failedHandwritingCount} fallidas. Lápida ${ocrErrors[0]?.idx}: ${ocrErrors[0]?.message || 'Error desconocido'}`, 'error');

                liveBadge.textContent = `${total - failedHandwritingCount}/${total} · ${ocrErrors.map(e=>`#${e.idx}: ${e.message}`).join(' | ')}`;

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

        if (isScanning) return;
        activeEngine = engine;

        const selectedClass = 'engine-tab py-2 px-3 rounded-xl text-xs font-semibold bg-white text-brand-700 shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer';

        const idleClass = 'engine-tab py-2 px-3 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 transition-all flex items-center justify-center gap-1.5 cursor-pointer';

 

        [

            [btnEngineAI, 'gemini'],

            [btnEngineClassic, 'tesseract'],

            [btnEngineHandwriting, 'paddleocr'], [btnEngineVL, 'paddlevl'], [btnEngineCloud, 'cloudflare']

        ].forEach(([button, engineName]) => {

            if (!button) return;
            button.className = engine === engineName ? selectedClass : idleClass;
            button.setAttribute('aria-pressed', String(engine === engineName));

        });

 

        const readyMessages = {
            cloudflare: 'OCR NUBE V9 · Workers AI (Moondream)',
            paddlevl: 'OCR V8 · PaddleOCR-VL local experimental (WebGPU)',

            gemini: 'OCR V6 · Gemini multimodal listo. La imagen se envía a Gemini para su lectura.',

            tesseract: 'OCR clásico local listo.',

            paddleocr: 'OCR LOCAL V7 · PaddleOCR listo. La lectura se procesa en este navegador.'

        };

        const helpMessages = {
            cloudflare: 'Procesamiento centralizado en Cloudflare. Sin clave personal ni GPU local. Requiere autorización institucional y cuota gratuita disponible.',
            paddlevl: 'Sin API. Primera descarga de aproximadamente 2 GB; requiere WebGPU y shader-f16. Las fotos se procesan localmente.',

            gemini: 'Gemini necesita una clave API y recibe la imagen para analizarla.',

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

    btnEngineClassic.addEventListener('click', () => setEngine('tesseract'));

    btnEngineHandwriting.addEventListener('click', () => setEngine('paddleocr'));
    btnEngineVL?.addEventListener('click', () => setEngine('paddlevl'));
    btnEngineCloud?.addEventListener('click', () => setEngine('cloudflare'));

    // Si ya hay una clave Gemini configurada, usar reconocimiento multimodal
    // como motor predeterminado; conservar PaddleOCR como alternativa local.
    setEngine('cloudflare');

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

 

    const esNN = p.es_nn === true || readExplicitNN(p.nombre || '').length > 0;

 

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

        (p.identificador_complementario || readExplicitNN(p.nombre || '')[0]?.identificadorComplementario) ? 'si' : 'no';

 

    fieldIdentificadorComplementario.value =

        p.identificador_complementario || readExplicitNN(p.nombre || '')[0]?.identificadorComplementario || '';

 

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

        } else if (currentEstado === 'Pendiente de revisión') {
            fichaStatusBadge.textContent = 'Revisar OCR';
            fichaStatusBadge.className = 'inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200/80';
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
        const explicitNN = readExplicitNN(inscriptionText);
        if (explicitNN.length) return buildFichaFromGeminiObject({personas:explicitNN,estado:'Pendiente de revisión',codigoOriginal:watermarkCode||''},text);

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

 

    // Reuse structured OCR instead of running the legacy free-text parser on its output.
    const focusedOcrCache = new WeakMap();
    function normalizeProtocol(value) {
        const m = String(value ?? '').trim().match(/^(?:protocolo(?:\s+(?:de\s+)?necropsia)?\s*[:#-]?\s*)?(\d+(?:[-/]\d+)?)$/i);
        return m ? m[1] : '';
    }
    function readExplicitNN(text) {
        const rows = String(text || '').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        const found=[];
        const nnPattern=/^(?:N\s*[.·]?\s*N\s*[.·]?|(?:persona\s+)?no\s+identificad[oa])(?:\s*[-:]?\s*(?:hombre|mujer|masculino|femenino))?(?:\s*[-:]\s*|\s+)?(.*)$/i;
        for(let i=0;i<rows.length;i++){
            const m=rows[i].match(nnPattern);
            if(!m || (m[1] && !/^(?:protocolo|\d|[.·])/i.test(m[1]))) continue;
            let id=normalizeProtocol(m[1]);
            if(!id && /^protocolo\b/i.test(rows[i+1]||'')) {
                id=normalizeProtocol(rows[i+1]) || (/^protocolo(?:\s+(?:de\s+)?necropsia)?\s*:?\s*$/i.test(rows[i+1]) ? normalizeProtocol(rows[i+2]) : '');
            }
            found.push({nombre:'N.N.',esNN:true,identificadorComplementario:id});
        }
        const protocols=[];
        for(let i=0;i<rows.length;i++){
            const row=rows[i];
            if(/^protocolo(?:\s+(?:de\s+)?necropsia)?\s*:?\s*$/i.test(row)){
                const id=normalizeProtocol(rows[i+1]); if(id) protocols.push(id);
            } else if(/^protocolo\b/i.test(row)){
                const id=normalizeProtocol(row); if(id) protocols.push(id);
            } else if(/noticia\s+criminal.*protocolo.*fecha/i.test(row)){
                const m=(rows[i+1]||'').match(/^(\d+)\s*[|;\t ]+\s*(\d+)\s*[|;\t ]+\s*\d{1,2}(?:\D|$)/);
                if(m) protocols.push(m[2]);
            }
        }
        const unique=[...new Set(protocols)];
        if(found.length===1 && !found[0].identificadorComplementario && unique.length===1) found[0].identificadorComplementario=unique[0];
        if(!found.length && unique.length===1 && /noticia\s+criminal/i.test(text) && /fecha\s+(?:de\s+)?necropsia/i.test(text)) found.push({nombre:'N.N.',esNN:true,identificadorComplementario:unique[0]});
        return found;
    }
    function parseFocusedOcrText(text) {
        const explicit=readExplicitNN(text);
        if(explicit.length) return explicit;
        const rows = String(text || '').split(/\n/).map(x => x.trim()).filter(Boolean);
        const persons = [];
        for (const row of rows) {
            const nn = row.match(/^N\s*\.?\s*N\s*\.?(?:\s+(?:masculino|femenino))?(?:\s*(?:[-:]\s*)?(?:protocolo(?:\s+necropsia)?\s*:?\s*)?(\d+))?$/i);
            const protocol = row.match(/^protocolo(?:\s+(?:de\s+)?necropsia)?\s*:?\s*(\d+)$/i);
            if (nn) persons.push({nombre:'N.N.',esNN:true,identificadorComplementario:nn[1]||''});
            else if (protocol && persons.length && persons[persons.length-1].esNN && !persons[persons.length-1].identificadorComplementario) persons[persons.length-1].identificadorComplementario=protocol[1];
            else if (protocol) persons.push({nombre:'N.N.',esNN:true,identificadorComplementario:protocol[1]});
            else if (/^[\p{L}\s.'’\-]+$/u.test(row) && !/^(?:cementerio|parque|noticia|fecha|protocolo|masculino|femenino|descansa|en memoria|agosto|enero|febrero|marzo|abril|mayo|junio|julio|septiembre|octubre|noviembre|diciembre)\b/i.test(row)) persons.push({nombre:row,esNN:false});
        }
        return persons;
    }
    function buildFichaFromGeminiObject(parsed, fallbackText) {

        const base = createEmptyFichaState();
        base.extractedText = fallbackText || '';
        base.inscripcionCompleta = fallbackText || '';
        base.estado = 'Pendiente de revisión';

        if (!parsed || typeof parsed !== 'object') return base;

 

        if (parsed.codigoOriginal && parsed.codigoOriginal.trim()) {

            base.codigoOriginal = extractWatermarkCode(parsed.codigoOriginal) || parsed.codigoOriginal.trim();

        }

        base.serialManual = '';

 

        const aiEstado = (parsed.estado || '').trim();

        const firstNombre = Array.isArray(parsed.personas) && parsed.personas[0]

            ? (parsed.personas[0].nombre || '').trim()

            : '';

        if (/^libre$/i.test(aiEstado) || /^l$/i.test(firstNombre) ) {

            base.estado = 'Libre';

            base.peopleRecords = [{ nombre: 'LIBRE (B\u00f3veda disponible)', nacimiento: '', fallecimiento: '', edad: '', dedicatoria: '' }];

            const freeText = parsed.inscripcionCompleta || fallbackText || 'L - B\u00f3veda Libre';

            base.inscripcionCompleta = removePhotoWatermarkArtifacts(freeText) || 'L';

            base.isCompleted = true;

            return base;

        }

 

        if (Array.isArray(parsed.personas) && parsed.personas.length > 0) {

            base.peopleRecords = parsed.personas.map(person => {
                const rawName = String(person.nombre || '').replace(/\s+/g,' ').trim();
                const explicit = readExplicitNN(rawName);
                const esNN = explicit.length > 0 || (person.esNN === true && (!rawName || /^(?:protocolo|masculino|femenino|hombre|mujer|no identificado|sin identificar|\d)/i.test(rawName)));
                const structuredId = normalizeProtocol(person.identificadorComplementario);
                const evidence = readExplicitNN(fallbackText);
                const evidenceId = parsed.personas.length===1 && evidence.length===1 ? evidence[0].identificadorComplementario : '';
                return {
                    nombre: esNN ? 'N.N.' : rawName,
                    es_nn: esNN,
                    identificador_complementario: esNN ? (structuredId || explicit[0]?.identificadorComplementario || evidenceId || null) : null,
                    nacimiento: '',
                    fallecimiento: '',
                    edad: '',
                    dedicatoria: ''
                };
            });

        }

        const evidenceNN = readExplicitNN(fallbackText);
        if (base.peopleRecords.length === 1 && evidenceNN.length === 1 && evidenceNN[0].identificadorComplementario && base.peopleRecords[0].es_nn) {
            const person = base.peopleRecords[0];
            if (person.identificador_complementario && person.identificador_complementario !== evidenceNN[0].identificadorComplementario) { person.identificador_complementario = null; parsed = {...parsed,estado:'Pendiente de revisión'}; }
            else person.identificador_complementario = evidenceNN[0].identificadorComplementario;
        }
        if (evidenceNN.length === 1 && base.peopleRecords.length === 1 && !base.peopleRecords[0].es_nn && /^(?:protocolo|no identificad|masculino|femenino|noticia criminal|\d)/i.test(base.peopleRecords[0].nombre)) {
            return buildFichaFromGeminiObject({...parsed,personas:evidenceNN,estado:'Pendiente de revisión'},fallbackText);
        }
        if (!base.peopleRecords.some(p => p.nombre)) {
            const recovered = parseFocusedOcrText(fallbackText);
            if (recovered.length) return buildFichaFromGeminiObject({...parsed,personas:recovered,estado:'Pendiente de revisión'},fallbackText);
        }
        if (parsed.inscripcionCompleta) {

            base.inscripcionCompleta = removePhotoWatermarkArtifacts(parsed.inscripcionCompleta) || parsed.inscripcionCompleta.trim();

        }

        base.estado = parsed.estado === 'Pendiente de revisión' || aiEstado === 'Pendiente de revisión' || /ilegible/i.test(aiEstado) || !base.peopleRecords.some(p => p.nombre) || base.peopleRecords.some(p => /\[ilegible\]/i.test(p.nombre)) ? 'Pendiente de revisión' : 'Legible';
        base.isCompleted = base.estado !== 'Pendiente de revisión';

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

        const item = lapidasBatch[activeLapidaIndex];
        const cached = item && focusedOcrCache.get(item);
        let ficha;
        if (cached && cached.text === txt) {
            ficha = JSON.parse(JSON.stringify(cached.ficha));
        } else if (activeEngine === 'paddlevl') {
            ficha=buildVlFicha(txt);
        } else if (cached || activeEngine === 'gemini' || activeEngine === 'cloudflare') {
            const persons = parseFocusedOcrText(txt);
            if (!persons.length) { showToast('No se identificaron nombres o protocolos claros. Revisa el texto.', 'error'); return; }
            ficha = buildFichaFromGeminiObject({personas:persons,estado:'Pendiente de revisión'},txt);
        } else {
            ficha = buildFichaFromLocalText(txt);
        }
        // Location and other manually entered information are independent of OCR.
        ficha.codigoOriginal = fieldCodigoOriginal.value.trim() || ficha.codigoOriginal;
        ficha.serialManual = fieldSerialManual.value.trim();
        applyFichaObjectToDOM(ficha);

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

 

            const safeCode = codigoActual.replace(/[^a-zA-Z0-9_-]/g, '_');

            const lapidaNumSuffix = activeLapidaIndex >= 0 ? `_lapida${activeLapidaIndex + 1}` : '';

            doc.save(`ficha_individual_${safeCode || 'registro'}${lapidaNumSuffix}.pdf`);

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

                    resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.94), mimeType: 'image/jpeg' });

                }

            };

            img.onerror = reject;

            img.src = imageSrc;

        });

    }

 

    // --- MOTOR 1 ULTRARRÁPIDO: LECTURA + ESTRUCTURACIÓN CON TIMEOUT DE 18S ---

    function describeOcrFailure(error) {
        return String(error?.message || 'Error desconocido').replace(/AIza[\w-]+/g,'[clave oculta]').slice(0,180);
    }
    async function extractAndFillWithGeminiSingleCall(fastImgObj, langCode, apiKey) {

        const langMap = {

            spa: 'español',

            eng: 'inglés',

            fra: 'francés',

            por: 'portugués'

        };

        const targetLanguage = langMap[langCode] || 'español';

        const base64Data = fastImgObj.dataUrl.split(',')[1];
        // Detail views preserve the complete image and magnify small engraved characters.
        const detailParts = await new Promise(resolve => {
            const image = new Image();
            image.onerror = () => resolve([]);
            image.onload = () => {
                try {
                    const views = [];
                    // Overlapping full-width bands, no assumption about plaque position.
                    for (const [from,to] of [[0,0.60],[0.40,1],[0.20,0.85]]) {
                        const y = Math.floor(image.height * from);
                        const h = Math.max(1, Math.ceil(image.height * (to-from)));
                        const c = document.createElement('canvas');
                        c.width = image.width; c.height = Math.min(h,image.height-y);
                        const ctx = c.getContext('2d');
                        if (from === 0.20) ctx.filter = 'grayscale(1) contrast(1.22)';
                        ctx.drawImage(image,0,y,image.width,c.height,0,0,c.width,c.height);
                        views.push({inlineData:{mimeType:'image/jpeg',data:c.toDataURL('image/jpeg',0.94).split(',')[1]}});
                    }
                    resolve(views);
                } catch { resolve([]); }
            };
            image.src = fastImgObj.dataUrl;
        });

 

        // Gemini 3.8 Flash es el modelo estable para la API Developer actual.
        const candidateModels = ['gemini-3.8-flash'];

        const prompt = `Lee la placa funeraria en ${targetLanguage}. Recibes una fotografía completa y, si están disponibles, tres vistas de detalle superpuestas (la última con contraste reforzado) de la MISMA fotografía. Úsalas conjuntamente; no dupliques personas. Primero examina visualmente cada línea de caligrafía, incluso letras ornamentales, y localiza nombres antes de buscar protocolos. Prioridad exclusiva: nombres de difuntos y protocolos de necropsia. No inventes ni completes caracteres.
- Persona identificada: copia el nombre completo visible, incluyendo líneas consecutivas del mismo nombre. Reconstruye el orden de lectura de nombres y apellidos repartidos en dos o tres líneas. Revisa letra por letra los apellidos y conserva acentos solo si son visibles. Ejemplo ficticio: Ana Lucía / Rojas Pérez corresponde a una persona, no dos. Una letra capital ornamentada no significa N.N. No confundas Cementerio Parque Serafín, rótulos, sexo, fechas ni dedicatorias con nombres.
- N.N. explícito: nombre="N.N.", esNN=true. Identificador complementario únicamente el número de Protocolo Necropsia inequívocamente asociado, conservando ceros iniciales; si no existe, vacío.
- Placa sin nombre con tabla Noticia Criminal / Protocolo Necropsia / Fecha Necropsia: registra N.N. y toma SOLO el número situado debajo de Protocolo Necropsia, en su misma columna. No uses número de noticia criminal, número superior de placa ni fechas. Ejemplos: fila 01686 | 02028 | 10 May 2026 => 02028; fila 01712 | 02057 | 11 Mayo 2026 => 02057. Si hay un nombre visible, no lo clasifiques N.N.; conserva el protocolo asociado en observaciones si existe.
- Si un nombre tiene fragmentos legibles, conserva esos fragmentos y marca únicamente los caracteres dudosos con [ilegible], estado="Pendiente de revisión". No descartes el nombre completo por una letra dudosa. Si protocolo es dudoso, deja el protocolo vacío y estado="Pendiente de revisión". No deduzcas N.N. solo porque el nombre sea ilegible, salvo placa de protocolo sin nombre. Registra todas las personas visibles por separado.
- Conserva los códigos de ubicación con # en codigoOriginal como metadatos independientes, nunca como identificadores de personas. Solo marca Libre si hay una L independiente inequívoca.
- Deja nacimiento, fallecimiento, edad, dedicatoria y serialManual vacíos; no extraigas fechas. textoTranscrito e inscripcionCompleta solo contienen nombres, N.N. y protocolos legibles (o L). No agregues datos ajenos.
Si es una placa exclusivamente de protocolo, devuelve siempre personas con nombre N.N., esNN true e identificadorComplementario igual al protocolo, nunca solo el número en textoTranscrito. Antes de devolver el JSON, verifica visualmente cada apellido contra las vistas originales y de contraste. No uses similitud fonética ni corrijas apellidos por frecuencia. textoTranscrito debe coincidir con personas, una persona por línea, usando N.N. - Protocolo: número cuando corresponda. Devuelve exclusivamente el JSON del esquema.`;

 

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

                    },
                    ...detailParts

                ]

            }],

            generationConfig: {

                temperature: 0,
                thinkingConfig: { thinkingLevel: 'LOW' },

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

            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

            const controller = new AbortController();

            const timeoutId = setTimeout(() => controller.abort(), 90000);

 

            try {

                const res = await fetch(apiUrl, {

                    method: 'POST',

                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },

                    body: JSON.stringify(payload),

                    signal: controller.signal

                });

 

                if (res.ok) {

                    response = res;

                    break;

                }

 

                const errData = await res.json().catch(() => ({}));

                lastApiError = `HTTP ${res.status}: ${errData?.error?.message || 'Gemini rechazó la solicitud'}`;

                // Si el modelo devuelve 404 (no disponible), intenta el siguiente modelo automáticamente

                if (res.status !== 404) {

                    throw new Error(lastApiError);

                }

            } catch (fetchErr) {

                if (fetchErr.name === 'AbortError') {

                    throw new Error('Gemini superó el límite de 90 segundos.');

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

        const jsonStr = (result?.candidates?.[0]?.content?.parts || []).filter(p=>!p.thought && typeof p.text==='string').map(p=>p.text).join('').trim();
        if (!jsonStr) throw new Error('Gemini no devolvió datos legibles. Reintenta el escaneo.');

        let parsed; try { parsed = JSON.parse(jsonStr); } catch { throw new Error('Gemini devolvió JSON inválido o incompleto.'); }

        const text = (parsed.textoTranscrito || '').trim() || (Array.isArray(parsed.personas) ? parsed.personas.map(p => [p.nombre, p.identificadorComplementario].filter(Boolean).join(' ')).join('\n') : '');

        const ficha = buildFichaFromGeminiObject(parsed, text);

        const normalizedText = ficha.estado === 'Libre' ? (text || 'L') : ficha.peopleRecords.filter(p=>p.nombre).map(p=>p.es_nn ? 'N.N.'+(p.identificador_complementario ? ' - Protocolo: '+p.identificador_complementario : '') : p.nombre).join('\n') || text;
        ficha.extractedText = normalizedText;
        return { text:normalizedText, ficha };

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
                        textDetectionBatchSize: 2,
                        textRecognitionBatchSize: 4,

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

 

    // Spatial interpretation independent of Gemini. All coordinates refer to one photo.
    function analyzePaddleBoxes(items) {
        const boxes = items.map(item=>{
            const p=Array.isArray(item.poly)?item.poly:[];
            const xs=p.map(q=>Number(Array.isArray(q)?q[0]:q.x));
            const ys=p.map(q=>Number(Array.isArray(q)?q[1]:q.y));
            const text=String(item.text||'').trim();
            if(!text || !xs.length || !xs.every(Number.isFinite)||!ys.every(Number.isFinite)) return null;
            const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
            return {text,l,r,t,b,x:(l+r)/2,y:(t+b)/2,h:Math.max(1,b-t),w:Math.max(1,r-l),score:Number(item.score??item.confidence??NaN)};
        }).filter(Boolean).sort((a,b)=>a.t-b.t||a.l-b.l);
        const raw=items.map(x=>String(x.text||'').trim()).filter(Boolean).join('\n');
        const norm=x=>x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
        const header=boxes.filter(b=>/\bprotocolo\b/.test(norm(b.text)));
        const noise=/\b(cementerio|parque|serafin|bogota|ciudad bolivar|noticia|criminal|protocolo|necropsia|fecha|masculino|femenino|hombre|mujer|recuerdo|memoria|descansa|paz|amor|siempre|familia|qepd|enero|febrero|marzo|abril|mayo|may|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/;
        const nn=boxes.filter(b=>/^n\s*[.·]?\s*n\s*[.·]?(?:\s+(?:masculino|femenino))?$/i.test(b.text));
        const nameBoxes=boxes.filter(b=>!nn.includes(b)&&!noise.test(norm(b.text))&&/^[\p{L}][\p{L}\s.'’\-]+$/u.test(b.text)&&b.text.replace(/\W/g,'').length>=3);
        const groups=[];
        for(const b of nameBoxes){
            const g=groups[groups.length-1],p=g?.[g.length-1];
            if(p && b.t>=p.t && b.t-p.b<=Math.max(p.h,b.h)*1.6 && Math.abs(b.x-p.x)<=Math.max(p.w,b.w)*0.45)g.push(b);
            else groups.push([b]);
        }
        const names=groups.map(g=>({name:g.map(b=>b.text).join(' ').replace(/\s+/g,' ').trim(),size:Math.max(...g.map(b=>b.h)),low:g.some(b=>Number.isFinite(b.score)&&b.score<0.8)})).filter(g=>g.name.split(/\s+/).length>=2);
        const persons=[];
        let review=false;
        const protocols=[];
        for(const h of header){
            const inline=h.text.match(/protocolo(?:\s+(?:de\s+)?necropsia)?\s*[:#-]?\s*(\d+(?:[-/]\d+)?)$/i);
            if(inline){protocols.push(inline[1]);continue;}
            const candidates=boxes.filter(b=>/^\d{3,}(?:[-/]\d+)?$/.test(b.text)&&b.t>=h.b-h.h*.15&&Math.abs(b.x-h.x)<=Math.max(h.w*.55,b.w*.45)&&b.t-h.b<=h.h*9)
                .sort((a,b)=>(a.t-h.b+Math.abs(a.x-h.x)*2)-(b.t-h.b+Math.abs(b.x-h.x)*2));
            if(candidates.length){
                const a=candidates[0],b=candidates[1];
                if(b && Math.abs((b.t-h.b+Math.abs(b.x-h.x)*2)-(a.t-h.b+Math.abs(a.x-h.x)*2))<h.h*.6){review=true;continue;}
                protocols.push(a.text);
                if(Number.isFinite(a.score)&&a.score<.8)review=true;
            }else review=true;
        }
        const unique=[...new Set(protocols)];
        // A forensic table without a name is classified N.N.; never use arbitrary plate numbers.
        const forensic=/noticia\s*criminal/i.test(raw.replace(/\n/g,' '))||(/noticia/i.test(raw)&&/criminal/i.test(raw));
        const selectedNames=names.filter(n=>n.size>=Math.max(...names.map(v=>v.size),1)*.65);
        for(const n of selectedNames){persons.push({nombre:n.name,es_nn:false,identificador_complementario:null,nacimiento:'',fallecimiento:'',edad:'',dedicatoria:''}); if(n.low)review=true;}
        if(nn.length || (header.length && forensic && !persons.length)){
            const count=Math.max(1,nn.length);
            for(let i=0;i<count;i++)persons.push({nombre:'N.N.',es_nn:true,identificador_complementario:count===1&&unique.length===1?unique[0]:null,nacimiento:'',fallecimiento:'',edad:'',dedicatoria:''});
            if(header.length && (unique.length!==1||count!==1))review=true;
        }
        if(!persons.length && !header.length){
            const fallback=readExplicitNN(raw);
            for(const p of fallback)persons.push({nombre:'N.N.',es_nn:true,identificador_complementario:p.identificadorComplementario||null,nacimiento:'',fallecimiento:'',edad:'',dedicatoria:''});
            if(fallback.length)review=true;
        }
        const ficha=createEmptyFichaState();
        const code=extractWatermarkCode(raw);if(code)ficha.codigoOriginal=code;
        if(!persons.length && !header.length && isFreeVaultMarker(raw))return {text:raw,ficha:buildFichaFromLocalText(raw)};
        if(persons.length)ficha.peopleRecords=persons;
        ficha.estado=review||!persons.length||selectedNames.length>1?'Pendiente de revisión':'Legible';
        ficha.isCompleted=ficha.estado==='Legible';
        ficha.extractedText=raw;
        ficha.inscripcionCompleta=persons.map(p=>p.nombre+(p.identificador_complementario?' - Protocolo: '+p.identificador_complementario:'')).join('\n');
        if(unique.length===1 && persons.length && !persons.some(p=>p.es_nn))ficha.inscripcionCompleta+='\nProtocolo: '+unique[0];
        return {text:raw,ficha};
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

        const started = performance.now();
        const [result] = await ocr.predict(image);
        console.info('[LAPIS][PaddleOCR] inferencia ms:',Math.round(performance.now()-started));

        const items = Array.isArray(result?.items) ? result.items : [];

        return analyzePaddleBoxes(items);

    }

 

    // Procesa un elemento individual del lote (usado tanto por individual como por lote paralelo)

    let vlEnginePromise = null;
    async function getVlEngine() {
        if (!navigator.gpu) throw new Error('WebGPU no disponible. Usa Chrome o Edge actualizado con aceleración gráfica.');
        if (!vlEnginePromise) vlEnginePromise = (async()=>{
            const adapter=await navigator.gpu.requestAdapter();
            if(!adapter || !adapter.features.has('shader-f16')) throw new Error('La GPU no admite shader-f16 requerido por PaddleOCR-VL.');
            const mod=await import('https://cdn.jsdelivr.net/gh/glebkudr/paddleocr-vl-webgpu@f7d2f8aa40639497e1dbd95f2f8793e664b90758/web/engine/browser_ocr_runtime.mjs');
            return await mod.createPaddleOcrVlEngine();
        })().catch(err=>{vlEnginePromise=null;throw err;});
        return vlEnginePromise;
    }
    function buildVlFicha(raw) {
        const text=String(raw||'').trim();
        const ficha=createEmptyFichaState();
        ficha.extractedText=text;
        ficha.estado='Pendiente de revisión';
        ficha.isCompleted=false;
        const code=extractWatermarkCode(text);if(code)ficha.codigoOriginal=code;
        // Normalize Markdown tables without inferring unlabeled protocol numbers.
        const rows=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
        const clean=rows.map(l=>l.replace(/^\s*\|\s*|\s*\|\s*$/g,'').replace(/\*\*/g,'')).join('\n');
        let persons=readExplicitNN(clean);
        for(let i=0;i<rows.length;i++){
            const cells=rows[i].split('|').map(x=>x.trim()).filter(Boolean);
            const col=cells.findIndex(x=>/protocolo/i.test(x));
            if(col<0 || !cells.some(x=>/noticia/i.test(x)))continue;
            for(let j=i+1;j<Math.min(i+4,rows.length);j++){
                const values=rows[j].split('|').map(x=>x.trim()).filter(Boolean);
                if(values.length!==cells.length)continue;
                const id=normalizeProtocol(values[col]);
                if(id){persons=[{nombre:'N.N.',esNN:true,identificadorComplementario:id}];break;}
            }
        }
        const noise=/\b(cementerio|parque|serafin|serafín|bogotá|bogota|ciudad|noticia|criminal|protocolo|necropsia|fecha|masculino|femenino|hombre|mujer|memoria|descansa|paz|amor|siempre|familia|enero|febrero|marzo|abril|mayo|may|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;
        if(!persons.length && !/protocolo|necropsia/i.test(text)){
            const names=rows.map(l=>l.replace(/^[#*\s]+|[*\s]+$/g,'').trim()).filter(l=>/^[\p{L}][\p{L}\s.'’\-]+$/u.test(l)&&!noise.test(l)&&l.split(/\s+/).length>=2);
            if(names.length===1 || (names.length===2 && names.every(n=>n.split(/\s+/).length<=3)))persons=[{nombre:names.join(' '),esNN:false}];
        }
        if(persons.length){
            ficha.peopleRecords=persons.map(p=>({nombre:p.esNN?'N.N.':p.nombre,es_nn:!!p.esNN,identificador_complementario:p.esNN?(normalizeProtocol(p.identificadorComplementario)||null):null,nacimiento:'',fallecimiento:'',edad:'',dedicatoria:''}));
            ficha.inscripcionCompleta=ficha.peopleRecords.map(p=>p.nombre+(p.identificador_complementario?' - Protocolo: '+p.identificador_complementario:'')).join('\n');
        }
        return ficha;
    }
    async function recognizeWithPaddleVL(item) {
        liveBadge.textContent='PaddleOCR-VL · inicializando GPU y modelo local';
        const engine=await getVlEngine();
        const prepared=await prepareFastImageDataUrl(item.dataUrl,{brightness:item.brightness??100,contrast:item.contrast??100,rotation:item.rotation??0,maxDimension:1800,applyAdaptivePreprocess:false});
        const blob=await (await fetch(prepared.dataUrl)).blob();
        const result=await engine.recognizeImage(blob,{task:'ocr',maxGeneratedTokens:512,onProgress(update){
            if(update.kind==='download'){
                const pct=Math.round(100*(update.modelLoadedBytes||0)/(update.modelTotalBytes||2038286862));
                liveBadge.textContent='Descarga local del modelo: '+pct+'%';
                statusText.lastChild.textContent=' Descargando modelo '+pct+'%';
            }else if(update.kind==='inference'){liveBadge.textContent='PaddleOCR-VL · analizando fotografía localmente';}
        }});
        const text=String(result?.text||'').trim().replace(/^OCR:\s*/i,'');
        if(!text)throw new Error('PaddleOCR-VL no detectó texto.');
        return {text,ficha:buildVlFicha(text)};
    }
    async function recognizeWithCloudflare(item) {
        liveBadge.textContent='OCR NUBE V9 · analizando en Cloudflare';
        const prepared=await prepareFastImageDataUrl(item.dataUrl,{brightness:item.brightness??100,contrast:item.contrast??100,rotation:item.rotation??0,maxDimension:1800,applyAdaptivePreprocess:false});
        const response=await fetch('/api/dashboard-summary?mode=ocr',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:prepared.dataUrl}),signal:AbortSignal.timeout(45000)});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||'Error de OCR nube '+response.status);
        const ficha=createEmptyFichaState();
        ficha.peopleRecords=data.personas.length?data.personas.map(p=>({nombre:p.esNN?'N.N.':p.nombre,es_nn:p.esNN===true,identificador_complementario:p.esNN?p.identificadorComplementario||null:null,nacimiento:'',fallecimiento:'',edad:'',dedicatoria:''})):ficha.peopleRecords;
        const text=data.personas.map(p=>p.nombre+(p.identificadorComplementario?' - Protocolo: '+p.identificadorComplementario:'')).join('\n');
        if(!text)throw new Error('Workers AI no encontró nombres ni protocolos legibles.');
        ficha.extractedText=text;ficha.inscripcionCompleta=text;ficha.estado='Pendiente de revisión';ficha.isCompleted=false;
        return {text,ficha};
    }
    async function processSingleLapidaItem(item, selectedLang) {
        if(activeEngine==='cloudflare')return await recognizeWithCloudflare(item);
        if(activeEngine==='paddlevl')return await recognizeWithPaddleVL(item);

        const apiKey = activeEngine === 'gemini' ? getGeminiApiKey() : '';

        if (activeEngine === 'gemini' && apiKey) {

            const fastImg = await prepareFastImageDataUrl(item.dataUrl, {

                brightness: item.brightness ?? 100,

                contrast: item.contrast ?? 100,

                rotation: item.rotation ?? 0,

                maxDimension: 2560,

                applyAdaptivePreprocess: false

            });

            return await extractAndFillWithGeminiSingleCall(fastImg, selectedLang, apiKey);

        } else if (activeEngine === 'paddleocr') {

            const handwritingImage = await prepareFastImageDataUrl(item.dataUrl, {

                brightness: item.brightness ?? 100,

                contrast: item.contrast ?? 100,

                rotation: item.rotation ?? 0,

                maxDimension: 2200,

                applyAdaptivePreprocess: false

            });

            return await recognizeWithPaddleOcr(handwritingImage.dataUrl, selectedLang);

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

            : activeEngine === 'paddleocr'

                ? 'OCR español local leyendo la imagen...'

                : 'OCR clásico local procesando la imagen...';

 

        try {

            let finalExtracted = '';

            let finalFicha = null;

 

            if (activeEngine === 'cloudflare') {
                const result=await recognizeWithCloudflare({dataUrl:currentImageSource,brightness:imgBrightness,contrast:imgContrast,rotation:imgRotation});
                finalExtracted=result.text;finalFicha=result.ficha;
                const item=lapidasBatch[activeLapidaIndex];if(item)focusedOcrCache.set(item,{text:result.text,ficha:JSON.parse(JSON.stringify(result.ficha))});
            } else if (activeEngine === 'paddlevl') {
                const result=await recognizeWithPaddleVL({dataUrl:currentImageSource,brightness:imgBrightness,contrast:imgContrast,rotation:imgRotation});
                finalExtracted=result.text;finalFicha=result.ficha;
                const item=lapidasBatch[activeLapidaIndex];if(item)focusedOcrCache.set(item,{text:result.text,ficha:JSON.parse(JSON.stringify(result.ficha))});
            } else if (activeEngine === 'gemini') {

                const fastImgObj = await prepareFastImageDataUrl(currentImageSource, {

                    brightness: imgBrightness,

                    contrast: imgContrast,

                    rotation: imgRotation,

                    maxDimension: 2560,

                    applyAdaptivePreprocess: false

                });

                progressBar.style.width = '55%';

                progressPercent.textContent = '55%';

                statusText.lastChild.textContent = ' Transcribiendo y rellenando ficha...';

 

                try {

                    const res = await extractAndFillWithGeminiSingleCall(fastImgObj, selectedLang, apiKey);

                    finalExtracted = res.text;

                    finalFicha = res.ficha;
                    const item = lapidasBatch[activeLapidaIndex];
                    if (item) focusedOcrCache.set(item,{text:res.text,ficha:JSON.parse(JSON.stringify(res.ficha))});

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

                    maxDimension: 2200,

                    applyAdaptivePreprocess: false

                });

                progressBar.style.width = '40%';

                progressPercent.textContent = '40%';

                const localResult = await recognizeWithPaddleOcr(handwritingImage.dataUrl, selectedLang, true);
                finalExtracted = localResult.text;
                finalFicha = localResult.ficha;
                const localItem = lapidasBatch[activeLapidaIndex];
                if(localItem) focusedOcrCache.set(localItem,{text:finalExtracted,ficha:JSON.parse(JSON.stringify(finalFicha))});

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

 

            if (finalExtracted || finalFicha?.peopleRecords?.some(p=>p.nombre)) {

                extractedText.value = finalExtracted;

                updateWordCount();

                if (finalFicha) {
                    if (finalFicha.codigoOriginal === '#FILA/0 #P0 G0' && fieldCodigoOriginal.value.trim()) finalFicha.codigoOriginal = fieldCodigoOriginal.value.trim();
                    if (fieldSerialManual.value.trim()) finalFicha.serialManual = fieldSerialManual.value.trim();
                    applyFichaObjectToDOM(finalFicha);

                }

                saveActiveLapidaState();

                renderBatchTray();

                if (finalFicha?.estado === 'Pendiente de revisión') {
                    showToast('Ficha rellenada con datos disponibles. Revisa los campos dudosos.', 'info');
                    liveBadge.textContent = 'Revisión necesaria';
                } else if (finalFicha?.estado === 'Libre') {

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

 

        setEngine(activeEngine);

         showToast('Área de trabajo y ficha limpias.', 'info');

    });

});
