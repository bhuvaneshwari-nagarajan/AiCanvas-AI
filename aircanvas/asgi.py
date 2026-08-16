"""
Air Canvas AI — ASGI Configuration
"""
import os
from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'aircanvas.settings')
application = get_asgi_application()
