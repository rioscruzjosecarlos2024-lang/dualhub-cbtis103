document.addEventListener('DOMContentLoaded', () => {
    const token = sessionStorage.getItem('dualhub_token');
    const userStr = sessionStorage.getItem('dualhub_user');

    if (!token || !userStr) {
        window.location.href = '../login.html';
        return;
    }

    const user = JSON.parse(userStr);
    if (user.id_rol !== 3) {
        window.location.href = '../error.html';
        return;
    }

    document.getElementById('empresa-name').textContent = user.nombre_completo;
    document.getElementById('empresa-initial').textContent = user.nombre_completo.charAt(0).toUpperCase();

    cargarDashboardEmpresa();
});

async function cargarDashboardEmpresa() {
    try {
        const res = await apiFetch('/empresa/dashboard');

        document.getElementById('kpi-alumnos').textContent = res.kpis.alumnos_activos;
        document.getElementById('kpi-avance').textContent = `${res.kpis.avance_promedio}%`;
        document.getElementById('kpi-evidencias').textContent = res.kpis.evidencias_totales;
        document.getElementById('kpi-promedio').textContent = res.kpis.promedio_global > 0 ? `${res.kpis.promedio_global} / 10` : 'S/C';

        const tbodyAlumnos = document.getElementById('tabla-alumnos-empresa');
        tbodyAlumnos.innerHTML = res.alumnos.map(al => `
            <tr>
                <td>
                    <strong>${al.nombre_completo}</strong>
                    <div style="font-size:11px; color:var(--text-muted);">${al.correo}</div>
                </td>
                <td>${al.submodulos_inscritos} activos</td>
                <td>${al.actividades_entregadas} / ${al.total_actividades}</td>
                <td>
                    <div class="progress-track"><div class="progress-fill" style="width:${al.porcentaje_avance}%;"></div></div>
                    <strong>${al.porcentaje_avance}%</strong>
                </td>
                <td><strong>${al.promedio !== null ? al.promedio : 'Pendiente'}</strong></td>
            </tr>
        `).join('') || '<tr><td colspan="5" style="text-align:center; padding:20px;">No hay alumnos registrados.</td></tr>';

        const tbodyEv = document.getElementById('tabla-evidencias-empresa');
        tbodyEv.innerHTML = res.evidencias.map(ev => `
            <tr>
                <td><strong>${ev.nombre_alumno}</strong></td>
                <td>${ev.nombre_submodulo}</td>
                <td>${ev.titulo_actividad}</td>
                <td>${ev.fecha_entrega}</td>
                <td><span class="badge ${ev.estado === 'Calificado' ? 'badge-ok' : 'badge-warn'}">${ev.estado}</span></td>
                <td><a href="/uploads/${ev.ruta_archivo}" target="_blank" style="color:var(--secondary-color); font-weight:600; text-decoration:none;">Consultar &nearr;</a></td>
            </tr>
        `).join('') || '<tr><td colspan="6" style="text-align:center; padding:20px;">Sin evidencias registradas aún.</td></tr>';
    } catch (err) {
        console.error('Error portal empresa:', err);
    }
}