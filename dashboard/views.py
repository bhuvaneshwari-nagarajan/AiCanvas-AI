"""
Dashboard App — Views
User dashboard with drawing management.
"""
from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_http_methods
from django.contrib import messages
from django.http import FileResponse, Http404
from django.core.paginator import Paginator
from django.db.models import Q
import os

from canvas.models import Drawing


@login_required
def dashboard_index(request):
    """Main user dashboard."""
    user = request.user
    drawings_qs = Drawing.objects.filter(owner=user, is_deleted=False)

    # Stats
    total_drawings = drawings_qs.count()
    recent_drawings = drawings_qs.order_by('-created_at')[:6]

    return render(request, 'dashboard/dashboard.html', {
        'title': 'My Dashboard',
        'total_drawings': total_drawings,
        'recent_drawings': recent_drawings,
    })


@login_required
def drawing_list(request):
    """Paginated, searchable list of all user drawings."""
    user = request.user
    query = request.GET.get('q', '').strip()

    drawings_qs = Drawing.objects.filter(owner=user, is_deleted=False)

    if query:
        drawings_qs = drawings_qs.filter(
            Q(title__icontains=query)
        )

    drawings_qs = drawings_qs.order_by('-created_at')
    paginator = Paginator(drawings_qs, 12)
    page_number = request.GET.get('page', 1)
    page_obj = paginator.get_page(page_number)

    return render(request, 'dashboard/drawing_list.html', {
        'title': 'My Drawings',
        'page_obj': page_obj,
        'query': query,
        'total_count': drawings_qs.count(),
    })


@login_required
def drawing_detail(request, drawing_id):
    """View a single drawing."""
    drawing = get_object_or_404(
        Drawing,
        id=drawing_id,
        owner=request.user,
        is_deleted=False
    )
    return render(request, 'dashboard/drawing_detail.html', {
        'title': drawing.title,
        'drawing': drawing,
    })


@login_required
@require_http_methods(['POST'])
def delete_drawing(request, drawing_id):
    """Soft-delete a drawing via POST form submission."""
    drawing = get_object_or_404(
        Drawing,
        id=drawing_id,
        owner=request.user,
        is_deleted=False
    )
    title = drawing.title
    drawing.delete_soft()
    messages.success(request, f'"{title}" has been deleted.')
    return redirect('dashboard:drawing_list')


@login_required
def download_drawing(request, drawing_id):
    """Serve a drawing file as a download."""
    drawing = get_object_or_404(
        Drawing,
        id=drawing_id,
        owner=request.user,
        is_deleted=False
    )
    if not drawing.image or not drawing.image.path:
        raise Http404('Drawing file not found.')

    try:
        file_handle = open(drawing.image.path, 'rb')
        safe_title = ''.join(c if c.isalnum() or c in ('-', '_') else '_' for c in drawing.title)
        filename = f"{safe_title or 'drawing'}.png"
        response = FileResponse(file_handle, content_type='image/png')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response
    except FileNotFoundError:
        raise Http404('Drawing file not found on disk.')


@login_required
@require_http_methods(['POST'])
def update_title(request, drawing_id):
    """Update a drawing's title via form POST."""
    drawing = get_object_or_404(
        Drawing,
        id=drawing_id,
        owner=request.user,
        is_deleted=False
    )
    new_title = request.POST.get('title', '').strip()
    if new_title:
        drawing.title = new_title[:200]
        drawing.save(update_fields=['title', 'updated_at'])
        messages.success(request, 'Title updated successfully.')
    else:
        messages.error(request, 'Title cannot be empty.')
    return redirect('dashboard:drawing_detail', drawing_id=drawing_id)
