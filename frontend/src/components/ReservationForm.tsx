import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiFetch, getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import styles from "../styles/shared.module.css";
import type { ApiList, LocalExperience, ReservationQuote, Room } from "../types";
import { unwrapApiList } from "../types";

import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import type { MapDaysProps } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";

interface ReservationContact {
  phone_number: string;
  first_name: string;
  last_name: string;
}

// The picker's locale (persian_fa) renders digits in Farsi script
// (۱۴۰۴/۰۷/۰۱), but the backend sends/expects plain Latin-digit strings
// (1404/07/01, from Python's jdatetime). date.format() would silently
// produce Farsi digits and never match — so build the key manually from
// the raw numeric year/month/day instead, which is always Latin digits.
function toJalaliKey(date: DateObject): string {
  const y = date.year;
  const m = String(date.month.number).padStart(2, "0");
  const d = String(date.day).padStart(2, "0");
  return `${y}/${m}/${d}`;
}

function toJalaliKeyFromTimestamp(ms: number): string {
  const d = new DateObject({ date: new Date(ms), calendar: persian, locale: persian_fa });
  return toJalaliKey(d);
}

// Checks every day strictly between start and end against reservedDays.
// Uses a numeric day-count (via real elapsed milliseconds) as the loop
// bound instead of comparing formatted date strings — the previous
// version looped `cursor = cursor.add(1, "day")` until it string-matched
// `end`, which never terminates (freezing the tab) if end isn't strictly
// after start, e.g. equal dates or a reversed pair. A bounded numeric
// loop can't hang no matter what order the two dates come in.
function rangeOverlapsReserved(
  start: DateObject,
  end: DateObject,
  reservedDays: string[],
): boolean {
  const startMs = start.toDate().getTime();
  const endMs = end.toDate().getTime();
  const diffDays = Math.round((endMs - startMs) / 86400000);
  if (diffDays <= 0) return false; // same day or reversed — not a valid range at all, handled elsewhere
  for (let i = 1; i < diffDays; i++) {
    if (reservedDays.includes(toJalaliKeyFromTimestamp(startMs + i * 86400000))) return true;
  }
  return false;
}

export default function ReservationForm() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();

  const [room, setRoom] = useState<Room | null>(null);
  const [experiences, setExperiences] = useState<LocalExperience[]>([]);
  const [selectedExperiences, setSelectedExperiences] = useState<number[]>([]);
  const [guestCount, setGuestCount] = useState(2);
  const [reservedDays, setReservedDays] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateObject[]>([]);
  const [form, setForm] = useState<ReservationContact>({
    phone_number: "",
    first_name: "",
    last_name: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login");
      return;
    }
    if (!roomId) {
      setError("شناسه اقامتگاه معتبر نیست.");
      return;
    }
    Promise.all([
      apiFetch<Room>(`/rooms/${roomId}/`),
      apiFetch<{ reserved_days: string[] }>(`/rooms/${roomId}/reserved-days/`),
      apiFetch<ApiList<LocalExperience>>("/experiences/"),
    ]).then(([roomData, daysData, experienceData]) => {
      setRoom(roomData);
      setReservedDays(daysData.reserved_days);
      setExperiences(unwrapApiList(experienceData));
    }).catch((err) => {
      setError(getApiErrorMessage(err, "دریافت اطلاعات رزرو با خطا روبه‌رو شد"));
    });
  }, [roomId, user, authLoading, navigate]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setForm({ ...form, [event.currentTarget.name]: event.currentTarget.value });
  }

  // Only disables direct clicks on a reserved day — doesn't touch the
  // picker's own selection state, so it can't interfere with normal
  // two-click range picking.
  function mapDays({ date }: MapDaysProps<false, true>) {
    if (reservedDays.includes(toJalaliKey(date))) {
      return {
        disabled: true,
        style: { backgroundColor: "#a8402c", color: "#fff", borderRadius: "50%" },
      };
    }
  }

  function toggleExperience(id: number) {
    setSelectedExperiences((selected) => (
      selected.includes(id)
        ? selected.filter((experienceId) => experienceId !== id)
        : [...selected, id]
    ));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (dateRange.length < 2) {
      setError("لطفاً تاریخ شروع و پایان اقامت را انتخاب کنید.");
      return;
    }
    if (rangeOverlapsReserved(dateRange[0], dateRange[1], reservedDays)) {
      setError("این بازه شامل روز‌های رزرو شده است. لطفاً بازه دیگری انتخاب کنید.");
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        room_id: Number(roomId),
        ...form,
        reservation_date_start: toJalaliKey(dateRange[0]),
        reservation_date_end: toJalaliKey(dateRange[1]),
        guest_count: guestCount,
        experience_ids: selectedExperiences,
      };
      const validated = await apiFetch<ReservationQuote>("/reservations/validate/", {
        method: "POST",
        body,
      });
      navigate("/checkout", { state: validated });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "خطایی رخ داد"));
    } finally {
      setSubmitting(false);
    }
  }

  if (!room) {
    return error
      ? <p className={styles.error}>{error}</p>
      : <p>در حال بارگذاری...</p>;
  }

  return (
    <div>
      <h1>رزرو {room.name}</h1>
      {error && <p className={styles.error}>{error}</p>}

      <form onSubmit={handleSubmit}>
        <input name="first_name" placeholder="نام" value={form.first_name} onChange={handleChange} required />
        <input name="last_name" placeholder="نام خانوادگی" value={form.last_name} onChange={handleChange} required />
        <input name="phone_number" placeholder="شماره تلفن" value={form.phone_number} onChange={handleChange} required maxLength={11} />
        <label>
          تعداد همراهان
          <select value={guestCount} onChange={(e) => setGuestCount(Number(e.target.value))}>
            {Array.from({ length: 10 }, (_, index) => index + 1).map((count) => (
              <option key={count} value={count}>{count} نفر</option>
            ))}
          </select>
        </label>

        <label>
          بازه اقامت (شروع - پایان)
          <DatePicker
            range
            calendar={persian}
            locale={persian_fa}
            format="YYYY/MM/DD"
            value={dateRange}
            onChange={setDateRange}
            mapDays={mapDays}
            minDate={new Date()}
            numberOfMonths={1}
            placeholder="انتخاب تاریخ"
          />
        </label>

        <section className={styles.experiencePicker}>
          <h2>اقامتت را محلی‌تر کن</h2>
          <p>تجربه‌هایی را انتخاب کن تا همراه رزرو برای {guestCount} نفر برنامه‌ریزی شوند.</p>
          {experiences.length === 0 ? (
            <p className={styles.hint}>
              هنوز تجربه فعالی برای رزرو ثبت نشده است. می‌توانی رزرو اتاق را بدون
              تجربه ادامه بدهی.
            </p>
          ) : (
            <div className={styles.experienceGrid}>
              {experiences.map((experience) => {
                const selected = selectedExperiences.includes(experience.id);
                return (
                  <label
                    key={experience.id}
                    className={selected ? `${styles.experienceCard} ${styles.experienceSelected}` : styles.experienceCard}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleExperience(experience.id)}
                    />
                    <span className={styles.experienceMeta}>
                      {experience.duration_minutes} دقیقه · نفری {Number(experience.price_per_person).toLocaleString("fa-IR")} تومان
                    </span>
                    <strong>{experience.name}</strong>
                    <span>{experience.description}</span>
                  </label>
                );
              })}
            </div>
          )}
        </section>

        <button type="submit" disabled={submitting}>مشاهده پیش‌فاکتور</button>
      </form>
    </div>
  );
}
