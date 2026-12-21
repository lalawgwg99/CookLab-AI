import { useEffect, useMemo, useRef, useState } from "react";
import { trackPageView, trackCopyAction } from "./services/analytics";
import seoPages from "./data/seo-pages.json";
import { analyzeDeai, scoreBand } from "./lib/deai";
import AffiliateShelf from "./components/AffiliateShelf";
import FoodDetective from "./components/FoodDetective";

type ToolId = "food" | "blank" | "kaomoji" | "blank-id" | "nickname" | "deai";
type Language = "zh-TW" | "en";
type ThemeMode = "system" | "light" | "dark";

type Tool = {
  id: ToolId;
  name: string;
  nameEn: string;
  short: string;
  shortEn: string;
  icon: string;
};

const tools: Tool[] = [
  { id: "food", name: "食光偵探", nameEn: "Food Detective", short: "便當熱量・毒舌評論", shortEn: "Meal calories & roast", icon: "食" },
  { id: "blank", name: "空白文字", nameEn: "Invisible Text", short: "隱形空白字元複製", shortEn: "Invisible blank character", icon: "□" },
  { id: "kaomoji", name: "日系顏文字", nameEn: "Kaomoji", short: "精選日系顏文字庫", shortEn: "Japanese emoticons", icon: "◡̈" },
  { id: "blank-id", name: "空白ID產生器", nameEn: "Invisible Name Generator", short: "遊戲隱形名字一鍵產生", shortEn: "Blank game name maker", icon: "◌" },
  { id: "nickname", name: "風格暱稱產生器", nameEn: "Nickname Generator", short: "快速找到專屬風格", shortEn: "Find your online style", icon: "@" },
  { id: "deai", name: "去 AI 味檢查器", nameEn: "De-AI Writing Checker", short: "掃 AI 寫作壞習慣・逐處標註", shortEn: "Spot AI writing habits", icon: "味" },
];

const t = (language: Language, zh: string, en: string) => language === "zh-TW" ? zh : en;

/** 安全讀 localStorage JSON：損毀或隱私模式時回 fallback，不讓整頁白屏 */
function safeParse<T>(key: string, fallback: T, validate?: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

/** 驗證器：字串陣列（最近使用／收藏／複製歷史） */
function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

/** 安全刪 localStorage：隱私模式拋錯時靜默忽略 */
function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** 安全寫 localStorage：隱私模式拋錯時靜默忽略 */
function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}


const kaomojiEnglish: Record<string, string> = {
  開心: "Happy", 害羞: "Shy", 無奈: "Helpless", 拜託: "Pray & Sorry", 得意: "Proud",
  難過: "Sad", 生氣: "Angry", 打招呼: "Greetings", 愛心: "Love",
  貓咪: "Cats", 狗狗: "Dogs", 熊與小動物: "Bears & Animals", 聖誕節慶: "Christmas",
  食物吃貨: "Food & Eating", 運動加油: "Sports & Cheering", 睡覺疲倦: "Sleepy & Tired",
  魔法奇幻: "Magic & Fantasy", 尷尬汗顏: "Embarrassed", 撒嬌可愛: "Cute & Sweet", 特殊少見: "Rare & Special",
  生氣炸毛: "Fuming"
};

const kaomojiGroups = [
  {
    "name": "開心",
    "keywords": "開心 可愛 happy",
    "items": [
      "(◕‿◕)",
      "(｡•̀ᴗ-)✧",
      "٩(ˊᗜˋ*)و",
      "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧",
      "(๑˃ᴗ˂)ﻭ",
      "ヽ(•‿•)ノ",
      "( ˶ˆ꒳ˆ˵ )",
      "(´∇｀)",
      "(^‿^)",
      "(★^O^★)"
    ]
  },
  {
    "name": "貓咪",
    "keywords": "貓咪 貓咪顏文字 cat kitty",
    "items": [
      "(=^･ω･^=)",
      "(=①ω①=)",
      "(=^‥^=)",
      "(=；ェ；=)",
      "(=ｘェｘ=)",
      "ฅ(≈>⩊<≈)ฅ",
      "(=^･ｪ･^=)",
      "(^・x・^)"
    ]
  },
  {
    "name": "狗狗",
    "keywords": "狗狗 寵物 dog puppy",
    "items": [
      "U･ェ･U",
      "U^ｪ^U",
      "ｖ・。・Ｖ",
      "(U＾ω＾)",
      "U(´-﹏-`)U",
      "(∪｡･.･｡∪)"
    ]
  },
  {
    "name": "熊與小動物",
    "keywords": "熊 小動物 兔子 bear rabbit animal",
    "items": [
      "(￣(ｴ)￣)ﾉ",
      "(*ノ・ω・）",
      "(´(ｪ)｀）",
      "(・(ｪ)・)",
      "(•ө•)",
      "ʕ•ᴥ•ʔ",
      "ʕ •̀ o •́ ʔ",
      "ʕ·ᴥ·ʔ"
    ]
  },
  {
    "name": "撒嬌可愛",
    "keywords": "撒嬌 可愛 賣萌 cute sweet",
    "items": [
      "(◍•ᴗ•◍)❤",
      "(｡･ω･｡)ﾉ♡",
      "꒰ᐢ. .ᐢ꒱",
      "(´∩｡• ᵕ •｡∩`)",
      "(๑>◡<๑)",
      "(˶ᵔ ᵕ ᵔ˶)",
      "( ˘ ³˘)♥"
    ]
  },
  {
    "name": "聖誕節慶",
    "keywords": "聖誕 節慶 派對 禮物 christmas holiday",
    "items": [
      "🎅(⁀ᗢ⁀)",
      "✧*｡🎄｡*✧",
      "(人*´∀｀)｡*ﾟ+",
      "❅*⋆⍋*⋆*❅",
      "🎁(•ө•)",
      "🎉(*^▽^*)"
    ]
  },
  {
    "name": "食物吃貨",
    "keywords": "食物 吃貨 美食 甜點 food eating yummy",
    "items": [
      "(๑´ㅂ`๑)",
      "(っ˘ڡ˘ς)",
      "(๑><๑)",
      "(´～｀ヾ)",
      "( 🥤•̀ᴗ•́ )",
      "☕( -_・)"
    ]
  },
  {
    "name": "運動加油",
    "keywords": "運動 加油 奮鬥 power cheer sports",
    "items": [
      "٩(•̤̀ᵕ•̤́๑)ᵒᵏᵎᵎᵎᵎ",
      "ᕙ( •̀ ᗜ •́ )ᕗ",
      "୧(๑•̀⌄•́๑)૭",
      "ᕦ(ò_óˇ)ᕤ",
      "٩( 🔥ω🔥 )و"
    ]
  },
  {
    "name": "睡覺疲倦",
    "keywords": "睡覺 疲倦 累 下班 sleepy tired zzz",
    "items": [
      "(´-ω-`)",
      "(￣o￣) zzZ",
      "(ρ_-)o",
      "(´～`)",
      "( -_-) zzz",
      "🫠( 🏃‍♂️💨 )"
    ]
  },
  {
    "name": "魔法奇幻",
    "keywords": "魔法 奇幻 光芒 閃亮 magic fantasy sparkle",
    "items": [
      "(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧",
      "✧*｡٩(ˊᗜˋ*)و✧*｡",
      "(๑˃̵ᴗ<ctrl42>)و",
      "✦✧( •̀∀•́ )✧✦",
      "🪄(｡•̀ᴗ-)✧"
    ]
  },
  {
    "name": "生氣炸毛",
    "keywords": "生氣 炸毛 翻桌 憤怒 angry rage",
    "items": [
      "(╬ Ò ‸ Ó)",
      "(｀Д´*)",
      "ヽ(｀⌒´メ)ノ",
      "(╯°□°）╯︵ ┻━┻",
      "(╬ Ò﹏Ó)",
      "(＃`Д´)"
    ]
  },
  {
    "name": "尷尬汗顏",
    "keywords": "尷尬 汗顏 遮臉 吐嘈 embarrassed awkward",
    "items": [
      "(^_^;)",
      "(；一_一)",
      "(￣▽￣|||)",
      "(//∇//)",
      "(・_・;)",
      "(￣_￣|||)"
    ]
  },
  {
    "name": "特殊少見",
    "keywords": "特殊 少見 天使 翅膀 rare special angel",
    "items": [
      "꒰ঌ(⃔ ⌯' '⌯)⃕໒꒱",
      "⁽⁽ଘ( ˊᵕˋ )ଓ⁾⁾",
      "ଘ(੭ˊ꒳ ˋ)੭✧",
      "꒰✧₍ᐢ. .ᐢ₎✧꒱",
      "໒꒱(๑•̀.̫•́๑)",
      "‎(ꕤ 🈀 🈀)"
    ]
  },
  {
    "name": "害羞",
    "keywords": "害羞 shy",
    "items": [
      "(⁄ ⁄•⁄ω⁄•⁄ ⁄)",
      "(〃ω〃)",
      "(⁄˃ᆺ˂)",
      "(„ಡωಡ„)",
      "(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)",
      "(*ﾉωﾉ)"
    ]
  },
  {
    "name": "無奈",
    "keywords": "無奈 無語 helpless",
    "items": [
      "(￣_￣)",
      "( -_・)",
      "(눈_눈)",
      "( •̀_•́ )",
      "(￣▽￣)",
      "(・_・;)"
    ]
  },
  {
    "name": "拜託",
    "keywords": "拜託 道歉 pray sorry",
    "items": [
      "(つ﹏⊂)",
      "( ; ω ; )",
      "(>_<)",
      "(人 •͈ᴗ•͈)",
      "(🙇‍♂️)",
      "(｡•́︿•̀｡)"
    ]
  },
  {
    "name": "得意",
    "keywords": "得意 傲嬌 proud",
    "items": [
      "(¬‿¬)",
      "( 𠁆 ‿ 𠁆 )",
      "(๑•̀ㅂ•́)و",
      "(⌐■_■)",
      "(•̀ᴗ•́)و",
      "(°∀°)"
    ]
  },
  {
    "name": "難過",
    "keywords": "難過 哭 sad cry",
    "items": [
      "(╥﹏╥)",
      "(｡•́︿•̀｡)",
      "(っ˘̩╭╮˘̩)っ",
      "(ಥ﹏ಥ)",
      "(ノ_<。)",
      "(｡╯︵╰｡)"
    ]
  },
  {
    "name": "打招呼",
    "keywords": "打招呼 hello bye",
    "items": [
      "ヾ(＾-＾)ノ",
      "( ´ ▽ ` )ﾉ",
      "ヾ(☆▽☆)",
      "(｡･ω･)ﾉﾞ",
      "(￣▽￣)ノ",
      "ヾ(•ω•`)o"
    ]
  },
  {
    "name": "愛心",
    "keywords": "愛心 喜歡 love",
    "items": [
      "(♡˙︶˙♡)",
      "( ˘ ³˘)♥",
      "(づ￣ ³￣)づ",
      "(っ˘з(˘⌣˘ )",
      "(๑♡⌓♡๑)",
      "♡( ◡‿◡ )"
    ]
  }
];

