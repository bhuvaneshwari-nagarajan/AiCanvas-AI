"""
Air Canvas AI — Error handler views
"""
from django.shortcuts import render


def handler_404(request, exception=None):
    return render(request, '404.html', status=404)


def handler_500(request):
    return render(request, '500.html', status=500)
