import { useState, useRef, useCallback, useEffect } from "react";
import type { FBCredentials, FollowingItem, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

// ── Response Parser ────────────────────────────────────────────────────────────

function parseFollowing(data: any): {
  following: FollowingItem[];
  pageInfo: PageInfo;
} {
  const following: FollowingItem[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };

  try {
    let connection =
      deepFind(data?.data, "pageItems") ||
      deepFind(data?.data, "page_items") ||
      deepFind(data?.data, "following_list");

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

      const id = node.node?.id || node.id || "";

      following.push({
        id,
        name,
        profilePicture: node.image_v2?.uri || node.profile_picture?.uri || "",
        subtitle: node.subtitle_text?.text || "",
        url: node.url || node.node?.url || "",
      });
    }

    return { following, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse following error:", e);
    return { following, pageInfo: defaultPageInfo };
  }
}

// ── UnfollowFollowing Component ─────────────────────────────────────────────---

interface UnfollowFollowingProps {
  credentials: FBCredentials | null;
}

export default function UnfollowFollowing({
  credentials,
}: UnfollowFollowingProps) {
  const [following, setFollowing] = useState<FollowingItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [unfollowing, setUnfollowing] = useState(false);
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

  // ── Fetch following ───────────────────────────────────────────────────

  async function fetchFollowing(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more following..." : "Fetching following...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_FOLLOWING",
        cursor,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseFollowing(response.data);
      addLog(`✓ Found ${parsed.following.length} following`);
      trackActivity({
        action: ActivityAction.FETCH_FOLLOWING,
        detail: { count: parsed.following.length, loadMore },
      });
      if (loadMore) {
        setFollowing((prev) => [...prev, ...parsed.following]);
      } else {
        setFollowing(parsed.following);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog("More following available");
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
    setSelected(new Set(following.map((f) => f.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return following.length > 0 && selected.size === following.length;
  }

  // ── Unfollow selected ─────────────────────────────────────────────────

  async function unfollowSelected() {
    const selectedFollowing = following.filter((f) => selected.has(f.id));
    if (selectedFollowing.length === 0) {
      addLog("⚠ No following selected.");
      return;
    }
    setUnfollowing(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedFollowing.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting unfollow of ${selectedFollowing.length} items (delay: ${delay}s)...`,
    );
    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedFollowing.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Unfollow aborted by user.");
        break;
      }
      const item = selectedFollowing[i];
      addLog(
        `Unfollowing (${i + 1}/${selectedFollowing.length}): ${item.name}...`,
      );
      try {
        const response = await sendMessage({
          type: "UNFOLLOW",
          targetId: item.id,
        });
        if (response?.success) {
          success++;
          addLog(`✓ Unfollowed ${item.name}`);
          trackActivity({
            action: ActivityAction.UNFOLLOW,
            status: "success",
            targetId: item.id,
            targetName: item.name,
          });
          setFollowing((prev) => prev.filter((f) => f.id !== item.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(item.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action: ActivityAction.UNFOLLOW,
            status: "failed",
            targetId: item.id,
            targetName: item.name,
          });
          addLog(`✗ Failed to unfollow ${item.name}`);
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action: ActivityAction.UNFOLLOW,
          status: "failed",
          targetId: item.id,
          targetName: item.name,
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedFollowing.length,
        success,
        failed,
      });
      if (i < selectedFollowing.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }
    addLog(`Done! ${success} unfollowed, ${failed} failed.`);
    setUnfollowing(false);
  }

  function stopUnfollow() {
    abortRef.current = true;
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Empty state */}
      {following.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#f97316" }}>
            {Icons.userMinus}
          </div>
          <h2>Following</h2>
          <p>Fetch your following list to review and bulk-unfollow.</p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchFollowing(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Following
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && following.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching following...</p>
        </div>
      )}

      {/* Following list */}
      {following.length > 0 && (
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
              <span className="count-badge">{following.length} following</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Following items */}
          <div className="activity-list">
            {following.map((item) => (
              <div
                key={item.id}
                className={`activity-item ${selected.has(item.id) ? "selected" : ""}`}
                onClick={() => toggleSelect(item.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(item.id)}
                  readOnly
                />
                <div className="activity-thumb page-avatar">
                  {item.profilePicture ? (
                    <img
                      src={item.profilePicture}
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
                  <div className="activity-title">{item.name}</div>
                  <div className="activity-meta">
                    {item.subtitle && (
                      <span className="page-category">{item.subtitle}</span>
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
              onClick={() => fetchFollowing(true)}
              disabled={loading || unfollowing}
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
                disabled={unfollowing}
              />
            </div>
            {!unfollowing ? (
              <button
                className="btn btn-warning btn-full"
                onClick={unfollowSelected}
                disabled={selected.size === 0 || loading}
              >
                {Icons.userMinus}
                Unfollow {selected.size} Selected
              </button>
            ) : (
              <button
                className="btn btn-danger btn-full"
                onClick={stopUnfollow}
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
                Stop Unfollow
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(unfollowing || progress.total > 0) && (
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
