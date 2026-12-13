document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_usuario') || sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 2) {
        window.location.href = '../error.html';
        return;
    }

    aplicarDatosCredencialDocente(user);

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
            await subirFotoPerfilDocente(e.target.files[0]);
            e.target.value = '';
        });
    }

    cargarDashboardDocente();

    const formNuevaActividad = document.getElementById('form-nueva-actividad');
    if (formNuevaActividad) {
        formNuevaActividad.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnSubmit = document.getElementById('btn-publicar-actividad');
            btnSubmit.disabled = true;
            btnSubmit.textContent = 'Publicando...';

            const payload = {
                id_submodulo: document.getElementById('act-submodulo').value,
                titulo: document.getElementById('act-titulo').value,
                instrucciones: document.getElementById('act-instrucciones').value,
                fecha_limite: document.getElementById('act-fecha').value
            };

            try {
                await apiFetch('/docente/actividades', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                e.target.reset();
                cargarDashboardDocente();
            } catch (err) {
                alert(err.message);
            } finally {
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Publicar Actividad';
            }
        });
    }
});

function aplicarDatosCredencialDocente(perfil) {
    if (!perfil) return;
    const nombreCompleto = perfil.nombre_completo || 'Docente Tutor';
    const primerNombre = nombreCompleto.split(' ')[0];
    const inicial = primerNombre.charAt(0).toUpperCase();

    const elName = document.getElementById('docente-name');
    const elSaludo = document.getElementById('saludoUsuario');
    const elCredNombre = document.getElementById('cred-nombre');
    const elCredEsp = document.getElementById('cred-especialidad');
    const elCredMat = document.getElementById('cred-matricula');
    const elCredReg = document.getElementById('cred-registro');
    const elCredCorreo = document.getElementById('cred-correo');

    if (elName) elName.textContent = nombreCompleto;
    if (elSaludo) elSaludo.textContent = `Bienvenido, ${primerNombre}`;
    if (elCredNombre) elCredNombre.textContent = nombreCompleto;
    if (elCredEsp) elCredEsp.textContent = perfil.especialidad_puesto || 'Docente Tutor · Área Profesional';
    if (elCredMat) elCredMat.textContent = perfil.matricula_clave || '---';
    if (elCredReg) elCredReg.textContent = perfil.fecha_registro || '---';
    if (elCredCorreo) elCredCorreo.textContent = perfil.correo || '---';

    const topAvatar = document.getElementById('topbar-avatar-btn');
    const credPhoto = document.getElementById('cred-photo-container');

    if (perfil.foto_perfil) {
        if (topAvatar) topAvatar.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
        if (credPhoto) credPhoto.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
    } else {
        if (topAvatar) topAvatar.innerHTML = `<span id="docente-initial">${inicial}</span>`;
        if (credPhoto) credPhoto.innerHTML = `<span id="cred-photo-initial">${inicial}</span>`;
    }
}

async function subirFotoPerfilDocente(archivo) {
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
            aplicarDatosCredencialDocente(actualizado);
        }
    } catch (err) {
        alert(err.message || 'No se pudo actualizar la foto de perfil');
    }
}

