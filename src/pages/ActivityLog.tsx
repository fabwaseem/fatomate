import { useState, useRef, useCallback, useEffect } from "react";
import type { ActivityItem, FBCredentials, PageInfo } from "../lib/types";
import { sendMessage, deepFind } from "../lib/helpers";
import { trackActivity, ActivityAction } from "../lib/tracker";
import { Icons } from "../lib/icons";

// ── Constants ──────────────────────────────────────────────────────────────────

type ActivityCategory = "videos" | "comments";

const CATEGORY_MAP: Record<
  ActivityCategory,
  { key: string; label: string; defaultAction: string }
> = {
  videos: {
    key: "YOURACTIVITYPOSTSSCHEMA",
    label: "Video Watched",
    defaultAction: "REMOVE_VIDEO_WATCH",
  },
  comments: {
    key: "YOURACTIVITYCOMMENTSANDREACTIONSSCHEMA",
    label: "Comments & Likes",
    defaultAction: "UNLIKE",
  },
};

const ACTION_LABELS: Record<string, string> = {
  UNLIKE: "Unlike",
  REMOVE_COMMENT: "Remove Comment",
  REMOVE_VIDEO_WATCH: "Remove Watch",
  REMOVE_REACTION: "Remove Reaction",
  DELETE: "Delete",
};

