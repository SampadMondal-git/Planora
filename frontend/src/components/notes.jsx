import "./notes.css";
import { useState, useCallback, memo, useEffect } from "react";
import { DeleteIcon, CloseIcon } from "./icons";

export const Notes = memo(function Notes({ onClose, onSubmit }) {
  const [notesTitle, setNotesTitle] = useState("");
  const [notesList, setNotesList] = useState([""]);
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 300);
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  const handleAddNote = useCallback(() => {
    setNotesList((prev) => [...prev, ""]);
  }, []);

  const handleNoteChange = useCallback(
    (index, value) => {
      setNotesList((prev) => {
        const updatedNotes = [...prev];
        updatedNotes[index] = value;
        return updatedNotes;
      });
    },
    []
  );

  const handleSubmit = useCallback(() => {
    const title = notesTitle.trim();
    const subNotes = notesList
      .map((note) => note.trim())
      .filter(Boolean)
      .map((text) => ({
        id: Date.now() + Math.random(),
        text,
        completed: false,
      }));

    if (subNotes.length === 0) return;

    onSubmit({
      title,
      subNotes,
    });
    handleClose();
  }, [notesTitle, notesList, onSubmit, handleClose]);

  const handleRemoveNote = useCallback(
    (index) => {
      setNotesList((prev) => prev.filter((_, i) => i !== index));
    },
    []
  );

  const canSave = notesList.some((note) => note.trim().length > 0);

  return (
    <div className={`notes-popup-overlay ${isClosing ? "closing" : ""}`}>
      <section
        className={`notes-container ${isClosing ? "closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-day-title"
      >
        <header className="notes-header">
          <div className="notes-heading">
            <span className="notes-eyebrow">DAY PLANNER</span>
            <h1 id="add-day-title">Add a day to your trip</h1>
            <p>Give the day a name, then add the things you want to do.</p>
          </div>
          <button
            className="close-btn"
            onClick={handleClose}
            aria-label="Close day planner"
            type="button"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="notes-form-content">
          <label className="field-label" htmlFor="day-title">Day title</label>
          <div className="notes-title-input">
            <input
              id="day-title"
              type="text"
              placeholder="e.g. Explore the old town"
              className="title-input"
              value={notesTitle}
              onChange={(e) => setNotesTitle(e.target.value)}
            />
          </div>

          <div className="activities-heading">
            <div>
              <h2>Things to do</h2>
              <p>Add activities, errands, or little moments to remember.</p>
            </div>
            <span className="activity-count">
              {notesList.length} {notesList.length === 1 ? "item" : "items"}
            </span>
          </div>

          <div className="notes-input">
            {notesList.map((note, index) => (
              <div className="activity-row" key={index}>
                <span className="activity-marker" aria-hidden="true"></span>
                <input
                  type="text"
                  aria-label={`Activity ${index + 1}`}
                  placeholder="e.g. Visit the market"
                  className="title-input"
                  value={note}
                  onChange={(e) => handleNoteChange(index, e.target.value)}
                />
                <button
                  type="button"
                  className="remove-activity-btn"
                  aria-label={`Remove activity ${index + 1}`}
                  onClick={() => handleRemoveNote(index)}
                >
                  <DeleteIcon />
                </button>
              </div>
            ))}
          </div>

          <button className="add-notes-btn" onClick={handleAddNote} type="button">
            <span aria-hidden="true">+</span> Add an activity
          </button>
        </div>

        <footer className="notes-btn">
          <button className="cancel-day-btn" onClick={handleClose} type="button">
            Cancel
          </button>
          <button
            className="submit-btn"
            onClick={handleSubmit}
            type="button"
            disabled={!canSave}
          >
            Save day plan <span aria-hidden="true">→</span>
          </button>
        </footer>
      </section>
    </div>
  );
});
