import { AUTH_URL } from "./auth-helper";

export enum ActivityAction {
  FETCH_ACTIVITY = "FETCH_ACTIVITY",
  DELETE_ACTIVITY = "DELETE_ACTIVITY",
  FETCH_LIKED_PAGES = "FETCH_LIKED_PAGES",
  UNLIKE_PAGE = "UNLIKE_PAGE",
  FETCH_JOINED_GROUPS = "FETCH_JOINED_GROUPS",
  LEAVE_GROUP = "LEAVE_GROUP",
  FETCH_FRIENDS = "FETCH_FRIENDS",
  UNFRIEND = "UNFRIEND",
  FETCH_FOLLOWING = "FETCH_FOLLOWING",
  UNFOLLOW = "UNFOLLOW",
  FETCH_FRIEND_REQUESTS = "FETCH_FRIEND_REQUESTS",
  ACCEPT_FRIEND_REQUEST = "ACCEPT_FRIEND_REQUEST",
  DELETE_FRIEND_REQUEST = "DELETE_FRIEND_REQUEST",
}

interface TrackActivityParams {
  action: ActivityAction;
  status?: "success" | "failed";
  detail?: string | Record<string, any>;
  targetId?: string;
  targetName?: string;
}

/**
 * Fire-and-forget activity tracking.
 * Sends a POST to the web API; failures are silently logged.
 */
export async function trackActivity(
  params: TrackActivityParams,
): Promise<void> {
  try {
    await fetch(`${AUTH_URL}/api/activity-log`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  } catch (err) {
    console.warn("[trackActivity] failed to record:", err);
  }
}
