import { useState, useEffect } from "react";
import type { FBCredentials, Screen, User } from "../lib/types";
import { sendMessage } from "../lib/helpers";
import { logoutApp, getSession } from "../lib/auth-helper";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";
import HomeScreen, { FEATURES } from "./HomeScreen";
import ActivityLog from "./ActivityLog";
import LikedPages from "./LikedPages";
import JoinedGroups from "./JoinedGroups";
import UnfriendFriends from "./UnfriendFriends";
import UnfollowFollowing from "./UnfollowFollowing";
import FriendRequests from "./FriendRequests";
import NotConnected from "./NotConnected";
import Login from "./Login";
import UserScreen from "./UserScreen";
import "./Sidebar.css";

// ── Main Sidebar Component ─────────────────────────────────────────────────────

export default function Sidebar() {
  const [screen, setScreen] = useState<Screen>("home");
  const [credentials, setCredentials] = useState<FBCredentials | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [authPolling, setAuthPolling] = useState(false);
  const [hasFbTab, setHasFbTab] = useState(false);

  // ── Credential & status polling ───────────────────────────────────────

  useEffect(() => {
    setCheckingAuth(true);
    checkStatus();
  }, []);

  useEffect(() => {
    if (!authPolling) return;
    checkStatus();
    const interval = setInterval(checkStatus, 3000);
    return () => clearInterval(interval);
  }, [authPolling]);

  useEffect(() => {
    const handler = (msg: any) => {
      if (msg.type === "CREDENTIALS_UPDATED" && msg.credentials) {
        setCredentials(msg.credentials);
        setHasFbTab(true);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  async function checkStatus() {
    try {
      // Check for bypass
      if (import.meta.env.VITE_BYPASS_AUTH === "true") {
        setIsAuthenticated(true);
        setUser({ id: "bypass-user", email: "dev@local", name: "Developer" });
        setCredentials({
          fb_dtsg: "dummy",
          lsd: "dummy",
          __user: "dummy",
          av: "dummy",
          __a: "dummy",
          __hs: "dummy",
          __rev: "dummy",
          __hsi: "dummy",
          __comet_req: "dummy",
          jazoest: "dummy",
          __spin_r: "dummy",
          __spin_b: "dummy",
          __spin_t: "dummy",
          __ccg: "dummy",
          dpr: "dummy",
        });
        setHasFbTab(true);
        setCheckingAuth(false);
        if (authPolling) setAuthPolling(false);
        return;
      }

      // Check App Auth with server session (cookie alone is not enough)
      const session = await getSession();
      const hasSession = !!session?.user;
      setIsAuthenticated(hasSession);
      if (!hasSession && !authPolling) setCheckingAuth(false);

      if (!hasSession) {
        setUser(null);
        setCredentials(null);
        return;
      }

      if (!user) {
        setUser(session.user);
      }

      if (authPolling) {
        setAuthPolling(false);
      }
      setCheckingAuth(false);

      // Check FB Status
      const result = await sendMessage({ type: "ENSURE_FB_CONNECTION" });

      if (result && result.success && result.credentials) {
        setCredentials(result.credentials);
        setHasFbTab(true);
      } else {
        setCredentials(null);
        setHasFbTab(false);
      }
    } catch {
      if (!authPolling) setCheckingAuth(false);
      setIsAuthenticated(false);
    }
  }

  function handleLoginStart() {
    setCheckingAuth(true);
    setAuthPolling(true);
  }

  async function handleLogout() {
    const success = await logoutApp();
    if (success) {
      setIsAuthenticated(false);
      setCredentials(null);
      setUser(null);
      setScreen("home");
    }
  }

  // ── Screen router ─────────────────────────────────────────────────────

  function renderScreen() {
    switch (screen) {
      case "home":
        return <HomeScreen onNavigate={setScreen} />;
      case "user":
        return <UserScreen user={user} onLogout={handleLogout} />;
      case "activity":
        return <ActivityLog credentials={credentials} />;
      case "dislike-pages":
        return <LikedPages credentials={credentials} />;
      case "leave-groups":
        return <JoinedGroups credentials={credentials} />;
      case "unfriend-friends":
        return <UnfriendFriends credentials={credentials} />;
      case "unfollow-following":
        return <UnfollowFollowing credentials={credentials} />;
      case "friend-requests":
        return <FriendRequests credentials={credentials} />;
      default: {
        const feature = FEATURES.find((f) => f.id === screen);
        if (feature) {
          return (
            <div className="feature-screen">
              <div className="empty-state">
                <div className="empty-icon" style={{ color: feature.color }}>
                  {feature.icon}
                </div>
                <h2>{feature.title}</h2>
                <p>This feature is coming soon. Stay tuned!</p>
              </div>
            </div>
          );
        }
        return <HomeScreen onNavigate={setScreen} />;
      }
    }
  }

  const activeFeature = FEATURES.find((f) => f.id === screen);

  // ── Render ────────────────────────────────────────────────────────────

  if (checkingAuth) {
    return (
      <div className="sidebar auth-loading">
        <div className="spinner-lg spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="sidebar">
        <Login onLoginStart={handleLoginStart} />
      </div>
    );
  }

  if (!credentials) {
    return (
      <div className="sidebar">
        <NotConnected />
      </div>
    );
  }

  return (
    <div className="sidebar">
      {/* Header */}
      <header className="sidebar-header">
        {screen !== "home" ? (
          <button className="btn-back" onClick={() => setScreen("home")}>
            {Icons.back}
            <span>Back</span>
          </button>
        ) : (
          <div
            className="header-title"
            style={{
              width: "100%",
              justifyContent: "space-between",
              paddingRight: "0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div className="header-icon">{Icons.logo}</div>
              <span>Fatomate</span>
            </div>
            {import.meta.env.VITE_BYPASS_AUTH !== "true" && (
              <button
                onClick={() => setScreen("user")}
                title="User Profile"
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)",
                }}
              >
                {user?.image ? (
                  <img
                    src={user.image}
                    alt={user.name}
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "50%",
                      background: "var(--bg-tertiary)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "12px",
                      fontWeight: "bold",
                      color: "var(--text-primary)",
                    }}
                  >
                    {user?.name?.charAt(0).toUpperCase() || Icons.users}
                  </div>
                )}
              </button>
            )}
          </div>
        )}
        {screen !== "home" && activeFeature && (
          <span className="header-page-title">{activeFeature.title}</span>
        )}
        {screen === "user" && (
          <span className="header-page-title">Profile</span>
        )}
      </header>

      {/* Main content */}
      <div className="sidebar-content">{renderScreen()}</div>
    </div>
  );
}
