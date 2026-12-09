document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 2) {
        window.location.href = '../error.html';
        return;
    }

    const primerNombre = user.nombre_completo.split(' ')[0];
    document.getElementById('docente-name').textContent = user.nombre_completo;
    document.getElementById('docente-initial').textContent = primerNombre.charAt(0).toUpperCase();

    cargarDashboardDocente();

    document.getElementById('form-nueva-actividad').addEventListener('submit', async (e) => {
        e.preventDefault();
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
            alert('Actividad publicada correctamente.');
            cargarDashboardDocente();
        } catch (err) {
            alert(err.message);
        }
    });
});

async function cargarDashboardDocente() {
    try {
        const res = await apiFetch('/docente/dashboard');

        document.getElementById('kpi-submodulos').textContent = res.kpis.submodulos_asignados;
        document.getElementById('kpi-alumnos').textContent = res.kpis.total_alumnos;
        document.getElementById('kpi-pendientes').textContent = res.kpis.por_calificar;
        document.getElementById('kpi-promedio').textContent = res.kpis.promedio_grupo > 0 ? `${res.kpis.promedio_grupo} / 10` : 'S/C';

        const selectSub = document.getElementById('act-submodulo');
        selectSub.innerHTML = res.submodulos.map(s =>
            `<option value="${s.id_submodulo}">${s.clave_materia} - ${s.nombre_submodulo}</option>`
        ).join('');

        const contSub = document.getElementById('lista-submodulos-docente');
        contSub.innerHTML = res.submodulos.map(s => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid #F0ECF8;">
                <div>
                    <strong style="color:var(--primary-color);">${s.nombre_submodulo}</strong>
                    <div style="font-size:12px; color:var(--text-muted);">${s.clave_materia} &middot; Semestre ${s.semestre}</div>
                </div>
                <span class="badge badge-graded">${s.total_alumnos} alumnos inscritos</span>
            </div>
        `).join('') || '<p style="font-size:13px; color:var(--text-muted);">No tienes submódulos asignados todavía.</p>';

        const contAct = document.getElementById('lista-actividades-docente');
        contAct.innerHTML = res.actividades.map(a => `
            <div style="padding:12px 0; border-bottom:1px solid #F0ECF8;">
                <div style="display:flex; justify-content:space-between; font-size:14px;">
                    <strong>${a.titulo}</strong>
                    <span style="font-size:12px; color:var(--secondary-color); font-weight:600;">Límite: ${a.fecha_limite}</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">${a.nombre_submodulo} &mdash; ${a.instrucciones || 'Sin instrucciones adicionales'}</div>
            </div>
        `).join('') || '<p style="font-size:13px; color:var(--text-muted);">No has publicado actividades aún.</p>';

        const tbody = document.getElementById('tabla-entregas-docente');
        tbody.innerHTML = res.entregas.map(e => `
            <tr>
                <td>
                    <strong>${e.nombre_alumno}</strong>
                    <div style="font-size:11px; color:var(--text-muted);">${e.correo}</div>
                </td>
                <td>
                    <div>${e.titulo_actividad}</div>
                    <div style="font-size:11px; color:var(--text-muted);">${e.nombre_submodulo}</div>
                </td>
                <td>
                    <a href="/uploads/${e.ruta_archivo}" target="_blank" style="color:var(--secondary-color); font-weight:600; text-decoration:none;">
                        Ver archivo &nearr;
                    </a>
                    <div style="font-size:11px; color:var(--text-muted);">${e.fecha_entrega}</div>
                </td>
                <td>
                    <span class="badge ${e.estado === 'Calificado' ? 'badge-graded' : 'badge-pending'}">${e.estado}</span>
                </td>
                <td>
                    <input type="number" step="0.1" min="0" max="10" id="nota-${e.id_entrega}" class="grade-input" value="${e.calificacion || ''}" placeholder="0 - 10">
                </td>
                <td>
                    <button type="button" class="btn-primary-sm" style="padding:6px 12px; font-size:12px;" onclick="guardarCalificacion(${e.id_entrega})">Guardar</button>
                </td>
            </tr>
        `).join('') || '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:20px;">Aún no hay entregas de alumnos para revisar.</td></tr>';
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