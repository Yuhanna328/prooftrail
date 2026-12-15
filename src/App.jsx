import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import StreakHeatmap, {
  calculateStreakStats,
  toLocalDateKey,
} from "./components/StreakHeatmap";
import AuthModal from "./components/AuthModal";
import EntryModal from "./components/EntryModal";
import SettingsPage from "./components/SettingsPage";
import FeedbackModal from "./components/FeedbackModal";
import {
  ArrowLeftIcon,
  BrandLogo,
  EditIcon,
  ExternalLinkIcon,
  FlameIcon,
  LinkIcon,
  MessageIcon,
  MoonIcon,
  PlusIcon,
  PowerIcon,
  SearchIcon,
  SunIcon,
  TagIcon,
  TrashIcon,
} from "./components/Icons";

export const BRAND_NAME = "ProofTrail";

function formatDateHeading(dateStr) {
  const todayKey = toLocalDateKey(new Date());
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yest);

  if (dateStr === todayKey) return `Today · ${dateStr}`;
  if (dateStr === yesterdayKey) return `Yesterday · ${dateStr}`;

  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Avatar({ profile, sizeClass = "" }) {
  const label = (profile?.display_name ||
    profile?.username ||
    "?")[0].toUpperCase();
  return (
    <span className={`avatar-circle ${sizeClass}`}>
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt={profile.username} />
      ) : (
        label
      )}
    </span>
  );
}

