import { BrowserRouter, Routes, Route, Link, NavLink } from "react-router-dom";
import { useState } from "react";
import { Heart, MapPin, Menu, X } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import navStyles from "./styles/nav.module.css";

import Home from "./components/Home";
import RoomDetail from "./components/RoomDetail";
import ReservationForm from "./components/ReservationForm";
import Checkout from "./components/Checkout";
import Login from "./components/Login";
import Register from "./components/Register";
import VerifyCode from "./components/VerifyCode";
import ReservationStatus from "./components/ReservationStatus";
import About from "./components/About";
import { WeblogList, WeblogDetail } from "./components/Weblog";
import Experiences from "./components/Experiences";
import TravelGuide from "./components/TravelGuide";
import Favorites from "./components/Favorites";
import { FavoritesProvider, useFavorites } from "./context/FavoritesContext";

function ReservationSuccess() {
  return <h1>رزرو شما با موفقیت ثبت شد ✅</h1>;
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${navStyles.link} ${navStyles.linkActive}` : navStyles.link;
}

function Nav() {
  const { user, logout, authError } = useAuth();
  const { ids: favoriteIds } = useFavorites();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={navStyles.nav} aria-label="پیمایش اصلی">
      <Link to="/" className={navStyles.brand} onClick={closeMenu}>
        <MapPin className={navStyles.brandIcon} size={22} strokeWidth={2.2} aria-hidden="true" />
        <span>سهند</span>
      </Link>

      <div
        id="main-navigation-links"
        className={menuOpen ? `${navStyles.links} ${navStyles.linksOpen}` : navStyles.links}
      >
        <NavLink to="/" end className={navLinkClass} onClick={closeMenu}>خانه</NavLink>
        <NavLink to="/weblog" className={navLinkClass} onClick={closeMenu}>وبلاگ</NavLink>
        <NavLink to="/travel-guide" className={navLinkClass} onClick={closeMenu}>راهنمای سفر</NavLink>
        <NavLink to="/experiences" className={navLinkClass} onClick={closeMenu}>تجربه‌های محلی</NavLink>
        <NavLink to="/favorites" className={navLinkClass} onClick={closeMenu}>
          <Heart size={15} aria-hidden="true" />
          علاقه‌مندی‌ها ({favoriteIds.length})
        </NavLink>
        <NavLink to="/about" className={navLinkClass} onClick={closeMenu}>درباره ما</NavLink>
        {user && (
          <NavLink to="/my-reservations" className={navLinkClass} onClick={closeMenu}>رزروهای من</NavLink>
        )}
      </div>

      <div className={navStyles.actions}>
        {authError && <span role="alert">{authError}</span>}
        {user ? (
          <>
            <span className={navStyles.userGreeting}>سلام، {user.first_name}</span>
            <button className={navStyles.logoutBtn} onClick={logout}>خروج</button>
          </>
        ) : (
          <>
            <Link to="/login" className={navStyles.ghostLink} onClick={closeMenu}>ورود</Link>
            <Link to="/register" className={navStyles.primaryLink} onClick={closeMenu}>ثبت‌نام</Link>
          </>
        )}
        <button
          type="button"
          className={navStyles.menuToggle}
          aria-label={menuOpen ? "بستن فهرست" : "بازکردن فهرست"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation-links"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FavoritesProvider>
        <BrowserRouter>
          <div className={navStyles.appShell}>
            <Nav />
            <div className={navStyles.content}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/rooms/:roomId" element={<RoomDetail />} />
                <Route path="/rooms/:roomId/reserve" element={<ReservationForm />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/reservation-success" element={<ReservationSuccess />} />
                <Route path="/my-reservations" element={<ReservationStatus />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/verify" element={<VerifyCode />} />
                <Route path="/weblog" element={<WeblogList />} />
                <Route path="/weblog/:weblogId" element={<WeblogDetail />} />
                <Route path="/experiences" element={<Experiences />} />
                <Route path="/travel-guide" element={<TravelGuide />} />
                <Route path="/favorites" element={<Favorites />} />
                <Route path="/about" element={<About />} />
              </Routes>
            </div>
            <footer className={navStyles.footer}>
              <span className={navStyles.footerBrand}>سهند کندوان</span>
              <span>اقامت آرام، در دل تاریخ زنده کندوان.</span>
              <div className={navStyles.footerLinks}>
                <Link to="/experiences">تجربه‌های محلی</Link>
                <Link to="/travel-guide">راهنمای سفر</Link>
                <Link to="/favorites">علاقه‌مندی‌ها</Link>
              </div>
            </footer>
          </div>
        </BrowserRouter>
      </FavoritesProvider>
    </AuthProvider>
  );
}