const nickAdjectives = ["奶油", "月光", "透明", "慵懶", "微甜", "宇宙", "午後", "小小", "霧灰", "草莓", "緩慢", "焦糖"];
const nickNouns = ["烤吐司", "小行星", "收信人", "漫遊者", "日記", "雲朵", "企鵝", "泡泡", "研究員", "底片", "栗子", "旅人"];
const nickAdjectivesEn = ["butter", "moonlit", "clear", "lazy", "sweet", "cosmic", "afternoon", "little", "misty", "berry", "slow", "caramel"];
const nickNounsEn = ["toast", "asteroid", "receiver", "wanderer", "diary", "cloud", "penguin", "bubble", "researcher", "film", "chestnut", "traveler"];

let currentActiveTool = "blank";
let lastCopyTrack = { value: "", at: 0 };
let copyClearTimer = 0;

function copyText(value: string, onCopied: (value: string) => void, toolId?: string) {
  if (!value) return; // 空結果不複製、不計數、不顯示已複製
  const done = (ok: boolean) => {
    // 失敗時不顯示「已複製」，避免誤導（原本無論成功失敗都顯示成功）
    if (ok) {
      onCopied(value);
      // 連點同一內容 1.5 秒內只計一次，避免 telemetry 灌水
      const now = Date.now();
      if (lastCopyTrack.value !== value || now - lastCopyTrack.at > 1500) {
        trackCopyAction(toolId ?? currentActiveTool);
        lastCopyTrack = { value, at: now };
      }
      window.clearTimeout(copyClearTimer);
      copyClearTimer = window.setTimeout(() => onCopied(""), 1500);
    }
  };
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(value).then(() => done(true)).catch(() => fallbackCopy(value, done));
  } else fallbackCopy(value, done);
}

function fallbackCopy(value: string, done: (ok: boolean) => void) {
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  try {
    area.select();
    // iOS Safari select() 常失效，補 setSelectionRange
    area.setSelectionRange(0, 99999);
    const ok = document.execCommand("copy");
    done(ok);
  } catch {
    done(false);
  } finally {
    area.remove();
  }
}

function ToolIntro({ tool, language }: { tool: Tool; language: Language }) {
  const privacyNote = t(language, tool.short, tool.shortEn);
  return <div className="tool-heading">
    <span className="tool-icon hero-icon">{tool.icon}</span>
    <div><h1>{t(language, tool.name, tool.nameEn)}</h1><p>{privacyNote}</p></div>
  </div>;
}

/** 工具間導流（學韓國 SNS Keyboard）：相關工具交叉連結 */
const RELATED_TOOLS: Record<string, string[]> = {
  blank: ["blank-id", "kaomoji"],
  kaomoji: ["nickname", "blank"],
  "blank-id": ["blank", "nickname"],
  nickname: ["kaomoji", "blank-id"],
  deai: ["kaomoji", "nickname"],
  food: ["blank", "kaomoji"],
};

function RelatedTools({ toolId, language, onSelect }: { toolId: string; language: Language; onSelect: (id: ToolId) => void }) {
  const related = RELATED_TOOLS[toolId] || [];
  if (!related.length) return null;
  return <section className="related-tools">
    <div className="related-title">⭐ {t(language, "用完這個，試試", "Try next")}</div>
    <div className="related-grid">
      {related.map((id) => {
        const tool = tools.find((x) => x.id === id);
        if (!tool) return null;
        return <button key={id} className="related-card" onClick={() => onSelect(id as ToolId)}>
          <span className="related-icon">{tool.icon}</span>
          <span className="related-name">{t(language, tool.name, tool.nameEn)}</span>
        </button>;
      })}
    </div>
  </section>;
}

function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  return <label className="search-box"><span>⌕</span><input ref={inputRef} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /><kbd>⌘ K</kbd></label>;
}


