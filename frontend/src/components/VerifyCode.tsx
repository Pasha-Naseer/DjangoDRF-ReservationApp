import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch, getApiErrorMessage, setTokens } from "../api/client";
import { useAuth } from "../context/AuthContext";
import styles from "../styles/shared.module.css";
import { isRegistrationForm } from "../types";
import type { AuthResponse } from "../types";

export default function VerifyCode() {
  const { state } = useLocation();
  const registrationInfo = isRegistrationForm(state) ? state : null;
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!registrationInfo) navigate("/register", { replace: true });
  }, [registrationInfo, navigate]);

  if (!registrationInfo) return <p>در حال بازگشت به ثبت‌نام...</p>;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const data = await apiFetch<AuthResponse>("/auth/verify/", {
        method: "POST",
        body: { ...registrationInfo, code: Number(code) },
      });
      setTokens(data);
      setUser(data.user);
      navigate("/");
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "کد اشتباه است"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1>تایید شماره تلفن</h1>
      <p>کد ارسال شده به {registrationInfo.phone_number} را وارد کنید</p>
      {error && <p className={styles.error}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="کد ۴ رقمی" required maxLength={4} />
        <button type="submit" disabled={submitting}>تایید</button>
      </form>
    </div>
  );
}
