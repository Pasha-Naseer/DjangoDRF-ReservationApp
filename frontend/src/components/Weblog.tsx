import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import styles from "../styles/shared.module.css";
import type { ApiList, Weblog, WeblogSummary } from "../types";
import { unwrapApiList } from "../types";

export function WeblogList() {
  const [weblogs, setWeblogs] = useState<WeblogSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ApiList<WeblogSummary>>("/weblogs/")
      .then((data) => setWeblogs(unwrapApiList(data)))
      .catch(() => setError("دریافت نوشته‌های وبلاگ با خطا روبه‌رو شد."));
  }, []);

  if (error) return <p className={styles.error} role="alert">{error}</p>;
  if (!weblogs) return <p>در حال بارگذاری...</p>;

  return (
    <div>
      <h1>وبلاگ</h1>
      {weblogs.length === 0 ? (
        <p className={styles.hint}>هنوز نوشته‌ای منتشر نشده است.</p>
      ) : (
        <div className={styles.grid}>
          {weblogs.map((w) => (
            <Link to={`/weblog/${w.id}`} key={w.id} className={styles.card}>
              <div className={styles.imageWrap}>
                {w.blog_image && (
                  <img src={w.blog_image} alt={w.title} className={styles.cardImage} />
                )}
              </div>
              <div className={styles.cardBody}>
                <h3 className={styles.cardTitle}>{w.title}</h3>
                <p className={styles.cardText}>{w.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function WeblogDetail() {
  const { weblogId } = useParams();
  const [weblog, setWeblog] = useState<Weblog | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setWeblog(null);
    setError(null);
    apiFetch<Weblog>(`/weblogs/${weblogId}/`)
      .then(setWeblog)
      .catch(() => setError("این نوشته در دسترس نیست یا دریافت آن ناموفق بود."));
  }, [weblogId]);

  if (error) return <p className={styles.error} role="alert">{error}</p>;
  if (!weblog) return <p>در حال بارگذاری...</p>;

  return (
    <article>
      <h1>{weblog.title}</h1>
      {weblog.blog_image && <img src={weblog.blog_image} alt={weblog.title} className={styles.galleryImage} />}
      <div dangerouslySetInnerHTML={{ __html: weblog.body }} />
    </article>
  );
}
