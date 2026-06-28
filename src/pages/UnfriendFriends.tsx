import { useState, useRef, useCallback, useEffect } from "react";
import type { FBCredentials, FriendItem, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

const UNFRIEND_ENABLED = true;

// ── Response Parser ────────────────────────────────────────────────────────────

function parseFriends(data: any): {
  friends: FriendItem[];
  pageInfo: PageInfo;
} {
  const friends: FriendItem[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };

  try {
    let connection =
      deepFind(data?.data, "pageItems") ||
      deepFind(data?.data, "page_items") ||
      deepFind(data?.data, "friends_list");

    if (!connection) {
      const candidate = deepFind(data?.data, "edges");
      if (Array.isArray(candidate)) {
        connection = candidate;
      }
    }

    let edges: any[] = [];
    let pageInfo = defaultPageInfo;

    if (Array.isArray(connection)) {
      edges = connection;
    } else if (connection?.edges) {
      edges = connection.edges;
      if (connection.page_info) {
        pageInfo = {
          hasNextPage: connection.page_info.has_next_page ?? false,
          endCursor: connection.page_info.end_cursor ?? "",
        };
      }
    }

    for (const edge of edges) {
      const node = edge?.node || edge;
      if (!node) continue;

      const name = node.title?.text || node.name || "";
      if (!name) continue;

      const id =
        node.node?.id ||
        node.profile_owner?.id ||
        node.actions_renderer?.action?.profile_owner?.id ||
        node.id ||
        "";

      friends.push({
        id,
        name,
        profilePicture: node.image_v2?.uri || node.profile_picture?.uri || "",
        subtitle: node.subtitle_text?.text || "",
        url: node.url || node.node?.url || "",
      });
    }

    return { friends, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse friends error:", e);
    return { friends, pageInfo: defaultPageInfo };
  }
}

// ── UnfriendFriends Component ─────────────────────────────────────────────────-

interface UnfriendFriendsProps {
  credentials: FBCredentials | null;
}

export default function UnfriendFriends({ credentials }: UnfriendFriendsProps) {
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [unfriending, setUnfriending] = useState(false);
  const [delay, setDelay] = useState(60);
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState({
    current: 0,
    total: 0,
    success: 0,
    failed: 0,
  });
  const [pageInfo, setPageInfo] = useState<PageInfo>({
    hasNextPage: false,
    endCursor: "",
  });

  const abortRef = useRef(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = useCallback((msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-200), `[${time}] ${msg}`]);
  }, []);

  // ── Fetch friends ─────────────────────────────────────────────────────

  async function fetchFriends(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more friends..." : "Fetching friends...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_FRIENDS",
        cursor,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseFriends(response.data);
      addLog(`✓ Found ${parsed.friends.length} friends`);
      trackActivity({
        action: ActivityAction.FETCH_FRIENDS,
        detail: { count: parsed.friends.length, loadMore },
      });
      if (loadMore) {
        setFriends((prev) => [...prev, ...parsed.friends]);
      } else {
        setFriends(parsed.friends);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog("More friends available");
    } catch (e: any) {
      addLog(`✗ Fetch error: ${e.message}`);
    }
    setLoading(false);
  }

  // ── Selection helpers ─────────────────────────────────────────────────

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(friends.map((f) => f.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return friends.length > 0 && selected.size === friends.length;
  }

  // ── Unfriend selected ─────────────────────────────────────────────────

  async function unfriendSelected() {
    if (!UNFRIEND_ENABLED) {
      addLog("⚠ Unfriend request not configured yet.");
      return;
    }
    const selectedFriends = friends.filter((f) => selected.has(f.id));
    if (selectedFriends.length === 0) {
      addLog("⚠ No friends selected.");
      return;
    }
    setUnfriending(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedFriends.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting unfriend of ${selectedFriends.length} friends (delay: ${delay}s)...`,
    );
    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedFriends.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Unfriend aborted by user.");
        break;
      }
      const friend = selectedFriends[i];
      addLog(
        `Unfriending (${i + 1}/${selectedFriends.length}): ${friend.name}...`,
      );
      try {
        const response = await sendMessage({
          type: "UNFRIEND",
          friendId: friend.id,
        });
        if (response?.success) {
          success++;
          addLog(`✓ Unfriended ${friend.name}`);
          trackActivity({
            action: ActivityAction.UNFRIEND,
            status: "success",
            targetId: friend.id,
            targetName: friend.name,
          });
          setFriends((prev) => prev.filter((f) => f.id !== friend.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(friend.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action: ActivityAction.UNFRIEND,
            status: "failed",
            targetId: friend.id,
            targetName: friend.name,
          });
          addLog(`✗ Failed to unfriend ${friend.name}`);
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action: ActivityAction.UNFRIEND,
          status: "failed",
          targetId: friend.id,
          targetName: friend.name,
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedFriends.length,
        success,
        failed,
      });
      if (i < selectedFriends.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }
    addLog(`Done! ${success} unfriended, ${failed} failed.`);
    setUnfriending(false);
  }

  function stopUnfriend() {
    abortRef.current = true;
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Empty state */}
      {friends.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#ef4444" }}>
            {Icons.userMinus}
          </div>
          <h2>Friends</h2>
          <p>Fetch your friends list to review and bulk-unfriend them.</p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchFriends(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Friends
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && friends.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching friends...</p>
        </div>
      )}

      {/* Friends list */}
      {friends.length > 0 && (
        <div className="list-view">
          {/* Toolbar */}
          <div className="list-toolbar">
            <div className="toolbar-left">
              <label
                className="checkbox-label"
                onClick={isAllSelected() ? deselectAll : selectAll}
              >
                <input type="checkbox" checked={isAllSelected()} readOnly />
                <span>{isAllSelected() ? "Deselect All" : "Select All"}</span>
              </label>
            </div>
            <div className="toolbar-right">
              <span className="count-badge">{friends.length} friends</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Friend items */}
          <div className="activity-list">
            {friends.map((friend) => (
              <div
                key={friend.id}
                className={`activity-item ${selected.has(friend.id) ? "selected" : ""}`}
                onClick={() => toggleSelect(friend.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(friend.id)}
                  readOnly
                />
                <div className="activity-thumb page-avatar">
                  {friend.profilePicture ? (
                    <img
                      src={friend.profilePicture}
                      alt=""
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="thumb-placeholder">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="activity-info">
                  <div className="activity-title">{friend.name}</div>
                  <div className="activity-meta">
                    {friend.subtitle && (
                      <span className="page-category">{friend.subtitle}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Load more */}
          {pageInfo.hasNextPage && (
            <button
              className="btn btn-secondary btn-full"
              onClick={() => fetchFriends(true)}
              disabled={loading || unfriending}
            >
              {loading ? <span className="spinner" /> : null}
              Load More
            </button>
          )}

          {/* Action bar */}
          <div className="action-bar">
            <div className="delay-control">
              <label>Delay (sec):</label>
              <input
                type="number"
                min="1"
                max="3600"
                value={delay}
                onChange={(e) =>
                  setDelay(Math.max(1, parseInt(e.target.value) || 60))
                }
                disabled={unfriending}
              />
            </div>
            {!unfriending ? (
              <button
                className="btn btn-danger btn-full"
                onClick={unfriendSelected}
                disabled={selected.size === 0 || loading || !UNFRIEND_ENABLED}
                title={
                  UNFRIEND_ENABLED
                    ? ""
                    : "Provide the unfriend request to enable this"
                }
              >
                {Icons.userMinus}
                Unfriend {selected.size} Selected
              </button>
            ) : (
              <button
                className="btn btn-danger btn-full"
                onClick={stopUnfriend}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
                Stop Unfriend
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(unfriending || progress.total > 0) && (
        <div className="progress-panel">
          <div className="progress-bar-container">
            <div
              className="progress-bar"
              style={{
                width: `${progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%`,
              }}
            />
          </div>
          <div className="progress-stats">
            <span>
              {progress.current} / {progress.total}
            </span>
            <span className="stat-success">✓ {progress.success}</span>
            <span className="stat-failed">✗ {progress.failed}</span>
          </div>
        </div>
      )}

      {/* Logs */}
      {logs.length > 0 && (
        <div className="logs-panel">
          <div className="logs-header">
            <h3>Log</h3>
            <button
              className="btn-icon"
              onClick={() => setLogs([])}
              title="Clear logs"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <div className="logs-container">
            {logs.map((log, i) => (
              <div
                key={i}
                className={`log-entry ${log.includes("✓") ? "log-success" : log.includes("✗") ? "log-error" : log.includes("⚠") ? "log-warning" : ""}`}
              >
                {log}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}
