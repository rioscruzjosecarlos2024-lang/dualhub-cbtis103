document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 4) {
        window.location.href = '../error.html';
        return;
    }

    document.getElementById('admin-name').textContent = user.nombre_completo;
    document.getElementById('admin-initial').textContent = user.nombre_completo.charAt(0).toUpperCase();

    cargarDashboardAdmin();

    document.getElementById('form-crear-submodulo').addEventListener('submit', async (e) => {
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
            alert('Submódulo creado.');
            cargarDashboardAdmin();
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('form-inscribir-alumno').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await apiFetch('/admin/inscripciones', {
                method: 'POST',
                body: JSON.stringify({
                    id_alumno: parseInt(document.getElementById('ins-alumno').value, 10),
                    id_submodulo: parseInt(document.getElementById('ins-submodulo').value, 10)
                })
            });
            alert('Alumno inscrito correctamente.');
            cargarDashboardAdmin();
        } catch (err) {
            alert(err.message);
        }
    });
});

async function cargarDashboardAdmin() {
    try {
        const res = await apiFetch('/admin/dashboard');

        document.getElementById('kpi-usuarios').textContent = res.kpis.total_usuarios;
        document.getElementById('kpi-alumnos').textContent = res.kpis.total_alumnos;
        document.getElementById('kpi-docentes').textContent = res.kpis.total_docentes;
        document.getElementById('kpi-submodulos').textContent = res.kpis.total_submodulos;

        document.getElementById('tabla-usuarios-admin').innerHTML = res.usuarios.map(u => `
            <tr>
                <td><strong>${u.nombre_completo}</strong></td>
                <td>${u.correo}</td>
                <td>${u.nombre_rol}</td>
                <td>
                    <select class="form-control" style="padding:5px 8px;" onchange="cambiarRol(${u.id_usuario}, this.value)">
                        <option value="1" ${u.id_rol === 1 ? 'selected' : ''}>Alumno</option>
                        <option value="2" ${u.id_rol === 2 ? 'selected' : ''}>Docente</option>
                        <option value="3" ${u.id_rol === 3 ? 'selected' : ''}>Empresa</option>
                        <option value="4" ${u.id_rol === 4 ? 'selected' : ''}>Administrador</option>
                    </select>
                </td>
            </tr>
        `).join('');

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
        `).join('');

        document.getElementById('tabla-inscripciones-admin').innerHTML = res.inscripciones.map(i => `
            <tr>
                <td><strong>${i.nombre_alumno}</strong></td>
                <td>${i.clave_materia}</td>
                <td>${i.nombre_submodulo}</td>
                <td>${i.fecha_inscripcion}</td>
            </tr>
        `).join('');
    } catch (err) {
        console.error('Error admin:', err);
    }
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