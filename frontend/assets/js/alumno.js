let datosAlumno = { submodulos: [], actividades: [] };

document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 1) {
        window.location.href = '../error.html';
        return;
    }

    const primerNombre = user.nombre_completo.split(' ')[0];
    document.getElementById('welcome-user-name').textContent = `Hola, ${primerNombre}`;
    document.getElementById('user-role-label').textContent = user.nombre_rol || 'Alumno DUAL';
    document.getElementById('user-initial').textContent = primerNombre.charAt(0).toUpperCase();

    cargarPanelAlumno();

    const searchInput = document.getElementById('search-submodulo');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            renderizarTarjetasSubmodulos(e.target.value.toLowerCase());
        });
    }

    const formEntrega = document.getElementById('form-subir-evidencia');
    if (formEntrega) {
        formEntrega.addEventListener('submit', async (e) => {
            e.preventDefault();
            const idActividad = document.getElementById('entrega-id-actividad').value;
            const fileInput = document.getElementById('archivo-evidencia');

            if (!fileInput.files.length) return;

            const formData = new FormData();
            formData.append('id_actividad', idActividad);
            formData.append('archivo', fileInput.files[0]);

            try {
                await apiFetch('/entregas', {
                    method: 'POST',
                    body: formData
                });
                cerrarModalEntrega();
                formEntrega.reset();
                cargarPanelAlumno();
            } catch (err) {
                alert(err.message);
            }
        });
    }
});

async function cargarPanelAlumno() {
    try {
        const res = await apiFetch('/alumno/dashboard');
        datosAlumno = res;

        document.getElementById('kpi-asignaturas').textContent = res.kpis.asignaturas_activas;
        document.getElementById('kpi-pendientes').textContent = res.kpis.actividades_pendientes;
        document.getElementById('kpi-promedio').textContent = res.kpis.promedio_general > 0 ? `${res.kpis.promedio_general} / 10` : 'S/C';
        document.getElementById('kpi-acreditacion').textContent = `${res.kpis.acreditacion}%`;
        document.getElementById('kpi-acreditacion-bar').style.width = `${res.kpis.acreditacion}%`;

        renderizarResumenInicio();
        renderizarTarjetasSubmodulos();
        renderizarPanelAvance();
    } catch (err) {
        console.error('Error cargando dashboard:', err);
    }
}

