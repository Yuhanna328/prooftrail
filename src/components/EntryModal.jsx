import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import { toLocalDateKey } from "./StreakHeatmap";

const BASE_CATEGORIES = [
  "DSA",
  "Aptitude",
  "Cybersecurity",
  "Projects",
  "Academics",
];

export default function EntryModal({
  userId,
  existingEntry,
  onClose,
  onSaved,
}) {
  const initialIsCustom =
    existingEntry && !BASE_CATEGORIES.includes(existingEntry.category);

  const [title, setTitle] = useState(existingEntry?.title || "");
  const [categoryChoice, setCategoryChoice] = useState(
    initialIsCustom ? "Other" : existingEntry?.category || "DSA",
  );
  const [customCategory, setCustomCategory] = useState(
    initialIsCustom ? existingEntry.category : "",
  );
  const [proofUrl, setProofUrl] = useState(existingEntry?.proof_url || "");
  const [notes, setNotes] = useState(existingEntry?.notes || "");
  const [loggedDate, setLoggedDate] = useState(
    existingEntry?.logged_date || toLocalDateKey(new Date()),
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");

    const finalCategory =
      categoryChoice === "Other"
        ? customCategory.trim() || "Other"
        : categoryChoice;

    setSaving(true);

    let formattedUrl = proofUrl.trim();
    if (formattedUrl && !/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }

    try {
      if (existingEntry) {
        const { error } = await supabase
          .from("logs")
          .update({
            title: title.trim(),
            category: finalCategory,
            proof_url: formattedUrl || null,
            notes: notes.trim() || null,
            logged_date: loggedDate,
          })
          .eq("id", existingEntry.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("logs").insert({
          user_id: userId,
          title: title.trim(),
          category: finalCategory,
          proof_url: formattedUrl || null,
          notes: notes.trim() || null,
          logged_date: loggedDate,
        });
        if (error) throw error;
      }

      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Could not save entry.");
    } finally {
      setSaving(false);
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
          <h3>{existingEntry ? "Edit Entry" : "New Entry"}</h3>
          <button type="button" className="ghost-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <label className="form-label">
          Title
          <input
            type="text"
            required
            placeholder="Problem, topic, or milestone"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", gap: "10px" }}>
          <label className="form-label" style={{ flex: 1 }}>
            Category
            <select
              value={categoryChoice}
              onChange={(e) => setCategoryChoice(e.target.value)}
            >
              {BASE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="Other">Other</option>
            </select>
          </label>

          <label className="form-label" style={{ flex: 1 }}>
            Date
            <input
              type="date"
              required
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
            />
          </label>
        </div>

        {categoryChoice === "Other" && (
          <label className="form-label">
            Specify Category
            <input
              type="text"
              required
              placeholder="e.g., Keyboard, System Design, Reading"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
          </label>
        )}

        <label className="form-label">
          Proof Link (optional)
          <input
            type="text"
            placeholder="https://..."
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
          />
        </label>

        <label className="form-label">
          Notes
          <textarea
            rows={4}
            placeholder="Key takeaway or pattern..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {errorMsg && <p className="error-text">{errorMsg}</p>}

        <div className="modal-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving..." : existingEntry ? "Update" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
