(function () {
    "use strict";

    let panel = null;
    let data = null;
    let selectedCemetery = "todos";
    let loading = false;

    const styles = `
        #lapisReports {
            position: fixed; inset: 0; z-index: 910000; overflow-y: auto;
            background:radial-gradient(circle at 8% 3%,rgba(77,159,201,.08),transparent 28rem),#eef2f5;color:#24323d;
            font-family: Inter, Arial, sans-serif;
        }
        #lapisReports * { box-sizing: border-box; }
        .lr-shell { width: min(1180px, calc(100% - 36px)); margin: auto; padding: 28px 0 48px; }
        .lr-top { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:22px; }
        .lr-brand { display:flex; align-items:center; gap:12px; }
        .lr-logo { width:46px; height:46px; display:grid; place-items:center; border-radius:14px; background:linear-gradient(145deg,#344c5b 0%,#17232d 72%); color:white; font-size:22px; }
        .lr-brand h1 { margin:0; font-size:22px; font-weight:850; }
        .lr-brand p { margin:3px 0 0; color:#7b879b; font-size:12px; }
        .lr-actions { display:flex; gap:8px; flex-wrap:wrap; }
        .lr-btn { border:1px solid #dce4ef; border-radius:11px; padding:10px 13px; background:white; color:#34435d; font-size:12px; font-weight:750; cursor:pointer; }
        .lr-btn.primary { background:#1d4ed8; border-color:#1d4ed8; color:white; }
        .lr-filter { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; background:white; border:1px solid #e2e8f0; border-radius:16px; padding:15px 17px; margin-bottom:18px; }
        .lr-filter label { font-size:12px; font-weight:800; color:#53627a; }
        .lr-filter select { min-width:min(100%,300px); padding:10px 12px; border:1px solid #d9e2ef; border-radius:10px; background:white; color:#1e293b; font-size:13px; }
        .lr-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:13px; margin-bottom:18px; }
        .lr-card { background:white; border:1px solid #e3e9f2; border-radius:17px; padding:18px; min-width:0; }
        .lr-card .lr-label { color:#7c899e; font-size:11px; font-weight:750; text-transform:uppercase; letter-spacing:.5px; }
        .lr-card strong { display:block; color:#17232d; font-size:29px; margin-top:9px; font-weight:850; }
        .lr-card small { display:block; color:#8b97a9; font-size:11px; margin-top:4px; }
        .lr-layout { display:grid; grid-template-columns:minmax(0,1.55fr) minmax(280px,1fr); gap:16px; align-items:start; }
        .lr-section { background:white; border:1px solid #e3e9f2; border-radius:18px; padding:20px; margin-bottom:16px; min-width:0; }
        .lr-section h2 { margin:0; color:#17232d; font-size:15px; font-weight:850; }
        .lr-section p { margin:5px 0 0; color:#8a96a8; font-size:11px; }
        .lr-legend { display:flex; gap:14px; flex-wrap:wrap; margin-top:15px; color:#68768c; font-size:11px; }
        .lr-dot { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:5px; }
        .lr-chart { display:grid; grid-template-columns:repeat(12,minmax(0,1fr)); gap:7px; align-items:end; height:220px; padding-top:18px; margin-top:6px; border-bottom:1px solid #e8edf4; }
        .lr-month { height:100%; min-width:0; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:7px; }
        .lr-barbox { height:175px; width:100%; display:flex; flex-direction:column; justify-content:flex-end; align-items:stretch; max-width:30px; }
        .lr-bar { width:100%; min-height:0; }
        .lr-bar.nn { background:#d9a441; border-radius:4px 4px 0 0; }
        .lr-bar.identified { background:#4d9fc9; }
        .lr-bar.vault { background:#71818e; border-radius:4px 4px 0 0; }
        .lr-month span { color:#8995a7; font-size:9px; white-space:nowrap; transform:rotate(-25deg); transform-origin:center top; }
        .lr-movements { display:flex; flex-direction:column; gap:0; margin-top:13px; }
        .lr-movement { display:grid; grid-template-columns:32px minmax(0,1fr); gap:10px; padding:12px 0; border-bottom:1px solid #eef1f6; }
        .lr-movement:last-child { border-bottom:0; }
        .lr-movement-icon { width:30px; height:30px; display:grid; place-items:center; border-radius:10px; background:#edf3ff; color:#315eb5; font-size:14px; }
        .lr-movement strong { display:block; color:#34435b; font-size:11px; }
        .lr-movement span { display:block; margin-top:3px; color:#7d899c; font-size:11px; overflow-wrap:anywhere; }
        .lr-movement time { display:block; margin-top:4px; color:#9aa5b5; font-size:10px; }

        .lr-insight-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,.9fr);gap:16px;margin:0 0 16px}
        .lr-ranking{display:flex;flex-direction:column;gap:12px;margin-top:16px}
        .lr-rank-row{display:grid;grid-template-columns:minmax(105px,1fr) minmax(100px,2fr) auto;gap:10px;align-items:center}
        .lr-rank-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#435768;font-size:11px;font-weight:700}
        .lr-rank-track{height:12px;display:flex;overflow:hidden;border-radius:99px;background:#edf2f5}
        .lr-rank-identified{height:100%;background:linear-gradient(90deg,#4d9fc9,#78b6d0)}
        .lr-rank-nn{height:100%;background:#d9a441}
        .lr-rank-total{min-width:38px;text-align:right;color:#344653;font-size:11px;font-weight:800;font-variant-numeric:tabular-nums}
        .lr-insight{position:relative;overflow:hidden;background:linear-gradient(145deg,#17232d,#2b4657);border:1px solid #36596c;border-radius:18px;padding:20px;color:#f5fbff}
        .lr-insight h2{margin:0;color:#c5e9f6;font-size:14px;font-weight:850}
        .lr-insight p{margin:10px 0 0;color:#d6e5ec;font-size:12px;line-height:1.75}
        .lr-insight strong{color:#fff}
        .lr-insight-tag{display:inline-flex;align-items:center;gap:6px;margin-top:14px;padding:6px 9px;border:1px solid rgba(168,228,248,.22);border-radius:99px;color:#bfe7f5;background:rgba(168,228,248,.08);font-size:10px;font-weight:750}
        .lr-section,.lr-card,.lr-insight{animation:lrFadeUp .45s ease both}
        @keyframes lrFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @media(prefers-reduced-motion:reduce){#lapisReports *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
        @media(max-width:760px){.lr-insight-grid{grid-template-columns:1fr}.lr-rank-row{grid-template-columns:minmax(90px,1fr) minmax(70px,1.4fr) auto}}
        .lr-empty,.lr-error { padding:24px 12px; text-align:center; color:#8b96a8; font-size:12px; }
        .lr-error { color:#a12b38; background:#fff1f2; border-radius:12px; }
        .lr-foot { text-align:center; color:#9aa5b5; font-size:10px; margin-top:14px; }
        @media(max-width:850px) { .lr-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .lr-layout { grid-template-columns:1fr; } }
        @media(max-width:520px) { .lr-shell { width:calc(100% - 22px); padding-top:16px; } .lr-top { align-items:flex-start; flex-direction:column; } .lr-chart { gap:3px; } .lr-month span { font-size:8px; } .lr-section { padding:15px; } }
    `;

    function esc(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
        }[char]));
    }
    function number(value) {
        return new Intl.NumberFormat("es-CO").format(value || 0);
    }
    function dateLabel(value) {
        if (!value) return "Fecha no disponible";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Fecha no disponible";
        return new Intl.DateTimeFormat("es-CO", {
            dateStyle:"medium", timeStyle:"short"
        }).format(date);
    }

    function createPanel() {
        if (panel) return panel;
        const style = document.createElement("style");
        style.textContent = styles;
        document.head.appendChild(style);
        panel = document.createElement("section");
        panel.id = "lapisReports";
        panel.style.display = "none";
        panel.innerHTML = `
            <div class="lr-shell">
                <header class="lr-top">
                    <div class="lr-brand">
                        <div class="lr-logo">▥</div>
                        <div><h1>Estudios e informes</h1><p>Análisis estadístico de los cementerios de LAPIS</p></div>
                    </div>
                    <div class="lr-actions">
                        <button class="lr-btn" id="lrBulkPdf" type="button">⇩ Descarga masiva PDF</button>
                        <button class="lr-btn" id="lrRefresh" type="button">↻ Actualizar datos</button>
                        <button class="lr-btn primary" id="lrClose" type="button">← Volver al panel</button>
                    </div>
                </header>
                <div class="lr-filter">
                    <label for="lrCemetery">Ámbito del estudio</label>
                    <select id="lrCemetery"><option value="todos">Todos los cementerios · Consolidado</option></select>
                    <span id="lrUpdated" style="font-size:10px;color:#929daf"></span>
                </div>
                <div id="lrContent"><div class="lr-empty">Cargando información estadística...</div></div>
                <footer class="lr-foot">LAPIS · Los indicadores se calculan con los registros disponibles en la base de datos.</footer>
            </div>`;
        document.body.appendChild(panel);
        panel.querySelector("#lrClose").addEventListener("click", close);
        panel.querySelector("#lrBulkPdf").addEventListener("click", () => {
            if (window.LAPISBulkPdf) window.LAPISBulkPdf.open(data?.cementerios || []);
            else window.alert("La herramienta de descarga masiva todavía no está disponible.");
        });
        panel.querySelector("#lrRefresh").addEventListener("click", load);
        panel.querySelector("#lrCemetery").addEventListener("change", event => {
            selectedCemetery = event.target.value;
            render();
        });
        return panel;
    }

    function currentStats() {
        const rows = data?.cementerios || [];
        if (selectedCemetery !== "todos") {
            return rows.find(row => String(row.id) === selectedCemetery) || null;
        }
        return rows.reduce((total, row) => {
            total.total_bovedas += row.total_bovedas;
            total.bovedas_libres += row.bovedas_libres;
            total.bovedas_no_libres += row.bovedas_no_libres;
            total.total_personas += row.total_personas;
            total.personas_nn += row.personas_nn;
            total.personas_identificadas += row.personas_identificadas;
            return total;
        }, {
            total_bovedas:0, bovedas_libres:0, bovedas_no_libres:0,
            total_personas:0, personas_nn:0, personas_identificadas:0
        });
    }

    function currentGrowth() {
        if (selectedCemetery === "todos") return data?.crecimiento || [];
        return data?.crecimiento_por_cementerio?.[selectedCemetery] || [];
    }

    function renderChart(rows) {
        const max = Math.max(1, ...rows.map(item => item.nn + item.identificadas + item.bovedas));
        return rows.map(item => {
            const identified = item.identificadas / max * 160;
            const nn = item.nn / max * 160;
            const vaults = item.bovedas / max * 160;
            const total = item.nn + item.identificadas + item.bovedas;
            return `
                <div class="lr-month" title="${esc(item.etiqueta)} · Identificadas: ${number(item.identificadas)} · N.N.: ${number(item.nn)} · Bóvedas: ${number(item.bovedas)}">
                    <div class="lr-barbox">
                        <div class="lr-bar vault" style="height:${vaults}px"></div>
                        <div class="lr-bar identified" style="height:${identified}px"></div>
                        <div class="lr-bar nn" style="height:${nn}px"></div>
                    </div>
                    <span>${esc(item.etiqueta)}</span>
                </div>`;
        }).join("");
    }

    function renderMovements() {
        const all = data?.movimientos || [];
        const filtered = selectedCemetery === "todos"
            ? all
            : all.filter(item => String(item.cementerio_id) === selectedCemetery);
        const names = new Map((data?.cementerios || []).map(item => [String(item.id), item.nombre]));
        if (!filtered.length) return '<div class="lr-empty">No hay movimientos registrados para este ámbito.</div>';
        return filtered.slice(0, 30).map(item => {
            const icon = item.entidad.includes("Bóveda") ? "▣" : "♙";
            return `
                <article class="lr-movement">
                    <div class="lr-movement-icon">${icon}</div>
                    <div>
                        <strong>${esc(item.tipo)} · ${esc(item.entidad)}</strong>
                        <span>${esc(item.detalle)} · ${esc(names.get(String(item.cementerio_id)) || "Cementerio")}</span>
                        <time>${esc(dateLabel(item.fecha))}</time>
                    </div>
                </article>`;
        }).join("");
    }


    function renderCemeteryBars() {
        const rows = [...(data?.cementerios || [])]
            .sort((a, b) => (b.total_personas || 0) - (a.total_personas || 0));
        if (!rows.length) return '<div class="lr-empty">No hay cementerios para comparar.</div>';
        const max = Math.max(1, ...rows.map(row => Number(row.total_personas) || 0));
        return '<div class="lr-ranking">' + rows.map(row => {
            const total = Number(row.total_personas) || 0;
            const identified = Number(row.personas_identificadas) || 0;
            const nn = Number(row.personas_nn) || 0;
            const identifiedWidth = identified / max * 100;
            const nnWidth = nn / max * 100;
            return '<div class="lr-rank-row" title="' + esc(row.nombre) + ': ' + number(total) + ' personas">' +
                '<span class="lr-rank-name">' + esc(row.nombre) + '</span>' +
                '<span class="lr-rank-track" aria-label="' + esc(row.nombre) + '">' +
                    '<span class="lr-rank-identified" style="width:' + identifiedWidth + '%"></span>' +
                    '<span class="lr-rank-nn" style="width:' + nnWidth + '%"></span>' +
                '</span>' +
                '<strong class="lr-rank-total">' + number(total) + '</strong>' +
            '</div>';
        }).join('') + '</div>';
    }

    function renderInsight(stats, growth) {
        const total = Number(stats.total_personas) || 0;
        const identified = Number(stats.personas_identificadas) || 0;
        const nn = Number(stats.personas_nn) || 0;
        const vaults = Number(stats.total_bovedas) || 0;
        const freeVaults = Number(stats.bovedas_libres) || 0;
        const nnShare = total ? Math.round(nn / total * 100) : 0;
        const recent = (growth || []).slice(-3);
        const recentPeople = recent.reduce((sum, row) => sum + (Number(row.nn) || 0) + (Number(row.identificadas) || 0), 0);
        const scope = selectedCemetery === "todos" ? "consolidado general" : "cementerio seleccionado";
        let trendText = recent.length
            ? 'En los últimos tres meses del rango mostrado se registraron <strong>' + number(recentPeople) + '</strong> personas nuevas.'
            : 'No hay datos mensuales suficientes para describir la evolución reciente.';
        let occupancyText = vaults
            ? 'Hay <strong>' + number(freeVaults) + '</strong> bóvedas libres de <strong>' + number(vaults) + '</strong> registradas.'
            : 'Aún no hay bóvedas registradas en este ámbito.';
        let identityText = total
            ? '<strong>' + nnShare + '%</strong> de las personas registradas están marcadas como N.N.; <strong>' + number(identified) + '</strong> están identificadas.'
            : 'Todavía no hay personas registradas para generar indicadores de identificación.';
        return '<div class="lr-insight"><h2>Lectura automática del informe</h2>' +
            '<p>Este resumen corresponde al <strong>' + scope + '</strong>. ' + trendText + '</p>' +
            '<p>' + identityText + '</p><p>' + occupancyText + '</p>' +
            '<span class="lr-insight-tag">✦ Indicadores calculados con datos de Supabase</span></div>';
    }

    function render() {
        if (!data) return;
        const stats = currentStats() || {
            total_bovedas:0, bovedas_libres:0, bovedas_no_libres:0,
            total_personas:0, personas_nn:0, personas_identificadas:0
        };
        const growth = currentGrowth();
        const title = selectedCemetery === "todos"
            ? "Consolidado de todos los cementerios"
            : ((data.cementerios || []).find(item => String(item.id) === selectedCemetery)?.nombre || "Estudio del cementerio");
        const content = panel.querySelector("#lrContent");
        content.innerHTML = `
            <div style="font-size:13px;font-weight:850;color:#52617a;margin:0 0 12px">${esc(title)}</div>
            <section class="lr-grid">
                <article class="lr-card"><div class="lr-label">Bóvedas registradas</div><strong>${number(stats.total_bovedas)}</strong><small>${number(stats.bovedas_libres)} marcadas como libres</small></article>
                <article class="lr-card"><div class="lr-label">Personas registradas</div><strong>${number(stats.total_personas)}</strong><small>Registros asociados a bóvedas</small></article>
                <article class="lr-card"><div class="lr-label">Personas identificadas</div><strong>${number(stats.personas_identificadas)}</strong><small>Registros que no están marcados como N.N.</small></article>
                <article class="lr-card"><div class="lr-label">Personas N.N.</div><strong>${number(stats.personas_nn)}</strong><small>Registros marcados como no identificados</small></article>
            </section>
            <div class="lr-insight-grid">
                <section class="lr-section">
                    <h2>Comparativo de personas por cementerio</h2>
                    <p>Comparación general de personas identificadas y N.N. en cada cementerio, independiente del filtro individual.</p>
                    <div class="lr-legend">
                        <span><i class="lr-dot" style="background:#4d9fc9"></i>Identificadas</span>
                        <span><i class="lr-dot" style="background:#d9a441"></i>N.N.</span>
                    </div>
                    ${renderCemeteryBars()}
                </section>
                ${renderInsight(stats, growth)}
            </div>
            <div class="lr-layout">
                <section class="lr-section">
                    <h2>Crecimiento de registros</h2>
                    <p>Creaciones por mes durante los últimos 12 meses, según la fecha de registro en la base de datos.</p>
                    <div class="lr-legend">
                        <span><i class="lr-dot" style="background:#4d9fc9"></i>Personas identificadas</span>
                        <span><i class="lr-dot" style="background:#d9a441"></i>Personas N.N.</span>
                        <span><i class="lr-dot" style="background:#71818e"></i>Bóvedas</span>
                    </div>
                    ${growth.length ? '<div class="lr-chart">' + renderChart(growth) + '</div>' : '<div class="lr-empty">No hay datos de crecimiento disponibles.</div>'}
                </section>
                <section class="lr-section">
                    <h2>Últimos movimientos</h2>
                    <p>Creaciones y ediciones identificables por las fechas de creación y actualización.</p>
                    <div class="lr-movements">${renderMovements()}</div>
                </section>
            </div>`;
    }

    async function load() {
        if (loading) return;
        loading = true;
        createPanel();
        panel.querySelector("#lrRefresh").disabled = true;
        panel.querySelector("#lrContent").innerHTML = '<div class="lr-empty">Consultando registros de Supabase...</div>';
        try {
            const response = await fetch("/api/dashboard-summary?mode=reports", {
                method:"GET", credentials:"same-origin", cache:"no-store"
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.authenticated) {
                throw new Error(result.error || "No fue posible consultar los informes.");
            }
            data = result;
            const select = panel.querySelector("#lrCemetery");
            const previous = selectedCemetery;
            select.innerHTML = '<option value="todos">Todos los cementerios · Consolidado</option>' +
                (data.cementerios || []).map(item =>
                    '<option value="' + esc(item.id) + '">' + esc(item.nombre) + '</option>'
                ).join("");
            selectedCemetery = previous === "todos" ||
                (data.cementerios || []).some(item => String(item.id) === previous)
                ? previous : "todos";
            select.value = selectedCemetery;
            panel.querySelector("#lrUpdated").textContent = "Actualizado: " + dateLabel(data.generado_en);
            render();
        } catch (error) {
            panel.querySelector("#lrContent").innerHTML =
                '<div class="lr-error">' + esc(error.message) + '</div>';
        } finally {
            loading = false;
            panel.querySelector("#lrRefresh").disabled = false;
        }
    }

    function open() {
        createPanel();
        panel.style.display = "block";
        const dashboard = document.getElementById("lapisDashboard");
        const back = document.getElementById("lapisBackDashboard");
        if (dashboard) dashboard.style.display = "none";
        if (back) back.style.display = "none";
        load();
    }

    function close() {
        if (panel) panel.style.display = "none";
        const dashboard = document.getElementById("lapisDashboard");
        if (dashboard) dashboard.style.display = "block";
        if (window.LAPISDashboard && typeof window.LAPISDashboard.refresh === "function") {
            window.LAPISDashboard.refresh();
        }
    }

    window.LAPISReports = { open, close, refresh: load };
})();