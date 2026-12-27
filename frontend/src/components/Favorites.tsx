import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import type { ApiList, Room } from "../types";
import { unwrapApiList } from "../types";
import { useFavorites } from "../context/FavoritesContext";
import styles from "../styles/shared.module.css";
import RoomCard from "./RoomCard";

export default function Favorites() {
  const { ids, warning } = useFavorites();
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ApiList<Room>>("/rooms/")
      .then((data) => setRooms(unwrapApiList(data)))
      .catch(() => setError("دریافت اقامتگاه‌ها ناموفق بود. لطفاً دوباره تلاش کن."));
  }, []);

  const savedRooms = rooms?.filter((room) => ids.includes(room.id)) ?? [];

  return (
    <main>
      <h1>اقامتگاه‌های محبوب من</h1>
      <p>اتاق‌هایی که ذخیره کرده‌ای، برای مقایسه و برنامه‌ریزی اینجا می‌مانند.</p>
      {warning && <p className={styles.hint} role="status">{warning}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {rooms === null && !error && <p>در حال بارگذاری...</p>}
      {rooms && ids.length === 0 && (
        <div className={styles.emptyState}>
          <h2>هنوز اقامتگاهی ذخیره نکرده‌ای</h2>
          <p>با زدن نشان قلب روی کارت هر اتاق، آن را به این فهرست اضافه کن.</p>
          <Link to="/#rooms" className="btn">دیدن اقامتگاه‌ها</Link>
        </div>
      )}
      {rooms && ids.length > 0 && savedRooms.length === 0 && (
        <div className={styles.emptyState}>
          <h2>اقامتگاه‌های ذخیره‌شده در دسترس نیستند</h2>
          <p>ممکن است فهرست اقامتگاه‌ها تغییر کرده باشد.</p>
          <Link to="/#rooms" className="btn">دیدن اقامتگاه‌ها</Link>
        </div>
      )}
      {savedRooms.length > 0 && (
        <section className={styles.roomGrid} aria-label="اقامتگاه‌های ذخیره‌شده">
          {savedRooms.map((room) => <RoomCard key={room.id} room={room} />)}
        </section>
      )}
    </main>
  );
}
