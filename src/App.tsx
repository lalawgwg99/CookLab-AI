import { useEffect, useState } from "react";
import { trackPageView } from "./services/analytics";
import FoodDetective from "./components/FoodDetective";

export default function App() {
  const [copied, setCopied] = useState("");
  const [dark, setDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);

  useEffect(() => { trackPageView("food"); }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">食</span>
          <span>
            <strong>食光偵探</strong>
            <small>CookLab 廚房實驗室</small>
          </span>
        </a>
        <button className="theme-toggle" onClick={() => setDark((v) => !v)} aria-label="切換深淺色">
          {dark ? "淺色" : "深色"}
        </button>
      </header>
      <main className="workspace-single">
        <FoodDetective copied={copied} setCopied={setCopied} />
      </main>
      <footer className="site-footer">
        <span>食光偵探 CookLab</span>
        <p>這一餐多少熱量，算清楚再吃。</p>
        <small>© 2026 cooklabai.com</small>
      </footer>
    </div>
  );
}
