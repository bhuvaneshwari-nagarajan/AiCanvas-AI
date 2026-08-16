"""
Dashboard App — URL Configuration
"""
from django.urls import path
from . import views

app_name = 'dashboard'

urlpatterns = [
    path('', views.dashboard_index, name='index'),
    path('drawings/', views.drawing_list, name='drawing_list'),
    path('drawings/<uuid:drawing_id>/', views.drawing_detail, name='drawing_detail'),
    path('drawings/<uuid:drawing_id>/delete/', views.delete_drawing, name='delete_drawing'),
    path('drawings/<uuid:drawing_id>/download/', views.download_drawing, name='download_drawing'),
    path('drawings/<uuid:drawing_id>/title/', views.update_title, name='update_title'),
]