function getActionLabel(action: string): string {
  return (
    ACTION_LABELS[action] ||
    action
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

function getActionColor(action: string): string {
  if (action === "UNLIKE") return "#f59e0b";
  if (action.startsWith("REMOVE_COMMENT")) return "#8b5cf6";
  if (action === "REMOVE_REACTION") return "#ec4899";
  return "#6b7280";
}

// ── Response Parser ────────────────────────────────────────────────────────────

function parseActivityItems(data: any): {
  items: ActivityItem[];
  pageInfo: PageInfo;
} {
  const items: ActivityItem[] = [];
  const defaultPageInfo: PageInfo = { hasNextPage: false, endCursor: "" };
  try {
    let connection =
      data?.data?.node?.activity_log_stories ||
      data?.data?.node?.all_activity_log_stories ||
      deepFind(data?.data, "activity_log_stories") ||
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
      let title = "";
      if (typeof node.title === "string") title = node.title;
      else if (node.title?.text) title = node.title.text;
      else if (node.message?.text) title = node.message.text;
      else if (node.story?.message?.text) title = node.story.message.text;

      // Extract image — try node.attachments first, then attached_story.attachments
      let imageUri = "";
      const attachments = node.attachments?.nodes || node.attachments || [];
      if (Array.isArray(attachments) && attachments.length > 0) {
        imageUri =
          attachments[0]?.media?.image?.uri ||
          attachments[0]?.media?.photo?.image?.uri ||
          attachments[0]?.media?.thumbnail?.uri ||
          attachments[0]?.image?.uri ||
          "";
      }
      // Fallback: attached_story (comments/likes have images here)
      if (!imageUri) {
        const attachedStory = node.attached_story || node.attachedStory;
        const asAttachments = attachedStory?.attachments || [];
        if (Array.isArray(asAttachments) && asAttachments.length > 0) {
          imageUri =
            asAttachments[0]?.media?.image?.uri ||
            asAttachments[0]?.media?.photo?.image?.uri ||
            asAttachments[0]?.media?.thumbnail?.uri ||
            "";
        }
        // Fallback: actor profile picture from attached_story
        if (!imageUri && attachedStory?.actors?.[0]?.profile_picture?.uri) {
          imageUri = attachedStory.actors[0].profile_picture.uri;
        }
      }
      if (!imageUri) {
        if (node.actors?.[0]?.profile_picture?.uri) {
          imageUri = node.actors[0].profile_picture.uri;
        }
      }
      if (imageUri && !imageUri.startsWith("http")) imageUri = "";

      let timestamp = "";
      let creationTime = 0;
      if (node.timestamp?.text) timestamp = node.timestamp.text;
      else if (node.creation_time) {
        creationTime = node.creation_time;
        timestamp = new Date(node.creation_time * 1000).toLocaleString();
      }
      if (node.creation_time) creationTime = node.creation_time;

      // Extract action — check node.curation_options, then edge.options
      let action = "";
      const curationOptions =
        node.curation_options || node.activity_log_curation_options || [];
      const edgeOptions = edge?.options || [];
      const allOptions = [
        ...(Array.isArray(curationOptions) ? curationOptions : []),
        ...(Array.isArray(edgeOptions) ? edgeOptions : []),
      ];
      if (allOptions.length > 0) {
        const actionOpt = allOptions.find(
          (o: any) =>
            o.action?.startsWith("REMOVE") ||
            o.action?.startsWith("UNLIKE") ||
            o.key?.startsWith("REMOVE") ||
            o.key?.startsWith("UNLIKE"),
        );
        const opt = actionOpt || allOptions[0];
        action = opt.action || opt.key || "";
      }
      const storyId = node.id || node.story_id || "";
      const postId =
        node.post_id || node.post_id_str || node.legacy_story_id || "";
      const categoryKey = node.category_key || "YOURACTIVITYPOSTSSCHEMA";
      if (!action) {
        const catEntry = Object.values(CATEGORY_MAP).find(
          (c) => c.key === categoryKey,
        );
        action = catEntry?.defaultAction || "REMOVE_VIDEO_WATCH";
      }
      if (storyId) {
        items.push({
          id: storyId,
          storyId,
          postId: String(postId),
          title: title || "Activity item",
          timestamp,
          creationTime,
          imageUri,
          action,
          categoryKey,
          raw: node,
        });
      }
    }
    return { items, pageInfo };
  } catch (e) {
    console.error("[Fatomate] Parse error:", e);
    return { items, pageInfo: defaultPageInfo };
  }
}

// ── ActivityLog Component ──────────────────────────────────────────────────────

interface ActivityLogProps {
  credentials: FBCredentials | null;
}

export default function ActivityLog({ credentials }: ActivityLogProps) {
  const [categoryTab, setCategoryTab] = useState<ActivityCategory>("comments");
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  // ── Category switching ────────────────────────────────────────────────

  function switchCategory(cat: ActivityCategory) {
    if (cat === categoryTab) return;
    setCategoryTab(cat);
    setActivities([]);
    setSelected(new Set());
    setPageInfo({ hasNextPage: false, endCursor: "" });
    setProgress({ current: 0, total: 0, success: 0, failed: 0 });
    setLogs([]);
  }

  // ── Fetch activities ──────────────────────────────────────────────────

  async function fetchActivities(loadMore = false) {
    if (!credentials) {
      addLog("⚠ No credentials. Browse Facebook to capture them.");
      return;
    }
    setLoading(true);
    addLog(loadMore ? "Loading more activities..." : "Fetching activities...");
    try {
      const cursor = loadMore ? pageInfo.endCursor : null;
      const response = await sendMessage({
        type: "FETCH_ACTIVITY",
        cursor,
        categoryKey: CATEGORY_MAP[categoryTab].key,
      });
      if (!response?.success) {
        addLog(`✗ Error: ${response?.error || "Unknown error"}`);
        setLoading(false);
        return;
      }
      const parsed = parseActivityItems(response.data);
      addLog(`✓ Found ${parsed.items.length} activities`);
      trackActivity({
        action: ActivityAction.FETCH_ACTIVITY,
        detail: { category: categoryTab, count: parsed.items.length, loadMore },
      });
      if (loadMore) {
        setActivities((prev) => [...prev, ...parsed.items]);
      } else {
        setActivities(parsed.items);
        setSelected(new Set());
      }
      setPageInfo(parsed.pageInfo);
      if (parsed.pageInfo.hasNextPage) addLog(`More activities available`);
    } catch (e: any) {
      addLog(`✗ Fetch error: ${e.message}`);
    }
    setLoading(false);
  }

  // ── Delete selected ───────────────────────────────────────────────────

  async function deleteSelected() {
    const selectedItems = activities.filter((a) => selected.has(a.id));
    if (selectedItems.length === 0) {
      addLog("⚠ No items selected.");
      return;
    }
    setDeleting(true);
    abortRef.current = false;
    setProgress({
      current: 0,
      total: selectedItems.length,
      success: 0,
      failed: 0,
    });
    addLog(
      `Starting deletion of ${selectedItems.length} items (delay: ${delay}s)...`,
    );
    let success = 0;
    let failed = 0;
    for (let i = 0; i < selectedItems.length; i++) {
      if (abortRef.current) {
        addLog("⚠ Deletion aborted by user.");
        break;
      }
      const item = selectedItems[i];
      addLog(
        `Deleting (${i + 1}/${selectedItems.length}): ${item.title.slice(0, 60)}...`,
      );
      try {
        const response = await sendMessage({ type: "DELETE_ACTIVITY", item });
        if (
          response?.success &&
          response?.data?.data?.activity_log_story_curation?.success
        ) {
          success++;
          addLog(`✓ Deleted successfully`);
          trackActivity({
            action: ActivityAction.DELETE_ACTIVITY,
            status: "success",
            targetId: item.id,
            targetName: item.title.slice(0, 120),
            detail: { action: item.action, categoryKey: item.categoryKey },
          });
          setActivities((prev) => prev.filter((a) => a.id !== item.id));
          setSelected((prev) => {
            const next = new Set(prev);
            next.delete(item.id);
            return next;
          });
        } else {
          failed++;
          trackActivity({
            action: ActivityAction.DELETE_ACTIVITY,
            status: "failed",
            targetId: item.id,
            targetName: item.title.slice(0, 120),
            detail:
              response?.data?.data?.activity_log_story_curation?.error ||
              response?.error ||
              "Unknown error",
          });
          addLog(
            `✗ Failed: ${response?.data?.data?.activity_log_story_curation?.error || response?.error || "Unknown error"}`,
          );
        }
      } catch (e: any) {
        failed++;
        trackActivity({
          action: ActivityAction.DELETE_ACTIVITY,
          status: "failed",
          targetId: item.id,
          targetName: item.title.slice(0, 120),
          detail: e.message,
        });
        addLog(`✗ Error: ${e.message}`);
      }
      setProgress({
        current: i + 1,
        total: selectedItems.length,
        success,
        failed,
      });
      if (i < selectedItems.length - 1 && !abortRef.current) {
        addLog(`⏳ Waiting ${delay} seconds...`);
        await new Promise((r) => setTimeout(r, delay * 1000));
      }
    }
    addLog(`Done! ${success} deleted, ${failed} failed.`);
    setDeleting(false);
  }

  function stopDeletion() {
    abortRef.current = true;
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(activities.map((a) => a.id)));
  }
  function deselectAll() {
    setSelected(new Set());
  }
  function isAllSelected() {
    return activities.length > 0 && selected.size === activities.length;
  }

  const progressPercent =
    progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="feature-screen">
      {/* Category tabs */}
      <div className="activity-tabs">
        <button
          className={`activity-tab ${categoryTab === "comments" ? "active" : ""}`}
          onClick={() => switchCategory("comments")}
          disabled={deleting}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
          </svg>
          Comments & Likes
        </button>
        <button
          className={`activity-tab ${categoryTab === "videos" ? "active" : ""}`}
          onClick={() => switchCategory("videos")}
          disabled={deleting}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="23 7 16 12 23 17 23 7" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
          Video Watched
        </button>
      </div>

      {/* Empty state */}
      {activities.length === 0 && !loading && (
        <div className="empty-state">
          <div className="empty-icon" style={{ color: "#dc2626" }}>
            {Icons.trash}
          </div>
          <h2>{CATEGORY_MAP[categoryTab].label}</h2>
          <p>
            Fetch your{" "}
            {categoryTab === "comments" ? "comments & likes" : "watched videos"}{" "}
            to review and bulk-delete.
          </p>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => fetchActivities(false)}
            disabled={loading || !credentials}
          >
            {Icons.refresh}
            Fetch Activity Log
          </button>
          {!credentials && (
            <p className="empty-hint">
              Open Facebook in another tab first to capture credentials.
            </p>
          )}
        </div>
      )}

      {/* Loading state */}
      {loading && activities.length === 0 && (
        <div className="empty-state">
          <span className="spinner spinner-lg" />
          <p>Fetching activities...</p>
        </div>
      )}

      {/* Activity list */}
      {activities.length > 0 && (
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
              <span className="count-badge">{activities.length} items</span>
              <span className="selected-count">{selected.size} selected</span>
            </div>
          </div>

          {/* Items */}
          <div className="activity-list">
            {activities.map((item) => (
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
                <div className="activity-thumb">
                  {item.imageUri ? (
                    <img
                      src={item.imageUri}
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
                  <div className="activity-title">{item.title}</div>
                  <div className="activity-meta">
                    {item.timestamp && <span>{item.timestamp}</span>}
                    <span
                      className="action-badge"
                      style={{
                        background: `${getActionColor(item.action)}20`,
                        color: getActionColor(item.action),
                      }}
                    >
                      {getActionLabel(item.action)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Load more */}
          {pageInfo.hasNextPage && (
            <button
              className="btn btn-secondary btn-full"
              onClick={() => fetchActivities(true)}
              disabled={loading || deleting}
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
                disabled={deleting}
              />
            </div>
            {!deleting ? (
              <button
                className="btn btn-danger btn-full"
                onClick={deleteSelected}
                disabled={selected.size === 0 || loading}
              >
                {Icons.trash}
                Delete {selected.size} Selected
              </button>
            ) : (
              <button
                className="btn btn-warning btn-full"
                onClick={stopDeletion}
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
                Stop Deletion
              </button>
            )}
          </div>
        </div>
      )}

      {/* Progress */}
      {(deleting || progress.total > 0) && (
        <div className="progress-panel">
          <div className="progress-bar-container">
            <div
              className="progress-bar"
              style={{ width: `${progressPercent}%` }}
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
