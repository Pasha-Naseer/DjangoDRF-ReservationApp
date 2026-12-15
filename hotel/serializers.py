import json
from decimal import Decimal

from django.contrib.auth import authenticate
from django.conf import settings
from django.core import signing
from django.core.signing import BadSignature, SignatureExpired
from django.db import transaction
from rest_framework import serializers

from .models import (
    Hotel, LocalExperience, Reservation, ReservationExperience, Room, User,
    OtpCode, Weblog,
)
from .jalali_utils import validate_reservation_window


def _media_url(field, request):
    if not field or not field.storage.exists(field.name):
        url = f"{settings.MEDIA_URL.rstrip('/')}/fallback.png"
    else:
        url = field.url
    return request.build_absolute_uri(url) if request else url


class HotelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Hotel
        fields = ["id", "name", "address", "stars"]


class RoomSerializer(serializers.ModelSerializer):
    price_with_discount = serializers.SerializerMethodField()
    images = serializers.SerializerMethodField()
    hotel = HotelSerializer(read_only=True)

    class Meta:
        model = Room
        fields = [
            "id", "hotel", "name", "description",
            "price_per_night", "has_discount", "discount",
            "price_with_discount", "images",
        ]

    def get_price_with_discount(self, obj):
        if obj.has_discount and obj.discount is not None:
            return obj.price_with_discount()
        return None

    def get_images(self, obj):
        request = self.context.get("request")
        urls = []
        for field in ("image", "image_1", "image_2", "image_3", "image_4"):
            url = _media_url(getattr(obj, field), request)
            if url and url not in urls:
                urls.append(url)
        return urls


class LocalExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocalExperience
        fields = [
            "id", "name", "category", "description", "duration_minutes",
            "price_per_person",
        ]


# ---- Reservations ---------------------------------------------------------

class ReservationExperienceSerializer(serializers.ModelSerializer):
    total_price = serializers.SerializerMethodField()

    class Meta:
        model = ReservationExperience
        fields = [
            "experience", "name", "category", "duration_minutes",
            "price_per_person", "guest_count", "total_price",
        ]

    def get_total_price(self, obj):
        return obj.price_per_person * obj.guest_count


class ReservationSerializer(serializers.ModelSerializer):
    """Read-only representation, e.g. for 'my reservations' list."""
    room = RoomSerializer(read_only=True)
    total_days = serializers.SerializerMethodField()
    total_price = serializers.SerializerMethodField()
    reservation_date_start_jalali = serializers.SerializerMethodField()
    reservation_date_end_jalali = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    experiences = ReservationExperienceSerializer(
        source="experience_bookings", many=True, read_only=True
    )

    class Meta:
        model = Reservation
        fields = [
            "id", "room", "phone_number", "first_name", "last_name",
            "reservation_date_start", "reservation_date_end",
            "reservation_date_start_jalali", "reservation_date_end_jalali",
            "guest_count", "experiences", "total_days", "total_price",
            "status", "status_display", "receipt",
        ]

    def get_total_days(self, obj):
        return obj.total_days()

    def get_total_price(self, obj):
        return obj.total_price()

    def get_reservation_date_start_jalali(self, obj):
        return obj.calculate_jalali_start()

    def get_reservation_date_end_jalali(self, obj):
        return obj.calculate_jalali_end()


class ExperienceIdsField(serializers.Field):
    default_error_messages = {
        "invalid": "شناسه تجربه‌ها باید فهرستی از اعداد معتبر باشد.",
        "duplicate": "هر تجربه را فقط یک بار انتخاب کنید.",
        "positive": "شناسه تجربه باید عددی مثبت باشد.",
    }

    def to_internal_value(self, data):
        if data in (None, ""):
            return []
        if isinstance(data, str):
            try:
                data = json.loads(data) if data.lstrip().startswith("[") else data.split(",")
            except json.JSONDecodeError:
                self.fail("invalid")
        if not isinstance(data, (list, tuple)):
            self.fail("invalid")

        try:
            ids = []
            for value in data:
                if isinstance(value, bool):
                    self.fail("invalid")
                if isinstance(value, int):
                    ids.append(value)
                elif isinstance(value, str) and value.isascii() and value.isdigit():
                    ids.append(int(value))
                else:
                    self.fail("invalid")
        except (TypeError, ValueError):
            self.fail("invalid")
        if any(value < 1 for value in ids):
            self.fail("positive")
        if len(ids) != len(set(ids)):
            self.fail("duplicate")
        return ids

    def to_representation(self, value):
        return value


