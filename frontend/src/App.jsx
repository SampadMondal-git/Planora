import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import "./App.css";

import { Header } from "./components/header.jsx";
import { Welcome } from "./components/welcome.jsx";
import { Destination } from "./components/destination";
import { TripPlanner } from "./components/tripplanner.jsx";
import { SignIn, SignUp } from "./components/auth.jsx";
import { Dashboard } from "./components/Dashboard.jsx";
import { RequireAuth } from "./components/RequireAuth.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";

export default function App() {
  return (
    <>
      <Router>
        <AuthProvider>
          <Header />
          <div className="main-content">
            <Routes>
              <Route path="/" element={<Welcome />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/signup" element={<SignUp />} />
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/enter-your-plans"
                element={
                  <RequireAuth>
                    <Destination />
                  </RequireAuth>
                }
              />
              <Route
                path="/planner/:tripId"
                element={
                  <RequireAuth>
                    <TripPlanner />
                  </RequireAuth>
                }
              />
            </Routes>
          </div>
          <footer className="site-footer">
            <span className="footer-copyright">
              © {new Date().getFullYear()} Planora. All rights reserved.
            </span>
            <a
              className="footer-credit"
              href="https://sampad-mondal-portfolio.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Developed by Sam
            </a>
          </footer>
        </AuthProvider>
      </Router>

      <Analytics />
      <SpeedInsights />
    </>
  );
}
