export const AUTH_URL = import.meta.env.VITE_API_URL;
const COOKIE_NAME = "better-auth.session_token";

export async function checkAuth(): Promise<boolean> {
  try {
    const cookie = await chrome.cookies.get({
      url: AUTH_URL,
      name: COOKIE_NAME,
    });
    if (!cookie) return false;
    const session = await getSession();
    return !!session?.user;
  } catch (error) {
    console.error("Auth check failed:", error);
    return false;
  }
}

export async function getSession() {
  try {
    const response = await fetch(`${AUTH_URL}/api/auth/get-session`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
    });
    if (response.ok) {
      return await response.json();
    }
    return null;
  } catch (error) {
    console.error("Get session failed:", error);
    return null;
  }
}

export async function logoutApp() {
  try {
    await chrome.cookies.remove({
      url: AUTH_URL,
      name: COOKIE_NAME,
    });
    return true;
  } catch (error) {
    console.error("Logout failed:", error);
    return false;
  }
}