function KaomojiTool({ copied, setCopied, language }: { copied: string; setCopied: (v: string) => void; language: Language }) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => safeParse("textlab.kaomojiFavorites", [], isStringArray));
  
  const [leftArm, setLeftArm] = useState("(");
  const [eyes, setEyes] = useState("•̀_•́");
  const [rightArm, setRightArm] = useState(")");

  const armsLeftOptions = ["(", "( ฅ", "٩(", "ʕ", "(๑", "(｡", "(⁄ ⁄", "ヽ("];
  const eyesOptions = ["◕‿◕", "•̀_•́", "🥺", "•̀⤙•́", "•́︿•̀", "눈_눈", "¬_¬", "´•ω•", "≧◡≦", "> ▽ <"];
  const armsRightOptions = [")", "ฅ )", ")و", "ʔ", "๑)", "｡)", "⁄ ⁄)", ")ノ"];

  const builtKaomoji = `${leftArm}${eyes}${rightArm}`;

  const groups = kaomojiGroups.map((group) => ({ ...group, items: group.items.filter((item) => !query || item.includes(query) || group.name.includes(query) || group.keywords.includes(query)) })).filter((g) => g.items.length);
  const toggleFavorite = (item: string) => { const next = favorites.includes(item) ? favorites.filter((x) => x !== item) : [...favorites, item]; setFavorites(next); safeSet("textlab.kaomojiFavorites", JSON.stringify(next)); };

  return <><ToolIntro tool={tools.find((t) => t.id === "kaomoji")!} language={language} />

    {/* 情境例句 Hero（學日本顔文字屋）：先給「何時用」 */}
    <section className="scenario-hero">
      <div className="scenario-title">{t(language, "不知道用哪個？看情境選", "Pick by situation")}</div>
      <div className="scenario-grid">
        {[
          { scene: t(language, "打招呼", "Greeting"), text: t(language, "早安！今天也要加油喔", "Good morning!"), kao: "(´･ω･`)ﾉ" },
          { scene: t(language, "感謝", "Thanks"), text: t(language, "謝謝你幫我！", "Thanks for helping!"), kao: "(*´ω`*)" },
          { scene: t(language, "道歉", "Sorry"), text: t(language, "對不起，我遲到了", "Sorry I'm late"), kao: "(;´･ω･`)" },
          { scene: t(language, "開心", "Happy"), text: t(language, "太棒了！成功了！", "Yes! It worked!"), kao: "ヽ(´▽`)/" },
          { scene: t(language, "難過", "Sad"), text: t(language, "好難過…", "So sad…"), kao: "(´；ω；`)" },
          { scene: t(language, "加油", "Cheer up"), text: t(language, "你可以的！", "You can do it!"), kao: "( •̀ᴗ•́ )و" },
        ].map((s) => (
          <button key={s.scene} className="scenario-card" onClick={() => copyText(s.kao, setCopied)}>
            <span className="scenario-scene">{s.scene}</span>
            <span className="scenario-text">{s.text}</span>
            <strong className="scenario-kao">{s.kao}</strong>
            <span className="scenario-hint">{copied === s.kao ? t(language, "已複製 ✓", "Copied ✓") : t(language, "點我複製", "Tap to copy")}</span>
          </button>
        ))}
      </div>
    </section>

    {!query && (
      <section className="input-card" style={{ marginBottom: "24px" }}>
        <div className="field-label">
          <strong style={{ fontSize: "14px", color: "var(--purple)" }}>{t(language, "🎨 顏文字 DIY 客製化組裝器", "🎨 Kaomoji DIY Builder")}</strong>
          <span>{t(language, "自由組合獨一無二的顏文字", "Combine custom kaomoji parts")}</span>
        </div>
        
        <div style={{ padding: "16px", borderRadius: "12px", background: "var(--canvas)", border: "1px dashed var(--line)", textAlign: "center", margin: "10px 0 16px" }}>
          <span style={{ fontSize: "28px", fontWeight: 700, color: "var(--ink)", display: "block", marginBottom: "8px", overflowWrap: "anywhere" }}>{builtKaomoji}</span>
          <button className="primary-button" onClick={() => copyText(builtKaomoji, setCopied)}>
            {copied === builtKaomoji ? t(language, "已複製 ✓", "Copied ✓") : t(language, "複製此組裝顏文字", "Copy custom kaomoji")}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "10px", fontSize: "12px" }}>
          <div>
            <span style={{ color: "var(--muted)", fontWeight: 650, display: "block", marginBottom: "4px" }}>{t(language, "左手 / 臉框：", "Left Arm / Frame:")}</span>
            <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px", maxWidth: "100%", minWidth: 0 }}>
              {armsLeftOptions.map((opt) => (
                <button key={opt} onClick={() => setLeftArm(opt)} style={{ padding: "8px 12px", minHeight: "40px", flex: "0 0 auto", borderRadius: "8px", border: "1px solid var(--line)", background: leftArm === opt ? "var(--purple)" : "var(--paper)", color: leftArm === opt ? "var(--paper)" : "var(--ink)", cursor: "pointer" }}>{opt}</button>
              ))}
            </div>
          </div>
          <div>
            <span style={{ color: "var(--muted)", fontWeight: 650, display: "block", marginBottom: "4px" }}>{t(language, "表情 / 眼睛：", "Eyes / Expressions:")}</span>
            <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px", maxWidth: "100%", minWidth: 0 }}>
              {eyesOptions.map((opt) => (
                <button key={opt} onClick={() => setEyes(opt)} style={{ padding: "8px 12px", minHeight: "40px", flex: "0 0 auto", borderRadius: "8px", border: "1px solid var(--line)", background: eyes === opt ? "var(--purple)" : "var(--paper)", color: eyes === opt ? "var(--paper)" : "var(--ink)", cursor: "pointer" }}>{opt}</button>
              ))}
            </div>
          </div>
          <div>
            <span style={{ color: "var(--muted)", fontWeight: 650, display: "block", marginBottom: "4px" }}>{t(language, "右手 / 結尾：", "Right Arm / Frame:")}</span>
            <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px", maxWidth: "100%", minWidth: 0 }}>
              {armsRightOptions.map((opt) => (
                <button key={opt} onClick={() => setRightArm(opt)} style={{ padding: "8px 12px", minHeight: "40px", flex: "0 0 auto", borderRadius: "8px", border: "1px solid var(--line)", background: rightArm === opt ? "var(--purple)" : "var(--paper)", color: rightArm === opt ? "var(--paper)" : "var(--ink)", cursor: "pointer" }}>{opt}</button>
              ))}
            </div>
          </div>
        </div>
      </section>
    )}

    <SearchInput value={query} onChange={setQuery} placeholder={t(language, "搜尋顏文字，例如：開心、害羞、無奈、拜託…", "Search kaomoji: happy, shy, helpless, pray…")} />
    {!!favorites.length && !query && <section className="compact-section"><h2>{t(language, "我的收藏", "Favorites")}</h2><div className="kaomoji-grid">{favorites.map((item) => <KaomojiCard key={item} item={item} favorite copied={copied === item} language={language} onCopy={() => copyText(item, setCopied)} onFavorite={() => toggleFavorite(item)} />)}</div></section>}
    {groups.map((group) => <section className="compact-section" key={group.name}><h2>{t(language, group.name, kaomojiEnglish[group.name])}</h2><div className="kaomoji-grid">{group.items.map((item) => <KaomojiCard key={item} item={item} favorite={favorites.includes(item)} copied={copied === item} language={language} onCopy={() => copyText(item, setCopied)} onFavorite={() => toggleFavorite(item)} />)}</div></section>)}</>;
}

function KaomojiCard({ item, favorite, copied, language, onCopy, onFavorite }: { item: string; favorite: boolean; copied: boolean; language: Language; onCopy: () => void; onFavorite: () => void }) {
  return <div className="kaomoji-card"><button className="kaomoji-copy" onClick={onCopy}><strong>{item}</strong><small>{copied ? t(language, "已複製 ✓", "Copied ✓") : t(language, "點擊複製", "Click to copy")}</small></button><button className={`heart-button ${favorite ? "saved" : ""}`} onClick={onFavorite} aria-label={t(language, "收藏", "Favorite")}>{favorite ? "♥" : "♡"}</button></div>;
}