def _active_experiences(experience_ids):
    experiences_by_id = {
        experience.id: experience
        for experience in LocalExperience.objects.filter(
            id__in=experience_ids, is_active=True
        )
    }
    if len(experiences_by_id) != len(experience_ids):
        raise serializers.ValidationError(
            {"experience_ids": "یکی از تجربه‌های انتخاب‌شده دیگر در دسترس نیست."}
        )
    return [experiences_by_id[experience_id] for experience_id in experience_ids]


def _experience_quote(experiences, guest_count):
    return sum(
        (experience.price_per_person * guest_count for experience in experiences),
        start=Decimal("0"),
    )


class ReservationValidateSerializer(serializers.Serializer):
    """
    Used by POST /api/reservations/validate/  (equivalent of the old
    ReservationView.post() up to the point where it stashed
    request.session['pending_reservation'] and redirected to checkout).

    Returns the parsed Gregorian dates so the frontend can echo them back
    unchanged when it later calls ReservationCreateSerializer at checkout.
    """
    room_id = serializers.IntegerField()
    phone_number = serializers.CharField(max_length=11)
    first_name = serializers.CharField(max_length=200)
    last_name = serializers.CharField(max_length=200)
    reservation_date_start = serializers.CharField()  # 'YYYY/MM/DD' jalali
    reservation_date_end = serializers.CharField()
    guest_count = serializers.IntegerField(min_value=1, max_value=10, default=1)
    experience_ids = ExperienceIdsField(required=False, default=list)

    def validate(self, attrs):
        room = Room.objects.filter(pk=attrs["room_id"]).first()
        if room is None:
            raise serializers.ValidationError({"room_id": "اتاق پیدا نشد."})
        start_date, end_date = validate_reservation_window(
            room, attrs["reservation_date_start"], attrs["reservation_date_end"]
        )
        attrs["room"] = room
        attrs["_start_date"] = start_date
        attrs["_end_date"] = end_date

        # Build an unsaved Reservation purely so we can reuse the model's own
        # total_days()/total_price() methods (they only read self.room and
        # self.reservation_date_start/end — no DB row needed) rather than
        # duplicating that math here or in the frontend.
        unsaved = Reservation(
            room=room,
            reservation_date_start=start_date,
            reservation_date_end=end_date,
        )
        attrs["_total_days"] = unsaved.total_days()
        experiences = _active_experiences(attrs["experience_ids"])
        attrs["_experiences"] = experiences
        attrs["_accommodation_total"] = unsaved.total_price()
        attrs["_experience_total"] = _experience_quote(experiences, attrs["guest_count"])
        attrs["_total_price"] = attrs["_accommodation_total"] + attrs["_experience_total"]

        return attrs


