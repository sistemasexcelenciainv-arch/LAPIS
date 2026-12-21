
/**
 * LAPIS - PANEL PRINCIPAL
 * Se activa después del inicio de sesión.
 * Conserva intacto el escáner OCR existente.
 */

(function () {
    "use strict";

    let dashboard = null;
    let backButton = null;
    let observer = null;

    const styles = `
        #lapisDashboard {
            --lapis-graphite:#17232d; --lapis-graphite-soft:#263642;
            --lapis-steel:#526875; --lapis-cyan:#4d9fc9; --lapis-cyan-light:#a8e4f8;
            --lapis-ink:#24323d; --lapis-muted:#71818e; --lapis-border:#dbe4e9;
            position:fixed; inset:0; z-index:900000; overflow-y:auto;
            background:radial-gradient(circle at 8% 3%,rgba(77,159,201,.10),transparent 28rem),linear-gradient(180deg,#f4f7f9 0%,#edf2f5 100%);
            color:var(--lapis-ink); font-family:Inter,Arial,sans-serif;
        }
        #lapisDashboard *{box-sizing:border-box}
        .lapis-container{width:min(1180px,calc(100% - 40px));margin:auto;padding:24px 0 45px}
        .lapis-top{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:28px;animation:lapisFadeUp .55s ease both}
        .lapis-brand{display:flex;align-items:center;gap:14px}
        .lapis-logo{position:relative;width:52px;height:52px;display:grid;place-items:center;overflow:hidden;border:1px solid rgba(168,228,248,.45);border-radius:17px;color:#f5fbff;font-size:23px;font-weight:900;letter-spacing:-.8px;background:linear-gradient(145deg,#344c5b 0%,#17232d 72%);box-shadow:0 8px 20px rgba(23,35,45,.18),inset 0 1px rgba(255,255,255,.18)}
        .lapis-logo::after{content:"";position:absolute;width:38px;height:38px;right:-18px;bottom:-21px;border:1px solid rgba(168,228,248,.75);border-radius:50%;box-shadow:0 0 0 5px rgba(77,159,201,.12)}
        .lapis-brand h1{margin:0;color:var(--lapis-graphite);font-size:23px;font-weight:850;letter-spacing:-.7px}
        .lapis-brand p{margin:3px 0 0;color:var(--lapis-muted);font-size:11px}
        .lapis-user{padding:10px 15px;border:1px solid var(--lapis-border);border-radius:14px;background:rgba(255,255,255,.82);color:#526573;font-size:12px;box-shadow:0 4px 14px rgba(28,48,61,.035);backdrop-filter:blur(10px)}
        .lapis-welcome{position:relative;isolation:isolate;overflow:hidden;padding:38px 42px;border:1px solid rgba(168,228,248,.20);border-radius:27px;color:white;background:radial-gradient(circle at 88% 20%,rgba(77,159,201,.35),transparent 22rem),linear-gradient(115deg,#17232d 0%,#263d4c 58%,#31566a 100%);box-shadow:0 20px 45px rgba(24,48,63,.16);animation:lapisFadeUp .65s .06s ease both}
        .lapis-welcome::before,.lapis-welcome::after{content:"";position:absolute;z-index:-1;border:1px solid rgba(168,228,248,.13);border-radius:50%;pointer-events:none}
        .lapis-welcome::before{width:300px;height:300px;right:-85px;top:-185px;box-shadow:0 0 0 24px rgba(168,228,248,.025),0 0 0 52px rgba(168,228,248,.02)}
        .lapis-welcome::after{width:180px;height:180px;right:115px;bottom:-145px;box-shadow:0 0 0 20px rgba(168,228,248,.025)}
        .lapis-welcome small{color:var(--lapis-cyan-light);font-size:11px;font-weight:850;letter-spacing:1.8px;text-transform:uppercase}
        .lapis-welcome h2{margin:12px 0 8px;font-size:clamp(26px,4vw,36px);font-weight:850;letter-spacing:-.8px}
        .lapis-welcome p{margin:0;max-width:680px;color:#d5e3ea;font-size:14px;line-height:1.75}
        .lapis-section-title{display:flex;align-items:center;gap:10px;margin:31px 0 15px;color:var(--lapis-graphite);font-size:16px;font-weight:850;letter-spacing:-.2px}
        .lapis-section-title::before{content:"";width:4px;height:18px;border-radius:8px;background:linear-gradient(180deg,var(--lapis-cyan-light),var(--lapis-cyan))}
        .lapis-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:15px}
        .lapis-stat{position:relative;isolation:isolate;overflow:hidden;min-height:142px;padding:19px 20px 18px;border:1px solid var(--lapis-border);border-radius:19px;background:rgba(255,255,255,.94);box-shadow:0 5px 18px rgba(29,53,68,.035);transition:transform .24s ease,box-shadow .24s ease,border-color .24s ease;animation:lapisFadeUp .55s ease both}
        .lapis-stat:nth-child(1){animation-delay:.08s}.lapis-stat:nth-child(2){animation-delay:.13s}.lapis-stat:nth-child(3){animation-delay:.18s}.lapis-stat:nth-child(4){animation-delay:.23s}.lapis-stat:nth-child(5){animation-delay:.28s}
        .lapis-stat::after{content:"";position:absolute;z-index:-1;width:92px;height:92px;right:-43px;top:-48px;border-radius:50%;background:rgba(77,159,201,.07);transition:transform .3s ease}
        .lapis-stat:hover{transform:translateY(-4px);border-color:#a9c9d8;box-shadow:0 13px 28px rgba(32,75,96,.10)}
        .lapis-stat:hover::after{transform:scale(1.55)}
        .lapis-stat-icon{display:grid;place-items:center;width:38px;height:38px;margin-bottom:13px;border:1px solid #dcebf1;border-radius:12px;color:#327fa8;background:linear-gradient(145deg,#f4fbfe,#e7f2f7);font-size:18px;transition:transform .25s ease}
        .lapis-stat:hover .lapis-stat-icon{transform:translateY(-2px) rotate(-4deg)}
        .lapis-stat strong{display:block;color:var(--lapis-graphite);font-size:clamp(25px,2.3vw,30px);font-weight:850;font-variant-numeric:tabular-nums;letter-spacing:-.8px;line-height:1.15}
        .lapis-stat span{display:block;margin-top:7px;color:var(--lapis-muted);font-size:11px;font-weight:550}
        .lapis-modules{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px}
        .lapis-module{position:relative;display:flex;align-items:center;gap:17px;min-height:132px;padding:23px 25px;overflow:hidden;border:1px solid var(--lapis-border);border-radius:21px;background:rgba(255,255,255,.96);text-align:left;cursor:pointer;box-shadow:0 5px 18px rgba(29,53,68,.035);transition:transform .24s ease,border-color .24s ease,box-shadow .24s ease,background .24s ease;animation:lapisFadeUp .6s .18s ease both}
        .lapis-module::before{content:"";position:absolute;left:0;top:18px;bottom:18px;width:3px;border-radius:0 5px 5px 0;background:var(--lapis-cyan);transform:scaleY(0);transform-origin:center;transition:transform .24s ease}
        .lapis-module:hover{transform:translateY(-4px);border-color:#a9c9d8;background:#fcfeff;box-shadow:0 14px 30px rgba(32,75,96,.10)}
        .lapis-module:hover::before{transform:scaleY(1)}
        .lapis-module:focus-visible{outline:3px solid rgba(77,159,201,.35);outline-offset:3px}
        .lapis-module-icon{width:56px;height:56px;flex-shrink:0;display:grid;place-items:center;border:1px solid #d8eaf1;border-radius:17px;color:#327fa8;background:linear-gradient(145deg,#f4fbfe,#e6f2f7);font-size:25px;transition:transform .24s ease,background .24s ease}
        .lapis-module:hover .lapis-module-icon{transform:scale(1.06);background:linear-gradient(145deg,#eaf7fc,#d8edf5)}
        .lapis-module strong{display:block;color:var(--lapis-graphite);font-size:15px;font-weight:800}
        .lapis-module span{display:block;margin-top:6px;color:var(--lapis-muted);font-size:12px;line-height:1.55}
        .lapis-arrow{margin-left:auto;color:#79a8bd;font-size:27px;transition:transform .2s ease,color .2s ease}
        .lapis-module:hover .lapis-arrow{transform:translateX(4px);color:#327fa8}
        .lapis-error{margin-top:15px;padding:12px;border:1px solid #f4c9c9;border-radius:12px;background:#fff5f5;color:#991b1b;font-size:12px}
        .lapis-footer{margin-top:30px;color:#8797a2;text-align:center;font-size:11px;letter-spacing:.15px}
        #lapisBackDashboard{display:none;position:fixed;z-index:899999;right:20px;bottom:20px;padding:13px 17px;border:1px solid rgba(168,228,248,.3);border-radius:13px;color:#f5fbff;background:linear-gradient(135deg,#263d4c,#17232d);font-size:12px;font-weight:800;cursor:pointer;box-shadow:0 10px 25px rgba(23,35,45,.24);transition:transform .2s ease,box-shadow .2s ease}
        #lapisBackDashboard:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(23,35,45,.3)}
        @keyframes lapisFadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @media(prefers-reduced-motion:reduce){#lapisDashboard *,#lapisBackDashboard{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
        @media(max-width:900px){.lapis-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @media(max-width:640px){.lapis-container{width:calc(100% - 26px);padding-top:17px}.lapis-top{margin-bottom:20px}.lapis-logo{width:45px;height:45px;border-radius:14px}.lapis-brand h1{font-size:20px}.lapis-welcome{padding:27px 23px;border-radius:21px}.lapis-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.lapis-stat{min-height:132px;padding:15px}.lapis-modules{grid-template-columns:1fr}.lapis-module{min-height:112px;padding:18px}.lapis-user{max-width:52%;overflow-wrap:anywhere;text-align:right;font-size:10px;padding:8px 10px}}
        @media(max-width:360px){.lapis-stats{grid-template-columns:1fr}}
    `;

    function createDashboard() {
        if (dashboard) return dashboard;

        const style = document.createElement("style");
        style.textContent = styles;
        document.head.appendChild(style);

        dashboard = document.createElement("div");
        dashboard.id = "lapisDashboard";

        dashboard.innerHTML = `
            <div class="lapis-container">

                <header class="lapis-top">
                    <div class="lapis-brand">
                        <div class="lapis-logo">L</div>
                        <div>
                            <h1>LAPIS</h1>
                            <p>Gestión e inventario funerario</p>
                        </div>
                    </div>

                    <div class="lapis-user" id="lapisDashboardUser">
                        Sesión activa
                    </div>
                </header>

                <section class="lapis-welcome">
                    <small>Panel principal</small>
                    <h2 id="lapisWelcomeTitle">
                        ¡Bienvenido a LAPIS!
                    </h2>
                    <p>
                        Sistema de gestión e inventario de bóvedas
                        funerarias. Administra la información,
                        consulta registros y digitaliza inscripciones
                        desde un solo lugar.
                    </p>
                </section>

                <h3 class="lapis-section-title">
                    Resumen general
                </h3>

                <section class="lapis-stats">

                    <article class="lapis-stat">
                        <div class="lapis-stat-icon">🏛️</div>
                        <strong id="statCementerios">—</strong>
                        <span>Cementerios registrados</span>
                    </article>
                    <article class="lapis-stat">
    <div class="lapis-stat-icon">⚰️</div>
    <strong id="statNN">—</strong>
    <span>N.N. registrados</span>
</article>

                    <article class="lapis-stat">
                        <div class="lapis-stat-icon">🟢</div>
                        <strong id="statActivos">—</strong>
                        <span>Cementerios activos</span>
                    </article>

                    <article class="lapis-stat">
                        <div class="lapis-stat-icon">⚰️</div>
                        <strong id="statSepulturas">—</strong>
                        <span>Bóvedas registradas</span>
                    </article>

                    <article class="lapis-stat">
                        <div class="lapis-stat-icon">👥</div>
                        <strong id="statFallecidos">—</strong>
                        <span>Personas registradas</span>
                    </article>

                </section>

                <h3 class="lapis-section-title">
                    Módulos de trabajo
                </h3>

                <section class="lapis-modules">

                    <button
                        class="lapis-module"
                        id="lapisOpenScanner"
                        type="button"
                    >
                        <div class="lapis-module-icon">▧</div>

                        <div>
                            <strong>Registros</strong>
                            <span>
                                Registro fotográfico y documental de bóvedas y fallecidos.
                            </span>
                        </div>

                        <div class="lapis-arrow">›</div>
                    </button>

                    <button
                        class="lapis-module"
                        id="lapisOpenVaults"
                        type="button"
                    >
                        <div class="lapis-module-icon">⌕</div>

                        <div>
                            <strong>Consulta de bóvedas</strong>
                            <span>
                                Cementerios, ubicaciones,
                                fallecidos y fotografías.
                            </span>
                        </div>

                        <div class="lapis-arrow">›</div>
                    </button>
                    <button class="lapis-module" id="lapisOpenCoincidencias" type="button">
                        <div class="lapis-module-icon">⇄</div>
                        <div><strong>Coincidencias</strong><span>Conciliación de Excel, revisión por empleado y comparación con LAPIS.</span></div>
                        <div class="lapis-arrow">›</div>
                    </button>
                    <button class="lapis-module" id="lapisOpenReports" type="button">
                        <div class="lapis-module-icon">▥</div>
                        <div><strong>Estudios e informes</strong><span>Estadísticas por cementerio, crecimiento de registros y últimos movimientos.</span></div>
                        <div class="lapis-arrow">›</div>
                    </button>

                </section>

                <p id="lapisDashboardError"
                   class="lapis-error"
                   hidden></p>

                <footer class="lapis-footer">
                    LAPIS · Sistema de información y consulta
                </footer>

            </div>
        `;

        document.body.appendChild(dashboard);

       
// ============================================
// LAPIS - CONEXIÓN DE LOS MÓDULOS
// ============================================

// Selector obligatorio de cementerio antes de abrir Registros o Consultas.
let cemeteryPicker = null;

async function showCemeteryPicker(action) {
    if (!cemeteryPicker) {
        cemeteryPicker = document.createElement("div");
        cemeteryPicker.id = "lapisCemeteryPicker";
        cemeteryPicker.style.cssText = "position:fixed;inset:0;z-index:920000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.68);font-family:Inter,Arial,sans-serif;";
        document.body.appendChild(cemeteryPicker);
    }

    cemeteryPicker.style.display = "flex";
    cemeteryPicker.innerHTML = '<div style="width:min(560px,100%);padding:25px;border-radius:22px;background:#fff;box-shadow:0 25px 80px rgba(0,0,0,.28)"><div style="font-size:11px;font-weight:850;letter-spacing:1.4px;color:#64748b;text-transform:uppercase">LAPIS · SELECCIÓN DE CEMENTERIO</div><h2 style="margin:8px 0 5px;font-size:23px;font-weight:850;color:#17232d">¿En qué cementerio vas a trabajar?</h2><p style="margin:0 0 18px;color:#64748b;font-size:13px">Selecciona el cementerio para separar correctamente los registros y las consultas.</p><div id="lapisCemeteryChoices" style="display:grid;gap:10px"><div style="padding:18px;border-radius:13px;background:#f1f5f9;color:#64748b">Cargando cementerios...</div></div><button id="lapisCemeteryCancel" type="button" style="margin-top:15px;padding:10px 14px;border-radius:10px;border:1px solid #dbe3ea;background:white;color:#475569;font-weight:750">Cancelar</button></div>';

    cemeteryPicker.querySelector("#lapisCemeteryCancel").addEventListener("click", () => {
        cemeteryPicker.style.display = "none";
        dashboard.style.display = "block";
        document.body.classList.add("overflow-hidden");
    });

    try {
        const response = await fetch("/api/vaults?mode=cemeteries", {
            credentials: "same-origin",
            cache: "no-store"
        });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.cementerios)) {
            throw new Error(result.error || "No fue posible cargar los cementerios.");
        }

        const choices = cemeteryPicker.querySelector("#lapisCemeteryChoices");
        choices.innerHTML = "";
        result.cementerios.filter(c => c.estado === true).forEach(cemetery => {
            const button = document.createElement("button");
            button.type = "button";
            button.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;padding:17px;border:1px solid #dbe4e9;border-radius:14px;background:#f8fafc;text-align:left;color:#17232d;cursor:pointer";
            const title = document.createElement("strong");
            title.textContent = cemetery.nombre;
            title.style.cssText = "font-size:15px;font-weight:850";
            const hint = document.createElement("span");
            hint.textContent = action === "registros" ? "Abrir formulario de registro →" : "Abrir inventario y consultas →";
            hint.style.cssText = "display:block;margin-top:4px;color:#64748b;font-size:11px";
            const copy = document.createElement("span");
            copy.append(title,hint);
            const arrow = document.createElement("span");
            arrow.textContent = "›";
            arrow.style.cssText = "font-size:24px;color:#2581a8";
            button.append(copy,arrow);
            button.addEventListener("click", () => {
                cemeteryPicker.style.display = "none";
                if (action === "registros") {
                    window.LAPISSelectedCemetery = { id:String(cemetery.id), name:cemetery.nombre };
                    document.dispatchEvent(new CustomEvent("lapis:cemetery-selected", {
                        detail:{ id:String(cemetery.id), name:cemetery.nombre }
                    }));
                    dashboard.style.display = "none";
                    document.body.classList.remove("overflow-hidden");
                    backButton.style.display = "block";
                    const scanner = document.querySelector("body > div.max-w-6xl");
                    if (!scanner) {
                        dashboard.style.display = "block";
                        backButton.style.display = "none";
                        document.body.classList.add("overflow-hidden");
                        alert("No se encontró el módulo de registros.");
                        return;
                    }
                    scanner.style.display = "flex";
                    scanner.scrollIntoView({ behavior:"smooth", block:"start" });
                } else if (window.LAPISVaults) {
                    window.LAPISVaults.open(String(cemetery.id));
                } else {
                    dashboard.style.display = "block";
                    document.body.classList.add("overflow-hidden");
                    alert("No se pudo cargar el módulo de consultas.");
                }
            });
            choices.appendChild(button);
        });
        if (!choices.children.length) {
            choices.innerHTML = '<div style="padding:18px;border-radius:13px;background:#fff7ed;color:#9a3412">No hay cementerios activos disponibles.</div>';
        }
    } catch (error) {
        cemeteryPicker.querySelector("#lapisCemeteryChoices").innerHTML =
            '<div style="padding:18px;border-radius:13px;background:#fff1f2;color:#be123c"></div>';
        cemeteryPicker.querySelector("#lapisCemeteryChoices > div").textContent = error.message;
    }
}

// BOTÓN: CONSULTA DE BÓVEDAS
dashboard.querySelector("#lapisOpenVaults")
    .addEventListener("click", () => showCemeteryPicker("consultas"));
dashboard.querySelector("#lapisOpenCoincidencias").addEventListener("click", () => {
    dashboard.style.display = "none";
    if (window.LAPISCoincidencias) window.LAPISCoincidencias.open();
    else { dashboard.style.display = "block"; alert("No se pudo cargar el módulo Coincidencias."); }
});
dashboard.querySelector("#lapisOpenReports").addEventListener("click", () => {
    if (window.LAPISReports) window.LAPISReports.open();
    else alert("No se pudo cargar el módulo de estudios e informes.");
});


// BOTÓN: ESCÁNER OCR
dashboard.querySelector("#lapisOpenScanner")
    .addEventListener("click", () => showCemeteryPicker("registros"));


        backButton = document.createElement("button");
        backButton.id = "lapisBackDashboard";
        backButton.type = "button";
        backButton.textContent = "← Volver al panel principal";
        backButton.addEventListener("click", openDashboard);

        document.body.appendChild(backButton);

        return dashboard;
    }

    // Animación breve de los indicadores; el valor final siempre viene del servidor.
    function animateCounter(element, value) {
        const target = Number(value) || 0;
        const formatter = new Intl.NumberFormat("es-CO");
        if (element._lapisCountFrame) {
            cancelAnimationFrame(element._lapisCountFrame);
        }

        const reducedMotion = window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (reducedMotion || target === 0) {
            element.textContent = formatter.format(target);
            return;
        }

        const duration = 1050;
        const startTime = performance.now();

        function tick(now) {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            element.textContent = formatter.format(Math.round(target * eased));

            if (progress < 1) {
                element._lapisCountFrame = requestAnimationFrame(tick);
            } else {
                element.textContent = formatter.format(target);
                element._lapisCountFrame = null;
            }
        }

        element.textContent = formatter.format(0);
        element._lapisCountFrame = requestAnimationFrame(tick);
    }

    async function loadSummary() {
        const errorBox =
            dashboard.querySelector("#lapisDashboardError");

        errorBox.hidden = true;

        try {
            // Validar y renovar la sesión si es necesario.
            const sessionResponse = await fetch(
                "/api/auth-session",
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            const session = await sessionResponse.json();

            if (!sessionResponse.ok || !session.authenticated) {
                throw new Error(
                    session.error || "Sesión no válida."
                );
            }

            const funcionario = session.funcionario;

            dashboard.querySelector("#lapisDashboardUser")
                .textContent =
                funcionario.username + " · " + funcionario.rol;

            dashboard.querySelector("#lapisWelcomeTitle")
                .textContent =
                "¡Bienvenido, " + funcionario.username + "!";

            // Consultar indicadores protegidos en el servidor.
            const response = await fetch(
                "/api/dashboard-summary",
                {
                    credentials: "same-origin",
                    cache: "no-store"
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Error cargando indicadores."
                );
            }

            const data = result.resumen;

            animateCounter(dashboard.querySelector("#statCementerios"), data.cementerios);

            animateCounter(dashboard.querySelector("#statActivos"), data.cementerios_activos);

            animateCounter(dashboard.querySelector("#statSepulturas"), data.sepulturas);

            animateCounter(dashboard.querySelector("#statFallecidos"), data.fallecidos);

            animateCounter(dashboard.querySelector("#statNN"), data.fallecidos_nn);

        } catch (error) {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        }
    }

    function openDashboard() {
        createDashboard();

        dashboard.style.display = "block";
        backButton.style.display = "none";
        document.body.classList.add("overflow-hidden");

        loadSummary();
    }

    function openScanner() {
        dashboard.style.display = "none";
        backButton.style.display = "block";
        document.body.classList.remove("overflow-hidden");

        const scanner = document.querySelector(
            "body > div.max-w-6xl"
        );

        if (scanner) {
            scanner.scrollIntoView({ block: "start" });
        }
    }
// Escuchar la autenticación confirmada por auth-ui.js.
document.addEventListener("lapis:authenticated", function(event) {

    if (event.detail && dashboard) {
        dashboard.querySelector("#lapisDashboardUser").textContent =
            event.detail.username + " · " + event.detail.rol;
    }

    openDashboard();
});
    function checkAuthentication() {
        const authenticated =
            !document.body.classList.contains("lapis-auth-locked") &&
            document.getElementById("lapisUserBar");

        if (authenticated && !dashboard) {
            openDashboard();
        }
    }

    // Detectar tanto un login nuevo como una sesión restaurada.
    observer = new MutationObserver(checkAuthentication);

    observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["class"],
        childList: true,
        subtree: true
    });

    checkAuthentication();

    document.addEventListener("lapis:logout", () => {
        if (dashboard) dashboard.style.display = "none";
        if (backButton) backButton.style.display = "none";
        document.body.classList.remove("overflow-hidden");
    });

})();
