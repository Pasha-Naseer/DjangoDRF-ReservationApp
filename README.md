# Sahand Kandovan Reservation App

A Persian-language accommodation and local-experience booking app for Kandovan. The backend is Django 5.2 and Django REST Framework; the frontend is React, React Router, and Vite.

## Features and project updates

The following is a summary of the work added during this project update:

- **Local Kandovan experiences:** Staff can manage cultural, food, craft, and nature activities in Django Admin. Guests can browse activities and add selected experiences to a room reservation.
- **Party-size pricing:** Guests select 1–10 people. Per-person experience prices are multiplied by guest count and included in the reservation quote.
- **Server-calculated, signed quotes:** The backend calculates the itemized room and activity quote. A signed quote binds the guest, room, dates, party size, and activity selection; it expires after 15 minutes and is checked again at checkout.
- **Reservation price snapshots:** The room nightly price and each selected experience's name, category, duration, and price are preserved on the reservation. Later catalog edits do not change the quoted reservation total.
- **Reservation management:** Reservation history displays guests and selected experiences. The reservation admin includes search, filters, date navigation, inline experience details, and editable status.
- **Modern responsive Kandovan storefront:** A glass-effect desktop navigation and collapsible mobile menu, cinematic destination hero, responsive room cards, room-name/location search, price sorting, discount filtering, and experience previews use a cohesive sage-and-stone design system. Lucide icons are used throughout the interface.
- **Separate travel guide:** The “راهنمای سفر” navigation opens a dedicated trip-planning page with a preparation checklist, flexible itinerary, booking guidance, and links to rooms and local experiences. The weblog remains a separate article listing.
- **Saved room favorites:** Guests can save rooms from cards or room details. Favorites persist in browser storage and are available from a dedicated page; no account or server-side profile is required.
- **Django Unfold admin:** Replaces the default admin appearance, adds Kandovan branding and navigation search, uses the Vazirmatn font from the custom admin stylesheet, and adds reservation date navigation/status editing.
- **Fallback image:** `media/fallback.png` is a Kandovan-themed placeholder. Missing room and weblog images use it; a migration updates room image defaults and old fallback references.
- **React, TypeScript, and Vite:** Every app source module under `frontend/src` is `.tsx` or `.ts`, checked in strict mode. Vite handles the production bundle, and `/api`, `/media`, and `/static` are proxied to Django; the backend address defaults to port 8000 and can be overridden with `DJANGO_DEV_SERVER`.
- **Error and empty states:** Empty room/blog/activity lists and failed page/API requests display messages instead of blank or indefinitely loading screens.
- **Booking and registration fixes:** Reservation night counts use calendar-day differences; room pricing handles missing discounts; invalid quote changes are rejected; registration checks the correct model fields and matches user field lengths.
- **Full-scan fixes:** Fixed the React JSX runtime that caused a blank screen, added useful loading/error/empty states, restored the About content, removed missing placeholder-image URLs from API results, fixed a Weblog JSX syntax error, and configured Django `STATIC_ROOT`.
- **SMS configuration:** The previously hard-coded Kavenegar key was removed. SMS uses `KAVENEGAR_API_KEY` and optional `KAVENEGAR_SENDER` environment variables.
- **Project documentation:** This README records the feature work, setup, environment configuration, and validation commands.

### Ideas discussed but not implemented

The initial project review also suggested a cancellation waitlist, verified guest reviews, a preference-based room finder, and a post-booking Kandovan trip companion. These are future ideas, not features currently in the app.

## Page guide

| Page | URL | Purpose |
| --- | --- | --- |
| Home | `/` | Browse rooms, search and sort stays, and discover local experiences and travel articles |
| Room details | `/rooms/<roomId>` | View a room and save it to favorites |
| Reservation form | `/rooms/<roomId>/reserve` | Choose dates, guest count, and optional local experiences |
| Checkout | `/checkout` | Review and confirm the signed reservation quote |
| My reservations | `/my-reservations` | Review the signed-in guest’s reservation history |
| Local experiences | `/experiences` | Browse active Kandovan activities |
| Travel guide | `/travel-guide` | Read trip-preparation and itinerary guidance; this is separate from the weblog |
| Weblog | `/weblog` | Browse articles; individual articles use `/weblog/<weblogId>` |
| Favorites | `/favorites` | Revisit rooms saved in this browser |
| Admin | `/admin/` | Manage rooms, reservations, articles, and local experiences |

## Requirements

- Python packages listed in `requirements.txt`
- Node.js and npm
- A Kavenegar API key for phone-verification SMS

The project is pinned to Django 5.2.7 and Django Unfold 0.112.0 in `requirements.txt`.

## Run locally on Windows

Open two PowerShell terminals in the repository root.

### Django backend (port 8000)

```powershell
.\.venv\Scripts\Activate.ps1
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8000
```

If `.venv` does not exist:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

### React frontend (port 5173)

```powershell
npm --prefix frontend install
npm --prefix frontend run dev -- --host 127.0.0.1
```

Open:

- Frontend: <http://127.0.0.1:5173>
- Django Unfold Admin: <http://127.0.0.1:8000/admin/>
- API: <http://127.0.0.1:8000/api/>

Vite proxies to `http://127.0.0.1:8000` by default. To use another backend address, set it before starting Vite:

```powershell
$env:DJANGO_DEV_SERVER = "http://127.0.0.1:8001"
```

The admin font stylesheet loads Vazirmatn from Google Fonts and provides system-font fallbacks. If the browser cannot access Google Fonts, the admin remains usable with the fallback fonts.

### Add hotel inventory

The development database may not contain production inventory. Sign in to Django Admin, add a hotel and its rooms, then create active entries under **Local experiences**. Upload real room photos and weblog images as desired; the fallback image is used when an image is unavailable.

To make the local-experience flow visible immediately in a development database, run:

```powershell
.\.venv\Scripts\python.exe manage.py populate_experiences
```

This idempotently adds three **clearly labeled demo listings** with illustrative prices. Review, edit, or deactivate them in Django Admin before accepting real bookings; the demo text warns that details and prices are not verified.

### Configure Kavenegar SMS

Set the API key without putting it in source code:

```powershell
setx KAVENEGAR_API_KEY "your-real-kavenegar-api-key"
setx KAVENEGAR_SENDER "2000660110"
```

Open a new terminal and restart Django after using `setx`. The sender is optional and defaults to `2000660110`. Without an API key, SMS registration reports a configuration error.

## Validation commands

Run from the repository root:

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py test
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe -m compileall -q hotel mysite utils.py manage.py
npm --prefix frontend run build
npm --prefix frontend run typecheck
```

## Deployment note

The default settings are for local development. Before public deployment, configure a secret key from an environment variable, `DEBUG=False`, allowed hosts, HTTPS redirects, HSTS, and secure session/CSRF cookies. Review the Django deployment checklist for the actual hosting environment.