function NicknameTool({ copied, setCopied, language }: { copied: string; setCopied: (v: string) => void; language: Language }) {
  const [seed, setSeed] = useState(() => language === "zh-TW" ? "小安" : "Mia");
  const [style, setStyle] = useState("日系清新");
  const [purpose, setPurpose] = useState("社群");
  const [round, setRound] = useState(0);
  const [mode, setMode] = useState<"random" | "build">("random");
  // 拼裝模式：6 個位置選符號（學美國 CoolSymbol）
  const [slots, setSlots] = useState<string[]>(["✦", "", "♡", "", "✧", ""]);
  const slotOptions = ["✦", "✧", "♡", "ෆ", "☁", "𓂃", "₊˚", "୨୧", "☆", "❀", "°", "✿", ""];
  const builtName = `${slots[0]}${slots[1]}${seed.trim() || "小安"}${slots[2]}${slots[3]}`.trim() || seed;
  const results = useMemo(() => {
    const adjectives = language === "zh-TW" ? nickAdjectives : nickAdjectivesEn;
    const nouns = language === "zh-TW" ? nickNouns : nickNounsEn;
    const base = seed.trim() || (language === "zh-TW" ? "小安" : "Mia"); const offset = round % adjectives.length;
    // 用途影響裝飾密度：遊戲要短好記、社群要好搜尋
    const decor = purpose === "遊戲"
      ? ["", "_", ".", "x"]
      : style === "可愛甜系" ? ["ෆ", "♡", "୨୧", "₊˚"] : style === "極簡質感" ? ["", "_", ".", "°"] : ["☁", "﹏", "𓂃", "✦"];
    const count = purpose === "遊戲" ? 6 : 8;
    return Array.from({ length: count }, (_, i) => `${decor[i % 4]}${adjectives[(i + offset) % adjectives.length]}${i % 2 ? base : nouns[(i + offset) % nouns.length]}${decor[(i + 1) % 4]}`);
  }, [language, seed, style, purpose, round]);
  const styleNames: Record<string, string> = { 日系清新: "Japanese", 可愛甜系: "Cute", 極簡質感: "Minimal" };
  const purposeNames: Record<string, string> = { 遊戲: "Gaming", 社群: "Social", 公會: "Guild" };
  const slotLabels = [t(language, "開頭", "Start"), t(language, "名字前", "Before"), t(language, "名字後", "After"), t(language, "結尾", "End")];
  return <><ToolIntro tool={tools.find((t) => t.id === "nickname")!} language={language} />
  <div className="category-tabs" style={{ marginBottom: "16px" }}>
    <button className={mode === "random" ? "active" : ""} onClick={() => setMode("random")}>🎲 {t(language, "隨機產生", "Random")}</button>
    <button className={mode === "build" ? "active" : ""} onClick={() => setMode("build")}>🧩 {t(language, "自己拼裝", "Build your own")}</button>
  </div>
  {mode === "build" ? (
    <div className="generator-card">
      <label>{t(language, "你的名字", "Your name")}<input value={seed} maxLength={12} onChange={(e) => setSeed(e.target.value)} aria-label={t(language, "例如：小安", "e.g. Mia")} placeholder={t(language, "例如：小安", "e.g. Mia")} /></label>
      <div className="build-preview">
        <strong>{builtName}</strong>
        <button className="primary-button" onClick={() => copyText(builtName, setCopied)}>{copied === builtName ? t(language, "已複製 ✓", "Copied ✓") : t(language, "複製暱稱", "Copy name")}</button>
      </div>
      {[0, 1, 2, 3].map((pos) => (
        <label key={pos}>{slotLabels[pos]}<div className="slot-options">
          {slotOptions.map((opt) => (
            <button key={opt || "none"} className={slots[pos] === opt ? "active" : ""} onClick={() => setSlots((s) => { const n = [...s]; n[pos] = opt; return n; })}>
              {opt || "∅"}
            </button>
          ))}
        </div></label>
      ))}
    </div>
  ) : (
  <><div className="generator-card"><label>{t(language, "放入一個名字或關鍵字", "Enter a name or keyword")}<input value={seed} maxLength={12} onChange={(e) => setSeed(e.target.value)} aria-label={t(language, "例如：小安、咖啡、旅行", "e.g. Mia, coffee, travel")} placeholder={t(language, "例如：小安、咖啡、旅行", "e.g. Mia, coffee, travel")} /></label><div><span>{t(language, "要用在哪裡？", "Where to use?")}</span><div className="category-tabs left-tabs">{["遊戲", "社群", "公會"].map((name) => <button key={name} className={purpose === name ? "active" : ""} onClick={() => setPurpose(name)}>{t(language, name, purposeNames[name])}</button>)}</div></div><div><span>{t(language, "想要的風格", "Choose a style")}</span><div className="category-tabs left-tabs">{["日系清新", "可愛甜系", "極簡質感"].map((name) => <button key={name} className={style === name ? "active" : ""} onClick={() => setStyle(name)}>{t(language, name, styleNames[name])}</button>)}</div></div><button className="primary-button" onClick={() => setRound((x) => x + 1)}>↻ {t(language, "再產生一組", "Generate more")}</button></div><div className="nickname-grid">{results.map((name) => <button key={name} onClick={() => copyText(name, setCopied)}><strong>{name}</strong><span>{copied === name ? t(language, "已複製 ✓", "Copied ✓") : t(language, "複製", "Copy")}</span></button>)}</div></>
  )}</>;
}

function BlankTool({ copied, setCopied, language }: { copied: string; setCopied: (v: string) => void; language: Language }) {
  const blankTypes = [
    { id: "hangul", value: "ㅤ", name: "通用空白", nameEn: "Universal blank", code: "U+3164", best: "IG、遊戲暱稱", bestEn: "Instagram and game names" },
    { id: "braille", value: "⠀", name: "段落空白", nameEn: "Paragraph blank", code: "U+2800", best: "社群貼文、聊天室", bestEn: "Social posts and chats" },
    { id: "zero", value: "​", name: "零寬空白", nameEn: "Zero-width space", code: "U+200B", best: "文字斷點、隱形分隔", bestEn: "Invisible breaks and separators" },
  ];
  const [count, setCount] = useState(1);
  const [type, setType] = useState("hangul");
  const [testText, setTestText] = useState("");
  const selectedType = blankTypes.find((item) => item.id === type) || blankTypes[0];
  const blank = selectedType.value.repeat(count);
  return <><ToolIntro tool={tools.find((t) => t.id === "blank")!} language={language} />
    <section className="blank-explainer"><span className="explainer-icon">?</span><div><h2>{t(language, "空白文字是什麼？", "What is invisible text?")}</h2><p>{t(language, "一般空格常被 IG、遊戲或聊天平台刪除；空白文字其實是「看不見的 Unicode 字元」，平台會把它當成真正的文字，所以可以建立空白名稱、空白行或隱形分隔。", "Platforms often remove regular spaces. Invisible text uses real Unicode characters that have no visible shape, so they can create blank names, empty lines or hidden separators.")}</p></div></section>
    <div className="blank-use-cases"><article><span>01</span><strong>{t(language, "IG 精選名稱", "Instagram highlight names")}</strong><p>{t(language, "讓精選動態只顯示封面，不顯示文字。", "Show only the cover without a visible label.")}</p></article><article><span>02</span><strong>{t(language, "遊戲空白暱稱", "Blank game names")}</strong><p>{t(language, "建立看起來沒有文字的名稱或加入隱形間距。", "Create a name that appears empty or add hidden spacing.")}</p></article><article><span>03</span><strong>{t(language, "社群空白行", "Blank lines in posts")}</strong><p>{t(language, "避免平台自動吃掉貼文中的段落空行。", "Keep paragraph spacing when platforms remove empty lines.")}</p></article></div>
    <div className="blank-workbench"><div className="blank-main"><div className="blank-type-list"><span className="field-title">1. {t(language, "選擇空白類型", "Choose a blank type")}</span>{blankTypes.map((item) => <button className={type === item.id ? "active" : ""} key={item.id} onClick={() => setType(item.id)}><span className="blank-swatch">{item.value}</span><span><strong>{t(language, item.name, item.nameEn)}</strong><small>{item.code} · {t(language, `適合 ${item.best}`, `Best for ${item.bestEn}`)}</small></span><i>{type === item.id ? "✓" : ""}</i></button>)}</div><div className="blank-count"><span className="field-title">2. {t(language, "選擇長度", "Choose a length")}</span><div className="blank-presets">{[1, 3, 5, 10].map((value) => <button className={count === value ? "active" : ""} key={value} onClick={() => setCount(value)}>{`${value} ${t(language, "個", "chars")}`}</button>)}</div><div className="stepper"><button onClick={() => setCount(Math.max(1, count - 1))}>−</button><strong>{count}</strong><button onClick={() => setCount(Math.min(30, count + 1))}>＋</button></div></div><button className="primary-button wide" onClick={() => copyText(blank, setCopied)}>{copied === blank ? t(language, "空白文字已複製 ✓", "Invisible text copied ✓") : t(language, `複製 ${count} 個${selectedType.name}`, `Copy ${count} ${selectedType.nameEn}`)}</button></div>
      <aside className="blank-guide"><span className="section-kicker">HOW TO USE</span><h2>{t(language, "使用方式", "How to use")}</h2><ol><li><span>1</span>{t(language, "選擇適合的平台類型", "Choose the best character type")}</li><li><span>2</span>{t(language, "按下「複製空白文字」", "Tap the copy button")}</li><li><span>3</span>{t(language, "到目標欄位長按貼上", "Paste it into your target field")}</li></ol><div className="blank-example"><small>{t(language, "使用範例", "Example")}</small><p>{t(language, "原本：小安", "Before: Mia")}</p><p>{t(language, "貼上後：小安", "After: Mia")}<span>{selectedType.value.repeat(3)}</span>{t(language, "日記", "Diary")}</p></div><p className="compatibility-note">{t(language, "提示：不同平台的過濾規則可能改變；如果第一種無效，可改用「段落空白」。", "Tip: Platform filters change. If the first type fails, try Paragraph blank instead.")}</p></aside></div>
    <section className="blank-tester"><div><span className="section-kicker">PASTE TEST</span><h2>{t(language, "貼上測試區", "Paste test")}</h2><p>{t(language, "複製後貼到下方，游標有移動就代表空白字元存在。", "Paste below. If the cursor moves, the invisible characters are there.")}</p></div><input value={testText} onChange={(event) => setTestText(event.target.value)} aria-label={t(language, "在這裡貼上空白文字測試…", "Paste invisible text here to test…")} placeholder={t(language, "在這裡貼上空白文字測試…", "Paste invisible text here to test…")} /><span>{`${Array.from(testText).length} ${t(language, "個字元", "characters")}`}</span></section></>;
}

