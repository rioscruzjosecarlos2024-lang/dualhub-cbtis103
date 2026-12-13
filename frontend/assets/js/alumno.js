let datosAlumno = { perfil: null, submodulos: [], actividades: [], evaluaciones_empresa: [] };

document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_usuario') || sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 1) {
        window.location.href = '../error.html';
        return;
    }

    aplicarDatosCredencial(user);

    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            sessionStorage.removeItem('dualhub_token');
            sessionStorage.removeItem('dualhub_usuario');
            sessionStorage.removeItem('dualhub_user');
            window.location.href = '../login.html';
        });
    }

    const inputFoto = document.getElementById('input-foto-perfil');
    const btnFoto = document.getElementById('btn-cambiar-foto');
    const btnTopAvatar = document.getElementById('topbar-avatar-btn');

    if (btnFoto && inputFoto) {
        btnFoto.addEventListener('click', () => inputFoto.click());
    }
    if (btnTopAvatar && inputFoto) {
        btnTopAvatar.addEventListener('click', () => inputFoto.click());
    }
    if (inputFoto) {
        inputFoto.addEventListener('change', async (e) => {
            if (!e.target.files.length) return;
            await subirFotoPerfil(e.target.files[0]);
            e.target.value = '';
        });
    }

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
            const btnSubmit = document.getElementById('btn-submit-evidencia');

            if (!fileInput.files.length) return;

            btnSubmit.disabled = true;
            btnSubmit.textContent = 'Subiendo...';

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
            } finally {
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Subir Evidencia';
            }
        });
    }
});

function aplicarDatosCredencial(perfil) {
    if (!perfil) return;
    const nombreCompleto = perfil.nombre_completo || 'Alumno DUAL';
    const primerNombre = nombreCompleto.split(' ')[0];
    const inicial = primerNombre.charAt(0).toUpperCase();

    const elWelcome = document.getElementById('welcome-user-name');
    const elRole = document.getElementById('user-role-label');
    const elCredNombre = document.getElementById('cred-nombre');
    const elCredEsp = document.getElementById('cred-especialidad');
    const elCredMat = document.getElementById('cred-matricula');
    const elCredReg = document.getElementById('cred-registro');
    const elCredCorreo = document.getElementById('cred-correo');
    const elCredEmpresa = document.getElementById('cred-empresa');
    const elCredInstructor = document.getElementById('cred-instructor');

    if (elWelcome) elWelcome.textContent = `Hola, ${primerNombre}`;
    if (elRole) elRole.textContent = perfil.nombre_rol || 'Alumno DUAL';
    if (elCredNombre) elCredNombre.textContent = nombreCompleto;
    if (elCredEsp) elCredEsp.textContent = perfil.especialidad_puesto || 'Alumno en Formación Dual';
    if (elCredMat) elCredMat.textContent = perfil.matricula_clave || '---';
    if (elCredReg) elCredReg.textContent = perfil.fecha_registro || '---';
    if (elCredCorreo) elCredCorreo.textContent = perfil.correo || '---';
    if (elCredEmpresa) elCredEmpresa.textContent = perfil.nombre_empresa || 'Sin asignar';
    if (elCredInstructor) elCredInstructor.textContent = perfil.instructor_empresa || 'Por asignar';

    const topAvatar = document.getElementById('topbar-avatar-btn');
    const credPhoto = document.getElementById('cred-photo-container');

    if (perfil.foto_perfil) {
        if (topAvatar) topAvatar.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
        if (credPhoto) credPhoto.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
    } else {
        if (topAvatar) topAvatar.innerHTML = `<span id="user-initial">${inicial}</span>`;
        if (credPhoto) credPhoto.innerHTML = `<span id="cred-photo-initial">${inicial}</span>`;
    }
}

async function subirFotoPerfil(archivo) {
    const formData = new FormData();
    formData.append('foto', archivo);

    try {
        const res = await apiFetch('/perfil/foto', {
            method: 'POST',
            body: formData
        });
        if (res.usuario) {
            const actual = JSON.parse(sessionStorage.getItem('dualhub_usuario') || '{}');
            const actualizado = { ...actual, ...res.usuario };
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(actualizado));
            aplicarDatosCredencial(actualizado);
        }
    } catch (err) {
        alert(err.message || 'No se pudo actualizar la foto de perfil');
    }
}

