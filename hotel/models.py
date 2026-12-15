from django.db import models
from django.contrib.auth.models import AbstractBaseUser
from .managers import UserManager
from django.utils import timezone
from django.db.models.signals import post_save
from decimal import Decimal
# was
# from khayyam import JalaliDatetime
# is
import jdatetime


class Hotel(models.Model):
    name = models.CharField(max_length=200)
    address = models.TextField()
    stars = models.IntegerField(default=3)

    def __str__(self):
        return self.name


class Room(models.Model):
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, null=True)
    name = models.CharField(max_length=200)
    image = models.ImageField(blank=True, default="fallback.png")
    image_1 = models.ImageField(blank=True, default="fallback.png")
    image_2 = models.ImageField(blank=True, default="fallback.png")
    image_3 = models.ImageField(blank=True, default="fallback.png")
    image_4 = models.ImageField(blank=True, default="fallback.png")
    description = models.TextField()
    price_per_night = models.DecimalField(default=0, decimal_places=0, max_digits=10)
    has_discount = models.BooleanField(default=False)
    discount = models.DecimalField(null=True, blank=True, decimal_places=0, max_digits=2)

    def price_with_discount(self):
        if self.discount is None:
            return self.price_per_night
        amount = self.price_per_night - self.price_per_night * self.discount / 100
        return amount

    def __str__(self):
        return self.name


class LocalExperience(models.Model):
    CATEGORY_CHOICES = [
        ("culture", "فرهنگ و تاریخ"),
        ("food", "غذاهای محلی"),
        ("craft", "هنر و صنایع دستی"),
        ("nature", "طبیعت"),
    ]

    name = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    description = models.TextField()
    duration_minutes = models.PositiveSmallIntegerField()
    price_per_person = models.DecimalField(max_digits=10, decimal_places=0)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class Reservation(models.Model):
    STATUS_CHOICES = [
        ('A', 'Accepted'),
        ('P', 'Pending'),
    ]
    room = models.ForeignKey(Room, on_delete=models.CASCADE)
    user = models.ForeignKey('User', on_delete=models.CASCADE, null=True, blank=True)
    phone_number = models.CharField(max_length=11, null=True)
    first_name = models.CharField(max_length=200, null=True)
    last_name = models.CharField(max_length=200, null=True)
    reservation_date_start = models.DateField()
    reservation_date_end = models.DateField()
    guest_count = models.PositiveSmallIntegerField(default=1)
    booked_price_per_night = models.DecimalField(
        max_digits=10, decimal_places=0, null=True, blank=True
    )
    receipt = models.ImageField(upload_to='receipts/', null=True, blank=True)
    status = models.CharField(max_length=1, choices=STATUS_CHOICES, default='P', null=True)
    experiences = models.ManyToManyField(
        LocalExperience, through="ReservationExperience", related_name="reservations"
    )

    def total_days(self):
        return (self.reservation_date_end - self.reservation_date_start).days

    def total_price(self):
        nightly_price = self.booked_price_per_night
        if nightly_price is None:
            nightly_price = self.room.price_per_night
            if self.room.has_discount and self.room.discount is not None:
                nightly_price = self.room.price_with_discount()
        total = nightly_price * self.total_days()
        if self.pk:
            total += sum(
                (
                    booking.price_per_person * booking.guest_count
                    for booking in self.experience_bookings.all()
                ),
                Decimal("0"),
            )
        return total

    def calculate_jalali_start(self):
        start_jalali = jdatetime.date.fromgregorian(date=self.reservation_date_start).strftime('%Y/%m/%d')
        return start_jalali

    def calculate_jalali_end(self):
        end_jalali = jdatetime.date.fromgregorian(date=self.reservation_date_end).strftime('%Y/%m/%d')
        return end_jalali

    def __str__(self):
        return f"{self.user} - {self.room}"


class ReservationExperience(models.Model):
    reservation = models.ForeignKey(
        Reservation, on_delete=models.CASCADE, related_name="experience_bookings"
    )
    experience = models.ForeignKey(
        LocalExperience, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="reservation_lines",
    )
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=20)
    duration_minutes = models.PositiveSmallIntegerField()
    price_per_person = models.DecimalField(max_digits=10, decimal_places=0)
    guest_count = models.PositiveSmallIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["reservation", "experience"],
                name="unique_reservation_experience",
            )
        ]

    def __str__(self):
        return f"{self.name} — {self.reservation}"


class User(AbstractBaseUser):
    username = models.CharField(max_length=20, unique=True)
    phone_number = models.CharField(max_length=11, unique=True)
    email = models.EmailField(max_length=225, unique=True)
    first_name = models.CharField(max_length=20)
    last_name = models.CharField(max_length=20)
    is_admin = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    objects = UserManager()

    USERNAME_FIELD = 'username'

    # required fields? for superuser?
    REQUIRED_FIELDS = ['phone_number', 'email', 'first_name', 'last_name']

    def __str__(self):
        return self.username

    def has_perm(self, perm, obj=None):
        return True

    def has_module_perms(self, app_label):
        return True

    @property
    def is_staff(self):
        return self.is_admin


class OtpCode(models.Model):
    phone_number = models.CharField(max_length=12)
    code = models.PositiveSmallIntegerField()
    created = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.phone_number} - {self.code} - {self.created.time()} - {timezone.localtime(self.created).date()}'

    def calculate_time(self):
        create_time = timezone.localtime(self.created).time()
        return create_time

    def calculate_date(self):
        create_date = timezone.localtime(self.created).date()
        return create_date

class Weblog(models.Model):
    title = models.CharField(max_length=200)
    blog_image = models.ImageField(default="fallback.png")
    summary = models.TextField(max_length=150)
    body = models.TextField()
    pub_date = models.DateTimeField("date published", null=True)

    def __str__(self):
        return self.title


# class Profile(models.Model):
#     user = models.OneToOneField(User, on_delete=models.CASCADE)
#     date_modified = models.DateTimeField(User, auto_now=True)
#     # Used2B
#     # phone = models.CharField(max_length=15, blank=True)
#     address1 = models.CharField(max_length=200, blank=True)
#     address2 = models.CharField(max_length=200, blank=True)
#     city = models.CharField(max_length=200, blank=True)
#     state = models.CharField(max_length=200, blank=True)
#     zipcode = models.CharField(max_length=200, blank=True)
#     # phase2) country = models.CharField(max_length=200, blank=True)
#     old_cart = models.CharField(max_length=200, blank=True)

#     def __str__(self):
#         return self.user.username


# def create_profile(sender, instance, created, **kwargs):
#     if created:
#         user_profile = Profile(user=instance)
#         user_profile.save()


# post_save.connect(create_profile, sender=User)



