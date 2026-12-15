export type Money = number | string;

export interface User {
  id: number;
  username: string;
  phone_number: string;
  email: string;
  first_name: string;
  last_name: string;
}

export interface TokenPair {
  access: string;
  refresh: string;
}

export interface AuthResponse extends TokenPair {
  user: User;
}

export interface Hotel {
  id: number;
  name: string;
  address: string;
  stars: number;
}

export interface Room {
  id: number;
  hotel: Hotel | null;
  name: string;
  description: string;
  price_per_night: Money;
  has_discount: boolean;
  discount: Money | null;
  price_with_discount: Money | null;
  images: string[];
}

export type ExperienceCategory = "culture" | "food" | "craft" | "nature";

export interface LocalExperience {
  id: number;
  name: string;
  category: ExperienceCategory;
  description: string;
  duration_minutes: number;
  price_per_person: Money;
}

export interface WeblogSummary {
  id: number;
  title: string;
  blog_image: string | null;
  summary: string;
  pub_date: string;
}

export interface Weblog extends WeblogSummary {
  body: string;
}

export interface QuotedExperience extends LocalExperience {
  guest_count: number;
  total_price: Money;
}

export interface ReservationQuote {
  room_id: number;
  room_name: string;
  phone_number: string;
  first_name: string;
  last_name: string;
  reservation_date_start: string;
  reservation_date_end: string;
  guest_count: number;
  total_days: number;
  accommodation_total: Money;
  experience_total: Money;
  total_price: Money;
  quote_token: string;
  experiences: QuotedExperience[];
}

export interface ReservationExperience {
  experience: number | null;
  name: string;
  category: string;
  duration_minutes: number;
  price_per_person: Money;
  guest_count: number;
  total_price: Money;
}

export interface Reservation {
  id: number;
  room: Room;
  phone_number: string | null;
  first_name: string | null;
  last_name: string | null;
  reservation_date_start: string;
  reservation_date_end: string;
  reservation_date_start_jalali: string;
  reservation_date_end_jalali: string;
  guest_count: number;
  experiences: ReservationExperience[];
  total_days: number;
  total_price: Money;
  status: string | null;
  status_display: string;
  receipt: string | null;
}

export interface RegistrationForm {
  my_username: string;
  phone_number: string;
  my_email: string;
  first_name: string;
  last_name: string;
  password: string;
}

export interface PaginatedList<T> {
  results: T[];
}

export type ApiList<T> = T[] | PaginatedList<T>;

export function unwrapApiList<T>(data: ApiList<T>): T[] {
  return Array.isArray(data) ? data : data.results;
}

export function isRegistrationForm(value: unknown): value is RegistrationForm {
  if (typeof value !== "object" || value === null) return false;
  const form = value as Record<string, unknown>;
  return (
    typeof form.my_username === "string" &&
    typeof form.phone_number === "string" &&
    typeof form.my_email === "string" &&
    typeof form.first_name === "string" &&
    typeof form.last_name === "string" &&
    typeof form.password === "string"
  );
}

function isMoney(value: unknown): value is Money {
  return typeof value === "number" || typeof value === "string";
}

function isQuotedExperience(value: unknown): value is QuotedExperience {
  if (typeof value !== "object" || value === null) return false;
  const experience = value as Record<string, unknown>;
  return (
    typeof experience.id === "number" &&
    typeof experience.name === "string" &&
    (experience.category === "culture" ||
      experience.category === "food" ||
      experience.category === "craft" ||
      experience.category === "nature") &&
    typeof experience.description === "string" &&
    typeof experience.duration_minutes === "number" &&
    isMoney(experience.price_per_person) &&
    typeof experience.guest_count === "number" &&
    isMoney(experience.total_price)
  );
}

export function isReservationQuote(value: unknown): value is ReservationQuote {
  if (typeof value !== "object" || value === null) return false;
  const quote = value as Record<string, unknown>;
  return (
    typeof quote.room_id === "number" &&
    typeof quote.room_name === "string" &&
    typeof quote.quote_token === "string" &&
    Array.isArray(quote.experiences) &&
    quote.experiences.every(isQuotedExperience) &&
    typeof quote.total_days === "number" &&
    isMoney(quote.total_price) &&
    typeof quote.reservation_date_start === "string" &&
    typeof quote.reservation_date_end === "string" &&
    typeof quote.phone_number === "string" &&
    typeof quote.first_name === "string" &&
    typeof quote.last_name === "string" &&
    typeof quote.guest_count === "number" &&
    isMoney(quote.accommodation_total) &&
    isMoney(quote.experience_total)
  );
}
