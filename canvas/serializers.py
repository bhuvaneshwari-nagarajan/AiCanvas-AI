"""
Canvas App — Serializers
DRF serializers for Drawing model.
"""
from rest_framework import serializers
from .models import Drawing


class DrawingSerializer(serializers.ModelSerializer):
    """Full serializer for Drawing model."""
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    image_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    file_size_display = serializers.CharField(read_only=True)

    class Meta:
        model = Drawing
        fields = [
            'id', 'title', 'owner_username',
            'image_url', 'thumbnail_url',
            'width', 'height', 'file_size', 'file_size_display',
            'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'owner_username', 'image_url', 'thumbnail_url',
                            'file_size', 'width', 'height', 'created_at', 'updated_at']

    def get_image_url(self, obj):
        request = self.context.get('request')
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return obj.image_url

    def get_thumbnail_url(self, obj):
        request = self.context.get('request')
        if obj.thumbnail and request:
            return request.build_absolute_uri(obj.thumbnail.url)
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


class DrawingSaveSerializer(serializers.Serializer):
    """Serializer for incoming save-drawing requests from the canvas."""
    title = serializers.CharField(max_length=200, default='Untitled Drawing', allow_blank=True)
    canvas_data = serializers.CharField(
        help_text='Base64-encoded data URL of the canvas (data:image/png;base64,...)'
    )

    def validate_canvas_data(self, value):
        if not value.startswith('data:image/'):
            raise serializers.ValidationError('Invalid canvas data: must be an image data URL.')
        if len(value) > 15 * 1024 * 1024:  # 15MB raw base64 limit
            raise serializers.ValidationError('Canvas data too large (max 10MB image).')
        return value

    def validate_title(self, value):
        return value.strip() or 'Untitled Drawing'


class DrawingListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing drawings."""
    thumbnail_url = serializers.SerializerMethodField()

    class Meta:
        model = Drawing
        fields = ['id', 'title', 'thumbnail_url', 'created_at', 'updated_at']

    def get_thumbnail_url(self, obj):
        request = self.context.get('request')
        if obj.thumbnail and request:
            return request.build_absolute_uri(obj.thumbnail.url)
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None