async function cargarDashboardDocente() {
    try {
        const res = await apiFetch('/docente/dashboard');

        if (res.perfil) {
            const actual = JSON.parse(sessionStorage.getItem('dualhub_usuario') || '{}');
            const fusionado = { ...actual, ...res.perfil };
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(fusionado));
            aplicarDatosCredencialDocente(fusionado);
        }

        document.getElementById('kpi-submodulos').textContent = res.kpis.submodulos_asignados;
        document.getElementById('kpi-alumnos').textContent = res.kpis.total_alumnos;
        document.getElementById('kpi-pendientes').textContent = res.kpis.por_calificar;
        document.getElementById('kpi-promedio').textContent = res.kpis.promedio_grupo > 0 ? `${res.kpis.promedio_grupo} / 10` : 'S/C';

        const selectSub = document.getElementById('act-submodulo');
        selectSub.innerHTML = res.submodulos.map(s =>
            `<option value="${s.id_submodulo}">${s.clave_materia} - ${s.nombre_submodulo}</option>`
        ).join('') || '<option value="">Sin submódulos asignados</option>';

        const contSub = document.getElementById('lista-submodulos-docente');
        contSub.innerHTML = res.submodulos.map(s => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid #F0ECF8; gap:10px;">
                <div>
                    <strong style="color:var(--rol-primary);">${s.nombre_submodulo}</strong>
                    <div style="font-size:12px; color:var(--text-muted);">${s.clave_materia} &middot; Semestre ${s.semestre}</div>
                </div>
                <span class="badge-status badge-calificado">${s.total_alumnos} alumnos</span>
            </div>
        `).join('') || '<p style="font-size:13px; color:var(--text-muted);">No tienes submódulos asignados todavía.</p>';

        const contAct = document.getElementById('lista-actividades-docente');
        contAct.innerHTML = res.actividades.map(a => `
            <div style="padding:12px 0; border-bottom:1px solid #F0ECF8;">
                <div style="display:flex; justify-content:space-between; font-size:14px; gap:8px;">
                    <strong>${a.titulo}</strong>
                    <span style="font-size:12px; color:var(--rol-secondary); font-weight:700;">Límite: ${a.fecha_limite}</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${a.nombre_submodulo} &mdash; ${a.instrucciones || 'Sin instrucciones adicionales'}</div>
            </div>
        `).join('') || '<p style="font-size:13px; color:var(--text-muted);">No has publicado actividades aún.</p>';

        const tbody = document.getElementById('tabla-entregas-docente');
        tbody.innerHTML = res.entregas.map(e => {
            const urlArchivo = e.ruta_archivo.startsWith('http') ? e.ruta_archivo : `/uploads/${e.ruta_archivo}`;
            const inicialAlu = (e.nombre_alumno || 'A').charAt(0).toUpperCase();
            const avatarHtml = e.foto_alumno
                ? `<div class="table-mini-avatar"><img src="${e.foto_alumno}" alt=""></div>`
                : `<div class="table-mini-avatar">${inicialAlu}</div>`;

            return `
                <tr>
                    <td>
                        <div class="table-user-cell">
                            ${avatarHtml}
                            <div>
                                <strong>${e.nombre_alumno}</strong>
                                <div style="font-size:11px; color:var(--text-muted);">${e.nombre_empresa || 'Sin empresa'} &middot; ${e.correo}</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <strong>${e.titulo_actividad}</strong>
                        <div style="font-size:11px; color:var(--text-muted);">${e.nombre_submodulo}</div>
                    </td>
                    <td>
                        <a href="${urlArchivo}" target="_blank" rel="noopener" style="color:var(--rol-secondary); font-weight:700; text-decoration:none;">
                            Ver archivo &nearr;
                        </a>
                        <div style="font-size:11px; color:var(--text-muted);">${e.fecha_entrega}</div>
                    </td>
                    <td>
                        <span class="badge-status ${e.estado === 'Calificado' ? 'badge-calificado' : 'badge-pendiente'}">${e.estado}</span>
                    </td>
                    <td>
                        <input type="number" step="0.1" min="0" max="10" id="nota-${e.id_entrega}" class="input-dash" style="max-width:95px; padding:7px 10px;" value="${e.calificacion || ''}" placeholder="0 - 10">
                    </td>
                    <td>
                        <button type="button" class="btn-action" style="padding:7px 14px; font-size:0.82rem;" onclick="guardarCalificacion(${e.id_entrega})">Guardar</button>
                    </td>
                </tr>
            `;
        }).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:20px;">Aún no hay entregas de alumnos para revisar.</td></tr>';
    } catch (err) {
        console.error('Error en panel docente:', err);
    }
}

async function guardarCalificacion(idEntrega) {
    const input = document.getElementById(`nota-${idEntrega}`);
    const calificacion = input.value;

    if (calificacion === '' || calificacion < 0 || calificacion > 10) {
        alert('Ingresa una calificación válida entre 0 y 10.');
        return;
    }

    try {
        await apiFetch(`/docente/calificar/${idEntrega}`, {
            method: 'PUT',
            body: JSON.stringify({ calificacion: parseFloat(calificacion) })
        });
        cargarDashboardDocente();
    } catch (err) {
        alert(err.message);
    }
}

function scrollSeccion(idSeccion, btn) {
    document.querySelectorAll('.dash-tab-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const el = document.getElementById(idSeccion);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}