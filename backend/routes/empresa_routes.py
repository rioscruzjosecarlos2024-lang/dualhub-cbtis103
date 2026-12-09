from flask import Blueprint, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required

empresa_bp = Blueprint('empresa', __name__)

@empresa_bp.route('/empresa/dashboard', methods=['GET'])
@token_required
@role_required([3])
def obtener_dashboard_empresa(current_user):
    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        sql_alumnos = """
            SELECT u.id_usuario, u.nombre_completo, u.correo,
                   COUNT(DISTINCT i.id_submodulo) AS submodulos_inscritos,
                   COUNT(DISTINCT a.id_actividad) AS total_actividades,
                   COUNT(DISTINCT e.id_entrega) AS actividades_entregadas,
                   ROUND(AVG(CASE WHEN e.estado = 'Calificado' THEN e.calificacion END), 1) AS promedio
            FROM usuarios u
            LEFT JOIN inscripciones i ON u.id_usuario = i.id_alumno
            LEFT JOIN actividades a ON i.id_submodulo = a.id_submodulo
            LEFT JOIN entregas e ON a.id_actividad = e.id_actividad AND e.id_alumno = u.id_usuario
            WHERE u.id_rol = 1
            GROUP BY u.id_usuario
            ORDER BY u.nombre_completo ASC
        """
        cursor.execute(sql_alumnos)
        alumnos = cursor.fetchall()

        for al in alumnos:
            tot = al['total_actividades'] or 0
            ent = al['actividades_entregadas'] or 0
            al['porcentaje_avance'] = round((ent / tot) * 100) if tot > 0 else 0
            al['promedio'] = float(al['promedio']) if al['promedio'] is not None else None

        sql_recientes = """
            SELECT e.id_entrega, e.ruta_archivo, e.fecha_entrega, e.calificacion, e.estado,
                   u.nombre_completo AS nombre_alumno,
                   a.titulo AS titulo_actividad,
                   s.nombre_submodulo
            FROM entregas e
            INNER JOIN usuarios u ON e.id_alumno = u.id_usuario
            INNER JOIN actividades a ON e.id_actividad = a.id_actividad
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            ORDER BY e.fecha_entrega DESC
            LIMIT 15
        """
        cursor.execute(sql_recientes)
        evidencias = cursor.fetchall()
        for ev in evidencias:
            if ev['fecha_entrega']:
                ev['fecha_entrega'] = ev['fecha_entrega'].isoformat()
            if ev['calificacion'] is not None:
                ev['calificacion'] = float(ev['calificacion'])

        total_alumnos = len(alumnos)
        avance_promedio = round(sum(a['porcentaje_avance'] for a in alumnos) / total_alumnos) if total_alumnos > 0 else 0
        promedios_validos = [a['promedio'] for a in alumnos if a['promedio'] is not None]
        calif_global = round(sum(promedios_validos) / len(promedios_validos), 1) if promedios_validos else 0.0

        return jsonify({
            'kpis': {
                'alumnos_activos': total_alumnos,
                'avance_promedio': avance_promedio,
                'evidencias_totales': len(evidencias),
                'promedio_global': calif_global
            },
            'alumnos': alumnos,
            'evidencias': evidencias
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error al cargar portal empresa: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()