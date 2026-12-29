import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import "./header.css";
import Logo from "../assets/logo.web.png";

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isSignIn = location.pathname === "/signin";
  const isSignUp = location.pathname === "/signup";
  const isInAuth = isSignIn || isSignUp;
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/signin", { replace: true });
    } catch (error) {
      console.error("Could not sign out:", error);
    }
  };

  return (
    <div className="header-container">
      <Link className="brand" to="/" aria-label="Planora home">
        <img src={Logo} alt="" />
        <span>Planora</span>
      </Link>
      {!isInAuth && (
        <nav className="main-nav" aria-label="Main navigation">
          <Link className={location.pathname === "/" ? "active" : ""} to="/">Discover</Link>
          {user && (
            <>
              <Link className={location.pathname === "/dashboard" ? "active" : ""} to="/dashboard">My trips</Link>
              <Link className={location.pathname === "/enter-your-plans" ? "active" : ""} to="/enter-your-plans">Plan a trip</Link>
            </>
          )}
        </nav>
      )}
      <div className={`login-container ${isInAuth ? "auth-navigation" : ""}`}>
        {user ? (
          <button className="signin-button" onClick={handleLogout}>Log out</button>
        ) : (
          <>
            <button
              className={`signin-button ${isSignIn ? "is-active" : ""}`}
              aria-current={isSignIn ? "page" : undefined}
              onClick={() => navigate("/signin")}
            >
              Log in
            </button>
            <button
              className={`signup-button ${isSignUp ? "is-active" : ""}`}
              aria-current={isSignUp ? "page" : undefined}
              onClick={() => navigate("/signup")}
            >
              Sign up
            </button>
          </>
        )}
      </div>
    </div>
  );
}
