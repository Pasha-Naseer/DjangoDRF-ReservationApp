import { Link } from "react-router-dom";
import { ArrowUpLeft, MapPin } from "lucide-react";
import type { Room } from "../types";
import styles from "../styles/shared.module.css";
import FavoriteButton from "./FavoriteButton";

interface RoomCardProps {
  room: Room;
}

function roomPrice(room: Room): number {
  return Number(room.price_with_discount ?? room.price_per_night);
}

export default function RoomCard({ room }: RoomCardProps) {
  return (
    <article className={styles.roomCard}>
      <FavoriteButton roomId={room.id} />
      <Link to={`/rooms/${room.id}`} className={styles.roomCardLink}>
        <div className={styles.roomImage}>
          <img
            src={room.images[0] || "/media/fallback.png"}
            alt={room.name}
            loading="lazy"
          />
          {room.has_discount && (
            <span className={styles.roomBadge}>٪{room.discount} تخفیف</span>
          )}
          <span className={styles.roomImageLabel}>اقامتگاه سهند</span>
        </div>
        <div className={styles.roomInfo}>
          <div className={styles.roomTitleLine}>
            <h3>{room.name}</h3>
            {room.hotel && room.hotel.stars > 0 && (
              <span className={styles.roomStars} aria-label={`${room.hotel.stars} ستاره`}>
                <span aria-hidden="true">★</span> {room.hotel.stars}
              </span>
            )}
          </div>
          <p className={styles.roomLocation}>
            <MapPin size={15} aria-hidden="true" />
            {room.hotel?.name || "روستای کندوان"}
          </p>
          <div className={styles.roomCardBottom}>
            <span className={styles.roomPriceLabel}>هر شب از</span>
            <strong>{roomPrice(room).toLocaleString("fa-IR")} <small>تومان</small></strong>
            <ArrowUpLeft className={styles.roomArrow} size={17} aria-hidden="true" />
          </div>
        </div>
      </Link>
    </article>
  );
}