class ReservationCreateSerializer(serializers.ModelSerializer):
    """
    Used by POST /api/reservations/  (multipart/form-data, requires auth +
    a receipt file). Equivalent of the old CheckoutView.post().

    Dates are accepted as Jalali strings again and re-validated server-side
    (never trust the client's earlier /validate/ call) before the
    Reservation row is actually created.
    """
    reservation_date_start = serializers.CharField(write_only=True)
    reservation_date_end = serializers.CharField(write_only=True)
    quote_token = serializers.CharField(write_only=True)
    guest_count = serializers.IntegerField(min_value=1, max_value=10, default=1)
    experience_ids = ExperienceIdsField(required=False, default=list, write_only=True)
    experiences = ReservationExperienceSerializer(
        source="experience_bookings", many=True, read_only=True
    )

    class Meta:
        model = Reservation
        fields = [
            "id", "room", "phone_number", "first_name", "last_name",
            "reservation_date_start", "reservation_date_end", "quote_token", "guest_count",
            "experience_ids", "experiences", "receipt",
        ]
        extra_kwargs = {"receipt": {"required": True}}

    def validate(self, attrs):
        start_date, end_date = validate_reservation_window(
            attrs["room"], attrs["reservation_date_start"], attrs["reservation_date_end"]
        )
        experiences = _active_experiences(attrs["experience_ids"])
        try:
            quote = signing.loads(
                attrs["quote_token"],
                salt="hotel.reservation-quote",
                max_age=15 * 60,
            )
        except SignatureExpired:
            raise serializers.ValidationError(
                {"quote_token": "پیش‌فاکتور منقضی شده است؛ لطفاً دوباره قیمت را بررسی کنید."}
            )
        except BadSignature:
            raise serializers.ValidationError({"quote_token": "پیش‌فاکتور معتبر نیست."})

        expected = {
            "user_id": self.context["request"].user.pk,
            "room_id": attrs["room"].pk,
            "phone_number": attrs["phone_number"],
            "first_name": attrs["first_name"],
            "last_name": attrs["last_name"],
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "guest_count": attrs["guest_count"],
            "experience_ids": attrs["experience_ids"],
        }
        if any(quote.get(key) != value for key, value in expected.items()):
            raise serializers.ValidationError(
                {"quote_token": "اطلاعات رزرو با پیش‌فاکتور مطابقت ندارد؛ دوباره قیمت بگیرید."}
            )
        if not isinstance(quote.get("room_price"), str) or not isinstance(
            quote.get("experiences"), list
        ):
            raise serializers.ValidationError({"quote_token": "پیش‌فاکتور معتبر نیست."})

        attrs["_start_date"] = start_date
        attrs["_end_date"] = end_date
        attrs["_experiences"] = experiences
        attrs["_quote"] = quote
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("reservation_date_start")
        validated_data.pop("reservation_date_end")
        start_date = validated_data.pop("_start_date")
        end_date = validated_data.pop("_end_date")
        experiences = validated_data.pop("_experiences")
        quote = validated_data.pop("_quote")
        validated_data.pop("quote_token")
        room = validated_data["room"]
        validated_data["booked_price_per_night"] = Decimal(quote["room_price"])
        validated_data.pop("experience_ids")
        reservation = Reservation.objects.create(
            reservation_date_start=start_date,
            reservation_date_end=end_date,
            user=self.context["request"].user,
            **validated_data,
        )
        quoted_experiences = {item["id"]: item for item in quote["experiences"]}
        ReservationExperience.objects.bulk_create([
            ReservationExperience(
                reservation=reservation,
                experience=experience,
                name=quoted_experiences[experience.pk]["name"],
                category=quoted_experiences[experience.pk]["category"],
                duration_minutes=quoted_experiences[experience.pk]["duration_minutes"],
                price_per_person=Decimal(
                    quoted_experiences[experience.pk]["price_per_person"]
                ),
                guest_count=reservation.guest_count,
            )
            for experience in experiences
        ])
        return reservation


# ---- Auth / users -----------------------------------------------------------

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(username=attrs["username"], password=attrs["password"])
        if user is None:
            raise serializers.ValidationError("خطایی در حین ورود به حساب رخ داد")
        attrs["user"] = user
        return attrs


class RegisterSerializer(serializers.Serializer):
    """Step 1 of signup: validates + sends OTP. Does NOT create the user yet."""
    my_username = serializers.CharField(max_length=20)
    phone_number = serializers.CharField(max_length=11)
    my_email = serializers.EmailField()
    first_name = serializers.CharField(max_length=20)
    last_name = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True)

    def validate_my_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("نام کاربری از قبل وجود دارد")
        return value

    def validate_phone_number(self, value):
        if User.objects.filter(phone_number=value).exists():
            raise serializers.ValidationError("شماره تلفن از قبل وجود دارد")
        return value

    def validate_my_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("ایمیل از قبل وجود دارد")
        return value


class VerifyCodeSerializer(serializers.Serializer):
    """
    Step 2 of signup. The frontend re-sends the registration fields it
    collected in step 1 (kept in React state) together with the OTP code,
    since there is no server-side session to read them back from.
    """
    my_username = serializers.CharField(max_length=20)
    phone_number = serializers.CharField(max_length=11)
    my_email = serializers.EmailField()
    first_name = serializers.CharField(max_length=20)
    last_name = serializers.CharField(max_length=20)
    password = serializers.CharField(write_only=True)
    code = serializers.IntegerField()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "phone_number", "email", "first_name", "last_name"]
        read_only_fields = ["username", "phone_number"]


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password1 = serializers.CharField(write_only=True)
    new_password2 = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["old_password"]):
            raise serializers.ValidationError({"old_password": "رمز فعلی صحیح نیست"})
        if attrs["new_password1"] != attrs["new_password2"]:
            raise serializers.ValidationError({"new_password2": "رمزهای وارد شده یکسان نیستند"})
        return attrs


class WeblogSerializer(serializers.ModelSerializer):
    blog_image = serializers.SerializerMethodField()

    class Meta:
        model = Weblog
        fields = ["id", "title", "blog_image", "summary", "body", "pub_date"]

    def get_blog_image(self, obj):
        return _media_url(obj.blog_image, self.context.get("request"))


class WeblogListSerializer(serializers.ModelSerializer):
    blog_image = serializers.SerializerMethodField()

    class Meta:
        model = Weblog
        fields = ["id", "title", "blog_image", "summary", "pub_date"]

    def get_blog_image(self, obj):
        return _media_url(obj.blog_image, self.context.get("request"))
