import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import "./welcome.css";

export function Welcome() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleStartPlanning = () => {
    navigate(user ? "/dashboard" : "/signup");
  };

  return (
    <div className="welcome-container">
      <section className="hero-copy">
        <p className="eyebrow">Your travel to-do list, all in one place</p>
        <h1>Get the details done. <em>Enjoy the getaway.</em></h1>
        <p className="hero-description">
          Keep plans, daily activities, and all those little travel tasks together. Make a list, check things off, and look forward to the fun part.
        </p>
        <div className="hero-actions">
          <button className="primary-cta" onClick={handleStartPlanning}>
            Make your trip list <span>→</span>
          </button>
          <div className="hero-note">
            <span className="note-check">✓</span>
            <span>Free to plan, satisfying to finish</span>
          </div>
        </div>
      </section>

      <section className="hero-visual" aria-label="Example travel to-do list">
        <div className="visual-orbit orbit-one"></div>
        <div className="visual-orbit orbit-two"></div>
        <div className="planner-preview">
          <div className="planner-heading">
            <div className="planner-heading-icon">✳</div>
            <div>
              <span className="planner-kicker">YOUR NEXT ADVENTURE</span>
              <h2>Lisbon getaway</h2>
              <p>July 12 – 17 <span>·</span> 6 days</p>
            </div>
          </div>
          <div className="task-progress">
            <div className="progress-copy"><strong>Trip prep</strong><span>3 of 5 done</span></div>
            <div className="progress-track"><span></span></div>
          </div>
          <div className="preview-task-list">
            <div className="preview-task completed-task">
              <span className="task-checkbox">✓</span>
              <span>Book flights</span>
              <small>DONE</small>
            </div>
            <div className="preview-task completed-task">
              <span className="task-checkbox">✓</span>
              <span>Reserve a place to stay</span>
              <small>DONE</small>
            </div>
            <div className="preview-task completed-task">
              <span className="task-checkbox">✓</span>
              <span>Check passport expiry</span>
              <small>DONE</small>
            </div>
            <div className="preview-task">
              <span className="task-checkbox"></span>
              <span>Save offline maps</span>
              <small className="task-today">TO DO</small>
            </div>
            <div className="preview-task">
              <span className="task-checkbox"></span>
              <span>Pack walking shoes</span>
              <small className="task-today">TO DO</small>
            </div>
          </div>
          <div className="itinerary-preview">
            <div className="itinerary-date"><strong>12</strong><span>FRI</span></div>
            <div className="itinerary-info">
              <span>DAY 1 PLAN</span>
              <strong>Arrive & explore Alfama</strong>
            </div>
            <span className="itinerary-arrow">↗</span>
          </div>
        </div>
        <div className="floating-tag"><span>✓</span> One less thing to remember</div>
      </section>
    </div>
  );
}
