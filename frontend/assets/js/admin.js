let datosAdmin = { usuarios: [], empresas: [], submodulos: [], inscripciones: [] };

document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_usuario') || sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 4) {
        window.location.href = '../error.html';
        return;
    }

    aplicarDatosCredencialAdmin(user);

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
            await subirFotoPerfilAdmin(e.target.files[0]);
            e.target.value = '';
        });
    }

    cargarDashboardAdmin();

    const searchUsuario = document.getElementById('search-usuario-admin');
    if (searchUsuario) {
        searchUsuario.addEventListener('input', (e) => {
            renderizarTablaUsuarios(e.target.value.toLowerCase());
        });
    }

    const formEmpresa = document.getElementById('form-crear-empresa');
    if (formEmpresa) {
        formEmpresa.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('btn-crear-empresa');
            btn.disabled = true;
            btn.textContent = 'Agregando...';
            try {
                await apiFetch('/admin/empresas', {
                    method: 'POST',
                    body: JSON.stringify({
                        nombre_empresa: document.getElementById('emp-nombre-nueva').value
                    })
                });
                e.target.reset();
                cargarDashboardAdmin();
            } catch (err) {
                alert(err.message);
            } finally {
                btn.disabled = false;
                btn.textContent = 'Agregar Empresa';
            }
        });
    }

    const formSubmodulo = document.getElementById('form-crear-submodulo');
    if (formSubmodulo) {
        formSubmodulo.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiFetch('/admin/submodulos', {
                    method: 'POST',
                    body: JSON.stringify({
                        clave_materia: document.getElementById('sub-clave').value,
                        nombre_submodulo: document.getElementById('sub-nombre').value,
                        semestre: parseInt(document.getElementById('sub-semestre').value, 10),
                        id_docente: parseInt(document.getElementById('sub-docente').value, 10)
                    })
                });
                e.target.reset();
                cargarDashboardAdmin();
            } catch (err) {
                alert(err.message);
            }
        });
    }

    const formInscribir = document.getElementById('form-inscribir-alumno');
    if (formInscribir) {
        formInscribir.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await apiFetch('/admin/inscripciones', {
                    method: 'POST',
                    body: JSON.stringify({
                        id_alumno: parseInt(document.getElementById('ins-alumno').value, 10),
                        id_submodulo: parseInt(document.getElementById('ins-submodulo').value, 10)
                    })
                });
                cargarDashboardAdmin();
            } catch (err) {
                alert(err.message);
            }
        });
    }
});

function aplicarDatosCredencialAdmin(perfil) {
    if (!perfil) return;
    const nombreCompleto = perfil.nombre_completo || 'Coordinación Dual CBTis 103';
    const primerNombre = nombreCompleto.split(' ')[0];
    const inicial = primerNombre.charAt(0).toUpperCase();

    const elName = document.getElementById('admin-name');
    const elSaludo = document.getElementById('saludoUsuario');
    const elCredNombre = document.getElementById('cred-nombre');
    const elCredEsp = document.getElementById('cred-especialidad');
    const elCredMat = document.getElementById('cred-matricula');
    const elCredReg = document.getElementById('cred-registro');
    const elCredCorreo = document.getElementById('cred-correo');

    if (elName) elName.textContent = nombreCompleto;
    if (elSaludo) elSaludo.textContent = `Bienvenido, ${primerNombre}`;
    if (elCredNombre) elCredNombre.textContent = nombreCompleto;
    if (elCredEsp) elCredEsp.textContent = perfil.especialidad_puesto || 'Coordinación Académica Dual';
    if (elCredMat) elCredMat.textContent = perfil.matricula_clave || 'ADM-103-001';
    if (elCredReg) elCredReg.textContent = perfil.fecha_registro || '---';
    if (elCredCorreo) elCredCorreo.textContent = perfil.correo || '---';

    const topAvatar = document.getElementById('topbar-avatar-btn');
    const credPhoto = document.getElementById('cred-photo-container');

    if (perfil.foto_perfil) {
        if (topAvatar) topAvatar.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
        if (credPhoto) credPhoto.innerHTML = `<img src="${perfil.foto_perfil}" alt="Foto de perfil">`;
    } else {
        if (topAvatar) topAvatar.innerHTML = `<span id="admin-initial">${inicial}</span>`;
        if (credPhoto) credPhoto.innerHTML = `<span id="cred-photo-initial">${inicial}</span>`;
    }
}

async function subirFotoPerfilAdmin(archivo) {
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
            aplicarDatosCredencialAdmin(actualizado);
        }
    } catch (err) {
        alert(err.message || 'No se pudo actualizar la foto de perfil');
    }
}

