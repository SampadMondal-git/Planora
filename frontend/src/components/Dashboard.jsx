import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getApiError } from "../lib/api";
import { useAuth } from "../context/useAuth";
import { DeleteConfirmation } from "./delete-confirmation";
import "./dashboard.css";

function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tripToDelete, setTripToDelete] = useState(null);
  const [deletingTripId, setDeletingTripId] = useState(null);

  const loadTrips = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/api/trips");
      setTrips(data.trips);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const confirmDeleteTrip = async () => {
    if (!tripToDelete || deletingTripId) return;
    const tripId = tripToDelete._id;
    setError("");
    setDeletingTripId(tripId);
    try {
      await api.delete(`/api/trips/${tripId}`);
      setTrips((currentTrips) =>
        currentTrips.filter((trip) => trip._id !== tripId)
      );
      setTripToDelete(null);
    } catch (requestError) {
      setError(getApiError(requestError));
      setTripToDelete(null);
    } finally {
      setDeletingTripId(null);
    }
  };

  return (
    <main className="dashboard-page">
      <section className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">YOUR TRAVEL SPACE</p>
          <h1>Welcome, {user.name}</h1>
          <p>Pick up where you left off or start planning somewhere new.</p>
        </div>
        <button
          className="dashboard-create"
          onClick={() => navigate("/enter-your-plans")}
        >
          + Plan a trip
        </button>
      </section>

      {error && <p className="dashboard-error" role="alert">{error}</p>}

      <section className="dashboard-trips" aria-labelledby="trips-heading">
        <div className="dashboard-section-heading">
          <h2 id="trips-heading">My trips</h2>
          <span>{trips.length} {trips.length === 1 ? "trip" : "trips"}</span>
        </div>

        {loading ? (
          <p className="dashboard-empty">Loading your trips…</p>
        ) : trips.length === 0 ? (
          <div className="dashboard-empty">
            <h3>Your next adventure starts here</h3>
            <p>Create a trip to save its dates, destination, and daily plans.</p>
            <button
              className="dashboard-create"
              onClick={() => navigate("/enter-your-plans")}
            >
              Plan your first trip
            </button>
          </div>
        ) : (
          <div className="trip-card-grid">
            {trips.map((trip) => {
              const taskCount = trip.notes.reduce(
                (total, note) => total + note.subNotes.length,
                0
              );
              const completedCount = trip.notes.reduce(
                (total, note) =>
                  total + note.subNotes.filter((task) => task.completed).length,
                0
              );
              const progress =
                taskCount === 0 ? 0 : Math.round((completedCount / taskCount) * 100);

              return (
                <article className="trip-card" key={trip._id}>
                  <p className="trip-card-label">UPCOMING ADVENTURE</p>
                  <h3>{trip.location.name.split(",")[0]}</h3>
                  <p className="trip-card-destination">{trip.location.name}</p>
                  <p className="trip-card-date">
                    Departure · {formatDate(trip.departureDate)}
                  </p>
                  <div className="trip-progress-copy">
                    <span>Planning progress</span>
                    <span>{completedCount}/{taskCount} tasks</span>
                  </div>
                  <div
                    className="trip-progress-track"
                    role="progressbar"
                    aria-label="Trip planning progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={progress}
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <div className="trip-card-actions">
                    <button
                      className="trip-card-open"
                      onClick={() => navigate(`/planner/${trip._id}`)}
                    >
                      Continue planning
                    </button>
                    <button
                      className="trip-card-delete"
                      onClick={() => setTripToDelete(trip)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      {tripToDelete && (
        <DeleteConfirmation
          title={`Delete ${tripToDelete.location.name.split(",")[0]}?`}
          message="This trip and all of its day plans will be permanently deleted."
          onCancel={() => {
            if (!deletingTripId) setTripToDelete(null);
          }}
          onConfirm={confirmDeleteTrip}
          isConfirming={deletingTripId === tripToDelete._id}
        />
      )}
    </main>
  );
}
