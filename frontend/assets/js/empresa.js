document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_usuario') || sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 3) {
        window.location.href = '../error.html';
        return;
    }

    aplicarDatosCredencialEmpresa(user);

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
            await subirFotoPerfilEmpresa(e.target.files[0]);
            e.target.value = '';
        });
    }

    cargarDashboardEmpresa();

    const formEval = document.getElementById('form-evaluacion-empresa');
    if (formEval) {
        formEval.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnGuardar = document.getElementById('btn-guardar-eval');
            btnGuardar.disabled = true;
            btnGuardar.textContent = 'Guardando...';

            const payload = {
                id_alumno: document.getElementById('eval-alumno').value,
                semana_periodo: document.getElementById('eval-semana').value,
                calificacion: parseFloat(document.getElementById('eval-calificacion').value),
                observaciones: document.getElementById('eval-observaciones').value
            };

            try {
                await apiFetch('/empresa/evaluaciones', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                e.target.reset();
                cargarDashboardEmpresa();
            } catch (err) {
                alert(err.message);
            } finally {
                btnGuardar.disabled = false;
                btnGuardar.textContent = 'Guardar Evaluación';
            }
        });
    }
});

function aplicarDatosCredencialEmpresa(perfil) {
    if (!perfil) return;
    const nombreCompleto = perfil.nombre_completo || 'Instructor Empresa';
    const primerNombre = nombreCompleto.split(' ')[0];
    const inicial = primerNombre.charAt(0).toUpperCase();
    const nombreEmp = perfil.nombre_empresa || 'Sin empresa asignada';

    const elName = document.getElementById('empresa-name');
    const elSaludo = document.getElementById('saludoUsuario');
    const elKicker = document.getElementById('kicker-empresa');
    const elBadgeEmp = document.getElementById('badge-nombre-empresa');
    const elCredNombre = document.getElementById('cred-nombre');
    const elCredEsp = document.getElementById('cred-especialidad');
    const elCredMat = document.getElementById('cred-matricula');
    const elCredReg = document.getElementById('cred-registro');
    const elCredCorreo = document.getElementById('cred-correo');
    const elCredEmpresa = document.getElementById('cred-empresa');

    if (elName) elName.textContent = nombreCompleto;
    if (elSaludo) elSaludo.textContent = `Bienvenido, ${primerNombre}`;
    if (elKicker && perfil.nombre_empresa) elKicker.textContent = `Empresa Receptora · ${perfil.nombre_empresa}`;
    if (elBadgeEmp) elBadgeEmp.textContent = nombreEmp;
    if (elCredNombre) elCredNombre.textContent = nombreCompleto;
    if (elCredEsp) elCredEsp.textContent = perfil.especialidad_puesto || 'Instructor Empresarial';
    if (elCredMat) elCredMat.textContent = perfil.matricula_clave || '---';
    if (elCredReg) elCredReg.textContent = perfil.fecha_registro || '---';
    if (elCredCorreo) elCredCorreo.textContent = perfil.correo || '---';
    if (elCredEmpresa) elCredEmpresa.textContent = nombreEmp;

    const topAvatar = document.getElementById('topbar-avatar-btn');
    const credPhoto = document.getElementById('cred-photo-container');

    if (perfil.foto_perfil) {
        if (topAvatar) topAvatar.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
        if (credPhoto) credPhoto.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
    } else {
        if (topAvatar) topAvatar.innerHTML = `<span id="empresa-initial">${inicial}</span>`;
        if (credPhoto) credPhoto.innerHTML = `<span id="cred-photo-initial">${inicial}</span>`;
    }
}

async function subirFotoPerfilEmpresa(archivo) {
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
            aplicarDatosCredencialEmpresa(actualizado);
        }
    } catch (err) {
        alert(err.message || 'No se pudo actualizar la foto de perfil');
    }
}