function BlankIdTool({ copied, setCopied, language }: { copied: string; setCopied: (v: string) => void; language: Language }) {
  const recipes = [
    { id: "universal", chars: ["\u3164"], name: "通用配方", nameEn: "Universal", code: "U+3164 諺文填充字元", codeEn: "Hangul filler U+3164", best: "傳說對決、Free Fire、IG 暱稱", bestEn: "Arena of Valor, Free Fire, IG names" },
    { id: "paragraph", chars: ["\u2800"], name: "段落配方", nameEn: "Paragraph", code: "U+2800 點字空格", codeEn: "Braille space U+2800", best: "長留白、聊天室", bestEn: "Long blanks and chats" },
    { id: "zerowidth", chars: ["\u200B"], name: "零寬配方", nameEn: "Zero-width", code: "U+200B 零寬空格", codeEn: "Zero-width space U+200B", best: "嚴格過濾的平台", bestEn: "Strict filters" },
    { id: "mixed", chars: ["\u3164", "\u2800", "\u200B", "\u2060"], name: "混合配方", nameEn: "Mixed", code: "4 種字元交錯", codeEn: "4 blank characters interleaved", best: "被擋下時換這個再試", bestEn: "Retry this if blocked" },
  ];
  const [length, setLength] = useState(4);
  const [recipe, setRecipe] = useState("universal");
  const [round, setRound] = useState(0);
  const [testName, setTestName] = useState("");
  const selected = recipes.find((item) => item.id === recipe) || recipes[0];
  const generated = useMemo(() => {
    let seed = (round * 2654435761 + 12345) >>> 0;
    const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    let result = "";
    for (let i = 0; i < length; i++) result += selected.chars[Math.floor(next() * selected.chars.length)];
    return result;
  }, [selected, length, round]);
  const codePoints = useMemo(() => Array.from(generated).map((ch) => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`), [generated]);
  return <><ToolIntro tool={tools.find((tItem) => tItem.id === "blank-id")!} language={language} />
    <div className="blank-workbench"><div className="blank-main">
      <div className="blank-type-list"><span className="field-title">1. {t(language, "選擇配方", "Choose a recipe")}</span>
        {recipes.map((item) => <button className={recipe === item.id ? "active" : ""} key={item.id} onClick={() => setRecipe(item.id)}>
          <span><strong>{t(language, item.name, item.nameEn)}</strong><small>{t(language, item.code, item.codeEn)} · {t(language, `適合 ${item.best}`, `Best for ${item.bestEn}`)}</small></span><i>{recipe === item.id ? "✓" : ""}</i></button>)}
      </div>
      <div className="blank-count"><span className="field-title">2. {t(language, "選擇長度", "Choose a length")}</span>
        <div className="blank-presets">{[2, 4, 8, 12].map((value) => <button className={length === value ? "active" : ""} key={value} onClick={() => setLength(value)}>{`${value} ${t(language, "個", "chars")}`}</button>)}</div>
        <div className="stepper"><button onClick={() => setLength(Math.max(1, length - 1))}>−</button><strong>{length}</strong><button onClick={() => setLength(Math.min(12, length + 1))}>＋</button></div>
      </div>
      <div className="blank-example" style={{ borderStyle: "dashed" }}>
        <small>{t(language, "產生的隱形名字（看起來是空的，但實際有字元）", "Generated invisible name (looks empty, but holds characters)")}</small>
        <p style={{ fontSize: "20px", minHeight: "28px", border: "1px dashed var(--line)", borderRadius: "8px", padding: "6px" }} aria-label="generated invisible name">{generated}</p>
        <small style={{ display: "block", marginTop: "6px" }}>{codePoints.join(" · ")} · {`${length} ${t(language, "個字元", "characters")}`}</small>
      </div>
      <div style={{ display: "flex", gap: "8px" }}>
        <button className="primary-button wide" style={{ flex: 2 }} onClick={() => copyText(generated, setCopied)}>{copied === generated && generated ? t(language, "隱形名字已複製 ✓", "Invisible name copied ✓") : t(language, "複製隱形名字", "Copy invisible name")}</button>
        <button className="primary-button wide" style={{ flex: 1 }} onClick={() => setRound((x) => x + 1)}>↻ {t(language, "再產生一組", "Regenerate")}</button>
      </div>
    </div>
    <aside className="blank-guide"><span className="section-kicker">HOW TO USE</span><h2>{t(language, "使用方式", "How to use")}</h2>
      <ol><li>{t(language, "選配方與長度，產生隱形名字", "Pick a recipe and length, then generate")}</li><li>{t(language, "複製後貼到下方測試：游標有移動就代表字元存在", "Paste into the test box below: if the cursor moves, the characters are there")}</li><li>{t(language, "到遊戲暱稱欄位長按貼上", "Paste it into the game's nickname field")}</li></ol>
      <p className="compatibility-note">{t(language, "提示：各遊戲的過濾規則不同，被擋下就換「混合配方」再試一次。", "Tip: Game filters differ. If blocked, retry with the Mixed recipe.")}</p>
    </aside></div>
    <section className="blank-tester"><div><span className="section-kicker">PASTE TEST</span><h2>{t(language, "貼上測試區", "Paste test")}</h2><p>{t(language, "把複製的隱形名字貼到下方，字元數會顯示出來。", "Paste the generated name below; the character count will show.")}</p></div>
      <input value={testName} onChange={(event) => setTestName(event.target.value)} aria-label={t(language, "在這裡貼上隱形名字測試…", "Paste the invisible name here to test…")} placeholder={t(language, "在這裡貼上隱形名字測試…", "Paste the invisible name here to test…")} /><span>{`${Array.from(testName).length} ${t(language, "個字元", "characters")}`}</span></section>
  </>;
}


function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


function DeaiTool({ copied, setCopied, language }: { copied: string; setCopied: (v: string) => void; language: Language }) {
  const [input, setInput] = useState("在當今數位化的時代，隨著人工智慧技術的發展，寫作方式正在發生深刻的變化。值得一提的是，AI 寫作不僅速度快，更是能夠在短時間內產出大量內容——而且品質穩定——讓許多寫作者感到驚訝。總而言之，深入探討 AI 寫作的影響是至關重要的：首先，它提高了效率；其次，它降低了門檻；最後，它改變了整個產業。毫無疑問，這是一個值得深入了解的課題。");
  const [checkedText, setCheckedText] = useState("");
  const [result, setResult] = useState<ReturnType<typeof analyzeDeai> | null>(null);
  const [showCleaned, setShowCleaned] = useState(false);

  const handleCheck = () => {
    if (!input.trim()) {
      setCheckedText("");
      setResult(null);
      setShowCleaned(false);
      return;
    }
    setCheckedText(input);
    setResult(analyzeDeai(input));
    setShowCleaned(false);
  };

  // 逐處標註：把檢查當下的原文按命中位置切段，命中處用醒目底色標出
  const renderHighlighted = () => {
    if (!result) return null;
    const segments: { text: string; hit: boolean }[] = [];
    let cursor = 0;
    for (const f of displayFindings) {
      if (f.start > cursor) segments.push({ text: checkedText.slice(cursor, f.start), hit: false });
      segments.push({ text: checkedText.slice(f.start, f.end), hit: true });
      cursor = f.end;
    }
    if (cursor < checkedText.length) segments.push({ text: checkedText.slice(cursor), hit: false });
    return (
      <p style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: "13px", color: "var(--ink)", lineHeight: 1.8, margin: 0 }}>
        {segments.map((s, i) =>
          s.hit ? (
            <mark key={i} style={{ background: "#fde68a", color: "var(--ink)", borderRadius: "3px", padding: "0 1px" }}>{s.text}</mark>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )}
      </p>
    );
  };

  const band = result ? scoreBand(result.score) : null;
  // 命中太多時只渲染前 100 處，避免上萬張建議卡卡死瀏覽器
  const displayFindings = result ? result.findings.slice(0, 100) : [];
  // 規則全是中文：純英文輸入拿 0 分是假合格，要明講不支援英文
  const isEnglishOnly =
    !!result &&
    result.findings.length === 0 &&
    !/[\u4e00-\u9fff]/.test(checkedText) &&
    /[a-zA-Z]{10,}/.test(checkedText);

  return (
    <div className="tool-card">
      <div className="tool-header">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span className="tool-icon">味</span>
          <div>
            <h2>{t(language, "去 AI 味檢查器", "De-AI Writing Checker")}</h2>
            <p>{t(language, "貼上 AI 生成的中文，規則式掃出破折號濫用、「不僅…更是…」、「值得一提的是」、「總而言之」、三連排比與「深入探討」等寫作壞習慣，逐處標註並給改寫建議。處理都在你的瀏覽器完成。", "Paste AI-generated Chinese text to flag em-dash overuse, stock phrases, triple parallelism and other AI writing habits, with a rewrite suggestion for each hit. Runs entirely in your browser.")}</p>
          </div>
        </div>
      </div>

      <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#fef3c7", border: "1px solid var(--line)", margin: "14px 0" }}>
        <span style={{ fontSize: "12px", color: "var(--ink)", lineHeight: 1.6 }}>
          {t(language, "先說清楚：這是規則式檢查，不是 AI 偵測模型，一定有誤判（例如正常的「首先、其次」列舉也會被標記）。請把結果當提醒，不是定罪；改不改由你決定。", "Honest note: this is rule-based checking, not an AI detector — false positives happen (e.g. a normal “firstly, secondly” list gets flagged). Treat results as reminders, not verdicts.")}
        </span>
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label style={{ fontSize: "12px", color: "var(--ink)", fontWeight: 600, display: "block", marginBottom: "6px" }}>
          {t(language, "貼上要檢查的文字（AI 生成的報告、論文、部落格草稿都行）：", "Paste text to check (AI-generated reports, papers, blog drafts):")}
        </label>
        <textarea
          rows={8}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={t(language, "貼上文字…", "Paste text...")} placeholder={t(language, "貼上文字…", "Paste text...")}
          style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "1px solid var(--line)", background: "var(--canvas)", fontSize: "13px", color: "var(--ink)", lineHeight: 1.6 }}
        />
      </div>

      <button
        onClick={handleCheck}
        style={{ width: "100%", padding: "12px", borderRadius: "10px", background: "var(--purple)", color: "var(--paper)", border: "none", fontSize: "14px", fontWeight: 650, cursor: "pointer", marginBottom: "16px" }}
      >
        {t(language, "開始檢查", "Check AI flavor")}
      </button>

      {!!result && (
        <div className="inline-result" style={{ padding: "14px", borderRadius: "12px", background: "var(--paper)", border: "1px solid var(--line)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "6px" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: result.score > 50 ? "#dc2626" : "#16a34a" }}>
              {result.findings.length > 0
                ? t(language, `AI 味分數 ${result.score} 分（${band?.zh}）・共命中 ${result.findings.length} 處`, `AI flavor score ${result.score} (${band?.en}) · ${result.findings.length} hits`)
                : isEnglishOnly
                  ? t(language, "目前僅支援中文檢查：這段是英文，0 分不代表沒有 AI 味", "Chinese only for now: this text is in English, so a score of 0 does not mean it is AI-free")
                  : t(language, "沒有命中任何 AI 寫作壞習慣", "No AI writing habits found")}
            </span>
          </div>
          <p style={{ fontSize: "11px", color: "var(--muted)", margin: "0 0 10px", lineHeight: 1.6 }}>
            {t(language, "分數是命中密度換算，僅供參考；請以逐條建議為主、分數為輔。短文的分數波動比較大。", "The score is converted from hit density and is only a hint; read the per-hit suggestions first. Short texts swing more.")}
          </p>
          {result.perRule.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
              {result.perRule.map((r) => (
                <span key={r.ruleId} style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "999px", background: "var(--canvas)", border: "1px solid var(--line)", color: "var(--ink)" }}>
                  {language === "zh-TW" ? r.label : r.labelEn} ×{r.count}
                </span>
              ))}
            </div>
          )}
          {result.findings.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>{t(language, "逐處標註", "Highlighted hits")}</div>
              {renderHighlighted()}
            </div>
          )}
          {result.findings.length > 100 && (
            <p style={{ fontSize: "11px", color: "var(--muted)", margin: "0 0 10px", lineHeight: 1.6 }}>
              {t(language, `命中太多，僅顯示前 100 處（共 ${result.findings.length} 處）。`, `Too many hits — showing the first 100 of ${result.findings.length}.`)}
            </p>
          )}
          {result.findings.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
              {displayFindings.map((f, i) => (
                <div key={`${f.ruleId}-${f.start}`} style={{ padding: "10px 12px", borderRadius: "8px", background: "var(--canvas)", border: "1px solid var(--line)" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "4px" }}>
                    {i + 1}. {language === "zh-TW" ? f.label : f.labelEn}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--ink)", lineHeight: 1.6 }}>
                    {t(language, "原文：", "Found: ")}「{f.text}」
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--muted)", lineHeight: 1.6 }}>
                    {t(language, "建議：", "Suggestion: ")}{language === "zh-TW" ? f.suggestion : f.suggestionEn}
                    {f.safeDelete ? t(language, "（可一鍵刪除）", " (one-click deletable)") : ""}
                  </div>
                </div>
              ))}
            </div>
          )}
          {result.appliedDeletions > 0 && !showCleaned && (
            <button
              onClick={() => setShowCleaned(true)}
              style={{ width: "100%", padding: "10px", borderRadius: "10px", background: "var(--canvas)", color: "var(--ink)", border: "1px solid var(--line)", fontSize: "13px", fontWeight: 650, cursor: "pointer", marginBottom: "10px" }}
            >
              {t(language, `套用建議改寫（僅刪除 ${result.appliedDeletions} 處可安全刪除的套話）`, `Apply safe rewrites (delete ${result.appliedDeletions} removable phrases)`)}
            </button>
          )}
          {showCleaned && result.cleaned !== checkedText && (
            <div style={{ marginBottom: "10px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>{t(language, "套用建議改寫後（請再人工校對一次）", "After applying safe rewrites (please proofread once more)")}</div>
              <textarea
                readOnly
                rows={8}
                value={result.cleaned}
                style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--canvas)", fontSize: "13px", color: "var(--ink)", lineHeight: 1.6 }}
              />
              <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "10px", flexWrap: "wrap" }}>
                <button
                  onClick={() => downloadTextFile("deai.txt", result.cleaned)}
                  style={{ padding: "8px 18px", borderRadius: "8px", border: "1px solid var(--line)", background: "var(--canvas)", color: "var(--ink)", fontSize: "13px", fontWeight: 650, cursor: "pointer" }}
                >
                  {t(language, "下載 .txt", "Download .txt")}
                </button>
                <button
                  onClick={() => copyText(result.cleaned, setCopied, "deai")}
                  style={{ padding: "8px 18px", borderRadius: "8px", border: "none", background: "var(--purple)", color: "var(--paper)", fontSize: "13px", fontWeight: 650, cursor: "pointer" }}
                >
                  {copied === result.cleaned ? t(language, "已複製 ✓", "Copied ✓") : t(language, "複製結果", "Copy result")}
                </button>
              </div>
            </div>
          )}
          <p style={{ fontSize: "11px", color: "var(--muted)", marginTop: "10px", lineHeight: 1.6 }}>
            {t(language, "提醒：破折號要出現 2 處以上才算濫用；「套用建議改寫」只處理可安全刪除的開場套話，其他命中請照建議手動改寫。改完可以再檢查一次。", "Note: em dashes count as overuse only with 2+ occurrences. “Apply safe rewrites” only removes deletable openers; rewrite other hits manually, then check again.")}
          </p>
          <AffiliateShelf toolId="deai" language={language} />
        </div>
      )}
    </div>
  );
}


function EmptyState({ text }: { text: string }) { return <div className="empty-state"><span>⌕</span><p>{text}</p></div>; }

function GuideModal({ language, onClose, onSelectTool }: { language: Language; onClose: () => void; onSelectTool: (id: ToolId) => void }) {
  return <div className="guide-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="guide-modal" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button className="guide-close" onClick={onClose} aria-label={t(language, "關閉使用指南", "Close guide")}>×</button>
      <div className="guide-hero"><span className="tool-icon lilac">?</span><div><span className="section-kicker">QUICK START</span><h2 id="guide-title">{t(language, "第一次使用？30 秒快速上手", "New here? Get started in 30 seconds")}</h2><p>{t(language, "所有工具都不需登入，開啟即用，全部在瀏覽器完成。", "No sign-up required. Everything runs in your browser.")}</p></div></div>
      <div className="guide-steps"><article><span>1</span><div><strong>{t(language, "選擇工具", "Choose a tool")}</strong><p>{t(language, "從空白文字、顏文字或暱稱產生器開始。", "Start with invisible text, kaomoji, or the nickname generator.")}</p></div></article><article><span>2</span><div><strong>{t(language, "輸入想法或搜尋", "Type your idea or search")}</strong><p>{t(language, "搜尋關鍵字或修改範本，馬上看到結果。", "Search a keyword or edit a template and see results instantly.")}</p></div></article><article><span>3</span><div><strong>{t(language, "生成或複製", "Generate or copy")}</strong><p>{t(language, "一鍵複製，直接貼到 IG、FB、Threads 等平台。", "Copy in one click, then paste into IG, FB, Threads or anywhere.")}</p></div></article></div>
      <div className="guide-section-title" style={{ marginTop: "20px" }}><div><span className="section-kicker">TOOLS</span><h3>{t(language, "你想做什麼？", "What would you like to do?")}</h3></div><span>{t(language, "點選後直接開啟", "Opens instantly")}</span></div>
      <div className="guide-tools">{tools.map((tool) => <button key={tool.id} onClick={() => onSelectTool(tool.id)}><span className="tool-icon">{tool.icon}</span><span><strong>{t(language, tool.name, tool.nameEn)}</strong><small>{t(language, tool.short, tool.shortEn)}</small></span><i>→</i></button>)}</div>
      <div className="guide-bottom"><div className="guide-privacy"><span>✦</span><div><strong>{t(language, "清楚的資料使用方式", "Clear data handling")}</strong><p>{t(language, "所有工具都在你的瀏覽器完成，不上傳你輸入的內容。最近使用與收藏只保存在目前瀏覽器。", "All tools run in your browser; your input is never uploaded. Recents and favorites stay in this browser.")}</p></div></div><div className="guide-faq"><strong>{t(language, "常見問題", "Quick answers")}</strong><p><span>{t(language, "複製後沒反應？", "Copy not working?")}</span>{t(language, "確認瀏覽器已允許剪貼簿權限，或改用其他瀏覽器。", "Allow clipboard access or try another browser.")}</p><p><span>{t(language, "哪些平台能用？", "Where can I use it?")}</span>{t(language, "大多數支援 Unicode 的社群、文件與遊戲都能使用。", "Most social apps, documents and games that support Unicode.")}</p></div></div>
    </section>
  </div>;
}

function BrandLogo() {
  return (
    <svg width="38" height="38" viewBox="0 0 128 128" style={{ borderRadius: "10px", flexShrink: 0, display: "block" }}>
      <rect width="128" height="128" rx="28" fill="#6e56cf" />
      <text x="64" y="86" textAnchor="middle" fontFamily="'Noto Sans TC', system-ui, sans-serif" fontWeight="900" fontSize="64" fill="var(--paper)">字</text>
      <path d="M 96 24 Q 96 32 104 32 Q 96 32 96 40 Q 96 32 88 32 Q 96 32 96 24 Z" fill="#e5e5ea" />
    </svg>
  );
}


export default function App() {
  const parseCurrentTool = (): ToolId => {
    if (typeof window === "undefined") return "food";
    if (window.location.hash) {
      const hashParts = window.location.hash.replace("#", "").split("/");
      const hashTool = hashParts[0] as ToolId;
      if (tools.some((t) => t.id === hashTool)) {
        const requestedLanguage = new URLSearchParams(window.location.search).get("lang");
        const prefix = requestedLanguage === "en" ? "/en" : "";
        const category = hashParts[1] ? `?category=${encodeURIComponent(hashParts[1])}` : "";
        window.history.replaceState(null, "", `${prefix}/${hashTool}${category}`);
        return hashTool;
      }
    }
    const pathParts = window.location.pathname.split("/").filter(Boolean);
    const pathTool = (pathParts[0] === "en" ? pathParts[1] : pathParts[0]) as ToolId;
    if (tools.some((t) => t.id === pathTool)) {
      return pathTool;
    }
    return "food";
  };

  const [active, setActive] = useState<ToolId>(parseCurrentTool);

  useEffect(() => {
    const handlePopState = () => {
      const tool = parseCurrentTool();
      setActive(tool);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const [copied, setCopied] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // 最近複製抽屜（學韓國 LOVELETTER）：記錄全站複製歷史
  const [copyHistory, setCopyHistory] = useState<string[]>(() => safeParse("textlab.copyHistory", [], isStringArray));
  const [historyOpen, setHistoryOpen] = useState(false);
  const handleCopied = (value: string) => {
    setCopied(value);
    if (value) {
      setCopyHistory((prev) => {
        const next = [value, ...prev.filter((x) => x !== value)].slice(0, 30);
        try { localStorage.setItem("textlab.copyHistory", JSON.stringify(next)); } catch {}
        return next;
      });
    }
  };

  useEffect(() => {
    currentActiveTool = active;
    trackPageView(active);
  }, [active]);
  const [language, setLanguage] = useState<Language>(() => {
    const pathParts = window.location.pathname.split("/").filter(Boolean);
    if (pathParts[0] === "en") return "en";
    if (tools.some((tool) => tool.id === pathParts[0])) return "zh-TW";
    const requested = new URLSearchParams(window.location.search).get("lang");
    if (requested === "en") return "en";
    if (requested === "zh-TW" || requested === "zh") return "zh-TW";
    const saved = safeParse<string | null>("textlab.language", null);
    if (saved === "zh-TW" || saved === "en") return saved;
    return navigator.languages.some((item) => item.toLowerCase().startsWith("zh")) ? "zh-TW" : "en";
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = safeParse<ThemeMode | null>("textlab.theme", null);
    return saved || "system";
  });
  const toggleTheme = () => {
    const next: ThemeMode = theme === "system" ? "dark" : theme === "dark" ? "light" : "system";
    setTheme(next);
    safeSet("textlab.theme", next);
  };
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);
  const current = tools.find((tool) => tool.id === active) || tools[0];
  const selectTool = (id: ToolId) => {
    setActive(id);
    const newPath = `${language === "en" ? "/en" : ""}/${id}`;
    window.history.pushState(null, "", newPath);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const changeLanguage = (next: Language) => {
    setLanguage(next);
    safeSet("textlab.language", next);
    const url = new URL(window.location.href);
    const isHome = current.id === "food" && ["/", "/en", "/en/"].includes(url.pathname);
    url.pathname = isHome ? (next === "en" ? "/en" : "/") : `${next === "en" ? "/en" : ""}/${current.id}`;
    url.searchParams.delete("lang");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  };
  useEffect(() => {
    document.documentElement.lang = language;
    const isHome = current.id === "food" && ["/", "/en", "/en/"].includes(window.location.pathname);
    const routePath = isHome ? (language === "en" ? "/en" : "/") : `${language === "en" ? "/en" : ""}/${current.id}`;
    const canonicalUrl = `https://cooklabai.com${routePath}`;
    const zhUrl = isHome ? "https://cooklabai.com/" : `https://cooklabai.com/${current.id}`;
    const enUrl = isHome ? "https://cooklabai.com/en" : `https://cooklabai.com/en/${current.id}`;
    const canonical = document.querySelector('link[rel="canonical"]');
    canonical?.setAttribute("href", canonicalUrl);
    document.querySelector('link[rel="alternate"][hreflang="zh-Hant"]')?.setAttribute("href", zhUrl);
    document.querySelector('link[rel="alternate"][hreflang="en"]')?.setAttribute("href", enUrl);
    document.querySelector('link[rel="alternate"][hreflang="x-default"]')?.setAttribute("href", zhUrl);
    document.querySelector('meta[property="og:locale"]')?.setAttribute("content", language === "en" ? "en_US" : "zh_TW");
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
    
    let titleStr = `${t(language, current.name, current.nameEn)}｜TextLab AI`;
    let descStr = t(language, `${current.name}線上工具：${current.short}，免費使用、不需登入。`, `${current.nameEn}: ${current.shortEn}. Free, no sign-up.`);


    const item = seoPages[current.id as keyof typeof seoPages];
    if (item) {
      titleStr = t(language, item.titleZh, item.titleEn);
      descStr = t(language, item.descriptionZh, item.descriptionEn);
    }

    if (true) {
      document.title = titleStr;
      document.querySelector('meta[name="description"]')?.setAttribute("content", descStr);
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", titleStr);
      document.querySelector('meta[property="og:description"]')?.setAttribute("content", descStr);
      document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", titleStr);
      document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", descStr);
    }
  }, [current, language]);
  useEffect(() => {
    if (!guideOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setGuideOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", closeOnEscape); document.body.style.overflow = ""; };
  }, [guideOpen]);
  const toolProps = { copied, setCopied: handleCopied, language };
  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" onClick={(e) => { e.preventDefault(); selectTool("food"); }}>
        <BrandLogo />
        <span><strong>{t(language, "字研所", "TextLab")}</strong><small>TEXT LAB</small></span>
      </a>

      {/* 桌面端完整導覽列 */}
      <nav className="desktop-nav">

        <button className="guide-nav-button" onClick={() => setGuideOpen(true)}>{t(language, "使用指南", "Guide")}</button>
        <button className="guide-nav-button" onClick={() => setHistoryOpen(true)} title={t(language, "最近複製", "Copy history")}>🕘 {t(language, "複製紀錄", "History")}</button>
        <button className="guide-nav-button" onClick={toggleTheme} title={t(language, "切換主題風格", "Toggle theme")}>
          {theme === "dark" ? t(language, "🌙 深色", "🌙 Dark") : theme === "light" ? t(language, "☀️ 淺色", "☀️ Light") : t(language, "🌗 自動", "🌗 Auto")}
        </button>
        <div className="language-switch" aria-label="Language">
          <button className={language === "zh-TW" ? "active" : ""} onClick={() => changeLanguage("zh-TW")}>繁中</button>
          <button className={language === "en" ? "active" : ""} onClick={() => changeLanguage("en")}>EN</button>
        </div>
      </nav>

      {/* 手機端極簡控制項：只有升級按鈕與折疊選單 */}
      <div className="mobile-top-actions">

        <button
          className={`mobile-menu-trigger ${mobileMenuOpen ? "active" : ""}`}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={t(language, "開關選單", "Toggle menu")}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>
      </div>
    </header>

    {/* 手機端 Apple 原生毛玻璃折疊抽屜 */}
    {mobileMenuOpen && (
      <div className="mobile-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
        <div className="mobile-drawer-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="mobile-drawer-header">
            <span>{t(language, "系統選單與設定", "Menu & Settings")}</span>
            <button onClick={() => setMobileMenuOpen(false)} aria-label={t(language, "關閉選單", "Close menu")}>✕</button>
          </div>

          <div className="mobile-drawer-section">
            <button
              className="drawer-action-row"
              onClick={() => { setMobileMenuOpen(false); setGuideOpen(true); }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span className="drawer-icon">📖</span>
                <div style={{ textAlign: "left" }}>
                  <strong>{t(language, "30 秒快速上手指南", "Quick Start Guide")}</strong>
                  <small style={{ display: "block", color: "var(--muted)", fontSize: "11px" }}>{t(language, "各項社群文字工具使用技巧", "Tips and tutorials")}</small>
                </div>
              </div>
              <span style={{ color: "var(--subtle)" }}>➔</span>
            </button>
          </div>

          <div className="mobile-drawer-section">
            <div className="drawer-control-label">{t(language, "主題外觀", "Appearance")}</div>
            <div className="segmented-control">
              <button className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}>{t(language, "☀️ 淺色", "☀️ Light")}</button>
              <button className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}>{t(language, "🌙 深色", "🌙 Dark")}</button>
              <button className={theme === "system" ? "active" : ""} onClick={() => setTheme("system")}>{t(language, "🌗 自動", "🌗 Auto")}</button>
            </div>
          </div>

          <div className="mobile-drawer-section">
            <div className="drawer-control-label">{t(language, "顯示語言", "Language")}</div>
            <div className="segmented-control">
              <button className={language === "zh-TW" ? "active" : ""} onClick={() => changeLanguage("zh-TW")}>繁體中文</button>
              <button className={language === "en" ? "active" : ""} onClick={() => changeLanguage("en")}>English</button>
            </div>
          </div>
        </div>
      </div>
    )}
    <div className="layout">
      <aside className="sidebar">
        <p className="sidebar-label" style={{ marginBottom: "10px" }}>{t(language, "文字工具箱", "TEXT LAB TOOLS")}</p>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {[
            {
              title: "熱門工具",
              titleEn: "POPULAR TOOLS",
              ids: ["food", "blank", "kaomoji", "blank-id", "nickname", "deai"] as ToolId[]
            }
          ].map((sec) => (
            <div key={sec.title}>
              <div className="sidebar-section-title">{t(language, sec.title, sec.titleEn)}</div>
              <div className="tool-nav">
                {tools.filter((tItem) => sec.ids.includes(tItem.id)).map((tool) => (
                  <button key={tool.id} className={active === tool.id ? "active" : ""} onClick={() => selectTool(tool.id)}>
                    <span className="tool-icon">{tool.icon}</span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <strong>{t(language, tool.name, tool.nameEn)}</strong>
                      </span>
                      <small>{t(language, tool.short, tool.shortEn)}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="sidebar-note" style={{ marginTop: "16px" }}>
          <span>✦</span>
          <p>
            <strong>{t(language, "你的文字，只留在這裡", "Your text stays here")}</strong>
            <br />
            {t(language, "所有轉換都在瀏覽器完成，我們不會儲存內容。", "Everything runs in your browser. We never store your content.")}
          </p>
        </div>
      </aside>
      <main className="workspace">
        <div className="mobile-tool-picker">
          <span>{t(language, "目前工具", "CURRENT TOOL")}</span>
          <select value={active} onChange={(e) => selectTool(e.target.value as ToolId)}>
            {tools.map((tool) => (
              <option value={tool.id} key={tool.id}>
                {t(language, tool.name, tool.nameEn)}｜{t(language, tool.short, tool.shortEn)}
              </option>
            ))}
          </select>
        </div>
        <div className="tool-surface">
          {active === "food" && <FoodDetective copied={copied} setCopied={setCopied} />}
          {active === "kaomoji" && <KaomojiTool {...toolProps} />}
          {active === "blank" && <BlankTool {...toolProps} />}
          {active === "blank-id" && <BlankIdTool {...toolProps} />}
          {active === "nickname" && <NicknameTool {...toolProps} />}
          {active === "deai" && <DeaiTool {...toolProps} />}
          <RelatedTools toolId={active} language={language} onSelect={selectTool} />
        </div>
        <footer>
          <span>{`${t(language, "字研所", "TEXTLAB")} TEXT LAB`}</span>
          <p>{t(language, "讓每一段文字，都剛剛好。", "Make every word feel just right.")}</p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", alignItems: "center", marginTop: "6px" }}>
            <small>© 2026 · Made for everyday expression</small>
          </div>
        </footer>
      </main>
    </div>

    {guideOpen && <GuideModal language={language} onClose={() => setGuideOpen(false)} onSelectTool={(id) => { selectTool(id); setGuideOpen(false); }} />}
    {historyOpen && (
      <div className="history-overlay" onClick={() => setHistoryOpen(false)}>
        <aside className="history-drawer" onClick={(e) => e.stopPropagation()}>
          <div className="history-header">
            <strong>🕘 {t(language, "最近複製", "Copy history")}</strong>
            <div>
              <button className="text-button" onClick={() => { setCopyHistory([]); safeRemove("textlab.copyHistory"); }}>{t(language, "清除", "Clear")}</button>
              <button className="guide-close" onClick={() => setHistoryOpen(false)} aria-label={t(language, "關閉", "Close")}>×</button>
            </div>
          </div>
          {!copyHistory.length ? (
            <p className="history-empty">{t(language, "還沒有複製紀錄，在任何工具點複製就會出現在這裡。", "No history yet. Anything you copy will appear here.")}</p>
          ) : (
            <div className="history-list">
              {copyHistory.map((item, i) => (
                <button key={`${i}-${item.slice(0, 10)}`} className="history-item" onClick={() => copyText(item, handleCopied)}>
                  <span className="history-text">{item.length > 60 ? item.slice(0, 60) + "…" : item}</span>
                  <span className="history-copy">{t(language, "再複製", "Copy")}</span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    )}
    {!!copied && <div className="toast"  role="status"><span>✓</span> {t(language, "已複製到剪貼簿", "Copied to clipboard")}</div>}
  </div>;
}