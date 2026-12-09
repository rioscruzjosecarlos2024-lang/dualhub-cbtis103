document.addEventListener('DOMContentLoaded', () => {
    const formLogin = document.getElementById('form-login');
    const formRegister = document.getElementById('form-register');
    const btnLogout = document.getElementById('btn-logout');

    if (formLogin) {
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const alertBox = document.getElementById('auth-alert');
            alertBox.style.display = 'none';

            try {
                const payload = {
                    correo: document.getElementById('login-email').value.trim(),
                    password: document.getElementById('login-pass').value
                };
                const res = await apiFetch('/login', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });

                sessionStorage.setItem('dualhub_token', res.token);
                sessionStorage.setItem('dualhub_user', JSON.stringify(res.usuario));

                const rutasPorRol = {
                    1: 'dashboard/alumno.html',
                    2: 'dashboard/docente.html',
                    3: 'dashboard/empresa.html',
                    4: 'dashboard/admin.html'
                };
                window.location.href = rutasPorRol[res.usuario.id_rol] || 'error.html';
            } catch (err) {
                alertBox.textContent = err.message;
                alertBox.style.display = 'block';
            }
        });
    }

    if (formRegister) {
        formRegister.addEventListener('submit', async (e) => {
            e.preventDefault();
            const alertBox = document.getElementById('auth-alert');
            alertBox.style.display = 'none';

            try {
                const payload = {
                    nombre_completo: document.getElementById('reg-name').value.trim(),
                    matricula_clave: document.getElementById('reg-matricula').value.trim(),
                    id_rol: parseInt(document.getElementById('reg-role').value),
                    correo: document.getElementById('reg-email').value.trim(),
                    password: document.getElementById('reg-pass').value
                };
                await apiFetch('/registro', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });

                document.getElementById('view-register').style.display = 'none';
                document.getElementById('view-login').style.display = 'block';
                alertBox.style.backgroundColor = 'var(--success-bg)';
                alertBox.style.color = 'var(--success-text)';
                alertBox.textContent = 'Cuenta creada correctamente. Ahora puedes iniciar sesión.';
                alertBox.style.display = 'block';
            } catch (err) {
                alertBox.textContent = err.message;
                alertBox.style.display = 'block';
            }
        });
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            sessionStorage.removeItem('dualhub_token');
            sessionStorage.removeItem('dualhub_user');
            window.location.href = '../index.html';
        });
    }
});