import { Link } from "react-router-dom";
import styles from "../styles/travelGuide.module.css";

const essentials = [
  {
    title: "مسیر و رفت‌وآمد",
    description:
      "پیش از حرکت، مسیر و وضعیت راه را با نقشه و منابع روز بررسی کن و برای آخرین بخش مسیر زمان کافی در نظر بگیر.",
  },
  {
    title: "کفش و پوشاک",
    description:
      "برای مسیرهای سنگی و ناهموار، کفش راحت و مناسب پیاده‌روی بردار. لباس لایه‌ای کمک می‌کند با تغییر شرایط راحت‌تر باشی.",
  },
  {
    title: "اقامتت را هماهنگ کن",
    description:
      "ظرفیت، امکانات اتاق، ساعت ورود و جزئیات دسترسی را پیش از نهایی‌کردن رزرو با میزبان بررسی کن.",
  },
  {
    title: "با احترام به بافت روستا",
    description:
      "کندوان خانه و محل زندگی مردم است؛ برای عکاسی از افراد یا ورود به فضاهای خصوصی، اول اجازه بگیر.",
  },
];

const itinerary = [
  {
    time: "روز ورود",
    title: "آرام شروع کن",
    description:
      "پس از تحویل اتاق، زمانی برای استراحت و آشنایی با محدوده اقامتگاه بگذار. اگر گشت یا فعالیتی در نظر داری، زمان آن را از قبل با میزبان هماهنگ کن.",
  },
  {
    time: "روز کامل",
    title: "کندوان را با قدم‌های خودت ببین",
    description:
      "برای گشت‌وگذار عجله نکن، مسیر و توان پیاده‌روی همراهانت را در نظر بگیر و برای توقف، غذا یا تجربه‌های محلی زمان آزاد بگذار.",
  },
  {
    time: "روز حرکت",
    title: "بدون عجله جمع‌بندی کن",
    description:
      "زمان خروج را با میزبان چک کن، وسایل را بررسی کن و پیش از حرکت وضعیت مسیر و زمان سفر را دوباره ببین.",
  },
];

export default function TravelGuide() {
  return (
    <main className={styles.guide}>
      <header className={styles.hero}>
        <span className={styles.eyebrow}>راهنمای سفر به کندوان</span>
        <h1>برای سفری آرام‌تر، از قبل آماده شو</h1>
        <p>
          نکته‌های کاربردی برای برنامه‌ریزی اقامت، گشت‌وگذار و احترام به زندگی
          روزمره روستا؛ جزئیات مسیر و شرایط را نزدیک زمان سفر دوباره بررسی کن.
        </p>
        <div className={styles.actions}>
          <Link to="/#rooms" className={styles.primaryAction}>پیدا کردن اقامتگاه</Link>
          <Link to="/experiences" className={styles.secondaryAction}>دیدن تجربه‌های محلی</Link>
        </div>
      </header>

      <nav className={styles.contents} aria-label="بخش‌های راهنمای سفر">
        <a href="#before-you-go">پیش از حرکت</a>
        <a href="#suggested-plan">برنامه پیشنهادی</a>
        <a href="#booking">رزرو اقامت</a>
      </nav>

      <section id="before-you-go" className={styles.section}>
        <div className={styles.sectionHeading}>
          <span>چک‌لیست سفر</span>
          <h2>پیش از حرکت این‌ها را بررسی کن</h2>
        </div>
        <div className={styles.essentials}>
          {essentials.map((item, index) => (
            <article className={styles.essentialCard} key={item.title}>
              <span className={styles.number}>۰{index + 1}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="suggested-plan" className={styles.section}>
        <div className={styles.sectionHeading}>
          <span>با ریتم خودت</span>
          <h2>یک برنامه ساده برای اقامت</h2>
          <p>این فقط یک الگوست؛ برنامه را با شرایط مسیر و همراهانت هماهنگ کن.</p>
        </div>
        <ol className={styles.itinerary}>
          {itinerary.map((item) => (
            <li key={item.time}>
              <span className={styles.itineraryTime}>{item.time}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="booking" className={styles.booking}>
        <span className={styles.eyebrow}>رزرو شفاف</span>
        <h2>اقامتت را پیش از سفر هماهنگ کن</h2>
        <p>
          اتاق و تاریخ را انتخاب کن، تعداد همراهان را مشخص کن و پیش‌فاکتور را
          پیش از ادامه ببین. تجربه‌های محلی اختیاری‌اند و می‌توانی بدون انتخاب
          آن‌ها هم رزرو اتاق را ادامه بدهی.
        </p>
        <div className={styles.actions}>
          <Link to="/#rooms" className={styles.primaryAction}>انتخاب اتاق</Link>
          <Link to="/about" className={styles.secondaryAction}>تماس و اطلاعات اقامتگاه</Link>
        </div>
      </section>

      <p className={styles.note}>
        نکته‌ها عمومی‌اند و جایگزین بررسی اطلاعات روز، شرایط سفر یا هماهنگی
        مستقیم با میزبان نیستند.
      </p>
    </main>
  );
}
