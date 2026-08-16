"""
Canvas App — Tests
Tests for drawing model, save API, ownership, permissions.
"""
import base64
import io
from PIL import Image
from django.test import TestCase, Client
from django.urls import reverse
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from .models import Drawing
from .services import decode_canvas_data, generate_thumbnail, save_drawing_from_canvas


def make_test_png_data_url(width=100, height=100):
    """Create a minimal base64 PNG data URL for testing."""
    img = Image.new('RGBA', (width, height), (255, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    b64 = base64.b64encode(buf.getvalue()).decode()
    return f'data:image/png;base64,{b64}'


class DrawingModelTest(TestCase):
    """Test Drawing model."""

    def setUp(self):
        self.user = User.objects.create_user('artist', password='pass123')

    def test_drawing_str(self):
        drawing = Drawing(owner=self.user, title='Test Drawing')
        self.assertIn('Test Drawing', str(drawing))
        self.assertIn('artist', str(drawing))

    def test_file_size_display_bytes(self):
        d = Drawing(file_size=512)
        self.assertIn('B', d.file_size_display)

    def test_file_size_display_kb(self):
        d = Drawing(file_size=2048)
        self.assertIn('KB', d.file_size_display)

    def test_file_size_display_mb(self):
        d = Drawing(file_size=2 * 1024 * 1024)
        self.assertIn('MB', d.file_size_display)

    def test_soft_delete(self):
        data_url = make_test_png_data_url()
        drawing = save_drawing_from_canvas(self.user, 'Test', data_url)
        self.assertFalse(drawing.is_deleted)
        drawing.delete_soft()
        drawing.refresh_from_db()
        self.assertTrue(drawing.is_deleted)

    def test_restore_after_soft_delete(self):
        data_url = make_test_png_data_url()
        drawing = save_drawing_from_canvas(self.user, 'Test', data_url)
        drawing.delete_soft()
        drawing.restore()
        drawing.refresh_from_db()
        self.assertFalse(drawing.is_deleted)


class DrawingServicesTest(TestCase):
    """Test drawing service functions."""

    def test_decode_valid_data_url(self):
        data_url = make_test_png_data_url()
        result = decode_canvas_data(data_url)
        self.assertIsInstance(result, bytes)
        self.assertGreater(len(result), 0)

    def test_decode_invalid_data_url(self):
        from canvas.services import decode_canvas_data
        with self.assertRaises(ValueError):
            decode_canvas_data('not-a-valid-url')

    def test_generate_thumbnail(self):
        data_url = make_test_png_data_url(800, 600)
        img_bytes = decode_canvas_data(data_url)
        thumb = generate_thumbnail(img_bytes, max_size=(200, 112))
        self.assertIsInstance(thumb, bytes)
        self.assertGreater(len(thumb), 0)

    def test_save_drawing_creates_record(self):
        user = User.objects.create_user('tester', password='pass')
        data_url = make_test_png_data_url()
        drawing = save_drawing_from_canvas(user, 'My Drawing', data_url)
        self.assertIsNotNone(drawing.pk)
        self.assertEqual(drawing.owner, user)
        self.assertEqual(drawing.title, 'My Drawing')
        self.assertFalse(drawing.is_deleted)


class SaveDrawingAPITest(TestCase):
    """Test save drawing API endpoint."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('apiuser', password='pass123')
        self.client.force_authenticate(user=self.user)
        self.save_url = reverse('canvas:save_drawing')

    def test_save_requires_auth(self):
        unauth_client = APIClient()
        response = unauth_client.post(self.save_url, {})
        self.assertEqual(response.status_code, 403)

    def test_save_valid_drawing(self):
        data_url = make_test_png_data_url()
        response = self.client.post(self.save_url, {
            'title': 'Test Drawing',
            'canvas_data': data_url,
        }, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data['success'])
        self.assertEqual(Drawing.objects.filter(owner=self.user).count(), 1)

    def test_save_missing_canvas_data(self):
        response = self.client.post(self.save_url, {'title': 'Bad'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data['success'])

    def test_save_invalid_canvas_data(self):
        response = self.client.post(self.save_url, {
            'title': 'Bad',
            'canvas_data': 'not-a-data-url',
        }, format='json')
        self.assertEqual(response.status_code, 400)


class DrawingOwnershipTest(TestCase):
    """Test that users can only access their own drawings."""

    def setUp(self):
        self.client = APIClient()
        self.user1 = User.objects.create_user('user1', password='pass')
        self.user2 = User.objects.create_user('user2', password='pass')
        data_url = make_test_png_data_url()
        self.user2_drawing = save_drawing_from_canvas(self.user2, 'Secret Drawing', data_url)

    def test_user1_cannot_delete_user2_drawing(self):
        self.client.force_authenticate(user=self.user1)
        url = reverse('canvas:delete_drawing', kwargs={'drawing_id': self.user2_drawing.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, 404)
        self.user2_drawing.refresh_from_db()
        self.assertFalse(self.user2_drawing.is_deleted)

    def test_owner_can_delete_own_drawing(self):
        self.client.force_authenticate(user=self.user2)
        url = reverse('canvas:delete_drawing', kwargs={'drawing_id': self.user2_drawing.id})
        response = self.client.delete(url)
        self.assertEqual(response.status_code, 200)
        self.user2_drawing.refresh_from_db()
        self.assertTrue(self.user2_drawing.is_deleted)
