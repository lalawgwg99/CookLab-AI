import { useEffect, useState } from "react";

const TARGET = new Date("2027-01-15T00:00:00+08:00").getTime();

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, TARGET - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
    done: diff === 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function App() {
  const { days, hours, minutes, seconds, done } = useCountdown();
  return (
    <main className="countdown-page">
      <div className="monster-track" aria-hidden="true">
        <div className="monster">
          <svg viewBox="0 0 120 110" width="110" height="100">
            <ellipse cx="60" cy="58" rx="42" ry="40" fill="#6e56cf" />
            <path d="M38 26 Q30 8 18 6 Q28 22 34 32 Z" fill="#4c3699" />
            <path d="M82 26 Q90 8 102 6 Q92 22 86 32 Z" fill="#4c3699" />
            <circle cx="45" cy="50" r="9" fill="#fff" />
            <circle cx="75" cy="50" r="9" fill="#fff" />
            <circle cx="47" cy="52" r="4.5" fill="#1d1d1f" />
            <circle cx="77" cy="52" r="4.5" fill="#1d1d1f" />
            <path d="M45 72 Q60 84 75 72" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M52 76 L56 84 L60 77 Z" fill="#fff" />
            <ellipse cx="32" cy="64" rx="7" ry="5" fill="#b8a6f2" />
            <ellipse cx="88" cy="64" rx="7" ry="5" fill="#b8a6f2" />
          </svg>
          <div className="monster-legs"><i className="leg-a" /><i className="leg-b" /></div>
        </div>
      </div>

      <h1>{done ? "時間到了，謝謝陪伴" : "這個網站即將結束"}</h1>
      <p className="countdown-sub">cooklabai.com 網域到期倒數</p>

      {!done && (
        <div className="countdown-numbers" role="timer" aria-label={`還剩 ${days} 天 ${hours} 小時 ${minutes} 分 ${seconds} 秒`}>
          <div><strong>{days}</strong><span>天</span></div>
          <div><strong>{pad(hours)}</strong><span>時</span></div>
          <div><strong>{pad(minutes)}</strong><span>分</span></div>
          <div><strong>{pad(seconds)}</strong><span>秒</span></div>
        </div>
      )}
      <p className="countdown-date">2027 年 1 月 15 日到期下線</p>
    </main>
  );
}
