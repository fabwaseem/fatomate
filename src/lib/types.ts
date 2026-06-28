// ── Screens ────────────────────────────────────────────────────────────────────

export type Screen =
  | "home"
  | "activity"
  | "dislike-pages"
  | "leave-groups"
  | "unfriend-friends"
  | "unfollow-following"
  | "friend-requests"
  | "user";

export interface User {
  id: string;
  email: string;
  name: string;
  image?: string;
}

// ── Facebook credentials captured from intercepted requests ────────────────────

export interface FBCredentials {
  fb_dtsg: string;
  lsd: string;
  __user: string;
  av: string;
  __a: string;
  __hs: string;
  __rev: string;
  __hsi: string;
  __comet_req: string;
  jazoest: string;
  __spin_r: string;
  __spin_b: string;
  __spin_t: string;
  __ccg: string;
  dpr: string;
  __dyn?: string;
  __csr?: string;
  __s?: string;
}

// ── Activity Log ───────────────────────────────────────────────────────────────

export interface ActivityItem {
  id: string;
  storyId: string;
  postId: string;
  title: string;
  timestamp: string;
  creationTime: number;
  imageUri: string;
  action: string;
  categoryKey: string;
  raw: any;
}

// ── Liked / Followed Pages ─────────────────────────────────────────────────────

export interface LikedPage {
  id: string;
  name: string;
  profilePicture: string;
  category: string;
  url: string;
  likersCount: number;
}

// ── Joined Groups ──────────────────────────────────────────────────────────────

export interface JoinedGroup {
  id: string;
  name: string;
  profilePicture: string;
  url: string;
  joinState: string;
}

// ── Friends ───────────────────────────────────────────────────────────────────

export interface FriendItem {
  id: string;
  name: string;
  profilePicture: string;
  subtitle: string;
  url: string;
}

// ── Following ─────────────────────────────────────────────────────────────────

export interface FollowingItem {
  id: string;
  name: string;
  profilePicture: string;
  subtitle: string;
  url: string;
}

// ── Friend Requests ─────────────────────────────────────────────────────────--

export interface FriendRequestItem {
  id: string;
  name: string;
  profilePicture: string;
  socialContext: string;
  url: string;
}

// ── Pagination ─────────────────────────────────────────────────────────────────

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string;
}

export interface ActivityLogResult {
  items: ActivityItem[];
  pageInfo: PageInfo;
}

// ── Extension Messages ─────────────────────────────────────────────────────────

export type ExtensionMessage =
  | { type: "GET_CREDENTIALS" }
  | { type: "FETCH_ACTIVITY"; cursor: string | null; categoryKey: string }
  | { type: "DELETE_ACTIVITY"; item: ActivityItem }
  | { type: "FETCH_LIKED_PAGES"; cursor: string | null }
  | { type: "UNLIKE_PAGE"; pageId: string }
  | { type: "FETCH_JOINED_GROUPS"; cursor: string | null }
  | { type: "LEAVE_GROUP"; groupId: string }
  | { type: "FETCH_FRIENDS"; cursor: string | null }
  | { type: "UNFRIEND"; friendId: string }
  | { type: "FETCH_FOLLOWING"; cursor: string | null }
  | { type: "UNFOLLOW"; targetId: string }
  | { type: "FETCH_FRIEND_REQUESTS"; cursor: string | null }
  | { type: "ACCEPT_FRIEND_REQUEST"; requesterId: string }
  | { type: "DELETE_FRIEND_REQUEST"; requesterId: string }
  | { type: "CREDENTIALS_UPDATED"; credentials: FBCredentials }
  | { type: "CHECK_FB_TAB" };

export interface DeleteResult {
  success: boolean;
  storyId: string;
  error?: string;
}
