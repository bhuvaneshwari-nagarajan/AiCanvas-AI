"""
Dashboard App — Tests
"""
from django.test import TestCase, Client
from django.urls import reverse
from django.contrib.auth.models import User
import io, base64
from PIL import Image
from canvas.models import Drawing
from canvas.services import save_drawing_from_canvas


def make_png_url():
    img = Image.new('RGBA', (50, 50), (0, 255, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    b64 = base64.b64encode(buf.getvalue()).decode()
    return f'data:image/png;base64,{b64}'


class DashboardTest(TestCase):
    def setUp(self):
        self.client = Client()
        self.user = User.objects.create_user('dashuser', password='pass123')
        self.other_user = User.objects.create_user('otheruser', password='pass123')

    def test_dashboard_requires_login(self):
        response = self.client.get(reverse('dashboard:index'))
        self.assertEqual(response.status_code, 302)

    def test_dashboard_loads(self):
        self.client.force_login(self.user)
        response = self.client.get(reverse('dashboard:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Dashboard')

    def test_drawing_list_empty_state(self):
        self.client.force_login(self.user)
        response = self.client.get(reverse('dashboard:drawing_list'))
        self.assertEqual(response.status_code, 200)

    def test_user_only_sees_own_drawings(self):
        save_drawing_from_canvas(self.other_user, 'Other Drawing', make_png_url())
        self.client.force_login(self.user)
        response = self.client.get(reverse('dashboard:drawing_list'))
        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, 'Other Drawing')

    def test_drawing_detail_requires_ownership(self):
        drawing = save_drawing_from_canvas(self.other_user, 'Private', make_png_url())
        self.client.force_login(self.user)
        url = reverse('dashboard:drawing_detail', kwargs={'drawing_id': drawing.id})
        response = self.client.get(url)
        self.assertEqual(response.status_code, 404)

    def test_delete_drawing(self):
        drawing = save_drawing_from_canvas(self.user, 'ToDelete', make_png_url())
        self.client.force_login(self.user)
        url = reverse('dashboard:delete_drawing', kwargs={'drawing_id': drawing.id})
        response = self.client.post(url)
        self.assertRedirects(response, reverse('dashboard:drawing_list'))
        drawing.refresh_from_db()
        self.assertTrue(drawing.is_deleted)

    def test_cannot_delete_others_drawing(self):
        drawing = save_drawing_from_canvas(self.other_user, 'Protected', make_png_url())
        self.client.force_login(self.user)
        url = reverse('dashboard:delete_drawing', kwargs={'drawing_id': drawing.id})
        response = self.client.post(url)
        self.assertEqual(response.status_code, 404)
