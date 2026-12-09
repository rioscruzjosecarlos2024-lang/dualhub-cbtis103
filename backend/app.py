import os
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config
from routes.auth_routes import auth_bp
from routes.alumno_routes import alumno_bp
from routes.entregas_routes import entregas_bp
from routes.docente_routes import docente_bp
from routes.empresa_routes import empresa_bp
from routes.admin_routes import admin_bp

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'frontend'))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
app.config.from_object(Config)
CORS(app)

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

app.register_blueprint(auth_bp, url_prefix='/api')
app.register_blueprint(alumno_bp, url_prefix='/api')
app.register_blueprint(entregas_bp, url_prefix='/api')
app.register_blueprint(docente_bp, url_prefix='/api')
app.register_blueprint(empresa_bp, url_prefix='/api')
app.register_blueprint(admin_bp, url_prefix='/api')

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok', 'mensaje': 'Servidor DUALHub 100% operativo'}), 200

@app.route('/uploads/<path:filename>', methods=['GET'])
def descargar_archivo(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def static_proxy(path):
    file_path = os.path.join(FRONTEND_DIR, path)
    if os.path.isfile(file_path):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, 'error.html'), 404

if __name__ == '__main__':
    port = int(os.getenv('PORT', os.getenv('FLASK_PORT', 5000)))
    app.run(host='0.0.0.0', port=port, debug=True)