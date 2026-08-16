"""
Canvas App — Services
Business logic for saving and processing drawings.
"""
import base64
import io
import os
from PIL import Image
from django.core.files.base import ContentFile
from django.conf import settings


def decode_canvas_data(data_url: str) -> bytes:
    """
    Decode a base64 data URL (e.g. 'data:image/png;base64,...') to raw bytes.
    Raises ValueError on invalid format.
    """
    if not data_url or ',' not in data_url:
        raise ValueError('Invalid canvas data URL: missing comma separator.')

    header, encoded = data_url.split(',', 1)
    if 'base64' not in header:
        raise ValueError('Only base64-encoded images are supported.')

    try:
        return base64.b64decode(encoded)
    except Exception as exc:
        raise ValueError(f'Failed to decode base64 data: {exc}') from exc


def generate_thumbnail(image_bytes: bytes, max_size: tuple = (400, 225)) -> bytes:
    """
    Generate a downscaled JPEG thumbnail from raw PNG bytes.
    Returns thumbnail as PNG bytes.
    """
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.thumbnail(max_size, Image.LANCZOS)
        # Ensure RGBA is handled for PNG
        if img.mode == 'RGBA':
            background = Image.new('RGB', img.size, (255, 255, 255))
            background.paste(img, mask=img.split()[3])
            img = background
        elif img.mode != 'RGB':
            img = img.convert('RGB')

        output = io.BytesIO()
        img.save(output, format='JPEG', quality=85, optimize=True)
        return output.getvalue()
    except Exception as exc:
        raise ValueError(f'Failed to generate thumbnail: {exc}') from exc


def validate_image_data(image_bytes: bytes, max_size_bytes: int = None) -> None:
    """
    Validate that the raw bytes represent a valid image and are within size limits.
    Raises ValueError on invalid image.
    """
    if max_size_bytes is None:
        max_size_bytes = getattr(settings, 'MAX_UPLOAD_SIZE', 5 * 1024 * 1024)

    if len(image_bytes) > max_size_bytes:
        raise ValueError(
            f'Image too large: {len(image_bytes)} bytes (max {max_size_bytes} bytes).'
        )

    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.verify()
    except Exception as exc:
        raise ValueError(f'Invalid image data: {exc}') from exc


def save_drawing_from_canvas(user, title: str, data_url: str):
    """
    Full pipeline: decode → validate → create thumbnail → save to DB.

    Returns: Drawing instance
    Raises: ValueError on bad data
    """
    from canvas.models import Drawing

    # 1. Decode
    image_bytes = decode_canvas_data(data_url)

    # 2. Validate
    validate_image_data(image_bytes)

    # 3. Generate thumbnail
    try:
        thumb_bytes = generate_thumbnail(image_bytes)
    except ValueError:
        thumb_bytes = None

    # 4. Get image dimensions
    try:
        pil_img = Image.open(io.BytesIO(image_bytes))
        width, height = pil_img.size
    except Exception:
        width, height = 1280, 720

    # 5. Build safe filename
    safe_title = ''.join(c if c.isalnum() or c in ('-', '_') else '_' for c in title[:50])
    filename = f"{safe_title or 'drawing'}.png"
    thumb_filename = f"{safe_title or 'drawing'}_thumb.jpg"

    # 6. Create Drawing record
    drawing = Drawing(
        owner=user,
        title=title or 'Untitled Drawing',
        width=width,
        height=height,
        file_size=len(image_bytes),
    )
    drawing.image.save(filename, ContentFile(image_bytes), save=False)
    if thumb_bytes:
        drawing.thumbnail.save(thumb_filename, ContentFile(thumb_bytes), save=False)
    drawing.save()

    return drawing
