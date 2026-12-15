import json
from datetime import timedelta
from decimal import Decimal
from io import BytesIO, StringIO

import jdatetime
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from .forms import UserRegistrationForm
from .models import Hotel, LocalExperience, Reservation, Room, User, Weblog
from utils import send_otp_code


class SmsConfigurationTests(SimpleTestCase):
    @override_settings(KAVENEGAR_API_KEY=None)
    def test_sms_requires_api_key_instead_of_silently_failing(self):
        from django.core.exceptions import ImproperlyConfigured

        with self.assertRaises(ImproperlyConfigured):
            send_otp_code("09120000000", 1234)


class RegistrationFormTests(TestCase):
    def test_registration_form_checks_unique_model_fields(self):
        User.objects.create_user(
            "existing", "09120000000", "existing@example.com", "First", "Last", "safe-password"
        )
        form = UserRegistrationForm(data={
            "my_username": "existing",
            "phone_number": "09120000000",
            "my_email": "existing@example.com",
            "first_name": "Guest",
            "last_name": "User",
            "password": "another-safe-password",
        })

        self.assertFalse(form.is_valid())
        self.assertIn("my_username", form.errors)
        self.assertIn("phone_number", form.errors)
        self.assertIn("my_email", form.errors)


class ReservationExperienceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            "guest", "09120000000", "guest@example.com", "Guest", "User", "safe-password"
        )
        self.client.force_authenticate(self.user)
        hotel = Hotel.objects.create(name="Kandovan", address="Kandovan", stars=3)
        self.room = Room.objects.create(
            hotel=hotel,
            name="Stone room",
            description="A room in the village",
            price_per_night=Decimal("100000"),
        )
        self.experience = LocalExperience.objects.create(
            name="Village walk",
            category="culture",
            description="A guided walk through the village",
            duration_minutes=90,
            price_per_person=Decimal("35000"),
        )
        self.start = timezone.localdate() + timedelta(days=10)
        self.end = self.start + timedelta(days=2)

    def jalali(self, day):
        return jdatetime.date.fromgregorian(date=day).strftime("%Y/%m/%d")

    def validate_payload(self, **overrides):
        payload = {
            "room_id": self.room.id,
            "phone_number": "09120000000",
            "first_name": "Guest",
            "last_name": "User",
            "reservation_date_start": self.jalali(self.start),
            "reservation_date_end": self.jalali(self.end),
            "guest_count": 2,
            "experience_ids": [self.experience.id],
        }
        return {**payload, **overrides}

    def test_quote_and_booking_include_experiences_and_keep_price_snapshot(self):
        quote = self.client.post(
            "/api/reservations/validate/", self.validate_payload(), format="json"
        )

        self.assertEqual(quote.status_code, 200)
        self.assertEqual(quote.data["total_days"], 2)
        self.assertEqual(quote.data["accommodation_total"], Decimal("200000"))
        self.assertEqual(quote.data["experience_total"], Decimal("70000"))
        self.assertEqual(quote.data["total_price"], Decimal("270000"))
        self.assertEqual(quote.data["experiences"][0]["guest_count"], 2)

        def make_receipt():
            image_buffer = BytesIO()
            Image.new("RGB", (1, 1)).save(image_buffer, format="JPEG")
            return SimpleUploadedFile(
                "receipt.jpg", image_buffer.getvalue(), content_type="image/jpeg"
            )

        mismatched_quote = self.client.post(
            "/api/reservations/",
            {
                "room": self.room.id,
                "phone_number": "09120000000",
                "first_name": "Guest",
                "last_name": "User",
                "reservation_date_start": self.jalali(self.start),
                "reservation_date_end": self.jalali(self.end),
                "quote_token": quote.data["quote_token"],
                "guest_count": "3",
                "experience_ids": json.dumps([self.experience.id]),
                "receipt": make_receipt(),
            },
            format="multipart",
        )
        self.assertEqual(mismatched_quote.status_code, 400)
        self.assertFalse(Reservation.objects.exists())

        self.experience.price_per_person = Decimal("50000")
        self.experience.save()
        self.room.price_per_night = Decimal("200000")
        self.room.save()
        booking = self.client.post(
            "/api/reservations/",
            {
                "room": self.room.id,
                "phone_number": "09120000000",
                "first_name": "Guest",
                "last_name": "User",
                "reservation_date_start": self.jalali(self.start),
                "reservation_date_end": self.jalali(self.end),
                "quote_token": quote.data["quote_token"],
                "guest_count": "2",
                "experience_ids": json.dumps([self.experience.id]),
                "receipt": make_receipt(),
            },
            format="multipart",
        )

        self.assertEqual(booking.status_code, 201, booking.data)
        reservation = Reservation.objects.get()
        self.addCleanup(reservation.receipt.delete, save=False)
        self.assertEqual(reservation.total_price(), Decimal("270000"))
        self.assertEqual(booking.data["experiences"][0]["name"], "Village walk")
        self.assertEqual(
            booking.data["experiences"][0]["price_per_person"], "35000"
        )

        self.experience.price_per_person = Decimal("60000")
        self.experience.save()
        self.room.price_per_night = Decimal("300000")
        self.room.save()
        reservation.refresh_from_db()
        self.assertEqual(reservation.total_price(), Decimal("270000"))

    def test_room_with_discount_flag_but_no_discount_uses_list_price(self):
        self.room.has_discount = True
        self.room.discount = None
        self.room.save()

        reservation = Reservation(
            room=self.room,
            reservation_date_start=self.start,
            reservation_date_end=self.end,
        )

        self.assertEqual(self.room.price_with_discount(), Decimal("100000"))
        self.assertEqual(reservation.total_price(), Decimal("200000"))

    def test_rejects_duplicate_or_inactive_experience_selections(self):
        duplicate = self.client.post(
            "/api/reservations/validate/",
            self.validate_payload(experience_ids=[self.experience.id] * 2),
            format="json",
        )
        self.assertEqual(duplicate.status_code, 400)

        self.experience.is_active = False
        self.experience.save()
        inactive = self.client.post(
            "/api/reservations/validate/",
            self.validate_payload(),
            format="json",
        )
        self.assertEqual(inactive.status_code, 400)

    def test_experience_catalog_is_public_and_returns_active_entries(self):
        self.experience.is_active = False
        self.experience.save()

        response = APIClient().get("/api/experiences/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_experience_catalog_lists_active_entries(self):
        response = APIClient().get("/api/experiences/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.experience.id)

    def test_demo_experience_command_is_idempotent(self):
        call_command("populate_experiences", stdout=StringIO())
        initial_count = LocalExperience.objects.count()

        call_command("populate_experiences", stdout=StringIO())

        self.assertEqual(LocalExperience.objects.count(), initial_count)
        self.assertEqual(
            LocalExperience.objects.filter(
                name__startswith="نمونه آزمایشی:", is_active=True
            ).count(),
            3,
        )

    def test_room_serializer_returns_fallback_for_missing_default_images(self):
        response = self.client.get("/api/rooms/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data[0]["images"],
            ["http://testserver/media/fallback.png"],
        )

    def test_weblog_serializer_returns_fallback_for_missing_image(self):
        Weblog.objects.create(title="Travel guide", summary="A guide", body="Text")

        response = APIClient().get("/api/weblogs/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data[0]["blog_image"],
            "http://testserver/media/fallback.png",
        )
