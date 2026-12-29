import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Calender from "../assets/calender.png";
import { Notes } from "./notes";
import { DeleteConfirmation } from "./delete-confirmation";
import { DeleteIcon, CheckIcon, PendingIcon } from "./icons";
import { api, getApiError } from "../lib/api";
import "./tripplanner.css";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function addDays(dateString, days) {
  const timestamp = Date.parse(`${dateString}T00:00:00Z`);
  if (Number.isNaN(timestamp)) return dateString;

  const date = new Date(timestamp);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getNoteDate(note, index, departureDate) {
  return note.customDate || addDays(departureDate, index);
}

function getNextNoteDate(notes, departureDate) {
  const latestDate = notes.reduce((latest, note, index) => {
    const noteDate = getNoteDate(note, index, departureDate);
    return noteDate > latest ? noteDate : latest;
  }, departureDate);

  return addDays(latestDate, 1);
}

function getTripDayNumber(departureDate, noteDate) {
  const departureTimestamp = Date.parse(`${departureDate}T00:00:00Z`);
  const noteTimestamp = Date.parse(`${noteDate}T00:00:00Z`);
  if (Number.isNaN(departureTimestamp) || Number.isNaN(noteTimestamp)) return 1;

  return Math.max(1, Math.floor((noteTimestamp - departureTimestamp) / DAY_IN_MS) + 1);
}

export function TripPlanner() {
  const navigate = useNavigate();
  const { tripId } = useParams();
  const [tripDetails, setTripDetails] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loadedTripId, setLoadedTripId] = useState(null);
  const [tripLoading, setTripLoading] = useState(true);
  const [tripError, setTripError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState("");
  const [editingNoteDate, setEditingNoteDate] = useState("");
  const [editingSubNotes, setEditingSubNotes] = useState([]);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [showNotesPopup, setShowNotesPopup] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    setTripLoading(true);
    setTripError("");

    api
      .get(`/api/trips/${tripId}`)
      .then(({ data }) => {
        if (!active) return;
        setTripDetails(data.trip);
        setNotes(data.trip.notes);
        setLoadedTripId(tripId);
      })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 404) {
          navigate("/dashboard", { replace: true });
          return;
        }
        if (error.response?.status === 401) {
          navigate("/signin", { replace: true });
          return;
        }
        setTripError(getApiError(error));
      })
      .finally(() => {
        if (active) setTripLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tripId, navigate]);

  const calculateCountdown = useCallback(() => {
    if (!tripDetails) return;

    const now = new Date().getTime();
    const tripDate = new Date(
      `${tripDetails.departureDate} ${tripDetails.departureTime}`
    ).getTime();
    const difference = tripDate - now;

    if (difference > 0) {
      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor(
        (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
      );
      const minutes = Math.floor(
        (difference % (1000 * 60 * 60)) / (1000 * 60)
      );
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setCountdown({ days, hours, minutes, seconds });
    }
  }, [tripDetails]);

  useEffect(() => {
    calculateCountdown();
    const timer = setInterval(calculateCountdown, 1000);
    return () => clearInterval(timer);
  }, [calculateCountdown]);

  useEffect(() => {
    if (tripLoading || !tripDetails || loadedTripId !== tripId) {
      return undefined;
    }
    const controller = new AbortController();
    const debounce = setTimeout(() => {
      api
        .patch(
          `/api/trips/${tripId}/notes`,
          { notes },
          { signal: controller.signal }
        )
        .then(() => setSaveError(""))
        .catch((error) => {
          if (error.code !== "ERR_CANCELED") {
            setSaveError(getApiError(error));
          }
        });
    }, 400);

    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [notes, tripDetails, loadedTripId, tripId, tripLoading]);

  const handleDeleteTrip = useCallback(async () => {
    await api.delete(`/api/trips/${tripId}`);
    navigate("/dashboard");
  }, [tripId, navigate]);

  const requestDelete = useCallback((confirmation) => {
    setDeleteConfirmation(confirmation);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteConfirmation) return;
    try {
      await deleteConfirmation.onConfirm();
    } catch (error) {
      setTripError(getApiError(error));
    } finally {
      setDeleteConfirmation(null);
    }
  }, [deleteConfirmation]);

  const handleCancelDelete = useCallback(() => {
    setDeleteConfirmation(null);
  }, []);

  const handleAddNote = useCallback(() => {
    setShowNotesPopup(true);
  }, []);

  const handleNotesSubmit = useCallback((noteData) => {
    const title = noteData.title.trim();
    const subNotes = noteData.subNotes.filter((note) => note.text.trim());
    if (subNotes.length === 0) return;

    setNotes((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: title || "Untitled",
        customDate: getNextNoteDate(prev, tripDetails.departureDate),
        subNotes: subNotes.map((note) => ({
          ...note,
          text: note.text.trim(),
          completed: false,
        })),
      },
    ]);
    setShowNotesPopup(false);
  }, [tripDetails]);

  const handleToggleTaskStatus = useCallback((noteId, subNoteId) => {
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id === noteId) {
          return {
            ...note,
            subNotes: note.subNotes.map((subNote) => {
              if (subNote.id === subNoteId) {
                return {
                  ...subNote,
                  completed: !subNote.completed,
                };
              }
              return subNote;
            }),
          };
        }
        return note;
      })
    );
  }, []);

  const handleDeleteNote = useCallback((noteId) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
  }, []);

  const handleDeleteSubNote = useCallback((noteId, subNoteId) => {
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id === noteId) {
          return {
            ...note,
            subNotes: note.subNotes.filter(
              (subNote) => subNote.id !== subNoteId
            ),
          };
        }
        return note;
      })
    );
  }, []);
  const handleEditNote = useCallback((noteId) => {
    const note = notes.find((n) => n.id === noteId);
    if (note) {
      setEditingNoteId(noteId);
      setEditingNoteTitle(note.title);
      setEditingSubNotes([...note.subNotes]);
      const index = notes.findIndex((n) => n.id === noteId);
      setEditingNoteDate(getNoteDate(note, index, tripDetails.departureDate));
    }
  }, [notes, tripDetails]);

  const handleSaveNote = useCallback((noteId) => {
    setNotes((prev) => {
      const index = prev.findIndex(note => note.id === noteId);
      if (index === -1) return prev;

      const editingDate = new Date(editingNoteDate);

      const editedNote = {
        ...prev[index],
        title: editingNoteTitle,
        subNotes: editingSubNotes.map((subNote) => ({
          ...subNote,
          completed: subNote.completed || false,
        })),
        customDate: editingNoteDate,
      };

      const newNotes = prev.filter(note => note.id !== noteId);
      const targetIndex = newNotes.findIndex((note, noteIndex) => {
        const noteDate = new Date(
          getNoteDate(note, noteIndex, tripDetails.departureDate)
        );
        return noteDate > editingDate;
      });

      if (targetIndex === -1) {
        newNotes.push(editedNote);
      } else {
        newNotes.splice(targetIndex, 0, editedNote);
      }

      return newNotes;
    });
    
    setEditingNoteId(null);
    setEditingNoteTitle("");
    setEditingNoteDate("");
    setEditingSubNotes([]);
  }, [editingNoteTitle, editingSubNotes, editingNoteDate, tripDetails]);

  const handleCancelEdit = useCallback(() => {
    setEditingNoteId(null);
    setEditingNoteTitle("");
    setEditingNoteDate("");
    setEditingSubNotes([]);
  }, []);

  const handleEditSubNote = useCallback((subNoteId, newText) => {
    setEditingSubNotes((prev) =>
      prev.map((subNote) => {
        if (subNote.id === subNoteId) {
          return { ...subNote, text: newText };
        }
        return subNote;
      })
    );
  }, []);

  const handleAddSubNote = useCallback(() => {
    if (editingNoteId) {
      setEditingSubNotes((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          text: "",
          completed: false,
        },
      ]);
    }
  }, [editingNoteId]);

  const formatDate = useCallback((dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }, []);

  const renderNoteContent = (note, index) => {
    return editingNoteId === note.id ? (
      <div className="editing-note">
        <input
          type="text"
          className="edit-title-input"
          value={editingNoteTitle}
          onChange={(e) => setEditingNoteTitle(e.target.value)}
          placeholder="Enter note title"
        />
        <input
          type="date"
          className="edit-date-input"
          value={editingNoteDate}
          onChange={(e) => setEditingNoteDate(e.target.value)}
          min={tripDetails.departureDate}
        />
        <div className="note-items">
          {editingSubNotes.map((subNote, subIndex) => (
            <div
              key={subNote.id}
              className={`note-item ${subNote.completed ? "completed" : ""}`}
            >
              <span className="note-number">{subIndex + 1}.</span>
              <input
                type="text"
                className="edit-subnote-input"
                value={subNote.text}
                onChange={(e) => handleEditSubNote(subNote.id, e.target.value)}
                placeholder="Enter note text"
              />
              <button
                className="delete-subnote-btn"
                aria-label={`Remove ${subNote.text || "activity"} from this draft`}
                onClick={() => {
                  requestDelete({
                    title: "Remove this activity?",
                    message: "This activity will be removed from the day draft.",
                    onConfirm: () =>
                      setEditingSubNotes((prev) =>
                        prev.filter((n) => n.id !== subNote.id)
                      ),
                  });
                }}
                type="button"
              >
                <DeleteIcon />
              </button>
            </div>
          ))}
        </div>

        <div className="note-actions">
          <button className="add-subnote-btn" onClick={handleAddSubNote}>
            + Add Note
          </button>
          <div className="edit-actions">
            <button
              className="save-btn"
              onClick={() => handleSaveNote(note.id)}
            >
              Save
            </button>
            <button className="cancel-btn" onClick={handleCancelEdit}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    ) : (
      <>
        <div className="note-header">
          <h4 className="note-card-title">{note.title}</h4>
          <button
            className="edit-note-btn"
            onClick={() => handleEditNote(note.id)}
            aria-label={`Edit ${note.title || "day plan"}`}
          >
            ✎
          </button>
        </div>        <p className="note-date">
          {(() => {
            if (!tripDetails?.departureDate) return "";
            const date = new Date(
              getNoteDate(note, index, tripDetails.departureDate)
            );
            return (
              formatDate(date) +
              ", " +
              date.toLocaleDateString("en-US", { weekday: "long" })
            );
          })()}
        </p>
        <div className="note-items">
          {note.subNotes.map((subNote, subIndex) => (
            <div
              key={subNote.id}
              className={`note-item ${subNote.completed ? "completed" : ""}`}
            >
              <div
                className={`task-status-btn ${
                  subNote.completed ? "completed" : "pending"
                }`}
                onClick={() => handleToggleTaskStatus(note.id, subNote.id)}
              >
                {subNote.completed ? <CheckIcon /> : <PendingIcon />}
              </div>
              <span className="note-number">{subIndex + 1}.</span>
              <p className="note-text">{subNote.text}</p>
              <button
                className="delete-subnote-btn"
                aria-label={`Delete ${subNote.text || "activity"}`}
                onClick={() =>
                  requestDelete({
                    title: "Delete this activity?",
                    message: "This activity will be removed from your day plan.",
                    onConfirm: () => handleDeleteSubNote(note.id, subNote.id),
                  })
                }
              >
                <DeleteIcon />
              </button>
            </div>
          ))}
        </div>
      </>
    );
  };

  if (tripLoading) {
    return <p className="route-status">Loading your trip…</p>;
  }
  if (tripError || !tripDetails) {
    return <p className="route-status" role="alert">{tripError || "Trip not found."}</p>;
  }

  return (
    <>
      <div className="planner-container">
        {saveError && <p className="destination-error" role="alert">{saveError}</p>}
        <div className="timer-container">
          <div className="trip-container">
            <div className="location-container">
              <p className="city">Next Trip</p>
              <p className="location">
                {tripDetails?.location?.name?.split(",")[0] || "Loading..."}
              </p>
            </div>
            <span className="arrow">&rarr;</span>
            <div className="departure-container">
              <p className="departure">Departure</p>
              <p className="date">{formatDate(tripDetails?.departureDate)}</p>
            </div>
          </div>
          <div className="trip-calender">
            <div className="days">
              <p>{countdown.days}</p>
              <p className="aqua">DAYS</p>
            </div>
            <div className="hours">
              <p>{countdown.hours}</p>
              <p className="aqua">HOURS</p>
            </div>
            <div className="minutes">
              <p>{countdown.minutes}</p>
              <p className="aqua">MINUTES</p>
            </div>
            <div className="seconds">
              <p>{countdown.seconds}</p>
              <p className="aqua">SECONDS</p>
            </div>
          </div>
        </div>
        <div className="planner-actions">
          <button
            className="delete-trip-btn"
            onClick={() =>
              requestDelete({
                title: "Delete this trip?",
                message: "This will permanently remove the trip and all of its day plans.",
                onConfirm: handleDeleteTrip,
              })
            }
          >
            <DeleteIcon />
            Delete Trip
          </button>
          <button className="add-day-btn" onClick={handleAddNote}>
            <img src={Calender} width={20} alt="calender" />
            Add Day
          </button>
        </div>
        <div className="trip-planner">
          <div className="notes-grid">
            {notes.map((note, index) => (
              <div className="note-card" key={note.id}>
                <div className="note-card-header">                  <div className="note-day">
                    <h3>
                      Day {getTripDayNumber(
                        tripDetails.departureDate,
                        getNoteDate(note, index, tripDetails.departureDate)
                      )}
                    </h3>
                  </div>
                  <button
                    className="delete-note-btn"
                    aria-label={`Delete day ${getTripDayNumber(
                      tripDetails.departureDate,
                      getNoteDate(note, index, tripDetails.departureDate)
                    )}`}
                    onClick={() =>
                      requestDelete({
                        title: "Delete this day?",
                        message: "This day plan and its activities will be permanently removed.",
                        onConfirm: () => handleDeleteNote(note.id),
                      })
                    }
                  >
                    <DeleteIcon />
                  </button>
                </div>
                <div className="note-card-content">
                  {renderNoteContent(note, index)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {showNotesPopup && (
        <Notes
          onClose={() => setShowNotesPopup(false)}
          onSubmit={handleNotesSubmit}
        />
      )}
      {deleteConfirmation && (
        <DeleteConfirmation
          title={deleteConfirmation.title}
          message={deleteConfirmation.message}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />
      )}
    </>
  );
}
