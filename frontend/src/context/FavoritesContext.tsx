import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

const STORAGE_KEY = "sahand-favorite-room-ids";

interface FavoritesState {
  ids: number[];
  warning: string | null;
}

interface FavoritesContextValue extends FavoritesState {
  isFavorite: (roomId: number) => boolean;
  toggleFavorite: (roomId: number) => void;
}

interface FavoritesProviderProps {
  children: ReactNode;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function readFavorites(): FavoritesState {
  if (typeof window === "undefined") return { ids: [], warning: null };
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ids: [], warning: null };
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return { ids: [], warning: "فهرست علاقه‌مندی‌ها معتبر نبود و بازنشانی شد." };
    }

    const ids = [...new Set(
      parsed.filter((value): value is number => (
        typeof value === "number" && Number.isSafeInteger(value) && value > 0
      )),
    )];
    return {
      ids,
      warning: ids.length === parsed.length
        ? null
        : "موارد نامعتبر از فهرست علاقه‌مندی‌ها حذف شدند.",
    };
  } catch {
    return { ids: [], warning: "ذخیره‌سازی علاقه‌مندی‌ها در این مرورگر در دسترس نیست." };
  }
}

export function FavoritesProvider({ children }: FavoritesProviderProps) {
  const [state, setState] = useState<FavoritesState>(readFavorites);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.ids));
      if (state.warning) setState((current) => ({ ...current, warning: null }));
    } catch {
      setState((current) => ({
        ...current,
        warning: "تغییرات علاقه‌مندی‌ها ذخیره نشدند؛ فضای ذخیره‌سازی مرورگر را بررسی کن.",
      }));
    }
  }, [state.ids, state.warning]);

  const isFavorite = useCallback(
    (roomId: number) => state.ids.includes(roomId),
    [state.ids],
  );
  const toggleFavorite = useCallback((roomId: number) => {
    setState((current) => ({
      ...current,
      ids: current.ids.includes(roomId)
        ? current.ids.filter((id) => id !== roomId)
        : [...current.ids, roomId],
    }));
  }, []);

  return (
    <FavoritesContext.Provider value={{ ...state, isFavorite, toggleFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error("useFavorites must be used within FavoritesProvider");
  return context;
}
