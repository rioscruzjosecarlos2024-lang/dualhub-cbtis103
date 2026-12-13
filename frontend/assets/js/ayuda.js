document.addEventListener('DOMContentLoaded', () => {
    const btnAbrirAyuda = document.getElementById('btnAbrirAyuda');
    const btnCerrarAyuda = document.getElementById('btnCerrarAyuda');
    const drawerAyuda = document.getElementById('drawerAyuda');
    const drawerOverlay = document.getElementById('drawerOverlay');

    function abrirDrawer() {
        if (!drawerAyuda || !drawerOverlay) return;
        drawerAyuda.classList.add('abierto');
        drawerOverlay.classList.add('activo');
    }

    function cerrarDrawer() {
        if (!drawerAyuda || !drawerOverlay) return;
        drawerAyuda.classList.remove('abierto');
        drawerOverlay.classList.remove('activo');
    }

    if (btnAbrirAyuda) {
        btnAbrirAyuda.addEventListener('click', abrirDrawer);
    }

    if (btnCerrarAyuda) {
        btnCerrarAyuda.addEventListener('click', cerrarDrawer);
    }

    if (drawerOverlay) {
        drawerOverlay.addEventListener('click', cerrarDrawer);
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'F1') {
            e.preventDefault();
            if (drawerAyuda && drawerAyuda.classList.contains('abierto')) {
                cerrarDrawer();
            } else {
                abrirDrawer();
            }
        }
        if (e.key === 'Escape') {
            cerrarDrawer();
        }
    });
});

function mostrarToastDual(mensaje, tipo = 'exito') {
    let toast = document.getElementById('toastDual');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toastDual';
        toast.className = 'toast-dual';
        document.body.appendChild(toast);
    }

    toast.textContent = mensaje;
    toast.classList.remove('exito', 'error', 'mostrar');
    toast.classList.add(tipo === 'error' ? 'error' : 'exito');

    requestAnimationFrame(() => {
        toast.classList.add('mostrar');
    });

    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
        toast.classList.remove('mostrar');
    }, 3000);
}