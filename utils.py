from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from kavenegar import KavenegarAPI


def send_otp_code(phone_number, code):
    if not settings.KAVENEGAR_API_KEY:
        raise ImproperlyConfigured("Set KAVENEGAR_API_KEY to enable verification SMS.")

    api = KavenegarAPI(settings.KAVENEGAR_API_KEY)
    return api.sms_send({
        "sender": settings.KAVENEGAR_SENDER,
        "receptor": phone_number,
        "message": f"کد تایید شما {code}",
    })