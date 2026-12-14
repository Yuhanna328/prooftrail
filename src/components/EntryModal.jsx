import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { toLocalDateKey } from "./StreakHeatmap";

export default function EntryModal({
  userId,
  existingEntry,
  availableTags,
  onClose,
  onSaved,
}) {
  const todayKey = toLocalDateKey(new Date());
  const hasExistingTags = availableTags.length > 0;

  const [title, setTitle] = useState(existingEntry?.title || "");
  const [useNewTag, setUseNewTag] = useState(
    !hasExistingTags ||
      (existingEntry && !availableTags.includes(existingEntry.category)),
  );
  const [selectedTag, setSelectedTag] = useState(
    existingEntry?.category || availableTags[0] || "",
  );
  const [newTagInput, setNewTagInput] = useState(
    existingEntry && !availableTags.includes(existingEntry.category)
      ? existingEntry.category
      : "",
  );
  const [proofUrl, setProofUrl] = useState(existingEntry?.proof_url || "");
  const [notes, setNotes] = useState(existingEntry?.notes || "");
  const [loggedDate, setLoggedDate] = useState(
    existingEntry?.logged_date && existingEntry.logged_date <= todayKey
      ? existingEntry.logged_date
      : todayKey,
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    function handleEsc(e) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose, saving]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setErrorMsg("");

    if (loggedDate > todayKey) {
      setErrorMsg("You cannot log an entry for a future date.");
      return;
    }

    const finalTag = (useNewTag ? newTagInput : selectedTag).trim();
    if (!finalTag) {
      setErrorMsg(
        "Please enter or select a tag (e.g., DSA, Aptitude, Reading).",
      );
      return;
    }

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
            category: finalTag,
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
          category: finalTag,
          proof_url: formattedUrl || null,
          notes: notes.trim() || null,
          logged_date: loggedDate,
        });
        if (error) throw error;
      }

      await onSaved(finalTag);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Could not save entry.");
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h3>{existingEntry ? "Edit Entry" : "New Entry"}</h3>
          <button
            type="button"
            className="icon-btn"
            disabled={saving}
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <label className="form-label">
          Title
          <input
            type="text"
            required
            disabled={saving}
            placeholder="Problem, topic, or milestone"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", gap: "10px" }}>
          <label className="form-label" style={{ flex: 1 }}>
            Tag
            {hasExistingTags && !useNewTag ? (
              <select
                disabled={saving}
                value={selectedTag}
                onChange={(e) => {
                  if (e.target.value === "__create_new__") {
                    setUseNewTag(true);
                    setNewTagInput("");
                  } else {
                    setSelectedTag(e.target.value);
                  }
                }}
              >
                {availableTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
                <option value="__create_new__">+ Create new tag...</option>
              </select>
            ) : (
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  required
                  disabled={saving}
                  placeholder="e.g., DSA, Aptitude, Reading"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                />
                {hasExistingTags && (
                  <button
                    type="button"
                    className="ghost-btn"
                    disabled={saving}
                    onClick={() => setUseNewTag(false)}
                  >
                    List
                  </button>
                )}
              </div>
            )}
          </label>

          <label className="form-label" style={{ flex: 1 }}>
            Date
            <input
              type="date"
              required
              disabled={saving}
              max={todayKey}
              value={loggedDate}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {}
              }}
              onChange={(e) => setLoggedDate(e.target.value)}
            />
          </label>
        </div>

        <label className="form-label">
          Proof Link (optional)
          <input
            type="text"
            disabled={saving}
            placeholder="https://..."
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
          />
        </label>

        <label className="form-label">
          Notes
          <textarea
            rows={4}
            disabled={saving}
            placeholder="Key takeaway or pattern..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {errorMsg && <p className="error-text">{errorMsg}</p>}

        <div className="modal-actions">
          <button
            type="button"
            className="ghost-btn"
            disabled={saving}
            onClick={onClose}
          >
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
