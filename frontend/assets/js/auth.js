document.addEventListener('DOMContentLoaded', () => {
    const formLogin = document.getElementById('formLogin');
    const formRegistro = document.getElementById('formRegistro');
    const tituloAuth = document.getElementById('tituloAuth');
    const subtituloAuth = document.getElementById('subtituloAuth');
    const textoSwitch = document.getElementById('textoSwitch');
    const alertaAuth = document.getElementById('alertaAuth');
    const regRol = document.getElementById('regRol');
    const grupoClaveInstitucional = document.getElementById('grupoClaveInstitucional');
    const regClaveInstitucional = document.getElementById('regClaveInstitucional');

    let modoRegistro = false;

    const rutasPorRol = {
        1: './dashboard/alumno.html',
        2: './dashboard/docente.html',
        3: './dashboard/empresa.html',
        4: './dashboard/admin.html'
    };

    const mapaRolNumerico = {
        alumno: 1,
        docente: 2,
        empresa: 3
    };

    const tokenExistente = sessionStorage.getItem('dualhub_token');
    const usuarioGuardado = JSON.parse(sessionStorage.getItem('dualhub_usuario') || 'null');
    if (tokenExistente && usuarioGuardado && rutasPorRol[usuarioGuardado.id_rol]) {
        window.location.href = rutasPorRol[usuarioGuardado.id_rol];
        return;
    }

    function mostrarAlerta(mensaje, tipo = 'error') {
        alertaAuth.textContent = mensaje;
        alertaAuth.className = `alert-box ${tipo === 'success' ? 'alert-success' : 'alert-error'}`;
        alertaAuth.style.display = 'block';
        if (typeof mostrarToastDual === 'function') {
            mostrarToastDual(mensaje, tipo === 'success' ? 'exito' : 'error');
        }
    }

    function ocultarAlerta() {
        alertaAuth.style.display = 'none';
    }

    function alternarFormulario() {
        modoRegistro = !modoRegistro;
        ocultarAlerta();

        if (modoRegistro) {
            formLogin.style.display = 'none';
            formRegistro.style.display = 'block';
            tituloAuth.textContent = 'Crear Cuenta';
            subtituloAuth.textContent = 'Regístrate en el Sistema de Educación Dual';
            textoSwitch.innerHTML = '¿Ya tienes cuenta? <a id="btnAlternarAuth">Inicia sesión aquí</a>';
        } else {
            formRegistro.style.display = 'none';
            formLogin.style.display = 'block';
            tituloAuth.textContent = 'Iniciar Sesión';
            subtituloAuth.textContent = 'Ingresa tus credenciales del Sistema Dual CBTis 103';
            textoSwitch.innerHTML = '¿Aún no tienes cuenta? <a id="btnAlternarAuth">Regístrate aquí</a>';
        }

        const nuevoBtn = document.getElementById('btnAlternarAuth');
        if (nuevoBtn) {
            nuevoBtn.addEventListener('click', alternarFormulario);
        }
    }

    const btnInicial = document.getElementById('btnAlternarAuth');
    if (btnInicial) {
        btnInicial.addEventListener('click', alternarFormulario);
    }

    if (regRol) {
        regRol.addEventListener('change', () => {
            const requiereClave = regRol.value === 'docente' || regRol.value === 'empresa';
            grupoClaveInstitucional.style.display = requiereClave ? 'block' : 'none';
            regClaveInstitucional.required = requiereClave;
            if (!requiereClave) {
                regClaveInstitucional.value = '';
            }
        });
    }

    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        ocultarAlerta();

        const btn = document.getElementById('btnSubmitLogin');
        btn.disabled = true;
        btn.textContent = 'Verificando...';

        try {
            const data = await apiFetch('/login', {
                method: 'POST',
                body: JSON.stringify({
                    correo: document.getElementById('loginCorreo').value.trim(),
                    password: document.getElementById('loginPassword').value
                })
            });

            sessionStorage.setItem('dualhub_token', data.token);
            sessionStorage.setItem('dualhub_usuario', JSON.stringify(data.usuario));

            mostrarAlerta('Acceso concedido. Redirigiendo...', 'success');

            setTimeout(() => {
                const destino = rutasPorRol[data.usuario.id_rol] || './index.html';
                window.location.href = destino;
            }, 600);
        } catch (error) {
            mostrarAlerta(error.message || 'Credenciales incorrectas.');
            btn.disabled = false;
            btn.textContent = 'Entrar al Sistema';
        }
    });

    formRegistro.addEventListener('submit', async (e) => {
        e.preventDefault();
        ocultarAlerta();

        const btn = document.getElementById('btnSubmitRegistro');
        btn.disabled = true;
        btn.textContent = 'Registrando...';

        try {
            const data = await apiFetch('/register', {
                method: 'POST',
                body: JSON.stringify({
                    id_rol: mapaRolNumerico[regRol.value] || 1,
                    nombre_completo: document.getElementById('regNombre').value.trim(),
                    matricula_clave: document.getElementById('regMatricula').value.trim(),
                    correo: document.getElementById('regCorreo').value.trim(),
                    codigo_acceso: regClaveInstitucional.value.trim(),
                    password: document.getElementById('regPassword').value
                })
            });

            mostrarAlerta(data.mensaje || 'Cuenta creada correctamente. Ahora inicia sesión.', 'success');
            formRegistro.reset();
            grupoClaveInstitucional.style.display = 'none';

            setTimeout(() => {
                alternarFormulario();
            }, 1100);
        } catch (error) {
            mostrarAlerta(error.message || 'No se pudo completar el registro.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Crear Cuenta';
        }
    });
});