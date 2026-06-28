import { useState, useRef, useCallback, useEffect } from "react";
import type { FBCredentials, LikedPage, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

// ── Response Parser ────────────────────────────────────────────────────────────

/**
 * Recursively find a Relay connection object (has edges and page_info)
 */
function findConnection(obj: any): any {
  if (!obj || typeof obj !== "object") return null;
  if (Array.isArray(obj.edges) && obj.page_info) return obj;
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const found = findConnection(obj[key]);
      if (found) return found;
    }
  }
  return null;
}

function parseLikedPages(data: any): {
  pages: LikedPage[];
  pageInfo: PageInfo;
} {
  const pages: LikedPage[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };

  try {
    // The response follows standard Relay pagination.
    // 1. Try well-known connection field names first.
    let connection =
      deepFind(data?.data, "all_liked_pages") ||
      deepFind(data?.data, "liked_pages") ||
      deepFind(data?.data, "pages_liked");

    // 2. Fallback: try to find a proper connection object with edges and page_info
    if (!connection) {
      connection = findConnection(data?.data);
    }

    // 3. Last resort: look for any object with edges array
    if (!connection) {
      const candidate = deepFind(data?.data, "edges");
      if (Array.isArray(candidate)) {
        // If we found just edges, we can't do pagination, but we can list pages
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

      // Only extract entries that look like a Page
      const name = node.name || node.title?.text || "";
      if (!name) continue;

      pages.push({
        id: node.id || "",
        name,
        profilePicture: node.profile_picture?.uri || "",
        category:
          node.entity_card_subtitle?.text ||
          node.category_type ||
          node.page_category ||
          "",
        url: node.url || node.profile_url || node.comet_url || "",
        likersCount: node.page_likers?.global_likers_count || 0,
      });
    }

    return { pages, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse liked pages error:", e);
    return { pages, pageInfo: defaultPageInfo };
  }
}

// ── LikedPages Component ───────────────────────────────────────────────────────

interface LikedPagesProps {
  credentials: FBCredentials | null;
}

export default function LikedPages({ credentials }: LikedPagesProps) {
  const [pages, setPages] = useState<LikedPage[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [unliking, setUnliking] = useState(false);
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

  // ── Fetch liked pages ─────────────────────────────────────────────────

  async function fetchPages(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more pages..." : "Fetching liked pages...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_LIKED_PAGES",
        cursor,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseLikedPages(response.data);
      addLog(`✓ Found ${parsed.pages.length} pages`);
      trackActivity({
        action: ActivityAction.FETCH_LIKED_PAGES,
        detail: { count: parsed.pages.length, loadMore },
      });
      if (loadMore) {
        setPages((prev) => [...prev, ...parsed.pages]);
      } else {
        setPages(parsed.pages);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog("More pages available");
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
    setSelected(new Set(pages.map((p) => p.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return pages.length > 0 && selected.size === pages.length;
  }

  // ── Unlike selected pages ─────────────────────────────────────────────

  async function unlikeSelected() {
    const selectedPages = pages.filter((p) => selected.has(p.id));
    if (selectedPages.length === 0) {
      addLog("⚠ No pages selected.");
      return;
    }
    setUnliking(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedPages.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting unlike of ${selectedPages.length} pages (delay: ${delay}s)...`,
    );
    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedPages.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Unlike aborted by user.");
        break;
      }
      const page = selectedPages[i];
      addLog(`Unliking (${i + 1}/${selectedPages.length}): ${page.name}...`);
      try {
        const response = await sendMessage({
          type: "UNLIKE_PAGE",
          pageId: page.id,
        });
        if (
          response?.success &&
          response?.data?.data?.actor_unsubscribe?.unsubscribee
        ) {
          success++;
          addLog(`✓ Unliked ${page.name}`);
          trackActivity({
            action: ActivityAction.UNLIKE_PAGE,
            status: "success",
            targetId: page.id,
            targetName: page.name,
          });
          setPages((prev) => prev.filter((p) => p.id !== page.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(page.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action: ActivityAction.UNLIKE_PAGE,
            status: "failed",
            targetId: page.id,
            targetName: page.name,
          });
          addLog(`✗ Failed to unlike ${page.name}`);
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action: ActivityAction.UNLIKE_PAGE,
          status: "failed",
          targetId: page.id,
          targetName: page.name,
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedPages.length,
        success,
        failed,
      });
      if (i < selectedPages.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }
    addLog(`Done! ${success} unliked, ${failed} failed.`);
    setUnliking(false);
  }

  function stopUnlike() {
    abortRef.current = true;
  }

  // ── Format number ─────────────────────────────────────────────────────

  function formatCount(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Empty state */}
      {pages.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#f59e0b" }}>
            {Icons.thumbsDown}
          </div>
          <h2>Liked Pages</h2>
          <p>Fetch your liked pages to review and bulk-unlike them.</p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchPages(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Liked Pages
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && pages.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching liked pages...</p>
        </div>
      )}

      {/* Pages list */}
      {pages.length > 0 && (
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
              <span className="count-badge">{pages.length} pages</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Page items */}
          <div className="activity-list">
            {pages.map((page) => (
              <div
                key={page.id}
                className={`activity-item ${selected.has(page.id) ? "selected" : ""}`}
                onClick={() => toggleSelect(page.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(page.id)}
                  readOnly
                />
                <div className="activity-thumb page-avatar">
                  {page.profilePicture ? (
                    <img
                      src={page.profilePicture}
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
                        <rect
                          x="3"
                          y="3"
                          width="18"
                          height="18"
                          rx="2"
                          ry="2"
                        />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="activity-info">
                  <div className="activity-title">{page.name}</div>
                  <div className="activity-meta">
                    {page.category && (
                      <span className="page-category">{page.category}</span>
                    )}
                    {page.likersCount > 0 && (
                      <span className="page-likes">
                        {formatCount(page.likersCount)} likes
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
              onClick={() => fetchPages(true)}
              disabled={loading || unliking}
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
                disabled={unliking}
              />
            </div>
            {!unliking ? (
              <button
                className="btn btn-warning btn-full"
                onClick={unlikeSelected}
                disabled={selected.size === 0 || loading}
              >
                {Icons.thumbsDown}
                Unlike {selected.size} Selected
              </button>
            ) : (
              <button className="btn btn-danger btn-full" onClick={stopUnlike}>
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
                Stop Unlike
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(unliking || progress.total > 0) && (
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
