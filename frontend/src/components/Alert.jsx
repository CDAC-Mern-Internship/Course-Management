// src/components/Alert.jsx
// Simple reusable alert banner to show backend success or error messages.

function Alert({ type, message, onClose }) {
  if (!message) return null;

  return (
    <div className={type === "error" ? "alert alert-error" : "alert alert-success"}>
      <span>{message}</span>
      {onClose && (
        <button className="alert-close" onClick={onClose} aria-label="Close">
          &times;
        </button>
      )}
    </div>
  );
}

export default Alert;