async function cargarDashboardAdmin() {
    try {
        const res = await apiFetch('/admin/dashboard');
        datosAdmin = res;

        if (res.perfil) {
            const actual = JSON.parse(sessionStorage.getItem('dualhub_usuario') || '{}');
            const fusionado = { ...actual, ...res.perfil };
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(fusionado));
            aplicarDatosCredencialAdmin(fusionado);
        }

        document.getElementById('kpi-usuarios').textContent = res.kpis.total_usuarios;
        document.getElementById('kpi-alumnos').textContent = res.kpis.total_alumnos;
        document.getElementById('kpi-empresas').textContent = res.kpis.total_empresas;
        document.getElementById('kpi-submodulos').textContent = res.kpis.total_submodulos;

        document.getElementById('tabla-empresas-admin').innerHTML = (res.empresas || []).map(emp => `
            <tr>
                <td><strong>#${emp.id_empresa}</strong></td>
                <td><span class="badge-status badge-empresa">${emp.nombre_empresa}</span></td>
                <td><strong>${emp.total_alumnos}</strong> estudiantes</td>
                <td><strong>${emp.total_instructores}</strong> instructores</td>
            </tr>
        `).join('') || '<tr><td colspan="4" style="text-align:center;">Sin empresas registradas.</td></tr>';

        renderizarTablaUsuarios();

        const docentes = res.usuarios.filter(u => u.id_rol === 2);
        const alumnos = res.usuarios.filter(u => u.id_rol === 1);

        document.getElementById('sub-docente').innerHTML = docentes.map(d =>
            `<option value="${d.id_usuario}">${d.nombre_completo}</option>`
        ).join('') || '<option value="">Sin docentes registrados</option>';

        document.getElementById('ins-alumno').innerHTML = alumnos.map(a =>
            `<option value="${a.id_usuario}">${a.nombre_completo}</option>`
        ).join('') || '<option value="">Sin alumnos registrados</option>';

        document.getElementById('ins-submodulo').innerHTML = res.submodulos.map(s =>
            `<option value="${s.id_submodulo}">${s.clave_materia} - ${s.nombre_submodulo}</option>`
        ).join('') || '<option value="">Sin submódulos</option>';

        document.getElementById('tabla-submodulos-admin').innerHTML = res.submodulos.map(s => `
            <tr>
                <td><strong>${s.clave_materia}</strong></td>
                <td>${s.nombre_submodulo}</td>
                <td>${s.semestre}°</td>
                <td>${s.nombre_docente}</td>
                <td>${s.total_inscritos}</td>
            </tr>
        `).join('') || '<tr><td colspan="5" style="text-align:center;">No hay submódulos registrados.</td></tr>';

        document.getElementById('tabla-inscripciones-admin').innerHTML = res.inscripciones.map(i => `
            <tr>
                <td><strong>${i.nombre_alumno}</strong></td>
                <td>${i.clave_materia}</td>
                <td>${i.nombre_submodulo}</td>
            </tr>
        `).join('') || '<tr><td colspan="3" style="text-align:center;">No hay inscripciones registradas.</td></tr>';
    } catch (err) {
        console.error('Error admin:', err);
    }
}

function renderizarTablaUsuarios(filtro = '') {
    const empresas = datosAdmin.empresas || [];
    const filtrados = (datosAdmin.usuarios || []).filter(u =>
        u.nombre_completo.toLowerCase().includes(filtro) ||
        u.correo.toLowerCase().includes(filtro) ||
        (u.matricula_clave || '').toLowerCase().includes(filtro)
    );

    document.getElementById('tabla-usuarios-admin').innerHTML = filtrados.map(u => {
        const inicialUsr = (u.nombre_completo || 'U').charAt(0).toUpperCase();
        const avatarHtml = u.foto_perfil
            ? `<div class="table-mini-avatar"><img src="${u.foto_perfil}" alt=""></div>`
            : `<div class="table-mini-avatar">${inicialUsr}</div>`;

        const opcionesEmpresas = empresas.map(emp =>
            `<option value="${emp.id_empresa}" ${u.id_empresa === emp.id_empresa ? 'selected' : ''}>${emp.nombre_empresa}</option>`
        ).join('');

        const selectorEmpresa = (u.id_rol === 1 || u.id_rol === 3)
            ? `<select class="input-dash" style="padding:6px 10px; min-width:165px;" onchange="asignarEmpresa(${u.id_usuario}, this.value)">
                   <option value="">-- Sin empresa --</option>
                   ${opcionesEmpresas}
               </select>`
            : `<span style="font-size:12px; color:var(--text-muted);">No aplica</span>`;

        return `
            <tr>
                <td>
                    <div class="table-user-cell">
                        ${avatarHtml}
                        <div>
                            <strong>${u.nombre_completo}</strong>
                            <div style="font-size:11px; color:var(--text-muted);">${u.matricula_clave || '---'}</div>
                        </div>
                    </div>
                </td>
                <td>${u.correo}</td>
                <td>
                    <select class="input-dash" style="padding:6px 10px; min-width:140px;" onchange="cambiarRol(${u.id_usuario}, this.value)">
                        <option value="1" ${u.id_rol === 1 ? 'selected' : ''}>Alumno</option>
                        <option value="2" ${u.id_rol === 2 ? 'selected' : ''}>Docente</option>
                        <option value="3" ${u.id_rol === 3 ? 'selected' : ''}>Empresa</option>
                        <option value="4" ${u.id_rol === 4 ? 'selected' : ''}>Administrador</option>
                    </select>
                </td>
                <td>${selectorEmpresa}</td>
            </tr>
        `;
    }).join('') || '<tr><td colspan="4" style="text-align:center;">Sin usuarios registrados.</td></tr>';
}

async function cambiarRol(idUsuario, nuevoRol) {
    try {
        await apiFetch(`/admin/usuarios/${idUsuario}/rol`, {
            method: 'PUT',
            body: JSON.stringify({ id_rol: parseInt(nuevoRol, 10) })
        });
        cargarDashboardAdmin();
    } catch (err) {
        alert(err.message);
    }
}

async function asignarEmpresa(idUsuario, idEmpresa) {
    try {
        await apiFetch(`/admin/usuarios/${idUsuario}/empresa`, {
            method: 'PUT',
            body: JSON.stringify({
                id_empresa: idEmpresa ? parseInt(idEmpresa, 10) : null
            })
        });
        cargarDashboardAdmin();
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