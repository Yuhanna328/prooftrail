import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function FeedbackModal({ userId, defaultName = "", onClose }) {
  const [senderName, setSenderName] = useState(defaultName);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    function handleEsc(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!message.trim()) return;
    setErrorMsg("");
    setSending(true);

    try {
      const { error } = await supabase.from("feedback").insert({
        user_id: userId || null,
        sender_name: senderName.trim() || "Anonymous",
        message: message.trim(),
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setErrorMsg(err.message || "Could not send suggestion.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h3>Suggestions &amp; Feedback</h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {sent ? (
          <>
            <p className="success-text">
              Thank you! Your suggestion has been saved for the creator to
              review.
            </p>
            <div className="modal-actions">
              <button type="button" className="primary-btn" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Have an idea to make ProofTrail better or spotted a bug? Drop a
              note below.
            </p>

            <label className="form-label">
              Your Name or Handle (optional)
              <input
                type="text"
                placeholder="Anonymous"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
              />
            </label>

            <label className="form-label">
              Suggestion
              <textarea
                rows={4}
                required
                placeholder="Share what you'd like improved or added..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>

            {errorMsg && <p className="error-text">{errorMsg}</p>}

            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="primary-btn" disabled={sending}>
                {sending ? "Sending..." : "Send Suggestion"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
