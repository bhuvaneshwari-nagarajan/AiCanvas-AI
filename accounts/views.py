"""
Accounts App — Views
Registration, login, logout, profile management.
"""
from django.shortcuts import render, redirect
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.views.decorators.http import require_http_methods
from .forms import RegistrationForm, LoginForm, ProfileUpdateForm


@require_http_methods(['GET', 'POST'])
def register_view(request):
    """Handle new user registration."""
    if request.user.is_authenticated:
        return redirect('dashboard:index')

    if request.method == 'POST':
        form = RegistrationForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            messages.success(
                request,
                f'Welcome to Air Canvas, {user.username}! Your account has been created.'
            )
            return redirect('dashboard:index')
        else:
            messages.error(request, 'Please correct the errors below.')
    else:
        form = RegistrationForm()

    return render(request, 'accounts/register.html', {'form': form, 'title': 'Create Account'})


@require_http_methods(['GET', 'POST'])
def login_view(request):
    """Handle user login."""
    if request.user.is_authenticated:
        return redirect('dashboard:index')

    next_url = request.GET.get('next', '')

    if request.method == 'POST':
        form = LoginForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            messages.success(request, f'Welcome back, {user.username}!')
            redirect_to = request.POST.get('next') or 'dashboard:index'
            return redirect(redirect_to)
        else:
            messages.error(request, 'Invalid username or password. Please try again.')
    else:
        form = LoginForm(request)

    return render(request, 'accounts/login.html', {
        'form': form,
        'title': 'Sign In',
        'next': next_url,
    })


@login_required
def logout_view(request):
    """Handle user logout."""
    username = request.user.username
    logout(request)
    messages.info(request, f'You have been signed out, {username}. See you soon!')
    return redirect('home')


@login_required
def profile_view(request):
    """Display and update user profile."""
    user = request.user
    profile = user.profile

    if request.method == 'POST':
        form = ProfileUpdateForm(request.POST, request.FILES, instance=profile)
        if form.is_valid():
            # Update user fields
            user.first_name = form.cleaned_data.get('first_name', user.first_name)
            user.last_name = form.cleaned_data.get('last_name', user.last_name)
            user.email = form.cleaned_data.get('email', user.email)
            user.save()
            form.save()
            messages.success(request, 'Profile updated successfully!')
            return redirect('accounts:profile')
        else:
            messages.error(request, 'Please correct the errors below.')
    else:
        form = ProfileUpdateForm(
            instance=profile,
            initial={
                'first_name': user.first_name,
                'last_name': user.last_name,
                'email': user.email,
            }
        )

    recent_drawings = user.drawings.filter(is_deleted=False).order_by('-created_at')[:6]

    return render(request, 'accounts/profile.html', {
        'form': form,
        'title': 'My Profile',
        'recent_drawings': recent_drawings,
    })
