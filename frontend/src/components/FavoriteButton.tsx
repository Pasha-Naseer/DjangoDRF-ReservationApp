import { useFavorites } from "../context/FavoritesContext";
import { Heart } from "lucide-react";
import styles from "../styles/shared.module.css";

interface FavoriteButtonProps {
  roomId: number;
  className?: string;
}

export default function FavoriteButton({ roomId, className }: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(roomId);

  return (
    <button
      type="button"
      className={`${styles.favoriteButton} ${className ?? ""}`.trim()}
      aria-label={saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      aria-pressed={saved}
      title={saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      onClick={() => toggleFavorite(roomId)}
    >
      <Heart size={20} strokeWidth={2} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