async function cargarDashboardEmpresa() {
    try {
        const res = await apiFetch('/empresa/dashboard');

        if (res.perfil) {
            const actual = JSON.parse(sessionStorage.getItem('dualhub_usuario') || '{}');
            const fusionado = { ...actual, ...res.perfil };
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(fusionado));
            aplicarDatosCredencialEmpresa(fusionado);
        }

        const alertaSinEmp = document.getElementById('alerta-sin-empresa');
        if (alertaSinEmp) {
            alertaSinEmp.style.display = res.sin_empresa ? 'block' : 'none';
        }

        document.getElementById('kpi-alumnos').textContent = res.kpis.alumnos_activos;
        document.getElementById('kpi-avance').textContent = `${res.kpis.avance_promedio}%`;
        document.getElementById('kpi-evidencias').textContent = res.kpis.evidencias_totales;
        document.getElementById('kpi-promedio').textContent = res.kpis.promedio_global > 0 ? `${res.kpis.promedio_global} / 10` : 'S/C';

        const selectAlumno = document.getElementById('eval-alumno');
        if (selectAlumno) {
            selectAlumno.innerHTML = res.alumnos.map(al =>
                `<option value="${al.id_usuario}">${al.nombre_completo} (${al.matricula_clave || 'DUAL'})</option>`
            ).join('') || '<option value="">Sin alumnos asignados a tu empresa</option>';
        }

        const tbodyAlumnos = document.getElementById('tabla-alumnos-empresa');
        tbodyAlumnos.innerHTML = res.alumnos.map(al => {
            const inicialAlu = (al.nombre_completo || 'A').charAt(0).toUpperCase();
            const avatarHtml = al.foto_perfil
                ? `<div class="table-mini-avatar"><img src="${al.foto_perfil}" alt=""></div>`
                : `<div class="table-mini-avatar">${inicialAlu}</div>`;

            return `
                <tr>
                    <td>
                        <div class="table-user-cell">
                            ${avatarHtml}
                            <div>
                                <strong>${al.nombre_completo}</strong>
                                <div style="font-size:11px; color:var(--text-muted);">${al.matricula_clave || '---'} &middot; ${al.correo}</div>
                            </div>
                        </div>
                    </td>
                    <td>${al.submodulos_inscritos} activos</td>
                    <td>${al.actividades_entregadas} / ${al.total_actividades}</td>
                    <td>
                        <div class="progress-bar-bg" style="margin-top:0; margin-bottom:4px;"><div class="progress-bar-fill" style="width:${al.porcentaje_avance}%;"></div></div>
                        <strong>${al.porcentaje_avance}%</strong>
                    </td>
                    <td><strong>${al.promedio !== null ? `${al.promedio} / 10` : 'Pendiente'}</strong></td>
                </tr>
            `;
        }).join('') || '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">No hay alumnos asignados a tu empresa actualmente.</td></tr>';

        const tbodyEval = document.getElementById('tabla-historial-evaluaciones');
        if (tbodyEval) {
            const evaluaciones = res.evaluaciones || [];
            tbodyEval.innerHTML = evaluaciones.map(ev => `
                <tr>
                    <td>
                        <strong>${ev.nombre_alumno}</strong>
                        <div style="font-size:11px; color:var(--text-muted);">${ev.matricula_clave || ''}</div>
                    </td>
                    <td><strong>${ev.semana_periodo}</strong></td>
                    <td><span class="badge-status badge-calificado">${ev.calificacion} / 10</span></td>
                    <td>${ev.observaciones}</td>
                    <td>${ev.fecha_registro}</td>
                </tr>
            `).join('') || '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">Aún no has registrado evaluaciones prácticas.</td></tr>';
        }

        const tbodyEv = document.getElementById('tabla-evidencias-empresa');
        tbodyEv.innerHTML = res.evidencias.map(ev => {
            const urlArchivo = ev.ruta_archivo.startsWith('http') ? ev.ruta_archivo : `/uploads/${ev.ruta_archivo}`;
            return `
                <tr>
                    <td><strong>${ev.nombre_alumno}</strong></td>
                    <td>${ev.nombre_submodulo}</td>
                    <td>${ev.titulo_actividad}</td>
                    <td>${ev.fecha_entrega}</td>
                    <td><span class="badge-status ${ev.estado === 'Calificado' ? 'badge-calificado' : 'badge-entregado'}">${ev.estado}</span></td>
                    <td><a href="${urlArchivo}" target="_blank" rel="noopener" style="color:var(--rol-secondary); font-weight:700; text-decoration:none;">Consultar &nearr;</a></td>
                </tr>
            `;
        }).join('') || '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--text-muted);">Sin evidencias registradas por tus alumnos aún.</td></tr>';
    } catch (err) {
        console.error('Error portal empresa:', err);
    }
}

function scrollSeccion(idSeccion, btn) {
    document.querySelectorAll('.dash-tab-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const el = document.getElementById(idSeccion);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}