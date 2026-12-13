import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import StreakHeatmap, {
  calculateStreakStats,
  toLocalDateKey,
} from "./components/StreakHeatmap";
import AuthModal from "./components/AuthModal";
import EntryModal from "./components/EntryModal";
import {
  BrandLogo,
  CameraIcon,
  EditIcon,
  ExternalLinkIcon,
  FlameIcon,
  GlobeIcon,
  LockIcon,
  MoonIcon,
  PlusIcon,
  PowerIcon,
  SearchIcon,
  SunIcon,
  TrashIcon,
} from "./components/Icons";

const BASE_CATEGORIES = [
  "DSA",
  "Aptitude",
  "Cybersecurity",
  "Projects",
  "Academics",
];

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
  const [myProfile, setMyProfile] = useState(null);

  const [publicProfiles, setPublicProfiles] = useState([]);
  const [viewedProfile, setViewedProfile] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const [heatmapOpen, setHeatmapOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("pt-theme", theme);
  }, [theme]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
      },
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadAppData(targetProfileId = null) {
    setLoading(true);
    try {
      const { data: profilesList } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: true });

      const allVisible = profilesList || [];
      setPublicProfiles(allVisible);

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
          allVisible.find((p) => p.id === targetProfileId) || null;
      } else if (viewedProfile) {
        activeProfile =
          allVisible.find((p) => p.id === viewedProfile.id) || null;
      }

      if (!activeProfile) {
        activeProfile = currentMine || allVisible[0] || null;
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
    loadAppData();
  }, [session]);

  const isOwner = Boolean(
    session?.user && viewedProfile && session.user.id === viewedProfile.id,
  );

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setShowEntryModal(false);
        setEditingEntry(null);
        setShowAuthModal(false);
        return;
      }

      if (!isOwner || showEntryModal || showAuthModal) return;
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
  }, [isOwner, showEntryModal, showAuthModal]);

  const { currentStreak, longestStreak, totalEntries } = useMemo(
    () => calculateStreakStats(logs),
    [logs],
  );

  const categoryCounts = useMemo(() => {
    const counts = { All: logs.length };
    logs.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [logs]);

  const dynamicCategories = useMemo(() => {
    const customSet = new Set();
    logs.forEach((item) => {
      if (
        item.category &&
        !BASE_CATEGORIES.includes(item.category) &&
        item.category !== "Other"
      ) {
        customSet.add(item.category);
      }
    });
    return ["All", ...BASE_CATEGORIES, "Other", ...Array.from(customSet)];
  }, [logs]);

  const matchingProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return publicProfiles;
    return publicProfiles.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        (p.display_name && p.display_name.toLowerCase().includes(q)),
    );
  }, [publicProfiles, searchQuery]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (selectedDate && item.logged_date !== selectedDate) return false;
      if (selectedCategory !== "All" && item.category !== selectedCategory)
        return false;
      return true;
    });
  }, [logs, selectedDate, selectedCategory]);

  const groupedLogs = useMemo(() => {
    const groups = {};
    filteredLogs.forEach((item) => {
      if (!groups[item.logged_date]) groups[item.logged_date] = [];
      groups[item.logged_date].push(item);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredLogs]);

  async function handleTogglePrivacy() {
    if (!myProfile) return;
    const nextValue = !myProfile.is_private;
    const { error } = await supabase
      .from("profiles")
      .update({ is_private: nextValue })
      .eq("id", myProfile.id);

    if (!error) {
      loadAppData(myProfile.id);
    }
  }

  async function handleUpdateAvatar() {
    if (!myProfile) return;
    const url = window.prompt(
      "Paste profile image URL (or leave blank to use initials):",
      myProfile.avatar_url || "",
    );
    if (url === null) return;
    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: url.trim() || null })
      .eq("id", myProfile.id);

    if (!error) {
      loadAppData(myProfile.id);
    }
  }

  async function handleDeleteEntry(entryId) {
    if (!window.confirm("Delete this entry?")) return;
    const { error } = await supabase.from("logs").delete().eq("id", entryId);
    if (!error) {
      loadAppData(viewedProfile.id);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setViewedProfile(null);
  }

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
              if (myProfile) loadAppData(myProfile.id);
            }}
          >
            <BrandLogo size={28} />
            <span>ProofTrail</span>
          </button>

          <div className="nav-right">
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
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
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
                        setSelectedDate(null);
                        setSelectedCategory("All");
                        setSearchQuery("");
                        setSearchFocused(false);
                        loadAppData(p.id);
                      }}
                    >
                      <Avatar profile={p} />
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {p.display_name || p.username}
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

            <div className="tooltip-wrap">
              <button
                type="button"
                className={`icon-btn ${heatmapOpen ? "active" : ""}`}
                onClick={() => setHeatmapOpen((prev) => !prev)}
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
                    className="icon-btn"
                    style={{ padding: "2px" }}
                    onClick={() => loadAppData(myProfile.id)}
                    aria-label="My profile"
                  >
                    <Avatar profile={myProfile} />
                  </button>
                  <span className="tooltip-box">@{myProfile.username}</span>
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
              <button
                type="button"
                className="primary-btn"
                onClick={() => setShowAuthModal(true)}
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {heatmapOpen && (
          <div className="heatmap-drawer-wrap">
            <StreakHeatmap
              logs={logs}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </div>
        )}
      </header>

      <div className="workspace-grid">
        <aside className="left-sidebar">
          <div className="side-card">
            <div className="side-heading">Tags</div>
            <nav className="tag-nav" aria-label="Filter by category">
              {dynamicCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`tag-nav-btn ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  <span>{cat}</span>
                  <span className="tag-count">{categoryCounts[cat] || 0}</span>
                </button>
              ))}
            </nav>
          </div>

          {isOwner && (
            <div className="side-card shortcut-card">
              <div
                className="side-heading"
                style={{ marginBottom: "4px", padding: 0 }}
              >
                Shortcuts
              </div>
              <div className="shortcut-row">
                <span>New entry</span>
                <span className="kbd-subtle">N</span>
              </div>
              <div className="shortcut-row">
                <span>Close popup</span>
                <span className="kbd-subtle">Esc</span>
              </div>
            </div>
          )}
        </aside>

        <main className="center-feed">
          <div className="feed-header">
            <div>
              <h1 className="feed-title">
                {selectedCategory === "All" ? "Daily Trail" : selectedCategory}
              </h1>
              <p className="feed-meta">
                {filteredLogs.length}{" "}
                {filteredLogs.length === 1 ? "entry" : "entries"}
                {selectedDate ? ` on ${selectedDate}` : ""}
              </p>
            </div>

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

          {loading ? (
            <div className="empty-state">Loading trail...</div>
          ) : !viewedProfile ? (
            <div className="empty-state">
              <p style={{ marginBottom: "14px" }}>No profiles created yet.</p>
              <button
                type="button"
                className="primary-btn"
                onClick={() => setShowAuthModal(true)}
              >
                Create Account
              </button>
            </div>
          ) : groupedLogs.length === 0 ? (
            <div className="empty-state">
              <p>
                {isOwner
                  ? 'No entries here yet. Press N or click "+ New" to log your work.'
                  : `@${viewedProfile.username} has no entries under this filter yet.`}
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
                          <span className="category-tag">{entry.category}</span>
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

        <aside className="right-sidebar">
          {viewedProfile && (
            <div className="side-card">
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
                  <div className="mini-stat-lbl">Proofs</div>
                </div>
              </div>

              {isOwner && myProfile && (
                <div className="profile-controls">
                  <button
                    type="button"
                    className="control-btn"
                    onClick={handleUpdateAvatar}
                  >
                    <span className="control-btn-left">
                      <CameraIcon />
                      <span>Profile Photo</span>
                    </span>
                    <span className="status-pill">Edit</span>
                  </button>

                  <button
                    type="button"
                    className="control-btn"
                    onClick={handleTogglePrivacy}
                  >
                    <span className="control-btn-left">
                      {myProfile.is_private ? <LockIcon /> : <GlobeIcon />}
                      <span>Visibility</span>
                    </span>
                    <span className="status-pill">
                      {myProfile.is_private ? "Private" : "Public"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {publicProfiles.length > 1 && (
            <div className="side-card">
              <div className="side-heading">Trails</div>
              <div className="community-list">
                {publicProfiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`community-item ${
                      viewedProfile?.id === p.id ? "active" : ""
                    }`}
                    onClick={() => {
                      setSelectedDate(null);
                      setSelectedCategory("All");
                      loadAppData(p.id);
                    }}
                  >
                    <Avatar profile={p} />
                    <div>
                      <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                        {p.display_name || p.username}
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
        </aside>
      </div>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>
            © 2026 ProofTrail · Made by Yuhanna Reang. All rights reserved.
          </span>
          <span className="mono" style={{ fontSize: "0.75rem" }}>
            Built for daily consistency
          </span>
        </div>
      </footer>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => loadAppData()}
        />
      )}

      {showEntryModal && session?.user && (
        <EntryModal
          userId={session.user.id}
          existingEntry={editingEntry}
          onClose={() => {
            setShowEntryModal(false);
            setEditingEntry(null);
          }}
          onSaved={() => loadAppData(session.user.id)}
        />
      )}
    </div>
  );
}
