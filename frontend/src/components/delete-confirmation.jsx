import { useEffect } from "react";
import { DeleteIcon } from "./icons";
import "./delete-confirmation.css";

export function DeleteConfirmation({
  title,
  message,
  onCancel,
  onConfirm,
  isConfirming = false,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="delete-confirm-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="delete-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-confirm-title"
        aria-describedby="delete-confirm-message"
      >
        <div className="delete-confirm-icon" aria-hidden="true">
          <DeleteIcon />
        </div>
        <h2 id="delete-confirm-title">{title}</h2>
        <p id="delete-confirm-message">{message}</p>
        <div className="delete-confirm-actions">
          <button
            className="delete-confirm-cancel"
            onClick={onCancel}
            type="button"
            disabled={isConfirming}
          >
            Cancel
          </button>
          <button
            className="delete-confirm-submit"
            onClick={onConfirm}
            type="button"
            disabled={isConfirming}
          >
            {isConfirming ? "Deleting…" : "Delete"}
          </button>
        </div>
      </section>
    </div>
  );
}
