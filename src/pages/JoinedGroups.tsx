import { useState, useRef, useCallback, useEffect } from "react";
import type { FBCredentials, JoinedGroup, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

// ── Response Parser ────────────────────────────────────────────────────────────

function parseJoinedGroups(data: any): {
  groups: JoinedGroup[];
  pageInfo: PageInfo;
} {
  const groups: JoinedGroup[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };

  try {
    // The response follows standard Relay pagination under all_joined_groups → tab_groups_list
    let connection =
      deepFind(data?.data, "tab_groups_list") ||
      deepFind(data?.data, "all_joined_groups") ||
      deepFind(data?.data, "joined_groups");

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

      const name = node.name || "";
      if (!name) continue;

      groups.push({
        id: node.id || "",
        name,
        profilePicture: node.profile_picture?.uri || "",
        url: node.url || "",
        joinState: node.viewer_join_state || "MEMBER",
      });
    }

    return { groups, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse joined groups error:", e);
    return { groups, pageInfo: defaultPageInfo };
  }
}

// ── JoinedGroups Component ─────────────────────────────────────────────────────

interface JoinedGroupsProps {
  credentials: FBCredentials | null;
}

export default function JoinedGroups({ credentials }: JoinedGroupsProps) {
  const [groups, setGroups] = useState<JoinedGroup[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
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

  // ── Fetch joined groups ───────────────────────────────────────────────

  async function fetchGroups(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more groups..." : "Fetching joined groups...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_JOINED_GROUPS",
        cursor,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseJoinedGroups(response.data);
      addLog(`✓ Found ${parsed.groups.length} groups`);
      trackActivity({
        action: ActivityAction.FETCH_JOINED_GROUPS,
        detail: { count: parsed.groups.length, loadMore },
      });
      if (loadMore) {
        setGroups((prev) => [...prev, ...parsed.groups]);
      } else {
        setGroups(parsed.groups);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog("More groups available");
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
    setSelected(new Set(groups.map((g) => g.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return groups.length > 0 && selected.size === groups.length;
  }

  // ── Leave selected groups ─────────────────────────────────────────────

  async function leaveSelected() {
    const selectedGroups = groups.filter((g) => selected.has(g.id));
    if (selectedGroups.length === 0) {
      addLog("⚠ No groups selected.");
      return;
    }
    setLeaving(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedGroups.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting leave of ${selectedGroups.length} groups (delay: ${delay}s)...`,
    );
    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedGroups.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Leave aborted by user.");
        break;
      }
      const group = selectedGroups[i];
      addLog(`Leaving (${i + 1}/${selectedGroups.length}): ${group.name}...`);
      try {
        const response = await sendMessage({
          type: "LEAVE_GROUP",
          groupId: group.id,
        });
        if (response?.success) {
          success++;
          addLog(`✓ Left ${group.name}`);
          trackActivity({
            action: ActivityAction.LEAVE_GROUP,
            status: "success",
            targetId: group.id,
            targetName: group.name,
          });
          setGroups((prev) => prev.filter((g) => g.id !== group.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(group.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action: ActivityAction.LEAVE_GROUP,
            status: "failed",
            targetId: group.id,
            targetName: group.name,
          });
          addLog(`✗ Failed to leave ${group.name}`);
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action: ActivityAction.LEAVE_GROUP,
          status: "failed",
          targetId: group.id,
          targetName: group.name,
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedGroups.length,
        success,
        failed,
      });
      if (i < selectedGroups.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }
    addLog(`Done! ${success} left, ${failed} failed.`);
    setLeaving(false);
  }

  function stopLeave() {
    abortRef.current = true;
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Empty state */}
      {groups.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#8b5cf6" }}>
            {Icons.logOut}
          </div>
          <h2>Joined Groups</h2>
          <p>Fetch your joined groups to review and bulk-leave them.</p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchGroups(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Joined Groups
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && groups.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching joined groups...</p>
        </div>
      )}

      {/* Groups list */}
      {groups.length > 0 && (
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
              <span className="count-badge">{groups.length} groups</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Group items */}
          <div className="activity-list">
            {groups.map((group) => (
              <div
                key={group.id}
                className={`activity-item ${selected.has(group.id) ? "selected" : ""}`}
                onClick={() => toggleSelect(group.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(group.id)}
                  readOnly
                />
                <div className="activity-thumb page-avatar">
                  {group.profilePicture ? (
                    <img
                      src={group.profilePicture}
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
                  <div className="activity-title">{group.name}</div>
                  <div className="activity-meta">
                    <span className="page-category">{group.joinState}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Load more */}
          {pageInfo.hasNextPage && (
            <button
              className="btn btn-secondary btn-full"
              onClick={() => fetchGroups(true)}
              disabled={loading || leaving}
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
                disabled={leaving}
              />
            </div>
            {!leaving ? (
              <button
                className="btn btn-warning btn-full"
                onClick={leaveSelected}
                disabled={selected.size === 0 || loading}
              >
                {Icons.logOut}
                Leave {selected.size} Selected
              </button>
            ) : (
              <button className="btn btn-danger btn-full" onClick={stopLeave}>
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
                Stop Leaving
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(leaving || progress.total > 0) && (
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
