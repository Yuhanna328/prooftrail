import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import {
  BrandLogo,
  EyeIcon,
  EyeOffIcon,
  ExternalLinkIcon,
  FlameIcon,
} from "./Icons";

const DEMO_STEPS = [
  {
    shortTitle: "Daily Log",
    stepLabel: "1. Log what you practiced today",
    tag: "DSA",
    title: "Two Sum — Hash Map Pattern",
    hasProof: true,
    note: "Store seen numbers in a map for O(n) lookup instead of nested loops.",
    streak: 14,
  },
  {
    shortTitle: "Multi-Skill",
    stepLabel: "2. Track multiple skills in one place",
    tag: "Aptitude",
    title: "Speed, Time & Distance — Set 1",
    hasProof: true,
    note: "Used ratio method when distance is constant; cut solve time to 45s.",
    streak: 15,
  },
  {
    shortTitle: "Privacy RLS",
    stepLabel: "3. Control who sees your trail",
    tag: "Security",
    title: "3-Tier Account Visibility via PostgreSQL RLS",
    hasProof: false,
    note: "Choose Public, Members Only, or Private for your profile—enforced directly at the database level.",
    streak: 16,
  },
  {
    shortTitle: "Streaks",
    stepLabel: "4. Build an unbroken daily streak",
    tag: "Projects",
    title: "Shipped ProofTrail v1.0",
    hasProof: true,
    note: "Click any day on the heatmap to filter entries and review past takeaways.",
    streak: 17,
  },
];

