import { useState, useRef, useCallback, useEffect } from "react";
import type { FBCredentials, FriendRequestItem, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

type RequestTab = "accept" | "delete";

// ── Response Parser ────────────────────────────────────────────────────────────

function parseFriendRequests(data: any): {
  requests: FriendRequestItem[];
  pageInfo: PageInfo;
} {
  const requests: FriendRequestItem[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };

  try {
    let connection =
      deepFind(data?.data, "friend_requests") ||
      deepFind(data?.data, "friendRequests") ||
      deepFind(data?.data, "edges");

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

      const name = node.name || node.title?.text || "";
      if (!name) continue;

      requests.push({
        id: node.id || "",
        name,
        profilePicture: node.profile_picture?.uri || "",
        socialContext: node.social_context?.text || "",
        url: node.url || "",
      });
    }

    return { requests, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse friend requests error:", e);
    return { requests, pageInfo: defaultPageInfo };
  }
}

// ── FriendRequests Component ─────────────────────────────────────────────────-

interface FriendRequestsProps {
  credentials: FBCredentials | null;
}

export default function FriendRequests({ credentials }: FriendRequestsProps) {
  const [tab, setTab] = useState<RequestTab>("accept");
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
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

  function switchTab(next: RequestTab) {
    if (next === tab) return;
    setTab(next);
    setSelected(new Set());
    setLogs([]);
    setProgress({ current: 0, total: 0, success: 0, failed: 0 });
  }

  // ── Fetch requests ────────────────────────────────────────────────────

  async function fetchRequests(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more requests..." : "Fetching requests...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_FRIEND_REQUESTS",
        cursor,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseFriendRequests(response.data);
      addLog(`✓ Found ${parsed.requests.length} requests`);
      trackActivity({
        action: ActivityAction.FETCH_FRIEND_REQUESTS,
        detail: { count: parsed.requests.length, loadMore },
      });
      if (loadMore) {
        setRequests((prev) => [...prev, ...parsed.requests]);
      } else {
        setRequests(parsed.requests);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog("More requests available");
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
    setSelected(new Set(requests.map((r) => r.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return requests.length > 0 && selected.size === requests.length;
  }

  // ── Bulk action ───────────────────────────────────────────────────────

  async function runBulkAction() {
    const selectedRequests = requests.filter((r) => selected.has(r.id));
    if (selectedRequests.length === 0) {
      addLog("⚠ No requests selected.");
      return;
    }
    setRunning(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedRequests.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting ${tab === "accept" ? "accept" : "delete"} for ${selectedRequests.length} requests (delay: ${delay}s)...`,
    );

    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedRequests.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Operation aborted by user.");
        break;
      }
      const request = selectedRequests[i];
      addLog(
        `${tab === "accept" ? "Accepting" : "Deleting"} (${i + 1}/${selectedRequests.length}): ${request.name}...`,
      );
      try {
        const response = await sendMessage({
          type:
            tab === "accept"
              ? "ACCEPT_FRIEND_REQUEST"
              : "DELETE_FRIEND_REQUEST",
          requesterId: request.id,
        });

        const isSuccess = response?.success;
        if (isSuccess) {
          success++;
          addLog(
            `✓ ${tab === "accept" ? "Accepted" : "Deleted"} ${request.name}`,
          );
          trackActivity({
            action:
              tab === "accept"
                ? ActivityAction.ACCEPT_FRIEND_REQUEST
                : ActivityAction.DELETE_FRIEND_REQUEST,
            status: "success",
            targetId: request.id,
            targetName: request.name,
          });
          setRequests((prev) => prev.filter((r) => r.id !== request.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(request.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action:
              tab === "accept"
                ? ActivityAction.ACCEPT_FRIEND_REQUEST
                : ActivityAction.DELETE_FRIEND_REQUEST,
            status: "failed",
            targetId: request.id,
            targetName: request.name,
          });
          addLog(
            `✗ Failed to ${tab === "accept" ? "accept" : "delete"} ${request.name}`,
          );
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action:
            tab === "accept"
              ? ActivityAction.ACCEPT_FRIEND_REQUEST
              : ActivityAction.DELETE_FRIEND_REQUEST,
          status: "failed",
          targetId: request.id,
          targetName: request.name,
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedRequests.length,
        success,
        failed,
      });
      if (i < selectedRequests.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }

    addLog(
      `Done! ${success} ${tab === "accept" ? "accepted" : "deleted"}, ${failed} failed.`,
    );
    setRunning(false);
  }

  function stopRun() {
    abortRef.current = true;
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Tabs */}
      <div className="activity-tabs" style={{ marginBottom: "16px" }}>
        <button
          className={`activity-tab ${tab === "accept" ? "active" : ""}`}
          onClick={() => switchTab("accept")}
        >
          Accept
        </button>
        <button
          className={`activity-tab ${tab === "delete" ? "active" : ""}`}
          onClick={() => switchTab("delete")}
        >
          Delete
        </button>
      </div>

      {/* Empty state */}
      {requests.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#22c55e" }}>
            {Icons.users}
          </div>
          <h2>Friend Requests</h2>
          <p>Fetch your requests to accept or delete them in bulk.</p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchRequests(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Requests
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && requests.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching requests...</p>
        </div>
      )}

      {/* Requests list */}
      {requests.length > 0 && (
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
              <span className="count-badge">{requests.length} requests</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Request items */}
          <div className="activity-list">
            {requests.map((request) => (
              <div
                key={request.id}
                className={`activity-item ${selected.has(request.id) ? "selected" : ""}`}
                onClick={() => toggleSelect(request.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(request.id)}
                  readOnly
                />
                <div className="activity-thumb page-avatar">
                  {request.profilePicture ? (
                    <img
                      src={request.profilePicture}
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
                  <div className="activity-title">{request.name}</div>
                  <div className="activity-meta">
                    {request.socialContext && (
                      <span className="page-category">
                        {request.socialContext}
                      </span>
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
              onClick={() => fetchRequests(true)}
              disabled={loading || running}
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
                disabled={running}
              />
            </div>
            {!running ? (
              <button
                className={`btn btn-${tab === "accept" ? "primary" : "danger"} btn-full`}
                onClick={runBulkAction}
                disabled={selected.size === 0 || loading}
              >
                {tab === "accept" ? Icons.thumbsUp : Icons.trash}
                {tab === "accept" ? "Accept" : "Delete"} {selected.size}{" "}
                Selected
              </button>
            ) : (
              <button className="btn btn-danger btn-full" onClick={stopRun}>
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
                Stop
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(running || progress.total > 0) && (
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
