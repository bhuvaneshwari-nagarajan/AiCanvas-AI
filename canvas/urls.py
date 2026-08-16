"""
Canvas App — URL Configuration
"""
from django.urls import path
from . import views

app_name = 'canvas'

urlpatterns = [
    path('', views.canvas_view, name='canvas'),
    path('api/save/', views.save_drawing_api, name='save_drawing'),
    path('api/drawings/', views.list_drawings_api, name='list_drawings'),
    path('api/drawings/<uuid:drawing_id>/delete/', views.delete_drawing_api, name='delete_drawing'),
    path('api/drawings/<uuid:drawing_id>/title/', views.update_drawing_title_api, name='update_title'),
]
