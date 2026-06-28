import { Icons } from "../lib/icons";
import type { Screen } from "../lib/types";

// ── Feature Card Definitions ───────────────────────────────────────────────────

export interface Feature {
  id: Screen;
  title: string;
  description: string;
  icon: JSX.Element;
  color: string;
  ready: boolean;
}

export const FEATURES: Feature[] = [
  {
    id: "activity",
    title: "Delete Activity Log",
    description: "Remove watched videos, visited pages & other activity",
    icon: Icons.trash,
    color: "#dc2626",
    ready: true,
  },
  {
    id: "dislike-pages",
    title: "Unlike Pages",
    description: "Mass unlike pages you've previously liked",
    icon: Icons.thumbsDown,
    color: "#f59e0b",
    ready: true,
  },
  {
    id: "leave-groups",
    title: "Leave Groups",
    description: "Bulk leave groups you're a member of",
    icon: Icons.logOut,
    color: "#8b5cf6",
    ready: true,
  },
  {
    id: "unfriend-friends",
    title: "Unfriend Friends",
    description: "Bulk remove friends from your account",
    icon: Icons.userMinus,
    color: "#ef4444",
    ready: true,
  },
  {
    id: "unfollow-following",
    title: "Bulk Unfollow",
    description: "Bulk unfollow people and pages",
    icon: Icons.userMinus,
    color: "#f97316",
    ready: true,
  },
  {
    id: "friend-requests",
    title: "Friend Requests",
    description: "Bulk accept or delete incoming requests",
    icon: Icons.users,
    color: "#22c55e",
    ready: true,
  },
];

// ── Home Screen Component ──────────────────────────────────────────────────────

interface HomeScreenProps {
  onNavigate: (screen: Screen) => void;
}

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  return (
    <div className="home-screen">
      {/* <div className="home-hero">
        <div className="hero-icon">{Icons.logo}</div>
        <h1 className="hero-title">Fatomate</h1>
        <p className="hero-subtitle">Bulk actions for your Facebook account</p>
      </div> */}

      <div className="features-grid">
        {FEATURES.map((feature) => (
          <button
            key={feature.id}
            className={`feature-card ${!feature.ready ? "coming-soon" : ""}`}
            onClick={() => feature.ready && onNavigate(feature.id)}
            disabled={!feature.ready}
          >
            <div
              className="feature-icon"
              style={{
                background: `${feature.color}20`,
                color: feature.color,
              }}
            >
              {feature.icon}
            </div>
            <div className="feature-text">
              <span className="feature-title">{feature.title}</span>
              <span className="feature-desc">{feature.description}</span>
            </div>
            {!feature.ready && <span className="coming-badge">Soon</span>}
            {feature.ready && (
              <div className="feature-arrow">{Icons.chevronRight}</div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
