"""
Canvas App — Admin Configuration
"""
from django.contrib import admin
from django.utils.html import format_html
from .models import Drawing


@admin.register(Drawing)
class DrawingAdmin(admin.ModelAdmin):
    list_display = (
        'title', 'owner', 'dimensions', 'file_size_display',
        'status', 'is_deleted', 'created_at', 'thumbnail_preview'
    )
    list_filter = ('status', 'is_deleted', 'created_at', 'owner')
    search_fields = ('title', 'owner__username', 'owner__email')
    readonly_fields = ('id', 'created_at', 'updated_at', 'file_size', 'width', 'height', 'thumbnail_preview')
    ordering = ('-created_at',)
    list_per_page = 25
    date_hierarchy = 'created_at'

    fieldsets = (
        ('Drawing Info', {
            'fields': ('id', 'owner', 'title', 'status', 'is_deleted')
        }),
        ('Files', {
            'fields': ('image', 'thumbnail', 'thumbnail_preview')
        }),
        ('Metadata', {
            'fields': ('width', 'height', 'file_size', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )

    def dimensions(self, obj):
        return f"{obj.width} × {obj.height}"
    dimensions.short_description = 'Dimensions'

    def thumbnail_preview(self, obj):
        url = obj.thumbnail_url or obj.image_url
        if url:
            return format_html(
                '<img src="{}" style="max-height:80px; border-radius:4px;" />',
                url
            )
        return '—'
    thumbnail_preview.short_description = 'Preview'

    actions = ['soft_delete_selected', 'restore_selected']

    def soft_delete_selected(self, request, queryset):
        queryset.update(is_deleted=True)
        self.message_user(request, f'{queryset.count()} drawing(s) soft-deleted.')
    soft_delete_selected.short_description = 'Soft delete selected drawings'

    def restore_selected(self, request, queryset):
        queryset.update(is_deleted=False)
        self.message_user(request, f'{queryset.count()} drawing(s) restored.')
    restore_selected.short_description = 'Restore selected drawings'
