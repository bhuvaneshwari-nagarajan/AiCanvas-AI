# AI-Based Real-Time Virtual Air Canvas Using Hand Gesture Recognition

> **Draw in the air. No stylus needed.**
> A full-stack Python Django web application where users paint on a virtual canvas by moving their index finger in the air — detected in real time through a webcam using MediaPipe hand tracking.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Features](#features)
4. [Real-World Use Cases](#real-world-use-cases)
5. [Architecture](#architecture)
6. [Tech Stack](#tech-stack)
7. [Project Structure](#project-structure)
8. [Installation](#installation)
9. [Running the Project](#running-the-project)
10. [Gesture Controls](#gesture-controls)
11. [Screenshots](#screenshots)
12. [Testing](#testing)
13. [Deployment](#deployment)
14. [Future Enhancements](#future-enhancements)
15. [Known Limitations](#known-limitations)
16. [Adding Images / Logo](#adding-images--logo)

---

## Project Overview

**Air Canvas AI** is a real-time hand-gesture drawing application built as a production-quality Python full-stack portfolio project. Users open the app in any modern browser, grant webcam permission, and can immediately start drawing by pointing their index finger at the screen. The system detects hand landmarks at 30+ frames per second using the **MediaPipe Hands** JavaScript SDK and renders smooth strokes on an HTML5 Canvas.

Drawings are saved to a **Django backend**, stored in a database (SQLite for development, MySQL-compatible for production), and manageable through a personal dashboard.

---

## Problem Statement

Traditional digital drawing requires hardware — a graphics tablet, stylus, or touchscreen. This project demonstrates how **computer vision** can eliminate that barrier, enabling anyone with a webcam to create digital art purely through natural hand gestures. This has direct applications in:

- Touchless interfaces for hygiene-critical environments
- Accessibility tools for users with limited mobility
- Interactive educational displays
- Gesture-controlled signage and art installations

---

## Features

### Core Drawing
- ✅ Real-time webcam feed with MediaPipe hand detection
- ✅ 21-point hand landmark tracking at 30+ fps
- ✅ Smooth stroke rendering with quadratic Bezier interpolation
- ✅ 6 gesture controls (draw, pause, clear, save, brush size, cursor mode)
- ✅ 8-colour palette + custom colour picker
- ✅ Variable brush size (1–40px) and eraser size (5–80px)
- ✅ Undo / Redo (Ctrl+Z / Ctrl+Y) — up to 30 steps
- ✅ Eraser mode
- ✅ Canvas clear with confirmation
- ✅ Download as PNG
- ✅ Keyboard shortcuts

### Authentication & Accounts
- ✅ User registration with email + password validation
- ✅ Login / Logout with session management
- ✅ User profile page with editable bio and avatar
- ✅ CSRF protection on all forms
- ✅ Protected pages (login required)

### Dashboard & Drawing Management
- ✅ Personal dashboard with drawing stats
- ✅ Drawing gallery with thumbnails
- ✅ Search drawings by title
- ✅ Paginated drawing list (12 per page)
- ✅ View individual drawing detail
- ✅ Edit drawing title inline
- ✅ Download drawing from dashboard
- ✅ Soft-delete with confirmation modal
- ✅ Drawing ownership: users only see their own drawings

### Backend & API
- ✅ Django REST Framework save-drawing API
- ✅ Auto-generated thumbnails (Pillow)
- ✅ File validation (type + size)
- ✅ Admin panel with drawing preview thumbnails

---

## Real-World Use Cases

| Domain | Application |
|--------|-------------|
| Healthcare | Touchless control of medical displays |
| Education | Interactive digital whiteboards |
| Art | Gesture-based digital painting |
| Accessibility | Drawing tool for users who can't use a mouse |
| Retail | In-store interactive signage |

---

## Architecture

```
Browser (Client)                    Django Backend
─────────────────                   ───────────────
Webcam (WebRTC)                     accounts/ (auth)
    ↓                               canvas/ (save API)
MediaPipe Hands JS                  dashboard/ (management)
    ↓ 21 landmarks                  aircanvas/ (config)
Gesture Classifier (gesture.js)     SQLite DB
    ↓ gesture enum                  media/ (image files)
Drawing Engine (canvas.js)
    ↓ canvas_data (base64 PNG)
POST /canvas/api/save/  ──────────→ save_drawing_api()
                        ←────────── { success, drawing_url }
```

**Key design decision:** All computer-vision processing happens in the browser. The Django server never receives raw video frames — only the final PNG when the user explicitly saves. This gives:
- Zero streaming latency
- Works on any Django host (no GPU required)
- Browser-native privacy (video stays local)

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Language | Python | 3.x |
| Web Framework | Django | 5.1.x |
| REST API | Django REST Framework | 3.15.x |
| CV (browser) | MediaPipe Hands JS | CDN latest |
| CV (backend) | OpenCV, MediaPipe Python, NumPy | included in requirements |
| Frontend | HTML5, CSS3, Vanilla JS, Bootstrap 5 | 5.3.3 |
| Canvas API | HTML5 Canvas | native |
| Camera | WebRTC / getUserMedia | native |
| Image Processing | Pillow | 10.4.x |
| Config | python-decouple | 3.8 |
| Database (dev) | SQLite | built-in |
| Database (prod) | MySQL | compatible |

---

## Project Structure

```
AirCanvas AI/
├── manage.py
├── requirements.txt
├── .env                    ← your secrets (git-ignored)
├── .env.example            ← copy this to .env
├── .gitignore
├── README.md
│
├── aircanvas/              ← Django project config
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.py
│   ├── views.py            ← error handlers
│   ├── wsgi.py
│   └── asgi.py
│
├── accounts/               ← Auth app
│   ├── models.py           ← UserProfile
│   ├── views.py
│   ├── forms.py
│   ├── urls.py
│   ├── admin.py
│   ├── tests.py
│   └── migrations/
│
├── canvas/                 ← Drawing app
│   ├── models.py           ← Drawing
│   ├── views.py            ← canvas page + API
│   ├── serializers.py
│   ├── services.py         ← image processing
│   ├── urls.py
│   ├── admin.py
│   ├── tests.py
│   └── migrations/
│
├── dashboard/              ← Dashboard app
│   ├── views.py
│   ├── urls.py
│   ├── tests.py
│   └── migrations/
│
├── templates/
│   ├── base.html
│   ├── home.html
│   ├── 404.html
│   ├── 500.html
│   ├── accounts/
│   │   ├── register.html
│   │   ├── login.html
│   │   └── profile.html
│   ├── canvas/
│   │   └── canvas.html     ← Main Air Canvas page
│   └── dashboard/
│       ├── dashboard.html
│       ├── drawing_list.html
│       └── drawing_detail.html
│
├── static/
│   ├── css/
│   │   └── main.css        ← Complete design system
│   ├── js/
│   │   ├── gesture.js      ← MediaPipe + gesture classifier
│   │   ├── canvas.js       ← Drawing engine
│   │   └── ui.js           ← UI utilities
│   └── images/
│       └── default_avatar.svg
│
└── media/                  ← User uploads (git-ignored)
    ├── drawings/
    ├── thumbnails/
    └── avatars/
```

---

## Installation

### Prerequisites
- Python 3.8+ (3.13 recommended)
- pip
- A modern browser with webcam (Chrome, Firefox, Edge)

### Step 1 — Clone / Navigate to project

```bash
cd "AirCanvas AI"
```

### Step 2 — Create virtual environment

```bash
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate
```

### Step 3 — Install dependencies

```bash
pip install -r requirements.txt
```

### Step 4 — Configure environment

```bash
# Copy the example file
copy .env.example .env     # Windows
cp .env.example .env       # macOS/Linux

# Edit .env — the defaults work for development
# You only MUST change SECRET_KEY for production
```

### Step 5 — Run migrations

```bash
python manage.py migrate
```

### Step 6 — Create superuser (for admin panel)

```bash
python manage.py createsuperuser
```

### Step 7 — Collect static files (production only)

```bash
python manage.py collectstatic
```

---

## Running the Project

```bash
python manage.py runserver
```

Then open: **http://127.0.0.1:8000/**

| URL | Description |
|-----|-------------|
| http://127.0.0.1:8000/ | Home / Landing page |
| http://127.0.0.1:8000/accounts/register/ | Create account |
| http://127.0.0.1:8000/accounts/login/ | Sign in |
| http://127.0.0.1:8000/canvas/ | **Main Air Canvas page** |
| http://127.0.0.1:8000/dashboard/ | User dashboard |
| http://127.0.0.1:8000/admin/ | Django admin |

---

## Webcam Permissions

The browser will ask for camera permission when you click **Start Camera**. You must:
1. Click **Allow** in the browser permission popup
2. Ensure no other application is using the camera
3. Use good lighting — hand detection works best with bright, even light
4. Keep your hand 40–80cm from the camera for best tracking

> **Production Note:** Browser camera access requires **HTTPS** (or localhost). Deploy with SSL/TLS (e.g., Nginx + Let's Encrypt) for production use.

---

## Gesture Controls

| Gesture | Action | Notes |
|---------|--------|-------|
| ☝️ Index finger only | **Draw** | Fingertip controls the brush |
| ✌️ Index + middle finger | **Pause / Move** | Cursor moves but doesn't draw |
| 🖐️ Open palm (4–5 fingers) | **Pause drawing** | Lifts the pen |
| ✊ Fist (hold 2 seconds) | **Clear canvas** | Hold until ring completes |
| 🤏 Thumb + index pinch | **Adjust brush size** | Pinch distance controls size |
| 👍 Thumbs up | **Save drawing** | Opens save dialog |

### Tips for better gesture recognition
- Keep your hand fully visible in the frame
- Extend fingers clearly — avoid half-bent positions
- Use good lighting (avoid backlighting)
- Allow 0.5s for gesture to stabilise before acting

---

## Screenshots

> 📌 **To add screenshots:** Take screenshots of the running application and place them in `static/images/screenshots/`. Update the links below.

- `static/images/screenshots/home.png` — Landing page
- `static/images/screenshots/canvas.png` — Air Canvas drawing session
- `static/images/screenshots/dashboard.png` — User dashboard
- `static/images/screenshots/drawing_detail.png` — Drawing detail view

---

## Testing

Run the full test suite:

```bash
python manage.py test
```

Run tests for a specific app:

```bash
python manage.py test accounts
python manage.py test canvas
python manage.py test dashboard
```

Run with verbosity:

```bash
python manage.py test --verbosity=2
```

### Test Coverage Areas
- ✅ User registration (valid, duplicate email, password mismatch)
- ✅ Login / Logout
- ✅ Profile view and update
- ✅ Drawing model (str, file size display, soft delete, restore)
- ✅ Drawing services (decode, thumbnail generation, save pipeline)
- ✅ Save drawing API (auth required, valid/invalid data)
- ✅ Drawing ownership (user1 cannot access user2's drawings)
- ✅ Dashboard access (login required)
- ✅ Drawing list (only shows own drawings)
- ✅ Delete drawing (owner only)

---

## Deployment

### Environment Variables for Production

Edit `.env`:
```
SECRET_KEY=<generate-with-python -c "import secrets; print(secrets.token_urlsafe(50))">
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
```

### Important Production Notes

1. **HTTPS is required** — browser camera API (`getUserMedia`) only works on HTTPS in production. Use Nginx + Certbot (Let's Encrypt).

2. **Static files** — run `python manage.py collectstatic` and serve `staticfiles/` via Nginx.

3. **Media files** — ensure `media/` directory has write permissions and is served by Nginx.

4. **Database** — switch to MySQL by updating `DATABASES` in settings.py (config already included, commented out).

5. **Process manager** — use Gunicorn + Nginx:
   ```bash
   gunicorn aircanvas.wsgi:application --bind 0.0.0.0:8000
   ```

---

## Future Enhancements

- [ ] Multi-colour gradient brush
- [ ] Shape tools (rectangle, circle, line) via gestures
- [ ] Collaborative drawing (Django Channels + WebSocket)
- [ ] Drawing categories and tags
- [ ] Export as SVG
- [ ] Mobile PWA support
- [ ] Drawing replay (record and replay strokes)
- [ ] AI-assisted drawing suggestions

---

## Known Limitations

1. **MediaPipe accuracy** — Gesture classification can be incorrect in poor lighting or with obscured hands. The debouncer (4-frame stability window) reduces but doesn't eliminate false triggers.

2. **HTTPS requirement** — The webcam feature does not work on HTTP in production (browser security restriction). Localhost is exempt.

3. **Single hand** — Currently tracks one hand only. Two-hand support is a future enhancement.

4. **Browser compatibility** — Requires a modern browser with WebRTC support. Internet Explorer is not supported.

5. **Performance** — On low-end hardware, MediaPipe may run below 20fps, causing slight gesture lag.

---

## Adding Images / Logo

| Asset | Location | Notes |
|-------|----------|-------|
| App logo | `static/images/logo.svg` | Reference in `base.html` navbar |
| Favicon | `static/images/favicon.ico` | Add `<link rel="icon">` in `base.html` |
| Default avatar | `static/images/default_avatar.svg` | Already a placeholder SVG |
| Home hero image | `static/images/hero_bg.jpg` | Use in `home.html` hero section |
| Screenshots | `static/images/screenshots/` | Document in README |

The application works perfectly without any of these optional images.

---

## License

MIT License — free for personal and educational use.
