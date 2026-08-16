"""
Canvas App — Views
Main canvas page and drawing save/management API.
"""
import json
from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_protect
from django.http import JsonResponse, FileResponse, Http404
from django.utils.decorators import method_decorator
from django.views import View
from django.contrib import messages

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import Drawing
from .serializers import DrawingSaveSerializer, DrawingSerializer
from .services import save_drawing_from_canvas


@login_required
def canvas_view(request):
    """Main Air Canvas page."""
    user_drawings_count = request.user.drawings.filter(is_deleted=False).count()
    return render(request, 'canvas/canvas.html', {
        'title': 'Air Canvas',
        'user_drawings_count': user_drawings_count,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_drawing_api(request):
    """
    API endpoint to save a drawing from the canvas.
    Accepts: { title: str, canvas_data: str (base64 data URL) }
    Returns: { success: bool, drawing: {...}, message: str }
    """
    serializer = DrawingSaveSerializer(data=request.data)
    if not serializer.is_valid():
        return Response({
            'success': False,
            'errors': serializer.errors,
            'message': 'Invalid data provided.',
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        drawing = save_drawing_from_canvas(
            user=request.user,
            title=serializer.validated_data['title'],
            data_url=serializer.validated_data['canvas_data'],
        )
        return Response({
            'success': True,
            'message': 'Drawing saved successfully!',
            'drawing': {
                'id': str(drawing.id),
                'title': drawing.title,
                'image_url': request.build_absolute_uri(drawing.image.url),
                'thumbnail_url': (
                    request.build_absolute_uri(drawing.thumbnail.url)
                    if drawing.thumbnail else request.build_absolute_uri(drawing.image.url)
                ),
                'created_at': drawing.created_at.isoformat(),
            }
        }, status=status.HTTP_201_CREATED)

    except ValueError as exc:
        return Response({
            'success': False,
            'message': str(exc),
        }, status=status.HTTP_400_BAD_REQUEST)
    except Exception as exc:
        return Response({
            'success': False,
            'message': 'An unexpected error occurred while saving.',
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_drawings_api(request):
    """Return paginated list of the authenticated user's drawings."""
    drawings = Drawing.objects.filter(
        owner=request.user,
        is_deleted=False
    ).order_by('-created_at')[:20]

    serializer = DrawingSerializer(drawings, many=True, context={'request': request})
    return Response({
        'success': True,
        'count': drawings.count(),
        'drawings': serializer.data,
    })


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_drawing_api(request, drawing_id):
    """Soft-delete a drawing. Only the owner can delete."""
    drawing = get_object_or_404(Drawing, id=drawing_id, owner=request.user, is_deleted=False)
    drawing.delete_soft()
    return Response({'success': True, 'message': 'Drawing deleted.'})


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def update_drawing_title_api(request, drawing_id):
    """Update a drawing's title."""
    drawing = get_object_or_404(Drawing, id=drawing_id, owner=request.user, is_deleted=False)
    title = request.data.get('title', '').strip()
    if not title:
        return Response({'success': False, 'message': 'Title cannot be empty.'}, status=400)
    drawing.title = title[:200]
    drawing.save(update_fields=['title', 'updated_at'])
    return Response({'success': True, 'message': 'Title updated.', 'title': drawing.title})
