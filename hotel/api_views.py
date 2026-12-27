import random
from datetime import time, timedelta, datetime

from django.core import signing
from django.utils import timezone
from rest_framework import generics, viewsets, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from utils import send_otp_code
from .models import LocalExperience, Room, Reservation, OtpCode, User, Weblog
from .jalali_utils import reserved_days_for_room
from .serializers import (
    RoomSerializer, ReservationSerializer, ReservationValidateSerializer,
    ReservationCreateSerializer, LoginSerializer, RegisterSerializer,
    VerifyCodeSerializer, UserSerializer, ChangePasswordSerializer,
    WeblogSerializer, WeblogListSerializer, LocalExperienceSerializer,
)

OTP_LIFETIME = timedelta(hours=0, minutes=3, seconds=0)


def _tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


# ---- Rooms / weblog: read-only, public --------------------------------------

class RoomViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/rooms/            -> replaces index()'s room_list
    GET /api/rooms/<id>/       -> replaces DetailView
    """
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [permissions.AllowAny]


class LocalExperienceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = LocalExperience.objects.filter(is_active=True)
    serializer_class = LocalExperienceSerializer
    permission_classes = [permissions.AllowAny]


class WeblogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/weblogs/          -> replaces weblog()
    GET /api/weblogs/<id>/     -> replaces weblog_detail()
    GET /api/weblogs/latest/   -> the 3-most-recent list index() showed
    """
    queryset = Weblog.objects.all()
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        return WeblogSerializer if self.action == "retrieve" else WeblogListSerializer


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def latest_weblogs(request):
    weblogs = Weblog.objects.order_by("-pub_date")[:3]
    return Response(WeblogListSerializer(weblogs, many=True, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def room_reserved_days(request, room_id):
    """GET /api/rooms/<room_id>/reserved-days/  -> feeds the calendar widget."""
    return Response({"reserved_days": reserved_days_for_room(room_id)})


# ---- Reservations -------------------------------------------------------------

class ReservationValidateView(APIView):
    """POST /api/reservations/validate/ — same checks as the old
    ReservationView.post(), minus actually saving anything."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ReservationValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data
        room_price = v["room"].price_per_night
        if v["room"].has_discount and v["room"].discount is not None:
            room_price = v["room"].price_with_discount()
        quoted_experiences = [
            {
                "id": experience.id,
                "name": experience.name,
                "category": experience.category,
                "duration_minutes": experience.duration_minutes,
                "price_per_person": str(experience.price_per_person),
            }
            for experience in v["_experiences"]
        ]
        quote_token = signing.dumps(
            {
                "user_id": request.user.pk,
                "room_id": v["room"].pk,
                "phone_number": v["phone_number"],
                "first_name": v["first_name"],
                "last_name": v["last_name"],
                "start_date": v["_start_date"].isoformat(),
                "end_date": v["_end_date"].isoformat(),
                "guest_count": v["guest_count"],
                "experience_ids": [experience["id"] for experience in quoted_experiences],
                "room_price": str(room_price),
                "experiences": quoted_experiences,
            },
            salt="hotel.reservation-quote",
        )
        return Response({
            "room_id": v["room"].id,
            "room_name": v["room"].name,
            "phone_number": v["phone_number"],
            "first_name": v["first_name"],
            "last_name": v["last_name"],
            "reservation_date_start": v["reservation_date_start"],
            "reservation_date_end": v["reservation_date_end"],
            "guest_count": v["guest_count"],
            "total_days": v["_total_days"],
            "accommodation_total": v["_accommodation_total"],
            "experience_total": v["_experience_total"],
            "total_price": v["_total_price"],
            "quote_token": quote_token,
            "experiences": [
                {
                    "id": experience.id,
                    "name": experience.name,
                    "category": experience.category,
                    "duration_minutes": experience.duration_minutes,
                    "price_per_person": experience.price_per_person,
                    "guest_count": v["guest_count"],
                    "total_price": experience.price_per_person * v["guest_count"],
                }
                for experience in v["_experiences"]
            ],
        })


class ReservationCreateView(generics.CreateAPIView):
    """POST /api/reservations/ (multipart, receipt file required) — replaces
    CheckoutView.post(). Re-validates everything server-side."""
    serializer_class = ReservationCreateSerializer
    permission_classes = [permissions.IsAuthenticated]


class MyReservationsView(generics.ListAPIView):
    """GET /api/reservations/mine/ — replaces ReservationStatus."""
    serializer_class = ReservationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Reservation.objects.filter(user=self.request.user).select_related(
            "room", "room__hotel"
        ).prefetch_related("experience_bookings")


# ---- Auth ---------------------------------------------------------------------

class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response({"user": UserSerializer(user).data, **_tokens_for(user)})


class LogoutView(APIView):
    """POST /api/auth/logout/ { refresh } — blacklists the refresh token.
    Requires SIMPLE_JWT token blacklisting: add 'rest_framework_simplejwt.token_blacklist'
    to INSTALLED_APPS and run migrate."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh")).blacklist()
        except (TokenError, AttributeError):
            pass  # already invalid/expired — logging out is still a success from the client's POV
        return Response({"detail": "شما با موفقیت از حساب خارج شدید"})


class RegisterView(APIView):
    """POST /api/auth/register/ — sends OTP, does not create the user yet."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone_number = serializer.validated_data["phone_number"]

        OtpCode.objects.filter(phone_number=phone_number).delete()
        random_code = random.randint(1000, 9999)
        send_otp_code(phone_number, random_code)
        OtpCode.objects.create(phone_number=phone_number, code=random_code)

        return Response({"detail": "کدی برای شما ارسال شد"}, status=status.HTTP_200_OK)


class VerifyCodeView(APIView):
    """POST /api/auth/verify/ — checks the OTP and, if valid, creates the
    user and logs them in (returns JWT pair), same expiry rules as before."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifyCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # sweep expired codes, same as before
        for otp in OtpCode.objects.all():
            if otp.created + OTP_LIFETIME < timezone.now():
                otp.delete()

        code_instance = OtpCode.objects.filter(phone_number=data["phone_number"]).first()
        if code_instance is None:
            return Response({"detail": "کد منقضی شد!"}, status=status.HTTP_400_BAD_REQUEST)

        if code_instance.calculate_date() != datetime.now().date():
            return Response({"detail": "کد منقضی شد!"}, status=status.HTTP_400_BAD_REQUEST)

        elapsed = datetime.combine(datetime.now().date(), datetime.now().time()) - \
            datetime.combine(datetime.now().date(), code_instance.calculate_time())
        if elapsed > OTP_LIFETIME:
            return Response({"detail": "کد منقضی شد!"}, status=status.HTTP_400_BAD_REQUEST)

        if code_instance.code != data["code"]:
            return Response({"detail": "کد اشتباه!"}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=data["my_username"]).exists():
            return Response({"detail": "نام کاربری از قبل وجود دارد"}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(phone_number=data["phone_number"]).exists():
            return Response({"detail": "شماره تلفن از قبل وجود دارد"}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=data["my_email"]).exists():
            return Response({"detail": "ایمیل از قبل وجود دارد"}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            data["my_username"], data["phone_number"], data["my_email"],
            data["first_name"], data["last_name"], data["password"],
        )
        code_instance.delete()
        return Response({"user": UserSerializer(user).data, **_tokens_for(user)}, status=status.HTTP_201_CREATED)


class MeView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/auth/me/ — replaces user_update()."""
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password1"])
        request.user.save()
        return Response({"detail": "رمز شما آپدیت شد!"})
