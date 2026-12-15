import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import styles from "../styles/shared.module.css";
import type { ApiList, ExperienceCategory, LocalExperience } from "../types";
import { unwrapApiList } from "../types";

const categoryNames: Record<ExperienceCategory, string> = {
  culture: "فرهنگ و تاریخ",
  food: "غذاهای محلی",
  craft: "هنر و صنایع دستی",
  nature: "طبیعت",
};

export default function Experiences() {
  const [experiences, setExperiences] = useState<LocalExperience[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ApiList<LocalExperience>>("/experiences/")
      .then((data) => setExperiences(unwrapApiList(data)))
      .catch(() => setError("دریافت تجربه‌های محلی با خطا روبه‌رو شد."));
  }, []);

  return (
    <main>
      <h1>تجربه‌های محلی کندوان</h1>
      <p>اقامتت را با تجربه‌هایی که حال‌وهوای این منطقه را نشان می‌دهند کامل کن.</p>
      {error && <p className={styles.error}>{error}</p>}
      {experiences === null && !error && <p>در حال بارگذاری...</p>}
      {experiences && experiences.length === 0 && (
        <p className={styles.hint}>
          هنوز تجربه فعالی ثبت نشده است. مدیر سامانه می‌تواند از پنل مدیریت،
          تجربه‌ها را اضافه یا فعال کند.
        </p>
      )}
      {experiences && experiences.length > 0 && (
        <section className={styles.experienceList}>
          {experiences.map((experience) => (
            <article key={experience.id} className={styles.experienceTile}>
              <span>{categoryNames[experience.category] ?? experience.category}</span>
              <h2>{experience.name}</h2>
              <p>{experience.description}</p>
              <p>{experience.duration_minutes} دقیقه</p>
              <strong>{Number(experience.price_per_person).toLocaleString("fa-IR")} تومان / نفر</strong>
            </article>
          ))}
        </section>
      )}
      <Link to="/" className="btn">انتخاب اتاق و ساخت اقامت</Link>
    </main>
  );
}