function AnimatedPreview({ brandName }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DEMO_STEPS.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [paused]);

  const current = DEMO_STEPS[activeIdx];

  return (
    <div
      className="preview-showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="preview-brand-row">
        <BrandLogo size={34} />
        <span className="preview-brand-name">{brandName}</span>
      </div>

      <h1 className="preview-headline">
        Your daily work, organized and visible on your terms.
      </h1>
      <p className="preview-subtext">
        Log problems solved, concepts learned, and projects built—with proof
        links, interactive streak heatmaps, and database-enforced privacy.
      </p>

      <div className="preview-feature-pills">
        {DEMO_STEPS.map((step, idx) => (
          <button
            key={step.shortTitle}
            type="button"
            className={`preview-pill-tab ${activeIdx === idx ? "active" : ""}`}
            onClick={() => setActiveIdx(idx)}
          >
            {step.shortTitle}
          </button>
        ))}
      </div>

      <div className="preview-window">
        <div className="preview-window-bar">
          <div className="preview-dots">
            <span />
            <span />
            <span />
          </div>
          <span className="preview-step-pill">{current.stepLabel}</span>
          <span className="preview-streak-pill mono">
            <FlameIcon active />
            {current.streak}d
          </span>
        </div>

        <div key={activeIdx} className="preview-card-anim">
          <div className="preview-card-top">
            <span className="category-tag">{current.tag}</span>
            <span
              className="mono"
              style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}
            >
              TODAY
            </span>
          </div>
          <div className="preview-card-title">{current.title}</div>
          {current.hasProof && (
            <div className="proof-link" style={{ pointerEvents: "none" }}>
              <ExternalLinkIcon />
              <span>View Proof</span>
            </div>
          )}
          <div className="preview-card-note">{current.note}</div>
        </div>

        <div className="preview-heat-strip">
          {[1, 2, 1, 3, 2, 4, 3, 2, 3, 4, 2, 4, 3, 4].map((lvl, idx) => (
            <span
              key={idx}
              className={`heat-cell level-${lvl} ${
                idx === 13 ? "preview-pulse-cell" : ""
              }`}
            />
          ))}
        </div>
      </div>

      <div className="preview-indicators">
        {DEMO_STEPS.map((_, idx) => (
          <button
            key={idx}
            type="button"
            className={`preview-dot-btn ${activeIdx === idx ? "active" : ""}`}
            onClick={() => setActiveIdx(idx)}
            aria-label={`Preview step ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function AuthModal({
  brandName = "ProofTrail",
  inline = false,
  initialMode = "login",
  notice = "",
  onClose,
  onSuccess,
}) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (inline || !onClose) return;
    function handleEsc(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [inline, onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setLoading(true);

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        onSuccess?.();
        onClose?.();
      } else if (mode === "register") {
        const cleanHandle = username
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, "");

        if (cleanHandle.length < 3) {
          throw new Error(
            "Username must be at least 3 letters, numbers, or underscores.",
          );
        }

        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .eq("username", cleanHandle)
          .maybeSingle();

        if (existing) {
          throw new Error("That username is already taken.");
        }

        const { data: authData, error: signUpError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: {
                username: cleanHandle,
                display_name: displayName.trim() || cleanHandle,
                avatar_url: avatarUrl.trim() || null,
                bio: bio.trim(),
                visibility,
              },
            },
          });
        if (signUpError) throw signUpError;

        if (!authData?.session) {
          setMode("login");
          setPassword("");
          setInfoMsg(
            "Verification email sent! Please click the link in your inbox (check Spam too) to verify your email, then sign in.",
          );
          return;
        }

        if (authData.user) {
          const { error: profileError } = await supabase
            .from("profiles")
            .upsert({
              id: authData.user.id,
              username: cleanHandle,
              display_name: displayName.trim() || cleanHandle,
              avatar_url: avatarUrl.trim() || null,
              bio: bio.trim(),
              visibility,
              is_private: visibility === "private",
              custom_tags: [],
            });
          if (profileError) throw profileError;
        }

        onSuccess?.();
        onClose?.();
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: window.location.origin,
          },
        );
        if (error) throw error;
        setInfoMsg(
          "Password reset link sent. Check your inbox and spam folder.",
        );
      } else if (mode === "recovery") {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setInfoMsg("Password updated successfully.");
        setTimeout(() => {
          onSuccess?.();
          onClose?.();
        }, 700);
      }
    } catch (err) {
      setErrorMsg(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const formCard = (
    <form
      className={inline ? "auth-card-inline" : "modal-card auth-modal-wide"}
      onClick={(e) => e.stopPropagation()}
      onSubmit={handleSubmit}
    >
      <div className="modal-header">
        <h3>
          {mode === "login"
            ? `Sign in to ${brandName}`
            : mode === "register"
              ? "Create your account"
              : mode === "forgot"
                ? "Reset Password"
                : "Set New Password"}
        </h3>
        {!inline && onClose && (
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        )}
      </div>

      {notice && <div className="notice-banner">{notice}</div>}

      {(mode === "login" || mode === "register") && (
        <div className="auth-tabs">
          <button
            type="button"
            className={`tab-btn ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setErrorMsg("");
              setInfoMsg("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === "register" ? "active" : ""}`}
            onClick={() => {
              setMode("register");
              setErrorMsg("");
              setInfoMsg("");
            }}
          >
            Sign Up
          </button>
        </div>
      )}

      {mode === "register" ? (
        <>
          <div className="auth-two-col">
            <label className="form-label">
              Email
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="form-label">
              Password
              <div className="password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="Min 6 chars"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </label>
          </div>

          <div className="auth-two-col">
            <label className="form-label">
              Username
              <input
                type="text"
                required
                placeholder="alex_dev"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>

            <label className="form-label">
              Display Name
              <input
                type="text"
                placeholder="Alex"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
          </div>

          <div className="auth-two-col">
            <label className="form-label">
              Photo URL (optional)
              <input
                type="url"
                placeholder="https://..."
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
            </label>

            <label className="form-label">
              Bio (optional)
              <input
                type="text"
                placeholder="What are you working on?"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </label>
          </div>

          <label className="form-label">
            Who can see your trail?
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option value="public">
                Public — Anyone (including logged-out visitors)
              </option>
              <option value="users">
                Members Only — Signed-in {brandName} accounts
              </option>
              <option value="private">Private — Only me</option>
            </select>
          </label>
        </>
      ) : (
        <>
          {mode !== "recovery" && (
            <label className="form-label">
              Email
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}

          {mode !== "forgot" && (
            <label className="form-label">
              {mode === "recovery" ? "New Password" : "Password"}
              <div className="password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </label>
          )}

          {mode === "recovery" && (
            <label className="form-label">
              Confirm New Password
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
          )}

          {mode === "login" && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="text-link-btn"
                onClick={() => {
                  setMode("forgot");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
              >
                Forgot password?
              </button>
            </div>
          )}
        </>
      )}

      {errorMsg && <p className="error-text">{errorMsg}</p>}
      {infoMsg && <p className="success-text">{infoMsg}</p>}

      <div className="modal-actions">
        {mode === "forgot" && (
          <button
            type="button"
            className="ghost-btn"
            onClick={() => {
              setMode("login");
              setErrorMsg("");
              setInfoMsg("");
            }}
          >
            Back to Sign In
          </button>
        )}
        {!inline && onClose && (
          <button type="button" className="ghost-btn" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="primary-btn" disabled={loading}>
          {loading
            ? "Please wait..."
            : mode === "login"
              ? "Sign In"
              : mode === "register"
                ? "Create Account"
                : mode === "forgot"
                  ? "Send Reset Link"
                  : "Update Password"}
        </button>
      </div>
    </form>
  );

  if (inline) {
    return (
      <div className="landing-split">
        <AnimatedPreview brandName={brandName} />
        <div className="landing-right">{formCard}</div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      {formCard}
    </div>
  );
}