async function cargarPanelAlumno() {
    try {
        const res = await apiFetch('/alumno/dashboard');
        datosAlumno = res;

        if (res.perfil) {
            const actual = JSON.parse(sessionStorage.getItem('dualhub_usuario') || '{}');
            const fusionado = { ...actual, ...res.perfil };
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(fusionado));
            aplicarDatosCredencial(fusionado);
        }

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
                    <span style="color:var(--rol-primary);">${s.porcentaje}%</span>
                </div>
                <div class="progress-bar-bg" style="margin-top:0;">
                    <div class="progress-bar-fill" style="width:${s.porcentaje}%;"></div>
                </div>
            </div>
        `).join('');
    }

    if (datosAlumno.actividades.length === 0) {
        contAct.innerHTML = '<p style="font-size:13px; color:var(--text-muted);">No hay actividades registradas todavía.</p>';
    } else {
        contAct.innerHTML = datosAlumno.actividades.slice(0, 5).map(a => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid #F0ECF8; gap:10px;">
                <div>
                    <div style="font-size:13px; font-weight:700; color:var(--text-dark);">${a.titulo}</div>
                    <div style="font-size:12px; color:var(--text-muted);">${a.nombre_submodulo} &middot; Vence: ${a.fecha_limite}</div>
                </div>
                <button type="button" class="btn-action btn-action-outline" style="padding:6px 14px; font-size:0.8rem;" onclick="irASubmodulos()">Ver &rarr;</button>
            </div>
        `).join('');
    }
}

