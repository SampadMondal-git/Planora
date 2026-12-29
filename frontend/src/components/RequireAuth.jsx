import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="route-status">Checking your session…</p>;
  }
  if (!user) {
    return <Navigate to="/signin" replace state={{ from: location }} />;
  }
  return children;
}
