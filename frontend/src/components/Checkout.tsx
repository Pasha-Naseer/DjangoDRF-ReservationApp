import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch, getApiErrorMessage } from "../api/client";
import styles from "../styles/shared.module.css";
import { isReservationQuote } from "../types";

export default function Checkout() {
  const { state } = useLocation();
  const pending = isReservationQuote(state) ? state : null;
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!pending) navigate("/", { replace: true });
  }, [pending, navigate]);

  if (!pending) return <p>اطلاعات پرداخت پیدا نشد؛ در حال بازگشت...</p>;
  const quote = pending;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!receipt) {
      setError("لطفاً تصویر رسید را بارگذاری کنید.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch("/reservations/", {
        method: "POST",
        isMultipart: true,
        body: {
          room: quote.room_id,
          phone_number: quote.phone_number,
          first_name: quote.first_name,
          last_name: quote.last_name,
          reservation_date_start: quote.reservation_date_start,
          reservation_date_end: quote.reservation_date_end,
          quote_token: quote.quote_token,
          guest_count: quote.guest_count,
          experience_ids: JSON.stringify(quote.experiences.map((experience) => experience.id)),
          receipt,
        },
      });
      navigate("/reservation-success");
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "خطایی در ثبت رزرو رخ داد"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1>تکمیل رزرو و پرداخت</h1>
      <ul>
        <li>اتاق: {quote.room_name}</li>
        <li>نام: {quote.first_name} {quote.last_name}</li>
        <li>تلفن: {quote.phone_number}</li>
        <li>از {quote.reservation_date_start} تا {quote.reservation_date_end}</li>
        <li>تعداد شب: {quote.total_days} · تعداد همراهان: {quote.guest_count} نفر</li>
        <li>هزینه اقامت: {Number(quote.accommodation_total).toLocaleString("fa-IR")} تومان</li>
        {quote.experiences.length > 0 && (
          <li>
            تجربه‌های انتخاب‌شده:
            <ul>
              {quote.experiences.map((experience) => (
                <li key={experience.id}>
                  {experience.name} — {Number(experience.total_price).toLocaleString("fa-IR")} تومان
                </li>
              ))}
            </ul>
          </li>
        )}
        <li>مبلغ کل: <strong>{Number(quote.total_price).toLocaleString("fa-IR")} تومان</strong></li>
      </ul>
      {error && <p className={styles.error}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <label>
          تصویر رسید پرداخت:
          <input type="file" accept="image/*" onChange={(event: ChangeEvent<HTMLInputElement>) => setReceipt(event.currentTarget.files?.[0] ?? null)} required />
        </label>
        <button type="submit" disabled={submitting}>ثبت نهایی رزرو</button>
      </form>
    </div>
  );
}