export default function App() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("pt-theme") || "dark",
  );
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  const [myProfile, setMyProfile] = useState(null);
  const [visibleProfiles, setVisibleProfiles] = useState([]);
  const [viewedProfile, setViewedProfile] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sharedGateNotice, setSharedGateNotice] = useState("");

  const [activeView, setActiveView] = useState("trail");
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("login");
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [dismissMobileHint, setDismissMobileHint] = useState(false);
  const [reportedIds, setReportedIds] = useState({});

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("pt-theme", theme);
  }, [theme]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const { data: userCheck, error } = await supabase.auth.getUser();
        if (error || !userCheck?.user) {
          await supabase.auth.signOut();
          setSession(null);
          setAuthReady(true);
          return;
        }
      }
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        setSession(newSession);
        setAuthReady(true);
        if (event === "PASSWORD_RECOVERY") {
          setIsRecoveryMode(true);
        }
      },
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadAppData(targetProfileId = null) {
    setLoading(true);
    setSharedGateNotice("");
    try {
      const requestedHandle = new URLSearchParams(window.location.search)
        .get("u")
        ?.trim()
        .toLowerCase();

      let query = supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: true });

      if (!session?.user) {
        query = query.eq("visibility", "public");
      }

      const { data: profilesList } = await query;
      const allVisible = profilesList || [];
      setVisibleProfiles(allVisible);

      let currentMine = null;
      if (session?.user) {
        currentMine = allVisible.find((p) => p.id === session.user.id) || null;
        setMyProfile(currentMine);
      } else {
        setMyProfile(null);
      }

      let activeProfile = null;
      if (targetProfileId) {
        activeProfile =
          allVisible.find((p) => p.id === targetProfileId) ||
          currentMine ||
          null;
      } else if (requestedHandle) {
        activeProfile =
          allVisible.find(
            (p) => p.username.toLowerCase() === requestedHandle,
          ) || null;
        if (!activeProfile) {
          setSharedGateNotice(
            session
              ? `@${requestedHandle}'s trail is private or does not exist.`
              : `@${requestedHandle}'s trail requires an account to view or is private.`,
          );
          if (currentMine) {
            window.history.replaceState(null, "", "/");
            activeProfile = currentMine;
          }
        }
      } else if (session?.user) {
        activeProfile =
          allVisible.find((p) => p.id === viewedProfile?.id) ||
          currentMine ||
          allVisible[0] ||
          null;
      } else {
        activeProfile = null;
      }

      setViewedProfile(activeProfile);

      if (activeProfile) {
        const { data: userLogs } = await supabase
          .from("logs")
          .select("*")
          .eq("user_id", activeProfile.id)
          .order("logged_date", { ascending: false })
          .order("created_at", { ascending: false });

        setLogs(userLogs || []);
      } else {
        setLogs([]);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!authReady) return;
    loadAppData();
  }, [session, authReady]);

  const isOwner = Boolean(
    session?.user && viewedProfile && session.user.id === viewedProfile.id,
  );

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setShowEntryModal(false);
        setEditingEntry(null);
        setShowAuthModal(false);
        setShowFeedbackModal(false);
        return;
      }

      if (
        !isOwner ||
        activeView !== "trail" ||
        showEntryModal ||
        showAuthModal ||
        showFeedbackModal
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeTag = document.activeElement?.tagName;
      if (
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        document.activeElement?.isContentEditable
      ) {
        return;
      }

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setEditingEntry(null);
        setShowEntryModal(true);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOwner, activeView, showEntryModal, showAuthModal, showFeedbackModal]);

  const { currentStreak, longestStreak, totalEntries } = useMemo(
    () => calculateStreakStats(logs),
    [logs],
  );

  const userTags = useMemo(() => {
    const set = new Set(viewedProfile?.custom_tags || []);
    logs.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [viewedProfile, logs]);

  const categoryCounts = useMemo(() => {
    const counts = { All: logs.length };
    logs.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [logs]);

  const matchingProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleProfiles;
    return visibleProfiles.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        (p.display_name && p.display_name.toLowerCase().includes(q)),
    );
  }, [visibleProfiles, searchQuery]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (selectedDate && item.logged_date !== selectedDate) return false;
      if (
        isOwner &&
        selectedCategory !== "All" &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      return true;
    });
  }, [logs, selectedDate, isOwner, selectedCategory]);

  const groupedLogs = useMemo(() => {
    const groups = {};
    filteredLogs.forEach((item) => {
      if (!groups[item.logged_date]) groups[item.logged_date] = [];
      groups[item.logged_date].push(item);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredLogs]);

  function openProfile(profile) {
    if (!profile) return;
    setSelectedDate(null);
    setSelectedCategory("All");
    setActiveView("trail");
    if (profile.id === session?.user?.id) {
      window.history.replaceState(null, "", "/");
    } else {
      window.history.replaceState(null, "", `/?u=${profile.username}`);
    }
    loadAppData(profile.id);
  }

  async function ensureSavedTag(tagName) {
    if (!myProfile) return;
    const clean = tagName.trim();
    if (!clean) return;
    const existing = myProfile.custom_tags || [];
    if (existing.includes(clean)) return;

    await supabase
      .from("profiles")
      .update({ custom_tags: [...existing, clean] })
      .eq("id", myProfile.id);
  }

  async function handleAddTagSubmit(e) {
    e.preventDefault();
    const clean = tagDraft.trim();
    if (!clean || !myProfile) return;
    await ensureSavedTag(clean);
    setTagDraft("");
    setAddingTag(false);
    await loadAppData(myProfile.id);
  }

  async function handleRenameTag(oldTag) {
    if (!myProfile) return;
    const nextRaw = window.prompt("Rename tag:", oldTag);
    if (nextRaw === null) return;
    const nextTag = nextRaw.trim();
    if (!nextTag || nextTag === oldTag) return;

    const currentTags = Array.from(
      new Set([...(myProfile.custom_tags || []), ...userTags]),
    );
    const updatedTags = Array.from(
      new Set(currentTags.map((t) => (t === oldTag ? nextTag : t))),
    );

    await supabase
      .from("logs")
      .update({ category: nextTag })
      .eq("user_id", myProfile.id)
      .eq("category", oldTag);

    await supabase
      .from("profiles")
      .update({ custom_tags: updatedTags })
      .eq("id", myProfile.id);

    if (selectedCategory === oldTag) setSelectedCategory(nextTag);
    await loadAppData(myProfile.id);
  }

  async function handleDeleteTag(tagName) {
    if (!myProfile) return;
    const count = categoryCounts[tagName] || 0;
    const confirmMsg =
      count > 0
        ? `Remove tag "${tagName}"? Its ${count} ${
            count === 1 ? "entry" : "entries"
          } will be moved to "General".`
        : `Remove tag "${tagName}"?`;

    if (!window.confirm(confirmMsg)) return;

    const updatedTags = (myProfile.custom_tags || []).filter(
      (t) => t !== tagName,
    );
    if (count > 0 && !updatedTags.includes("General")) {
      updatedTags.push("General");
    }

    if (count > 0) {
      await supabase
        .from("logs")
        .update({ category: "General" })
        .eq("user_id", myProfile.id)
        .eq("category", tagName);
    }

    await supabase
      .from("profiles")
      .update({ custom_tags: updatedTags })
      .eq("id", myProfile.id);

    if (selectedCategory === tagName) setSelectedCategory("All");
    await loadAppData(myProfile.id);
  }

  async function handleDeleteEntry(entryId) {
    if (!window.confirm("Delete this entry?")) return;
    const { error } = await supabase.from("logs").delete().eq("id", entryId);
    if (!error) {
      await loadAppData(viewedProfile.id);
    }
  }

  async function handleReportProfile(profile) {
    if (!profile || reportedIds[profile.id]) return;
    const reason = window.prompt(
      `Report @${profile.username} for inappropriate username, bio, or entries:`,
    );
    if (!reason || !reason.trim()) return;

    const { error } = await supabase.from("reports").insert({
      reported_profile_id: profile.id,
      reported_username: profile.username,
      reporter_id: session?.user?.id || null,
      reason: reason.trim(),
    });

    if (!error) {
      setReportedIds((prev) => ({ ...prev, [profile.id]: true }));
      window.alert(
        "Report submitted. Thank you for helping keep ProofTrail clean.",
      );
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.history.replaceState(null, "", "/");
    setViewedProfile(null);
    setMyProfile(null);
    setActiveView("trail");
  }

  function handleCopyProfileLink() {
    if (!viewedProfile) return;
    const link = `${window.location.origin}/?u=${viewedProfile.username}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  const isGuestDirectLink =
    !session && Boolean(new URLSearchParams(window.location.search).get("u"));
  const showLandingAuth = !viewedProfile && (!session || !myProfile);

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="nav-full">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              setSelectedDate(null);
              setSelectedCategory("All");
              setActiveView("trail");
              if (myProfile) {
                window.history.replaceState(null, "", "/");
                loadAppData(myProfile.id);
              } else {
                window.history.replaceState(null, "", "/");
                loadAppData();
              }
            }}
          >
            <BrandLogo size={30} />
            <span>{BRAND_NAME}</span>
          </button>

          <div className="nav-right">
            {viewedProfile && (
              <div className="search-wrap">
                <div className="search-field">
                  <span className="search-icon">
                    <SearchIcon />
                  </span>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search users..."
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() =>
                      setTimeout(() => setSearchFocused(false), 180)
                    }
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {searchFocused && matchingProfiles.length > 0 && (
                  <div className="search-dropdown">
                    {matchingProfiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="search-item"
                        onMouseDown={() => {
                          setSearchQuery("");
                          setSearchFocused(false);
                          openProfile(p);
                        }}
                      >
                        <Avatar profile={p} />
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {p.display_name || p.username}{" "}
                            {p.id === session?.user?.id ? "(You)" : ""}
                          </div>
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "var(--text-muted)",
                            }}
                          >
                            @{p.username}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="tooltip-wrap">
              <button
                type="button"
                className="icon-btn"
                onClick={() =>
                  setTheme((t) => (t === "dark" ? "light" : "dark"))
                }
                aria-label="Toggle theme"
              >
                {theme === "dark" ? <SunIcon /> : <MoonIcon />}
              </button>
              <span className="tooltip-box">
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </span>
            </div>

            {viewedProfile && (
              <div className="tooltip-wrap">
                <button
                  type="button"
                  className={`icon-btn ${activeView === "heatmap" ? "active" : ""}`}
                  onClick={() =>
                    setActiveView((prev) =>
                      prev === "heatmap" ? "trail" : "heatmap",
                    )
                  }
                  aria-label="Toggle streak heatmap"
                >
                  <FlameIcon active={currentStreak > 0} />
                  <span
                    className="mono"
                    style={{ fontSize: "0.85rem", fontWeight: 600 }}
                  >
                    {currentStreak}
                  </span>
                </button>
                <span className="tooltip-box">Activity heatmap</span>
              </div>
            )}

            {isOwner && (
              <div className="tooltip-wrap">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    setEditingEntry(null);
                    setShowEntryModal(true);
                  }}
                >
                  <PlusIcon />
                  <span>New</span>
                </button>
                <span className="tooltip-box">
                  New entry <span className="kbd-badge">N</span>
                </span>
              </div>
            )}

            {session && myProfile ? (
              <>
                <div className="tooltip-wrap">
                  <button
                    type="button"
                    className={`icon-btn ${activeView === "settings" ? "active" : ""}`}
                    style={{ padding: "2px" }}
                    onClick={() =>
                      setActiveView((prev) =>
                        prev === "settings" ? "trail" : "settings",
                      )
                    }
                    aria-label="Profile and account settings"
                  >
                    <Avatar profile={myProfile} />
                  </button>
                  <span className="tooltip-box">Profile &amp; Settings</span>
                </div>

                <div className="tooltip-wrap">
                  <button
                    type="button"
                    className="icon-btn logout-btn"
                    onClick={handleSignOut}
                    aria-label="Log out"
                  >
                    <PowerIcon />
                  </button>
                  <span className="tooltip-box">Log out</span>
                </div>
              </>
            ) : (
              !showLandingAuth && (
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    className="ghost-btn"
                    onClick={() => {
                      setAuthModalMode("login");
                      setShowAuthModal(true);
                    }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      setAuthModalMode("register");
                      setShowAuthModal(true);
                    }}
                  >
                    Sign Up
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      </header>

      {!dismissMobileHint && (
        <div className="mobile-desktop-hint">
          <span>
            Best experienced on a laptop or desktop for the full workspace.
          </span>
          <button
            type="button"
            onClick={() => setDismissMobileHint(true)}
            aria-label="Dismiss notice"
          >
            ✕
          </button>
        </div>
      )}

      {isRecoveryMode ? (
        <AuthModal
          brandName={BRAND_NAME}
          inline
          initialMode="recovery"
          onSuccess={() => {
            setIsRecoveryMode(false);
            loadAppData();
          }}
        />
      ) : !authReady || (loading && !viewedProfile && !showLandingAuth) ? (
        <div className="landing-shell">
          <div className="empty-state">Loading {BRAND_NAME}...</div>
        </div>
      ) : showLandingAuth ? (
        <AuthModal
          brandName={BRAND_NAME}
          inline
          initialMode="login"
          notice={sharedGateNotice}
          onSuccess={() => {
            window.history.replaceState(null, "", "/");
            loadAppData();
          }}
        />
      ) : activeView === "settings" && myProfile ? (
        <SettingsPage
          profile={myProfile}
          userEmail={session?.user?.email || ""}
          onBack={() => setActiveView("trail")}
          onUpdated={() => loadAppData(myProfile.id)}
        />
      ) : activeView === "heatmap" && viewedProfile ? (
        <StreakHeatmap
          logs={logs}
          selectedDate={selectedDate}
          profileName={`${viewedProfile.display_name || viewedProfile.username} (@${viewedProfile.username})`}
          onBack={() => setActiveView("trail")}
          onSelectDate={(dateKey) => {
            setSelectedDate(dateKey);
            if (dateKey) setActiveView("trail");
          }}
        />
      ) : (
        <div className={`trail-stage ${!isOwner ? "no-left-rail" : ""}`}>
          {isOwner && (
            <aside className="edge-rail edge-left" aria-label="Tags sidebar">
              <div className="rail-collapsed-strip">
                <TagIcon />
                <span className="rail-vertical-label">Tags</span>
              </div>

              <div className="rail-expanded-body">
                <div>
                  <div className="side-heading">Tags</div>
                  <nav className="tag-nav">
                    <button
                      type="button"
                      className={`tag-nav-btn ${selectedCategory === "All" ? "active" : ""}`}
                      onClick={() => setSelectedCategory("All")}
                    >
                      <span>All</span>
                      <span className="tag-count">
                        {categoryCounts.All || 0}
                      </span>
                    </button>

                    {userTags.map((tag) => {
                      const count = categoryCounts[tag] || 0;
                      return (
                        <div key={tag} className="tag-row">
                          <button
                            type="button"
                            className={`tag-nav-btn ${selectedCategory === tag ? "active" : ""}`}
                            onClick={() => setSelectedCategory(tag)}
                          >
                            <span>{tag}</span>
                            <span className="tag-count">{count}</span>
                          </button>
                          <div className="tag-actions">
                            <button
                              type="button"
                              className="tag-action-btn"
                              title="Rename tag"
                              onClick={() => handleRenameTag(tag)}
                            >
                              <EditIcon />
                            </button>
                            <button
                              type="button"
                              className="tag-action-btn danger"
                              title="Delete tag"
                              onClick={() => handleDeleteTag(tag)}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </nav>
                </div>

                <div className="add-tag-form">
                  {addingTag ? (
                    <form
                      onSubmit={handleAddTagSubmit}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        placeholder="e.g., DSA, Aptitude, Reading"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                      />
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="submit"
                          className="primary-btn"
                          style={{ flex: 1, height: "32px" }}
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          className="ghost-btn"
                          onClick={() => {
                            setAddingTag(false);
                            setTagDraft("");
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="add-tag-btn"
                      onClick={() => setAddingTag(true)}
                    >
                      <PlusIcon />
                      <span>Add Tag</span>
                    </button>
                  )}
                </div>
              </div>
            </aside>
          )}

          <main className="center-feed">
            {sharedGateNotice && (
              <div className="notice-banner" style={{ marginBottom: "16px" }}>
                {sharedGateNotice}
              </div>
            )}

            <div className="feed-header">
              <div>
                <h1 className="feed-title">
                  {isOwner
                    ? selectedCategory === "All"
                      ? "Daily Trail"
                      : selectedCategory
                    : `${viewedProfile?.display_name || viewedProfile?.username}'s Trail`}
                </h1>
                <p className="feed-meta">
                  {filteredLogs.length}{" "}
                  {filteredLogs.length === 1 ? "entry" : "entries"}
                  {selectedDate ? ` on ${selectedDate}` : ""}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                {!isOwner && myProfile && (
                  <button
                    type="button"
                    className="accent-outline-btn"
                    onClick={() => openProfile(myProfile)}
                  >
                    <ArrowLeftIcon />
                    <span>Back to My Trail</span>
                  </button>
                )}

                {selectedDate && (
                  <button
                    type="button"
                    className="clear-date-btn"
                    onClick={() => setSelectedDate(null)}
                  >
                    Date: {selectedDate} ✕
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="empty-state">Loading trail...</div>
            ) : groupedLogs.length === 0 ? (
              <div className="empty-state">
                <p>
                  {isOwner
                    ? 'No entries here yet. Press N or click "+ New" to log what you completed today.'
                    : `@${viewedProfile?.username} has no entries here yet.`}
                </p>
              </div>
            ) : (
              groupedLogs.map(([dateKey, entries]) => (
                <section key={dateKey} className="date-group">
                  <h2 className="date-heading">{formatDateHeading(dateKey)}</h2>
                  <div className="entry-list">
                    {entries.map((entry) => (
                      <article key={entry.id} className="entry-card">
                        <div className="entry-top">
                          <div>
                            <span className="category-tag">
                              {entry.category}
                            </span>
                            <h3 className="entry-title">{entry.title}</h3>
                          </div>

                          {isOwner && (
                            <div className="card-actions">
                              <button
                                type="button"
                                className="card-icon-btn"
                                title="Edit entry"
                                onClick={() => {
                                  setEditingEntry(entry);
                                  setShowEntryModal(true);
                                }}
                              >
                                <EditIcon />
                              </button>
                              <button
                                type="button"
                                className="card-icon-btn danger"
                                title="Delete entry"
                                onClick={() => handleDeleteEntry(entry.id)}
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          )}
                        </div>

                        {entry.proof_url && (
                          <a
                            href={entry.proof_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="proof-link"
                          >
                            <ExternalLinkIcon />
                            <span>View Proof</span>
                          </a>
                        )}

                        {entry.notes && (
                          <div className="entry-notes">{entry.notes}</div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))
            )}
          </main>

          {viewedProfile && (
            <aside
              className="edge-rail edge-right"
              aria-label="Profile sidebar"
            >
              <div className="rail-collapsed-strip">
                <Avatar profile={viewedProfile} />
                <span className="rail-vertical-label">Profile</span>
              </div>

              <div className="rail-expanded-body">
                {!isOwner && myProfile && (
                  <button
                    type="button"
                    className="accent-outline-btn"
                    style={{ width: "100%" }}
                    onClick={() => openProfile(myProfile)}
                  >
                    <ArrowLeftIcon />
                    <span>Back to My Trail</span>
                  </button>
                )}

                <div className="profile-card-top">
                  <Avatar profile={viewedProfile} sizeClass="avatar-xl" />
                  <div>
                    <div className="profile-name">
                      {viewedProfile.display_name || viewedProfile.username}
                    </div>
                    <div className="profile-handle mono">
                      @{viewedProfile.username}
                    </div>
                  </div>
                  {viewedProfile.bio && (
                    <p className="profile-bio">{viewedProfile.bio}</p>
                  )}
                </div>

                <div className="profile-stats-grid">
                  <div>
                    <div className="mini-stat-num mono">{currentStreak}</div>
                    <div className="mini-stat-lbl">Streak</div>
                  </div>
                  <div>
                    <div className="mini-stat-num mono">{longestStreak}</div>
                    <div className="mini-stat-lbl">Best</div>
                  </div>
                  <div>
                    <div className="mini-stat-num mono">{totalEntries}</div>
                    <div className="mini-stat-lbl">Entries</div>
                  </div>
                </div>

                <button
                  type="button"
                  className="ghost-btn"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={handleCopyProfileLink}
                >
                  <LinkIcon />
                  <span>{copiedLink ? "Link Copied" : "Share Trail Link"}</span>
                </button>

                {visibleProfiles.length > 1 && !isGuestDirectLink && (
                  <div>
                    <div className="side-heading">Community Users</div>
                    <div className="community-list">
                      {visibleProfiles.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`community-item ${
                            viewedProfile?.id === p.id ? "active" : ""
                          }`}
                          onClick={() => openProfile(p)}
                        >
                          <Avatar profile={p} />
                          <div>
                            <div
                              style={{ fontSize: "0.85rem", fontWeight: 600 }}
                            >
                              {p.display_name || p.username}{" "}
                              {p.id === session?.user?.id ? "(You)" : ""}
                            </div>
                            <div
                              style={{
                                fontSize: "0.74rem",
                                color: "var(--text-muted)",
                              }}
                            >
                              @{p.username}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isOwner && (
                  <button
                    type="button"
                    className="report-btn"
                    disabled={Boolean(reportedIds[viewedProfile.id])}
                    onClick={() => handleReportProfile(viewedProfile)}
                  >
                    {reportedIds[viewedProfile.id] ? "Reported" : "Report User"}
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            © 2026–2027 {BRAND_NAME} · Made by Yuhanna Reang. All rights
            reserved.
          </span>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => setShowFeedbackModal(true)}
          >
            <MessageIcon />
            <span>Suggestions</span>
          </button>
        </div>
      </footer>

      {showAuthModal && (
        <AuthModal
          brandName={BRAND_NAME}
          initialMode={authModalMode}
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => loadAppData()}
        />
      )}

      {showEntryModal && session?.user && (
        <EntryModal
          userId={session.user.id}
          existingEntry={editingEntry}
          availableTags={userTags}
          onClose={() => {
            setShowEntryModal(false);
            setEditingEntry(null);
          }}
          onSaved={async (savedTag) => {
            await ensureSavedTag(savedTag);
            await loadAppData(session.user.id);
          }}
        />
      )}

      {showFeedbackModal && (
        <FeedbackModal
          userId={session?.user?.id}
          defaultName={myProfile?.username || ""}
          onClose={() => setShowFeedbackModal(false)}
        />
      )}
    </div>
  );
}
