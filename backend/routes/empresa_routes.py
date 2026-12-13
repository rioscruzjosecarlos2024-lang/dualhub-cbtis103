from datetime import date
from flask import Blueprint, request, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required

empresa_bp = Blueprint('empresa', __name__)


@empresa_bp.route('/empresa/dashboard', methods=['GET'])
@token_required
@role_required([3])
def obtener_dashboard_empresa(current_user):
    id_instructor = current_user['id_usuario']
    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT u.id_usuario, u.nombre_completo, u.matricula_clave, u.correo,
                   u.fecha_registro, u.foto_perfil, u.especialidad_puesto,
                   u.id_empresa, e.nombre_empresa
            FROM usuarios u
            LEFT JOIN empresas e ON u.id_empresa = e.id_empresa
            WHERE u.id_usuario = %s
        """, (id_instructor,))
        perfil = cursor.fetchone()
        if perfil and perfil.get('fecha_registro'):
            perfil['fecha_registro'] = perfil['fecha_registro'].isoformat()

        id_empresa = perfil['id_empresa'] if perfil else None

        if not id_empresa:
            return jsonify({
                'perfil': perfil,
                'sin_empresa': True,
                'kpis': {
                    'alumnos_activos': 0,
                    'avance_promedio': 0,
                    'evidencias_totales': 0,
                    'promedio_global': 0.0
                },
                'alumnos': [],
                'evidencias': [],
                'evaluaciones': []
            }), 200

        sql_alumnos = """
            SELECT u.id_usuario, u.nombre_completo, u.matricula_clave, u.correo,
                   u.foto_perfil, u.especialidad_puesto,
                   COUNT(DISTINCT i.id_submodulo) AS submodulos_inscritos,
                   COUNT(DISTINCT a.id_actividad) AS total_actividades,
                   COUNT(DISTINCT e.id_entrega) AS actividades_entregadas,
                   ROUND(AVG(CASE WHEN e.estado = 'Calificado' THEN e.calificacion END), 1) AS promedio
            FROM usuarios u
            LEFT JOIN inscripciones i ON u.id_usuario = i.id_alumno
            LEFT JOIN actividades a ON i.id_submodulo = a.id_submodulo
            LEFT JOIN entregas e ON a.id_actividad = e.id_actividad AND e.id_alumno = u.id_usuario
            WHERE u.id_rol = 1 AND u.id_empresa = %s AND u.activo = 1
            GROUP BY u.id_usuario, u.nombre_completo, u.matricula_clave, u.correo, u.foto_perfil, u.especialidad_puesto
            ORDER BY u.nombre_completo ASC
        """
        cursor.execute(sql_alumnos, (id_empresa,))
        alumnos = cursor.fetchall()

        for al in alumnos:
            tot = al['total_actividades'] or 0
            ent = al['actividades_entregadas'] or 0
            al['porcentaje_avance'] = round((ent / tot) * 100) if tot > 0 else 0
            al['promedio'] = float(al['promedio']) if al['promedio'] is not None else None

        sql_recientes = """
            SELECT e.id_entrega, e.ruta_archivo, e.fecha_entrega, e.calificacion, e.estado,
                   u.nombre_completo AS nombre_alumno, u.foto_perfil AS foto_alumno,
                   a.titulo AS titulo_actividad,
                   s.nombre_submodulo
            FROM entregas e
            INNER JOIN usuarios u ON e.id_alumno = u.id_usuario
            INNER JOIN actividades a ON e.id_actividad = a.id_actividad
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            WHERE u.id_empresa = %s
            ORDER BY e.fecha_entrega DESC
            LIMIT 25
        """
        cursor.execute(sql_recientes, (id_empresa,))
        evidencias = cursor.fetchall()
        for ev in evidencias:
            if ev['fecha_entrega']:
                ev['fecha_entrega'] = ev['fecha_entrega'].isoformat()
            if ev['calificacion'] is not None:
                ev['calificacion'] = float(ev['calificacion'])

        sql_evaluaciones = """
            SELECT ev.id_evaluacion, ev.semana_periodo, ev.calificacion, ev.observaciones,
                   ev.fecha_registro, u.nombre_completo AS nombre_alumno, u.matricula_clave
            FROM evaluaciones_empresa ev
            INNER JOIN usuarios u ON ev.id_alumno = u.id_usuario
            WHERE ev.id_empresa = %s
            ORDER BY ev.fecha_registro DESC, ev.id_evaluacion DESC
        """
        cursor.execute(sql_evaluaciones, (id_empresa,))
        evaluaciones = cursor.fetchall()
        for eval_item in evaluaciones:
            if eval_item['fecha_registro']:
                eval_item['fecha_registro'] = eval_item['fecha_registro'].isoformat()
            if eval_item['calificacion'] is not None:
                eval_item['calificacion'] = float(eval_item['calificacion'])

        total_alumnos = len(alumnos)
        avance_promedio = round(sum(a['porcentaje_avance'] for a in alumnos) / total_alumnos) if total_alumnos > 0 else 0
        promedios_validos = [a['promedio'] for a in alumnos if a['promedio'] is not None]
        calif_global = round(sum(promedios_validos) / len(promedios_validos), 1) if promedios_validos else 0.0

        return jsonify({
            'perfil': perfil,
            'sin_empresa': False,
            'kpis': {
                'alumnos_activos': total_alumnos,
                'avance_promedio': avance_promedio,
                'evidencias_totales': len(evidencias),
                'promedio_global': calif_global
            },
            'alumnos': alumnos,
            'evidencias': evidencias,
            'evaluaciones': evaluaciones
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error al cargar portal empresa: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@empresa_bp.route('/empresa/evaluaciones', methods=['POST'])
@token_required
@role_required([3])
def registrar_evaluacion_empresa(current_user):
    id_instructor = current_user['id_usuario']
    data = request.get_json() or {}

    id_alumno = data.get('id_alumno')
    semana_periodo = (data.get('semana_periodo') or '').strip()
    observaciones = (data.get('observaciones') or '').strip()

    try:
        calificacion = float(data.get('calificacion'))
    except (TypeError, ValueError):
        return jsonify({'mensaje': 'Ingresa una calificación numérica válida (0 a 10)'}), 400

    if not id_alumno or not semana_periodo or not observaciones:
        return jsonify({'mensaje': 'Todos los campos de evaluación son obligatorios'}), 400

    if calificacion < 0 or calificacion > 10:
        return jsonify({'mensaje': 'La calificación debe estar entre 0 y 10'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id_empresa FROM usuarios WHERE id_usuario = %s", (id_instructor,))
        inst = cursor.fetchone()
        if not inst or not inst['id_empresa']:
            return jsonify({'mensaje': 'Tu cuenta aún no tiene una empresa vinculada'}), 403

        id_empresa = inst['id_empresa']

        cursor.execute(
            "SELECT id_usuario FROM usuarios WHERE id_usuario = %s AND id_rol = 1 AND id_empresa = %s",
            (id_alumno, id_empresa)
        )
        if not cursor.fetchone():
            return jsonify({'mensaje': 'El alumno seleccionado no pertenece a tu empresa'}), 403

        hoy = date.today().isoformat()
        cursor.execute("""
            INSERT INTO evaluaciones_empresa (id_alumno, id_empresa, semana_periodo, calificacion, observaciones, fecha_registro)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (id_alumno, id_empresa, semana_periodo, calificacion, observaciones, hoy))
        conn.commit()

        return jsonify({'mensaje': 'Evaluación semanal registrada correctamente'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al registrar evaluación: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()