function renderizarResumenInicio() {
    const contAsig = document.getElementById('list-asignaturas-resumen');
    const contAct = document.getElementById('list-proximas-actividades');

    if (datosAlumno.submodulos.length === 0) {
        contAsig.innerHTML = '<p style="font-size:13px; color:var(--text-muted);">Aún no tienes asignaturas inscritas por el administrador.</p>';
    } else {
        contAsig.innerHTML = datosAlumno.submodulos.map(s => `
            <div style="margin-bottom: 16px;">
                <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:600; margin-bottom:6px;">
                    <span>${s.nombre_submodulo}</span>
                    <span style="color:var(--secondary-color);">${s.porcentaje}%</span>
                </div>
                <div class="progress-track" style="margin-top:0;">
                    <div class="progress-fill" style="width:${s.porcentaje}%;"></div>
                </div>
            </div>
        `).join('');
    }

    if (datosAlumno.actividades.length === 0) {
        contAct.innerHTML = '<p style="font-size:13px; color:var(--text-muted);">No hay actividades registradas todavía.</p>';
    } else {
        contAct.innerHTML = datosAlumno.actividades.slice(0, 4).map(a => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #F0ECF8;">
                <div>
                    <div style="font-size:13px; font-weight:600; color:var(--text-dark);">${a.titulo}</div>
                    <div style="font-size:12px; color:var(--text-muted);">${a.nombre_submodulo} &middot; Vence: ${a.fecha_limite}</div>
                </div>
                <button type="button" class="link-action" onclick="switchView('view-submodulos', 'Módulo de submódulos')">Ver &rarr;</button>
            </div>
        `).join('');
    }
}

function renderizarTarjetasSubmodulos(filtro = '') {
    const grid = document.getElementById('grid-submodulos');
    const filtrados = datosAlumno.submodulos.filter(s =>
        s.nombre_submodulo.toLowerCase().includes(filtro) ||
        s.clave_materia.toLowerCase().includes(filtro)
    );

    if (filtrados.length === 0) {
        grid.innerHTML = '<p style="font-size:14px; color:var(--text-muted);">No se encontraron submódulos.</p>';
        return;
    }

    grid.innerHTML = filtrados.map(sub => {
        const acts = datosAlumno.actividades.filter(a => a.id_submodulo === sub.id_submodulo);
        const estadoBadge = sub.porcentaje === 100
            ? '<span style="background:var(--success-bg); color:var(--success-text); padding:3px 10px; border-radius:12px; font-size:11px; font-weight:600;">Acreditado</span>'
            : '<span style="background:var(--bg-banner-soft); color:var(--secondary-color); padding:3px 10px; border-radius:12px; font-size:11px; font-weight:600;">En progreso</span>';

        const listaActsHtml = acts.length === 0
            ? '<p style="font-size:12px; color:var(--text-muted); margin-top:12px;">Sin actividades asignadas.</p>'
            : acts.map(a => `
                <div style="margin-top:14px; padding-top:12px; border-top:1px solid #F0ECF8; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                        <div style="font-size:13px; font-weight:600;">${a.titulo}</div>
                        <div style="font-size:11px; color:var(--text-muted);">Límite: ${a.fecha_limite}</div>
                    </div>
                    ${a.id_entrega
                        ? `<span style="font-size:11px; font-weight:600; color:var(--success-text);">${a.estado}</span>`
                        : `<button type="button" class="btn-primary-sm" onclick="abrirModalEntrega(${a.id_actividad}, '${a.titulo.replace(/'/g, "\\'")}', '${a.instrucciones.replace(/'/g, "\\'")}')">Entregar actividad</button>`
                    }
                </div>
            `).join('');

        return `
            <div class="panel-card">
                <div style="margin-bottom:10px;">${estadoBadge}</div>
                <h3 class="panel-card-title" style="margin-bottom:4px;">${sub.nombre_submodulo}</h3>
                <div style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">${sub.clave_materia} &middot; Docente: ${sub.nombre_docente}</div>
                <div class="progress-track"><div class="progress-fill" style="width:${sub.porcentaje}%;"></div></div>
                <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">${sub.porcentaje}% completado</div>
                ${listaActsHtml}
            </div>
        `;
    }).join('');
}

function renderizarPanelAvance() {
    const contCal = document.getElementById('list-calificaciones-asignatura');
    const contAcred = document.getElementById('box-avance-acreditacion');
    const contEst = document.getElementById('list-estados-actividades');

    contCal.innerHTML = datosAlumno.submodulos.map(s => `
        <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid #F0ECF8; font-size:14px;">
            <span>${s.nombre_submodulo}</span>
            <strong style="color:var(--primary-color);">${s.promedio !== null ? s.promedio : 'Pendiente'}</strong>
        </div>
    `).join('') || '<p style="font-size:13px; color:var(--text-muted);">Sin asignaturas.</p>';

    contAcred.innerHTML = `
        <div style="font-size:32px; font-weight:700; color:var(--primary-color);">${datosAlumno.kpis.acreditacion}%</div>
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:12px;">Avance acumulado en tus submódulos inscritos.</p>
        <div class="progress-track"><div class="progress-fill" style="width:${datosAlumno.kpis.acreditacion}%;"></div></div>
    `;

    contEst.innerHTML = datosAlumno.actividades.map(a => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #F0ECF8; font-size:13px;">
            <div>
                <strong>${a.titulo}</strong> <span style="color:var(--text-muted);">(${a.nombre_submodulo})</span>
            </div>
            <div>
                <span style="font-weight:600; color:${a.id_entrega ? 'var(--success-text)' : 'var(--warning-text)'};">
                    ${a.estado || 'Pendiente'}
                </span>
                ${a.estado === 'Calificado' ? ` &middot; <strong>${a.calificacion}/10</strong>` : ''}
            </div>
        </div>
    `).join('') || '<p style="font-size:13px; color:var(--text-muted);">Sin actividades registradas.</p>';
}

function abrirModalEntrega(idActividad, titulo, instrucciones) {
    document.getElementById('entrega-id-actividad').value = idActividad;
    document.getElementById('modal-actividad-titulo').textContent = titulo;
    document.getElementById('modal-actividad-instrucciones').textContent = instrucciones;
    document.getElementById('modal-entrega').classList.add('open');
}