import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, LinkIcon } from "./Icons";

export default function SettingsPage({
  profile,
  userEmail,
  onBack,
  onUpdated,
}) {
  const [displayName, setDisplayName] = useState(profile.display_name || "");
  const [username, setUsername] = useState(profile.username || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || "");
  const [visibility, setVisibility] = useState(
    profile.visibility || (profile.is_private ? "private" : "public"),
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [newEmail, setNewEmail] = useState(userEmail || "");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailMsg, setEmailMsg] = useState("");
  const [emailErr, setEmailErr] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [passSaving, setPassSaving] = useState(false);
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");

  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}/?u=${profile.username}`;
  const previewInitial = (displayName || username || "?")[0].toUpperCase();

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    setProfileSaving(true);

    try {
      const cleanHandle = username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "");

      if (cleanHandle.length < 3) {
        throw new Error(
          "Username must be at least 3 letters, numbers, or underscores.",
        );
      }

      if (cleanHandle !== profile.username) {
        const { data: taken } = await supabase
          .from("profiles")
          .select("id")
          .eq("username", cleanHandle)
          .maybeSingle();
        if (taken) throw new Error("That username is already taken.");
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          username: cleanHandle,
          display_name: displayName.trim() || cleanHandle,
          bio: bio.trim(),
          avatar_url: avatarUrl.trim() || null,
          visibility,
          is_private: visibility === "private",
        })
        .eq("id", profile.id);

      if (error) throw error;
      setUsername(cleanHandle);
      setProfileMsg("Profile and visibility saved.");
      onUpdated();
    } catch (err) {
      setProfileErr(err.message || "Could not update profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleUpdateEmail(e) {
    e.preventDefault();
    setEmailMsg("");
    setEmailErr("");
    if (!newEmail.trim() || newEmail.trim() === userEmail) return;
    setEmailSaving(true);

    try {
      const { error } = await supabase.auth.updateUser({
        email: newEmail.trim(),
      });
      if (error) throw error;
      setEmailMsg(
        "Email update requested. Confirm via the link sent to your inbox if required.",
      );
    } catch (err) {
      setEmailErr(err.message || "Could not update email.");
    } finally {
      setEmailSaving(false);
    }
  }

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");

    if (newPassword.length < 6) {
      setPassErr("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr("Passwords do not match.");
      return;
    }

    setPassSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      setPassMsg("Password changed successfully.");
    } catch (err) {
      setPassErr(err.message || "Could not update password.");
    } finally {
      setPassSaving(false);
    }
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="focused-page">
      <div className="focused-page-top">
        <button type="button" className="ghost-btn" onClick={onBack}>
          <ArrowLeftIcon />
          <span>Back to Trail</span>
        </button>
        <button type="button" className="ghost-btn" onClick={handleCopyLink}>
          <LinkIcon />
          <span>{copied ? "Link Copied" : "Copy Trail Link"}</span>
        </button>
      </div>

      <h1 className="settings-heading">Profile &amp; Account Settings</h1>

      <div className="settings-grid">
        <form className="settings-card" onSubmit={handleSaveProfile}>
          <h2 className="settings-card-title">Profile &amp; Visibility</h2>

          <div className="settings-avatar-row">
            <span className="avatar-circle avatar-xl">
              {avatarUrl ? (
                <img src={avatarUrl} alt={username} />
              ) : (
                previewInitial
              )}
            </span>
            <label className="form-label" style={{ flex: 1 }}>
              Profile Photo URL
              <input
                type="url"
                placeholder="https://... (leave blank for initials)"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
            </label>
          </div>

          <div className="settings-two-col">
            <label className="form-label">
              Display Name
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>

            <label className="form-label">
              Username
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
          </div>

          <label className="form-label">
            Bio
            <input
              type="text"
              placeholder="What are you working on?"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </label>

          <div className="form-label">
            <span>Trail Visibility</span>
            <div className="visibility-options">
              <label
                className={`vis-option ${visibility === "public" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="visibility"
                  value="public"
                  checked={visibility === "public"}
                  onChange={() => setVisibility("public")}
                />
                <div>
                  <div className="vis-title">Public (Anyone)</div>
                  <div className="vis-desc">
                    Anyone with your link can view, even if logged out.
                  </div>
                </div>
              </label>

              <label
                className={`vis-option ${visibility === "users" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="visibility"
                  value="users"
                  checked={visibility === "users"}
                  onChange={() => setVisibility("users")}
                />
                <div>
                  <div className="vis-title">ProofTrail Members Only</div>
                  <div className="vis-desc">
                    Only people signed in to a ProofTrail account can view.
                  </div>
                </div>
              </label>

              <label
                className={`vis-option ${visibility === "private" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="visibility"
                  value="private"
                  checked={visibility === "private"}
                  onChange={() => setVisibility("private")}
                />
                <div>
                  <div className="vis-title">Private (Only Me)</div>
                  <div className="vis-desc">Hidden from everyone else.</div>
                </div>
              </label>
            </div>
          </div>

          {profileErr && <p className="error-text">{profileErr}</p>}
          {profileMsg && <p className="success-text">{profileMsg}</p>}

          <div className="modal-actions">
            <button
              type="submit"
              className="primary-btn"
              disabled={profileSaving}
            >
              {profileSaving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>

        <div className="settings-stack">
          <form className="settings-card" onSubmit={handleUpdateEmail}>
            <h2 className="settings-card-title">Email Address</h2>
            <label className="form-label">
              Account Email
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </label>
            {emailErr && <p className="error-text">{emailErr}</p>}
            {emailMsg && <p className="success-text">{emailMsg}</p>}
            <div className="modal-actions">
              <button
                type="submit"
                className="ghost-btn"
                disabled={emailSaving}
              >
                {emailSaving ? "Updating..." : "Update Email"}
              </button>
            </div>
          </form>

          <form className="settings-card" onSubmit={handleUpdatePassword}>
            <h2 className="settings-card-title">Change Password</h2>
            <label className="form-label">
              New Password
              <div className="password-wrap">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-eye-btn"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </label>

            <label className="form-label">
              Confirm New Password
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>

            {passErr && <p className="error-text">{passErr}</p>}
            {passMsg && <p className="success-text">{passMsg}</p>}

            <div className="modal-actions">
              <button type="submit" className="ghost-btn" disabled={passSaving}>
                {passSaving ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