function irASubmodulos() {
    const btn = document.querySelector('.dash-tab-btn[data-view="view-submodulos"]');
    switchView('view-submodulos', btn, 'Submódulos inscritos y entrega directa de evidencias.');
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
            ? '<span class="badge-status badge-calificado">Acreditado</span>'
            : '<span class="badge-status badge-entregado">En progreso</span>';

        const listaActsHtml = acts.length === 0
            ? '<p style="font-size:12px; color:var(--text-muted); margin-top:12px;">Sin actividades asignadas.</p>'
            : acts.map(a => {
                const enlaceArchivo = a.ruta_archivo
                    ? `<a href="${a.ruta_archivo}" target="_blank" rel="noopener" style="font-size:11px; color:var(--rol-primary); font-weight:700; text-decoration:underline; display:block; margin-top:2px;">Ver archivo entregado</a>`
                    : '';

                return `
                    <div style="margin-top:14px; padding-top:12px; border-top:1px solid #F0ECF8; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div>
                            <div style="font-size:13px; font-weight:700;">${a.titulo}</div>
                            <div style="font-size:11px; color:var(--text-muted);">Límite: ${a.fecha_limite}</div>
                            ${enlaceArchivo}
                        </div>
                        ${a.id_entrega
                            ? `<span class="badge-status ${a.estado === 'Calificado' ? 'badge-calificado' : 'badge-entregado'}">${a.estado}${a.estado === 'Calificado' ? ` (${a.calificacion})` : ''}</span>`
                            : `<button type="button" class="btn-action" style="padding:7px 14px; font-size:0.82rem;" onclick="abrirModalEntrega(${a.id_actividad}, '${a.titulo.replace(/'/g, "\\'")}', '${(a.instrucciones || '').replace(/'/g, "\\'")}')">Entregar</button>`
                        }
                    </div>
                `;
            }).join('');

        return `
            <div class="stat-card" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div>
                    <div style="margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
                        ${estadoBadge}
                        <span style="font-size:11px; font-weight:700; color:var(--text-muted);">${sub.clave_materia}</span>
                    </div>
                    <h3 style="font-family:var(--font-display); font-size:1.3rem; font-weight:800; text-transform:uppercase; color:var(--rol-primary); margin-bottom:4px;">${sub.nombre_submodulo}</h3>
                    <div style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">Docente: ${sub.nombre_docente}</div>
                    <div class="progress-bar-bg" style="margin-top:0;"><div class="progress-bar-fill" style="width:${sub.porcentaje}%;"></div></div>
                    <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">${sub.porcentaje}% completado</div>
                </div>
                <div>${listaActsHtml}</div>
            </div>
        `;
    }).join('');
}

function renderizarPanelAvance() {
    const contCal = document.getElementById('list-calificaciones-asignatura');
    const contEvalEmp = document.getElementById('list-evaluaciones-empresa');
    const contEst = document.getElementById('list-estados-actividades');

    contCal.innerHTML = datosAlumno.submodulos.map(s => `
        <div style="display:flex; justify-content:space-between; padding:11px 0; border-bottom:1px solid #F0ECF8; font-size:14px;">
            <span>${s.nombre_submodulo}</span>
            <strong style="color:var(--rol-primary);">${s.promedio !== null ? `${s.promedio} / 10` : 'Pendiente'}</strong>
        </div>
    `).join('') || '<p style="font-size:13px; color:var(--text-muted);">Sin asignaturas.</p>';

    const evals = datosAlumno.evaluaciones_empresa || [];
    contEvalEmp.innerHTML = evals.length === 0
        ? '<p style="font-size:13px; color:var(--text-muted);">Aún no tienes evaluaciones registradas por tu empresa receptora.</p>'
        : evals.map(ev => `
            <div style="padding:12px 0; border-bottom:1px solid #F0ECF8;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <strong style="font-size:13px; color:var(--rol-primary);">${ev.semana_periodo} &middot; ${ev.nombre_empresa}</strong>
                    <span class="badge-status badge-calificado">${ev.calificacion} / 10</span>
                </div>
                <p style="font-size:12px; color:var(--text-dark); margin:0;">${ev.observaciones}</p>
                <span style="font-size:11px; color:var(--text-muted);">${ev.fecha_registro}</span>
            </div>
        `).join('');

    contEst.innerHTML = datosAlumno.actividades.map(a => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:11px 0; border-bottom:1px solid #F0ECF8; font-size:13px; flex-wrap:wrap; gap:8px;">
            <div>
                <strong>${a.titulo}</strong> <span style="color:var(--text-muted);">(${a.nombre_submodulo})</span>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
                ${a.ruta_archivo ? `<a href="${a.ruta_archivo}" target="_blank" rel="noopener" style="font-size:12px; font-weight:700; color:var(--rol-primary);">Archivo &nearr;</a>` : ''}
                <span class="badge-status ${a.estado === 'Calificado' ? 'badge-calificado' : (a.id_entrega ? 'badge-entregado' : 'badge-pendiente')}">
                    ${a.estado || 'Pendiente'}
                </span>
                ${a.estado === 'Calificado' ? `<strong>${a.calificacion}/10</strong>` : ''}
            </div>
        </div>
    `).join('') || '<p style="font-size:13px; color:var(--text-muted);">Sin actividades registradas.</p>';
}

function abrirModalEntrega(idActividad, titulo, instrucciones) {
    document.getElementById('entrega-id-actividad').value = idActividad;
    document.getElementById('modal-actividad-titulo').textContent = titulo;
    document.getElementById('modal-actividad-instrucciones').textContent = instrucciones || 'Adjunta tu archivo de evidencia correspondiente.';
    document.getElementById('modal-entrega').classList.add('open');
}

function cerrarModalEntrega() {
    const modal = document.getElementById('modal-entrega');
    if (modal) modal.classList.remove('open');
}

function switchView(viewId, tabBtn, subtitleText) {
    document.querySelectorAll('.dashboard-view').forEach(v => {
        v.style.display = v.id === viewId ? 'block' : 'none';
    });
    document.querySelectorAll('.dash-tab-btn').forEach(b => b.classList.remove('active'));
    if (tabBtn) tabBtn.classList.add('active');
    if (subtitleText) {
        const sub = document.getElementById('view-subtitle-label');
        if (sub) sub.textContent = subtitleText;
    }
}