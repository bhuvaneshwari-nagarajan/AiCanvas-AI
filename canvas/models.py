"""
Canvas App — Models
Drawing model for storing user artwork.
"""
import os
import uuid
from django.db import models
from django.contrib.auth.models import User
from django.core.validators import FileExtensionValidator
from django.utils import timezone


class Drawing(models.Model):
    """Stores a single drawing created in the Air Canvas."""

    STATUS_CHOICES = [
        ('active', 'Active'),
        ('archived', 'Archived'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='drawings',
        db_index=True
    )
    title = models.CharField(
        max_length=200,
        default='Untitled Drawing',
        blank=True
    )
    image = models.ImageField(
        upload_to='drawings/%Y/%m/',
        validators=[FileExtensionValidator(allowed_extensions=['png', 'jpg', 'jpeg'])],
        help_text='The drawing image file (PNG/JPEG).'
    )
    thumbnail = models.ImageField(
        upload_to='thumbnails/%Y/%m/',
        null=True,
        blank=True,
        help_text='Auto-generated thumbnail.'
    )
    width = models.PositiveIntegerField(default=1280)
    height = models.PositiveIntegerField(default=720)
    file_size = models.PositiveIntegerField(
        default=0,
        help_text='File size in bytes.'
    )
    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='active',
        db_index=True
    )
    is_deleted = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'canvas_drawing'
        verbose_name = 'Drawing'
        verbose_name_plural = 'Drawings'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['owner', '-created_at']),
            models.Index(fields=['owner', 'is_deleted']),
        ]

    def __str__(self):
        return f"{self.title} by {self.owner.username}"

    def delete_soft(self):
        """Soft-delete: marks as deleted without removing the DB record."""
        self.is_deleted = True
        self.save(update_fields=['is_deleted', 'updated_at'])

    def restore(self):
        """Restore a soft-deleted drawing."""
        self.is_deleted = False
        self.save(update_fields=['is_deleted', 'updated_at'])

    @property
    def image_url(self):
        if self.image and hasattr(self.image, 'url'):
            return self.image.url
        return None

    @property
    def thumbnail_url(self):
        if self.thumbnail and hasattr(self.thumbnail, 'url'):
            return self.thumbnail.url
        if self.image and hasattr(self.image, 'url'):
            return self.image.url
        return None

    @property
    def file_size_display(self):
        """Human-readable file size."""
        if self.file_size < 1024:
            return f"{self.file_size} B"
        elif self.file_size < 1024 * 1024:
            return f"{self.file_size / 1024:.1f} KB"
        return f"{self.file_size / (1024 * 1024):.1f} MB"
