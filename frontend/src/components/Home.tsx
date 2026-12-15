import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, CalendarDays, MapPin, ReceiptText, Search, Sparkles } from "lucide-react";
import { apiFetch } from "../api/client";
import styles from "../styles/shared.module.css";
import type { ApiList, ExperienceCategory, LocalExperience, Room, WeblogSummary } from "../types";
import { unwrapApiList } from "../types";
import RoomCard from "./RoomCard";

const categoryNames: Record<ExperienceCategory, string> = {
  culture: "فرهنگ و تاریخ",
  food: "طعم محلی",
  craft: "هنر و صنایع دستی",
  nature: "طبیعت",
};

type RoomSort = "recommended" | "price-low" | "price-high";

function roomPrice(room: Room): number {
  return Number(room.price_with_discount ?? room.price_per_night);
}

export default function Home() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [experiences, setExperiences] = useState<LocalExperience[]>([]);
  const [weblogs, setWeblogs] = useState<WeblogSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<RoomSort>("recommended");
  const [discountOnly, setDiscountOnly] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<ApiList<Room>>("/rooms/"),
      apiFetch<WeblogSummary[]>("/weblogs/latest/"),
      apiFetch<ApiList<LocalExperience>>("/experiences/"),
    ]).then(([roomList, latestWeblogs, experienceList]) => {
      setRooms(unwrapApiList(roomList));
      setWeblogs(latestWeblogs);
      setExperiences(unwrapApiList(experienceList));
    }).catch(() => {
      setError("دریافت اطلاعات صفحه با خطا روبه‌رو شد. لطفاً دوباره تلاش کنید.");
    }).finally(() => setLoading(false));
  }, []);

  const visibleRooms = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const matching = rooms.filter((room) => {
      const searchable = [
        room.name,
        room.description,
        room.hotel?.name,
        room.hotel?.address,
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return (!search || searchable.includes(search))
        && (!discountOnly || room.has_discount);
    });

    if (sortBy === "price-low") return matching.sort((a, b) => roomPrice(a) - roomPrice(b));
    if (sortBy === "price-high") return matching.sort((a, b) => roomPrice(b) - roomPrice(a));
    return matching;
  }, [rooms, query, sortBy, discountOnly]);

  if (loading) {
    return (
      <main className={styles.homeLoading} aria-live="polite">
        <span className={styles.loadingMark} />
        <p>در حال آماده‌کردن اقامت شما...</p>
      </main>
    );
  }

  return (
    <main className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <span className={styles.heroLocation}>
            <MapPin size={15} aria-hidden="true" />
            آذربایجان شرقی <span aria-hidden="true">·</span> کندوان
          </span>
          <span className={styles.eyebrow}>یک مقصد؛ هزار قصه</span>
          <h1>زندگی در دلِ <span>صخره‌های کندوان</span></h1>
          <p>
            میان خانه‌های سنگی بیدار شو، آرام‌تر سفر کن و کندوان را با تجربه‌های
            محلی از نزدیک بشناس.
          </p>
          <div className={styles.heroActions}>
            <a href="#rooms" className={styles.heroPrimary}>
              پیدا کردن اقامتگاه <ArrowLeft size={17} aria-hidden="true" />
            </a>
            <Link to="/experiences" className={styles.heroSecondary}>تجربه‌های محلی</Link>
          </div>
        </div>
        <div className={styles.heroCaption}>
          <span className={styles.heroCaptionMark}><Sparkles size={16} aria-hidden="true" /></span>
          <span>زندگی در خانه‌های سنگی</span>
        </div>
        <a className={styles.scrollCue} href="#rooms" aria-label="رفتن به فهرست اتاق‌ها">
          <ArrowDown size={18} aria-hidden="true" />
        </a>
      </section>

      <section className={styles.introStrip} aria-label="ویژگی‌های رزرو">
        <div className={styles.introItem}>
          <span className={styles.introNumber}><CalendarDays size={21} aria-hidden="true" /></span>
          <div><strong>تقویم شمسی</strong><span>تاریخ سفرت را ساده انتخاب کن</span></div>
        </div>
        <div className={styles.introItem}>
          <span className={styles.introNumber}><Sparkles size={21} aria-hidden="true" /></span>
          <div><strong>تجربه‌های محلی</strong><span>کندوان را نزدیک‌تر بشناس</span></div>
        </div>
        <div className={styles.introItem}>
          <span className={styles.introNumber}><ReceiptText size={21} aria-hidden="true" /></span>
          <div><strong>قیمت شفاف</strong><span>جزئیات هزینه پیش از ثبت رزرو</span></div>
        </div>
      </section>

      <section id="rooms" className={styles.homeSection}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionKicker}>اقامت در کندوان</span>
            <h2>اتاقی برای مکث کردن</h2>
            <p>خانه سنگی دلخواهت را پیدا کن و باقی سفر را به کندوان بسپار.</p>
          </div>
          <span className={styles.resultCount}>{visibleRooms.length} اقامتگاه</span>
        </div>

        {error && <p className={styles.error} role="alert">{error}</p>}

        {rooms.length > 0 && (
          <div className={styles.roomToolbar}>
            <label className={styles.searchBox}>
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جست‌وجوی اتاق یا اقامتگاه..."
                aria-label="جست‌وجوی اتاق یا اقامتگاه"
              />
            </label>
            <label className={styles.sortControl}>
              <span>مرتب‌سازی</span>
              <select value={sortBy} onChange={(event) => {
                const value = event.currentTarget.value;
                if (value === "recommended" || value === "price-low" || value === "price-high") {
                  setSortBy(value);
                }
              }}>
                <option value="recommended">پیشنهادی</option>
                <option value="price-low">ارزان‌ترین</option>
                <option value="price-high">گران‌ترین</option>
              </select>
            </label>
            <label className={styles.discountFilter}>
              <input
                type="checkbox"
                checked={discountOnly}
                onChange={(event) => setDiscountOnly(event.target.checked)}
              />
              فقط تخفیف‌دارها
            </label>
          </div>
        )}

        {rooms.length === 0 && !error ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon} aria-hidden="true">⌂</span>
            <h3>اتاق‌ها در حال آماده‌شدن‌اند</h3>
            <p>به‌زودی می‌توانی اقامتگاه‌های سنگی کندوان را از همین‌جا رزرو کنی.</p>
          </div>
        ) : visibleRooms.length > 0 ? (
          <div className={styles.roomGrid}>
            {visibleRooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        ) : rooms.length > 0 && !error ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon} aria-hidden="true">⌕</span>
            <h3>چیزی با این مشخصات پیدا نشد</h3>
            <p>عبارت جست‌وجو یا فیلتر تخفیف را تغییر بده.</p>
            <button type="button" className={styles.clearFilters} onClick={() => {
              setQuery("");
              setDiscountOnly(false);
            }}>
              پاک‌کردن فیلترها
            </button>
          </div>
        ) : null}
      </section>

      <section className={styles.experienceBanner}>
        <div className={styles.experienceBannerCopy}>
          <span className={styles.sectionKicker}>کندوان را زندگی کن</span>
          <h2>سفر فقط جایی نیست که می‌خوابی</h2>
          <p>با یک تجربه محلی، قصه‌ای به سفر خودت اضافه کن؛ از طعم‌های منطقه تا گشت‌وگذار در روستا.</p>
          <Link to="/experiences" className={styles.bannerLink}>دیدن تجربه‌ها <span aria-hidden="true">←</span></Link>
        </div>
        {experiences.length > 0 ? (
          <div className={styles.experiencePreview}>
            {experiences.slice(0, 3).map((experience, index) => (
              <Link to="/experiences" className={styles.experiencePreviewItem} key={experience.id}>
                <span className={styles.previewIndex}>۰{index + 1}</span>
                <span>
                  <small>{categoryNames[experience.category] ?? "تجربه محلی"}</small>
                  <strong>{experience.name}</strong>
                </span>
                <span className={styles.previewArrow} aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className={styles.experienceNote}>
            <span aria-hidden="true">✳</span>
            <p>هنوز تجربه فعالی منتشر نشده است؛ پس از ثبت تجربه‌ها در پنل مدیریت، می‌توانی آن‌ها را به رزروت اضافه کنی.</p>
          </div>
        )}
      </section>

      <section className={styles.homeSection}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionKicker}>یادداشت‌های سفر</span>
            <h2>از مجله سفر بخوان</h2>
          </div>
          <Link to="/weblog" className={styles.textLink}>همه نوشته‌ها <span aria-hidden="true">←</span></Link>
        </div>
        {weblogs.length > 0 ? (
          <div className={styles.blogGrid}>
            {weblogs.map((blog, index) => (
              <Link to={`/weblog/${blog.id}`} key={blog.id} className={styles.blogCard}>
                <span className={styles.blogIndex}>۰{index + 1}</span>
                {blog.blog_image && <img src={blog.blog_image} alt="" loading="lazy" />}
                <div>
                  <h3>{blog.title}</h3>
                  <p>{blog.summary}</p>
                  <span className={styles.blogRead}>خواندن مطلب <span aria-hidden="true">←</span></span>
                </div>
              </Link>
            ))}
          </div>
        ) : !error ? (
          <p className={styles.hint}>یادداشت‌های تازه به‌زودی منتشر می‌شوند.</p>
        ) : null}
      </section>
    </main>
  );
}
