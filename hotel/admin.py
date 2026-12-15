from django.contrib import admin
from .models import (
    LocalExperience, Reservation, ReservationExperience, Hotel, Room, User,
    OtpCode, Weblog,
)
from .forms import UserCreationForm, UserChangeForm
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import Group
from unfold.admin import ModelAdmin, TabularInline
# was
# from khayyam import JalaliDatetime
# is
import jdatetime

@admin.register(Weblog)
class WeblogAdmin(ModelAdmin):
    list_display = ("title", "pub_date")
    search_fields = ("title", "summary", "body")
    ordering = ("-pub_date",)


@admin.register(Hotel)
class HotelAdmin(ModelAdmin):
    list_display = ("name", "stars")
    search_fields = ("name", "address")
    list_filter = ("stars",)


@admin.register(Room)
class RoomAdmin(ModelAdmin):
    list_display = ("name", "hotel", "price_per_night", "has_discount")
    list_filter = ("hotel", "has_discount")
    search_fields = ("name", "description", "hotel__name")


@admin.register(LocalExperience)
class LocalExperienceAdmin(ModelAdmin):
    list_display = ("name", "category", "duration_minutes", "price_per_person", "is_active")
    list_filter = ("category", "is_active")
    search_fields = ("name", "description")
    list_editable = ("is_active",)
    ordering = ("sort_order", "name")
    list_per_page = 25


class ReservationExperienceInline(TabularInline):
    model = ReservationExperience
    fields = ("name", "category", "duration_minutes", "guest_count", "price_per_person")
    readonly_fields = fields
    extra = 0
    can_delete = False


@admin.register(Reservation)
class ReservationAdmin(ModelAdmin):
    list_display = (
        'room',
        'user',
        'phone_number',
        'first_name',
        'last_name',
        'reservation_date_start',
        'reservation_date_end',
        'status',
        'calculate_jalali',
    )

    readonly_fields = ('calculate_jalali',)
    list_editable = ("status",)
    list_filter = ("status", "reservation_date_start", "reservation_date_end")
    date_hierarchy = "reservation_date_start"
    list_per_page = 25
    list_select_related = ("room", "user")
    search_fields = (
        "user__username", "phone_number", "first_name", "last_name", "room__name",
    )
    inlines = (ReservationExperienceInline,)

    def calculate_jalali(self, obj):
        # was
        # start_jalali = JalaliDatetime(obj.reservation_date_start).strftime('%Y/%m/%d')
        # end_jalali = JalaliDatetime(obj.reservation_date_end).strftime('%Y/%m/%d')
        # is
        start_jalali = jdatetime.date.fromgregorian(date=obj.reservation_date_start).strftime('%Y/%m/%d')
        end_jalali = jdatetime.date.fromgregorian(date=obj.reservation_date_end).strftime('%Y/%m/%d')
        return f"{start_jalali} -- {end_jalali}"
    calculate_jalali.short_description = "Reservation (Jalali)"


# class ProfileInline(admin.StackedInline):
#     model = Profile


class UserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm

    model = User
    # inlines = [ProfileInline]
    list_display = ("username", 'phone_number', 'first_name', 'last_name', 'email')
    list_filter = ('is_admin',)

    fieldsets = (
        (None, {'fields': ('username', 'phone_number', 'email', 'first_name', 'last_name', 'password')}),
        ('permissions', {'fields': ('is_admin', 'last_login')})
    )

    add_fieldsets = (
        (None, {'fields': ('username', 'phone_number', 'email', 'first_name', 'last_name', 'password1', 'password2')}),
    )

    search_fields = ('username', 'phone_number')
    ordering = ("username",)
    filter_horizontal = ()


admin.site.unregister(Group)
admin.site.register(User, UserAdmin)


@admin.register(OtpCode)
class OtpCodeAdmin(ModelAdmin):
    list_display = ('phone_number', 'code', 'created')