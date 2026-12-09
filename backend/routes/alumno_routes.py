from flask import Blueprint, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required

alumno_bp = Blueprint('alumno', __name__)

@alumno_bp.route('/alumno/dashboard', methods=['GET'])
@token_required
@role_required([1])
def obtener_dashboard_alumno(current_user):
    id_alumno = current_user['id_usuario']
    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        sql_submodulos = """
            SELECT s.id_submodulo, s.clave_materia, s.nombre_submodulo, s.semestre,
                   u.nombre_completo AS nombre_docente
            FROM inscripciones i
            INNER JOIN submodulos s ON i.id_submodulo = s.id_submodulo
            INNER JOIN usuarios u ON s.id_docente = u.id_usuario
            WHERE i.id_alumno = %s
        """
        cursor.execute(sql_submodulos, (id_alumno,))
        submodulos = cursor.fetchall()

        sql_actividades = """
            SELECT a.id_actividad, a.id_submodulo, a.titulo, a.instrucciones, a.fecha_limite,
                   s.nombre_submodulo, s.clave_materia,
                   e.id_entrega, e.ruta_archivo, e.fecha_entrega, e.calificacion, e.estado
            FROM actividades a
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            INNER JOIN inscripciones i ON s.id_submodulo = i.id_submodulo
            LEFT JOIN entregas e ON a.id_actividad = e.id_actividad AND e.id_alumno = %s
            WHERE i.id_alumno = %s
            ORDER BY a.fecha_limite ASC
        """
        cursor.execute(sql_actividades, (id_alumno, id_alumno))
        actividades = cursor.fetchall()

        for act in actividades:
            if act['fecha_limite']:
                act['fecha_limite'] = act['fecha_limite'].isoformat()
            if act['fecha_entrega']:
                act['fecha_entrega'] = act['fecha_entrega'].isoformat()
            if act['calificacion'] is not None:
                act['calificacion'] = float(act['calificacion'])

        total_act = len(actividades)
        entregadas = [a for a in actividades if a['id_entrega'] is not None]
        pendientes = total_act - len(entregadas)
        calificadas = [a['calificacion'] for a in entregadas if a['estado'] == 'Calificado' and a['calificacion'] is not None]

        promedio = round(sum(calificadas) / len(calificadas), 1) if calificadas else 0.0
        acreditacion = round((len(entregadas) / total_act) * 100) if total_act > 0 else 0

        for sub in submodulos:
            acts_sub = [a for a in actividades if a['id_submodulo'] == sub['id_submodulo']]
            ent_sub = [a for a in acts_sub if a['id_entrega'] is not None]
            cal_sub = [a['calificacion'] for a in ent_sub if a['estado'] == 'Calificado' and a['calificacion'] is not None]
            sub['total_actividades'] = len(acts_sub)
            sub['completadas'] = len(ent_sub)
            sub['porcentaje'] = round((len(ent_sub) / len(acts_sub)) * 100) if acts_sub else 100
            sub['promedio'] = round(sum(cal_sub) / len(cal_sub), 1) if cal_sub else None

        return jsonify({
            'kpis': {
                'asignaturas_activas': len(submodulos),
                'actividades_pendientes': pendientes,
                'promedio_general': promedio,
                'acreditacion': acreditacion
            },
            'submodulos': submodulos,
            'actividades': actividades
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error al cargar panel: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()