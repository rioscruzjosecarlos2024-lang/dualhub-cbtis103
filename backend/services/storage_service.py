import os
import time
import urllib.parse
import requests
from werkzeug.utils import secure_filename

def subir_a_supabase(file_storage, carpeta='evidencias', prefijo=''):
    """
    Sube un archivo de Flask (request.files) a Supabase Storage y devuelve su URL pública HTTPS.
    """
    supabase_url = (os.getenv('SUPABASE_URL') or '').rstrip('/')
    supabase_key = os.getenv('SUPABASE_KEY') or ''
    bucket = os.getenv('SUPABASE_BUCKET') or 'dualhub-archivos'

    nombre_original = secure_filename(file_storage.filename or 'archivo')
    timestamp = int(time.time())
    nombre_unico = f"{prefijo}_{timestamp}_{nombre_original}" if prefijo else f"{timestamp}_{nombre_original}"
    ruta_objeto = f"{carpeta}/{nombre_unico}"

    if not supabase_url or not supabase_key:
        raise RuntimeError("Faltan SUPABASE_URL o SUPABASE_KEY en backend/.env")

    endpoint = f"{supabase_url}/storage/v1/object/{bucket}/{urllib.parse.quote(ruta_objeto)}"
    contenido = file_storage.read()
    content_type = file_storage.mimetype or 'application/octet-stream'

    headers = {
        'Authorization': f'Bearer {supabase_key}',
        'apikey': supabase_key,
        'Content-Type': content_type,
        'x-upsert': 'true'
    }

    resp = requests.post(endpoint, headers=headers, data=contenido, timeout=25)
    if resp.status_code not in (200, 201):
        raise RuntimeError(f"Error al subir a Supabase ({resp.status_code}): {resp.text}")

    public_url = f"{supabase_url}/storage/v1/object/public/{bucket}/{urllib.parse.quote(ruta_objeto)}"
    return public_url