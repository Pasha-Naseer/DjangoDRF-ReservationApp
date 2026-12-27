import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Reservation } from "../types";

export default function ReservationStatus() {
  const { user, authLoading } = useAuth();
  const navigate = useNavigate();
  const [reservations, setReservations] = useState<Reservation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login");
      return;
    }
    apiFetch<Reservation[]>("/reservations/mine/")
      .then(setReservations)
      .catch(() => setError("دریافت رزروها با خطا روبه‌رو شد. لطفاً دوباره وارد شوید."));
  }, [user, authLoading, navigate]);

  if (error) return <p role="alert">{error}</p>;
  if (!reservations) return <p>در حال بارگذاری...</p>;

  return (
    <div>
      <h1>رزروهای من</h1>
      {reservations.length === 0 && <p>رزروی ثبت نشده است.</p>}
      <table>
        <thead>
          <tr><th>اتاق</th><th>از</th><th>تا</th><th>همراهان / تجربه‌ها</th><th>مبلغ کل</th><th>وضعیت</th></tr>
        </thead>
        <tbody>
          {reservations.map((r) => (
            <tr key={r.id}>
              <td>{r.room.name}</td>
              <td>{r.reservation_date_start_jalali}</td>
              <td>{r.reservation_date_end_jalali}</td>
              <td>
                {r.guest_count} نفر
                {r.experiences?.map((experience, index) => (
                  <div key={`${r.id}-${experience.experience ?? index}`}>{experience.name}</div>
                ))}
              </td>
              <td>{Number(r.total_price).toLocaleString("fa-IR")} تومان</td>
              <td>{r.status_display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
