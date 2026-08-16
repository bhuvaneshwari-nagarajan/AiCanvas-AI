"""
Accounts App — Tests
Tests for registration, login, logout, profile, and authentication.
"""
from django.test import TestCase, Client
from django.urls import reverse
from django.contrib.auth.models import User
from .models import UserProfile


class RegistrationTest(TestCase):
    """Test user registration."""

    def setUp(self):
        self.client = Client()
        self.register_url = reverse('accounts:register')
        self.valid_data = {
            'username': 'testuser',
            'email': 'test@example.com',
            'first_name': 'Test',
            'last_name': 'User',
            'password1': 'SecurePass123!',
            'password2': 'SecurePass123!',
        }

    def test_register_page_loads(self):
        response = self.client.get(self.register_url)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Create Account')

    def test_valid_registration(self):
        response = self.client.post(self.register_url, self.valid_data)
        self.assertEqual(User.objects.count(), 1)
        user = User.objects.get(username='testuser')
        self.assertEqual(user.email, 'test@example.com')

    def test_profile_auto_created(self):
        self.client.post(self.register_url, self.valid_data)
        user = User.objects.get(username='testuser')
        self.assertTrue(hasattr(user, 'profile'))
        self.assertIsInstance(user.profile, UserProfile)

    def test_duplicate_email_rejected(self):
        User.objects.create_user('existing', 'test@example.com', 'pass123')
        response = self.client.post(self.register_url, self.valid_data)
        self.assertEqual(User.objects.filter(username='testuser').count(), 0)

    def test_authenticated_user_redirected(self):
        user = User.objects.create_user('authuser', password='pass123')
        self.client.force_login(user)
        response = self.client.get(self.register_url)
        self.assertRedirects(response, reverse('dashboard:index'))


class LoginTest(TestCase):
    """Test user login and logout."""

    def setUp(self):
        self.client = Client()
        self.login_url = reverse('accounts:login')
        self.logout_url = reverse('accounts:logout')
        self.user = User.objects.create_user(
            username='testuser',
            password='TestPass123!',
            email='test@example.com'
        )

    def test_login_page_loads(self):
        response = self.client.get(self.login_url)
        self.assertEqual(response.status_code, 200)

    def test_valid_login(self):
        response = self.client.post(self.login_url, {
            'username': 'testuser',
            'password': 'TestPass123!',
        })
        self.assertRedirects(response, reverse('dashboard:index'))

    def test_invalid_login(self):
        response = self.client.post(self.login_url, {
            'username': 'testuser',
            'password': 'wrongpassword',
        })
        self.assertEqual(response.status_code, 200)

    def test_logout(self):
        self.client.force_login(self.user)
        response = self.client.get(self.logout_url)
        self.assertRedirects(response, '/')
        # User should be logged out
        response = self.client.get(reverse('dashboard:index'))
        self.assertRedirects(response, f"{self.login_url}?next={reverse('dashboard:index')}")


class ProfileTest(TestCase):
    """Test user profile view."""

    def setUp(self):
        self.client = Client()
        self.user = User.objects.create_user(
            username='testuser',
            password='TestPass123!',
            email='test@example.com'
        )
        self.profile_url = reverse('accounts:profile')

    def test_profile_requires_login(self):
        response = self.client.get(self.profile_url)
        self.assertRedirects(response, f"{reverse('accounts:login')}?next={self.profile_url}")

    def test_profile_page_loads_for_auth_user(self):
        self.client.force_login(self.user)
        response = self.client.get(self.profile_url)
        self.assertEqual(response.status_code, 200)

    def test_profile_update(self):
        self.client.force_login(self.user)
        response = self.client.post(self.profile_url, {
            'first_name': 'Updated',
            'last_name': 'Name',
            'email': 'updated@example.com',
            'bio': 'My updated bio',
        })
        self.assertRedirects(response, self.profile_url)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Updated')


class UserProfileModelTest(TestCase):
    """Test UserProfile model properties."""

    def setUp(self):
        self.user = User.objects.create_user('testuser', password='pass')

    def test_str_representation(self):
        self.assertIn('testuser', str(self.user.profile))

    def test_avatar_url_default(self):
        self.assertIn('default_avatar', self.user.profile.avatar_url)

    def test_drawing_count_zero(self):
        self.assertEqual(self.user.profile.drawing_count, 0)
