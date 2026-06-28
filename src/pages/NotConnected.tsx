import { Icons } from "../lib/icons";
import "./NotConnected.css";

export default function NotConnected() {
  const openFacebook = () => {
    chrome.tabs.create({ url: "https://www.facebook.com" });
  };

  return (
    <div className="not-connected-screen">
      <div className="content-wrapper">
        <div className="icon-wrapper">{Icons.facebook}</div>
        <h1>Connect to Facebook</h1>
        <p>Please open Facebook to enable automation features.</p>
        <button className="btn-primary" onClick={openFacebook}>
          Open Facebook
        </button>
      </div>
    </div>
  );
}
