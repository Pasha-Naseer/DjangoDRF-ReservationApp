from django.core.management.base import BaseCommand

from hotel.models import LocalExperience


SAMPLE_EXPERIENCES = [
    {
        "name": "نمونه آزمایشی: پیاده‌روی با راهنمای محلی",
        "category": "culture",
        "description": (
            "فعالیت نمایشی برای آزمایش رزرو تجربه‌ها. پیش از ارائه واقعی، "
            "میزبان، مسیر، زمان‌بندی و قیمت را در پنل مدیریت تأیید و ویرایش کنید."
        ),
        "duration_minutes": 90,
        "price_per_person": 150000,
        "sort_order": 1,
    },
    {
        "name": "نمونه آزمایشی: آشنایی با خوراک محلی",
        "category": "food",
        "description": (
            "فعالیت نمایشی برای آزمایش رزرو تجربه‌ها. پیش از ارائه واقعی، "
            "میزبان، منو، نیازهای غذایی و قیمت را در پنل مدیریت تأیید و ویرایش کنید."
        ),
        "duration_minutes": 60,
        "price_per_person": 200000,
        "sort_order": 2,
    },
    {
        "name": "نمونه آزمایشی: کارگاه صنایع دستی",
        "category": "craft",
        "description": (
            "فعالیت نمایشی برای آزمایش رزرو تجربه‌ها. پیش از ارائه واقعی، "
            "میزبان، مواد کارگاه، زمان‌بندی و قیمت را در پنل مدیریت تأیید و ویرایش کنید."
        ),
        "duration_minutes": 120,
        "price_per_person": 250000,
        "sort_order": 3,
    },
]


class Command(BaseCommand):
    help = "Add clearly labeled demo local experiences for development."

    def handle(self, *args, **options):
        created_count = 0
        for experience_data in SAMPLE_EXPERIENCES:
            _, created = LocalExperience.objects.get_or_create(
                name=experience_data["name"],
                defaults={**experience_data, "is_active": True},
            )
            created_count += int(created)

        self.stdout.write(
            self.style.SUCCESS(
                f"Created {created_count} demo experiences; "
                f"{len(SAMPLE_EXPERIENCES) - created_count} already existed."
            )
        )
        self.stdout.write(
            self.style.WARNING(
                "These are sample listings with illustrative prices. "
                "Verify or deactivate them in Django Admin before accepting real bookings."
            )
        )
