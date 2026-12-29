import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { api, getApiError } from "../lib/api";
import "./destination.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIME_PERIODS = [
  { id: "morning", label: "Morning", range: "6 AM – 12 PM" },
  { id: "afternoon", label: "Afternoon", range: "12 PM – 5 PM" },
  { id: "evening", label: "Evening", range: "5 PM – 9 PM" },
  { id: "night", label: "Night", range: "9 PM – 6 AM" },
];

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;

  return Array.from({ length: 42 }, (_, index) =>
    new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset + index)
  );
}

function getTimePeriod(hour) {
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

function formatTime(value) {
  return new Date(`2000-01-01T${value}`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(value, options) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", options);
}

function getTimeSlots(periodId) {
  return Array.from({ length: 48 }, (_, index) => {
    const totalMinutes = index * 30;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    return { value: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`, hour };
  })
    .filter((slot) => getTimePeriod(slot.hour) === periodId)
    .sort((first, second) => {
      const firstHour = first.hour < 6 ? first.hour + 24 : first.hour;
      const secondHour = second.hour < 6 ? second.hour + 24 : second.hour;
      return firstHour - secondHour;
    });
}

export function Destination() {
  const [suggestions, setSuggestions] = useState([]);
  const [query, setQuery] = useState("");
  const [isSelected, setIsSelected] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [step, setStep] = useState(1);
  const [departureDate, setDepartureDate] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [activeTimePeriod, setActiveTimePeriod] = useState("morning");
  const [savingTrip, setSavingTrip] = useState(false);
  const [saveError, setSaveError] = useState("");
  const navigate = useNavigate();
  const suggestionCache = useRef(new Map());

  const fetchLocationSuggestions = useCallback(async (signal) => {
    const searchText = query.trim();
    if (isSelected || searchText.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const cacheKey = searchText.toLowerCase();
    const cachedPlaces = suggestionCache.current.get(cacheKey);
    if (cachedPlaces) {
      setSuggestions(cachedPlaces);
      setSearchError("");
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setSearchError("");
    try {
      const params = new URLSearchParams({ q: searchText, limit: "5" });
      const response = await axios.get(
        `https://photon.komoot.io/api/?${params.toString()}`,
        { signal }
      );
      if (signal.aborted) return;

      const places = response.data.features.map(({ properties }) => {
        const parts = [
          properties.name,
          properties.city,
          properties.state,
          properties.country,
        ].filter(Boolean);
        const displayName = parts
          .filter((part, index) => parts.indexOf(part) === index)
          .join(", ");

        return { display_name: displayName };
      });
      const results = places.filter((place) => place.display_name);
      if (suggestionCache.current.size >= 20) {
        const oldestQuery = suggestionCache.current.keys().next().value;
        suggestionCache.current.delete(oldestQuery);
      }
      suggestionCache.current.set(cacheKey, results);
      setSuggestions(results);
    } catch (error) {
      if (axios.isCancel(error)) return;
      console.error("Photon error:", error);
      setSuggestions([]);
      setSearchError("Destination search is unavailable right now. Try again.");
    } finally {
      if (!signal.aborted) setIsSearching(false);
    }
  }, [query, isSelected]);

  useEffect(() => {
    const controller = new AbortController();
    const debounce = setTimeout(
      () => fetchLocationSuggestions(controller.signal),
      300
    );
    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [fetchLocationSuggestions]);

  const handleSelect = useCallback((place) => {
    setQuery(place.display_name);
    setSuggestions([]);
    setIsSelected(true);
  }, []);

  const handleConfirm = useCallback(async () => {
    setSavingTrip(true);
    setSaveError("");
    try {
      const { data } = await api.post("/api/trips", {
        location: { name: query },
        departureDate,
        departureTime,
      });
      navigate(`/planner/${data.trip._id}`);
    } catch (error) {
      setSaveError(getApiError(error));
    } finally {
      setSavingTrip(false);
    }
  }, [query, departureDate, departureTime, navigate]);

  const handlePreviousStep = () => setStep((currentStep) => currentStep - 1);
  const handleNextStep = () => setStep((currentStep) => currentStep + 1);
  const todayKey = toDateKey(new Date());
  const calendarDays = getCalendarDays(visibleMonth);
  const currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const monthLabel = visibleMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const selectedDateLabel = departureDate
    ? formatDate(departureDate, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "Select your departure day";
  const selectedTimeLabel = departureTime
    ? formatTime(departureTime)
    : "Choose a time";

  return (
    <main className="plans-container">
      <section className="trip-setup-card">
        <div className="trip-stepper" aria-label={`Step ${step} of 3`}>
          {["Destination", "Date & time", "Review"].map((label, index) => {
            const stepNumber = index + 1;
            const stepClass =
              stepNumber === step
                ? "trip-step active"
                : stepNumber < step
                  ? "trip-step complete"
                  : "trip-step";

            return (
              <div className={stepClass} key={label}>
                <span className="trip-step-number">
                  {stepNumber < step ? "✓" : stepNumber}
                </span>
                <span>{label}</span>
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="trip-step-content">
            <p className="trip-setup-eyebrow">FIRST, THE FUN PART</p>
            <h1 className="trip-setup-title">Where are you headed?</h1>
            <p className="trip-setup-subtitle">
              Search for a city or place to start your next adventure.
            </p>

            <label className="field-label" htmlFor="destination-search">
              Destination
            </label>
            <div className="destination-search-box">
              <svg
                className="destination-search-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                id="destination-search"
                type="text"
                placeholder="Try “Kyoto, Japan”"
                className="destination-search-input"
                value={query}
                autoComplete="off"
                onChange={(event) => {
                  const nextQuery = event.target.value;
                  setQuery(nextQuery);
                  setSuggestions([]);
                  setSearchError("");
                  setIsSearching(nextQuery.trim().length >= 2);
                  setIsSelected(false);
                }}
              />
              {isSearching && (
                <span className="search-spinner" aria-label="Searching" />
              )}
            </div>

            {suggestions.length > 0 && !isSelected && (
              <ul className="destination-results" role="listbox" aria-label="Destinations">
                {suggestions.map((place, index) => (
                  <li key={`${place.display_name}-${index}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      className="destination-result"
                      onClick={() => handleSelect(place)}
                    >
                      <span className="result-pin" aria-hidden="true">⌖</span>
                      <span>{place.display_name}</span>
                      <span className="result-arrow" aria-hidden="true">↗</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {searchError && <p className="search-message error-message" role="alert">{searchError}</p>}
            {!searchError &&
              !isSearching &&
              query.trim().length >= 2 &&
              suggestions.length === 0 &&
              !isSelected && (
                <p className="search-message">No matches yet. Try another spelling.</p>
              )}

            {isSelected && (
              <div className="selected-destination">
                <span className="selected-check" aria-hidden="true">✓</span>
                <div>
                  <span className="selected-caption">YOUR DESTINATION</span>
                  <strong>{query}</strong>
                </div>
                <button
                  type="button"
                  className="change-destination"
                  onClick={() => {
                    setIsSelected(false);
                    setQuery("");
                  }}
                >
                  Change
                </button>
              </div>
            )}

            <p className="location-attribution">
              Search by{" "}
              <a href="https://photon.komoot.io/" target="_blank" rel="noreferrer">Photon</a>
              {" · "}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                © OpenStreetMap contributors
              </a>
            </p>

            <div className="trip-step-actions">
              <span className="step-hint">You can change this later</span>
              <button
                type="button"
                className="setup-button primary"
                onClick={handleNextStep}
                disabled={!isSelected}
              >
                Choose departure <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="trip-step-content">
            <p className="trip-setup-eyebrow">MAKE IT A DATE</p>
            <h1 className="trip-setup-title">When do you leave?</h1>
            <p className="trip-setup-subtitle">
              Pick a day and departure time for {query.split(",")[0]}.
            </p>

            <div className="departure-picker-grid">
              <section className="picker-panel" aria-labelledby="date-picker-title">
                <div className="picker-panel-heading">
                  <div>
                    <span className="picker-kicker">DEPARTURE DATE</span>
                    <h2 id="date-picker-title">{selectedDateLabel}</h2>
                  </div>
                  <span className="picker-heading-icon" aria-hidden="true">▦</span>
                </div>

                <div className="calendar-month">
                  <button
                    type="button"
                    className="calendar-nav"
                    aria-label="Previous month"
                    disabled={
                      visibleMonth.getFullYear() === currentMonth.getFullYear() &&
                      visibleMonth.getMonth() === currentMonth.getMonth()
                    }
                    onClick={() =>
                      setVisibleMonth(
                        (month) => new Date(month.getFullYear(), month.getMonth() - 1, 1)
                      )
                    }
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </button>
                  <strong>{monthLabel}</strong>
                  <button
                    type="button"
                    className="calendar-nav"
                    aria-label="Next month"
                    onClick={() =>
                      setVisibleMonth(
                        (month) => new Date(month.getFullYear(), month.getMonth() + 1, 1)
                      )
                    }
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                </div>

                <div className="calendar-grid calendar-weekdays" aria-hidden="true">
                  {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
                </div>
                <div className="calendar-grid calendar-days">
                  {calendarDays.map((date) => {
                    const dateKey = toDateKey(date);
                    const isOutsideMonth = date.getMonth() !== visibleMonth.getMonth();
                    const isDisabled = dateKey < todayKey || isOutsideMonth;
                    const isSelectedDate = dateKey === departureDate;
                    const classes = [
                      "calendar-day",
                      isOutsideMonth ? "outside-month" : "",
                      isSelectedDate ? "selected" : "",
                      dateKey === todayKey ? "today" : "",
                    ].filter(Boolean).join(" ");

                    return (
                      <button
                        type="button"
                        key={dateKey}
                        className={classes}
                        disabled={isDisabled}
                        aria-label={date.toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                        aria-pressed={isSelectedDate}
                        onClick={() => setDepartureDate(dateKey)}
                      >
                        {date.getDate()}
                      </button>
                    );
                  })}
                </div>
                <p className="calendar-note">Dates before today aren’t available.</p>
              </section>

              <section className="picker-panel time-picker-panel" aria-labelledby="time-picker-title">
                <div className="picker-panel-heading">
                  <div>
                    <span className="picker-kicker">DEPARTURE TIME</span>
                    <h2 id="time-picker-title">{selectedTimeLabel}</h2>
                  </div>
                  <span className="picker-heading-icon" aria-hidden="true">◷</span>
                </div>

                <div className="time-period-tabs" role="tablist" aria-label="Time of day">
                  {TIME_PERIODS.map((period) => (
                    <button
                      type="button"
                      key={period.id}
                      role="tab"
                      aria-selected={activeTimePeriod === period.id}
                      className={activeTimePeriod === period.id ? "active" : ""}
                      onClick={() => setActiveTimePeriod(period.id)}
                    >
                      {period.label}
                    </button>
                  ))}
                </div>
                <p className="time-period-range">
                  {TIME_PERIODS.find((period) => period.id === activeTimePeriod).range}
                </p>
                <div className="time-slot-grid" role="group" aria-label="Available departure times">
                  {getTimeSlots(activeTimePeriod).map((slot) => (
                    <button
                      type="button"
                      key={slot.value}
                      className={departureTime === slot.value ? "selected" : ""}
                      aria-pressed={departureTime === slot.value}
                      onClick={() => setDepartureTime(slot.value)}
                    >
                      {formatTime(slot.value)}
                    </button>
                  ))}
                </div>
                <p className="time-zone-note">Times shown in your local time.</p>
              </section>
            </div>

            <div className="trip-step-actions">
              <button type="button" className="setup-button secondary" onClick={handlePreviousStep}>
                <span aria-hidden="true">←</span> Destination
              </button>
              <button
                type="button"
                className="setup-button primary"
                onClick={handleNextStep}
                disabled={!departureDate || !departureTime}
              >
                Review trip <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="trip-step-content review-step">
            <p className="trip-setup-eyebrow">READY WHEN YOU ARE</p>
            <h1 className="trip-setup-title">Your trip is taking shape.</h1>
            <p className="trip-setup-subtitle">
              Double-check the details before you start planning.
            </p>

            {saveError && <p className="destination-error" role="alert">{saveError}</p>}
            <div className="trip-summary">
              <div className="summary-icon" aria-hidden="true">⌖</div>
              <div className="summary-copy">
                <span>DESTINATION</span>
                <strong>{query}</strong>
              </div>
              <button type="button" onClick={() => setStep(1)}>Edit</button>
            </div>
            <div className="trip-summary">
              <div className="summary-icon" aria-hidden="true">▦</div>
              <div className="summary-copy">
                <span>DEPARTURE</span>
                <strong>
                  {formatDate(departureDate, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {" · "}
                  {formatTime(departureTime)}
                </strong>
              </div>
              <button type="button" onClick={() => setStep(2)}>Edit</button>
            </div>

            <div className="trip-step-actions review-actions">
              <button type="button" className="setup-button secondary" onClick={handlePreviousStep}>
                <span aria-hidden="true">←</span> Back
              </button>
              <button
                type="button"
                className="setup-button primary"
                onClick={handleConfirm}
                disabled={savingTrip}
              >
                {savingTrip ? "Saving trip…" : "Start planning"}
                {!savingTrip && <span aria-hidden="true">→</span>}
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
