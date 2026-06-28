import React from "react";
import { Icons } from "../lib/icons";
import { AUTH_URL } from "../lib/auth-helper";
import "./NotConnected.css"; // Reuse similar styles

interface LoginProps {
  onLoginStart?: () => void;
}

export default function Login({ onLoginStart }: LoginProps) {
  const handleLogin = () => {
    onLoginStart?.();
    chrome.tabs.create({ url: `${AUTH_URL}/auth` });
  };

  return (
    <div className="not-connected-screen">
      <div className="content-wrapper">
        <div className="icon-wrapper" style={{ color: "#4F46E5" }}>
          {Icons.users}
        </div>
        <h1>Welcome Back</h1>
        <p>Please log in to your account to continue.</p>
        <button className="btn-primary" onClick={handleLogin}>
          Log In
        </button>
      </div>
    </div>
  );
}
