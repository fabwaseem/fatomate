import React from "react";
import { User } from "../lib/types";
import { Icons } from "../lib/icons";
import "./UserScreen.css";

interface UserScreenProps {
  user: User | null;
  onLogout: () => void;
}

export default function UserScreen({ user, onLogout }: UserScreenProps) {
  if (!user) {
    return (
      <div className="user-screen loading">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="user-screen">
      <div className="user-card">
        <div className="user-avatar">
          {user.image ? (
            <img src={user.image} alt={user.name} />
          ) : (
            <div className="avatar-placeholder">{user.name.charAt(0).toUpperCase()}</div>
          )}
        </div>
        <div className="user-info">
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
      </div>

      <div className="user-actions">
        <button className="action-button logout" onClick={onLogout}>
          {Icons.logOut}
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}
