import { useMemo, useRef, useState} from "react";
import { FOODS, CAT_LABEL, analyzeMeal, type Food, type FoodCat} from "../data/foods";

type Tab = "bento" | "barcode" | "photo";

interface PhotoResult {
dishName: string; healthScore: number;
items: { name: string; cooking: string; calories: number}[];
nutrition: { kcal: number; p: number; c: number; f: number};
comment_roast: string; comment_pro: string;
}

export default function FoodDetective({ copied, setCopied}: { copied: string; setCopied: (v: string) => void}) {
const [tab, setTab] = useState<Tab>("bento");
const [selected, setSelected] = useState<string[]>(["chicken-leg", "cabbage", "egg", "rice-full"]);
const [barcode, setBarcode] = useState("");
const [barcodeMsg, setBarcodeMsg] = useState("");
const [photo, setPhoto] = useState<PhotoResult | null>(null);
const [photoMsg, setPhotoMsg] = useState("");
const [busy, setBusy] = useState(false);
const fileRef = useRef<HTMLInputElement>(null);

const items = useMemo(() => FOODS.filter((f) => selected.includes(f.id)), [selected]);
const result = useMemo(() => analyzeMeal(items), [items]);

const toggle = (food: Food) => {
setSelected((prev) => {
if (prev.includes(food.id)) return prev.filter((id) => id!== food.id);
// 主食與主菜單選，配菜飲料多選
if (food.cat === "main" || food.cat === "staple") {
const others = prev.filter((id) => FOODS.find((f) => f.id === id)?.cat!== food.cat);
return [...others, food.id];
}
return [...prev, food.id];
});
};

const shareText = `這一餐 ${result.kcal} 大卡・健康分數 ${result.score}・${result.verdict}\n毒舌版：${result.roast}\ncooklabai.com`;

const copyShare = async () => {
try { await navigator.clipboard.writeText(shareText); setCopied("food-share");} catch { /* ignore */}
};

const lookupBarcode = async (code: string) => {
const clean = code.replace(/\D/g, "");
if (clean.length < 8) { setBarcodeMsg("條碼至少 8 碼，檢查一下再查。"); return;}
setBusy(true); setBarcodeMsg("查詢中…");
try {
const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,product_name_zh,nutriments,brands`);
const data = await res.json();
if (data.status!== 1 ||!data.product) { setBarcodeMsg("資料庫裡查不到這個條碼，台灣在地商品收錄較少，改用組便當估算吧。"); return;}
const n = data.product.nutriments || {};
const name = data.product.product_name_zh || data.product.product_name || "未命名商品";
const kcal = Math.round(n["energy-kcal_100g"] || 0);
setBarcodeMsg(`${name}${data.product.brands? `（${data.product.brands}）`: ""}：每 100 克 ${kcal} 大卡，蛋白質 ${n.proteins_100g?? "-"}g、碳水 ${n.carbohydrates_100g?? "-"}g、脂肪 ${n.fat_100g?? "-"}g。`);
} catch { setBarcodeMsg("查詢失敗，網路不穩，稍後再試。");}
finally { setBusy(false);}
};

const scanBarcode = async () => {
const Detector = (window as unknown as { BarcodeDetector?: new (o: object) => { detect: (s: ImageBitmapSource) => Promise<{ rawValue: string}[]>}}).BarcodeDetector;
if (!Detector) { setBarcodeMsg("這台裝置的瀏覽器不支援即時掃碼，手動輸入條碼數字一樣能查。"); return;}
try {
const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment"}});
const video = document.createElement("video");
video.srcObject = stream; await video.play();
const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"]});
setBarcodeMsg("相機已開啟，對準條碼…");
const deadline = Date.now() + 20000;
const tick = async () => {
const codes = await detector.detect(video).catch(() => []);
if (codes.length) {
stream.getTracks().forEach((t) => t.stop());
setBarcode(codes[0].rawValue);
lookupBarcode(codes[0].rawValue);
} else if (Date.now() < deadline) requestAnimationFrame(tick);
else { stream.getTracks().forEach((t) => t.stop()); setBarcodeMsg("掃不到，改手動輸入吧。");}
};
tick();
} catch { setBarcodeMsg("相機打不開，改手動輸入條碼數字。");}
};

const analyzePhoto = async (file: File) => {
setBusy(true); setPhotoMsg("偵探看照片中…"); setPhoto(null);
try {
const bitmap = await createImageBitmap(file);
const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
const canvas = document.createElement("canvas");
canvas.width = Math.round(bitmap.width * scale);
canvas.height = Math.round(bitmap.height * scale);
canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
const base64 = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
const res = await fetch("/api/food-photo", {
method: "POST", headers: { "Content-Type": "application/json"},
body: JSON.stringify({ image: base64}),
});
const data = await res.json();
if (!res.ok) { setPhotoMsg(data.error || "分析失敗，稍後再試。"); return;}
setPhoto(data as PhotoResult); setPhotoMsg("");
} catch { setPhotoMsg("照片讀取失敗，換一張試試。");}
finally { setBusy(false);}
};

const macroTotal = Math.max(1, result.p * 4 + result.c * 4 + result.f * 9);

return (
<div className="food-lab">
<header className="food-hero">
<p className="food-kicker">CookLab 廚房實驗室</p>
<h1>食光偵探</h1>
<p className="food-sub">這一餐到底多少熱量？組便當、掃條碼、拍照片，三種方法立刻算給你，還附毒舌評論。</p>
<div className="food-tabs" role="tablist">
{([["bento", "組便當"], ["barcode", "掃條碼"], ["photo", "拍照片"]] as [Tab, string][]).map(([id, label]) => (
<button key={id} role="tab" aria-selected={tab === id} className={tab === id? "active": ""} onClick={() => setTab(id)}>{label}</button>
))}
</div>
</header>

{tab === "bento" && (
<div className="food-grid">
<div className="food-picker">
{(Object.keys(CAT_LABEL) as FoodCat[]).map((cat) => (
<section key={cat} className="food-cat">
<h2>{CAT_LABEL[cat]}{cat === "main" || cat === "staple"? <span>單選</span>: <span>可多選</span>}</h2>
<div className="food-chips">
{FOODS.filter((f) => f.cat === cat).map((food) => (
<button key={food.id} className={`food-chip${selected.includes(food.id)? " on": ""}`} onClick={() => toggle(food)} aria-pressed={selected.includes(food.id)}>
<strong>{food.name}</strong><small>{food.kcal} 大卡</small>
</button>
))}
</div>
</section>
))}
</div>

<aside className="food-result" aria-live="polite">
<p className="food-verdict">{result.verdict}</p>
<p className="food-kcal">{result.kcal}<small>大卡</small></p>
<div className="food-score">
<span>健康分數</span>
<div className="food-scorebar"><i style={{ width: `${result.score}%`}} /></div>
<strong>{result.score}</strong>
</div>
<div className="food-macros">
{([["蛋白質", result.p, result.p * 4], ["碳水", result.c, result.c * 4], ["脂肪", result.f, result.f * 9]] as [string, number, number][]).map(([label, gram, kcalPart]) => (
<div key={label} className="food-macro">
<span>{label} {gram}g</span>
<div className="food-macrobar"><i style={{ width: `${Math.round((kcalPart / macroTotal) * 100)}%`}} /></div>
<small>{Math.round((kcalPart / macroTotal) * 100)}%</small>
</div>
))}
</div>
<blockquote className="food-roast"><span>毒舌版</span>{result.roast}</blockquote>
<blockquote className="food-pro"><span>營養師版</span>{result.pro}</blockquote>
<button className="food-share" onClick={copyShare}>{copied === "food-share"? "已複製，貼去分享吧": "複製結果分享"}</button>
<p className="food-note">熱量為常見份量估算值，實際依店家份量與烹調方式不同。</p>
</aside>
</div>
)}

{tab === "barcode" && (
<div className="food-panel">
<h2>超商食品掃條碼查熱量</h2>
<p>包裝食品掃條碼，查國際食品資料庫的每 100 克營養。台灣在地商品收錄較少，查不到就用組便當估算。</p>
<div className="food-barcode-row">
<input inputMode="numeric" placeholder="輸入條碼數字，例如 4710088001234" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
<button onClick={() => lookupBarcode(barcode)} disabled={busy}>查詢</button>
<button onClick={scanBarcode} disabled={busy}>開相機掃碼</button>
</div>
{barcodeMsg && <p className="food-msg">{barcodeMsg}</p>}
</div>
)}

{tab === "photo" && (
<div className="food-panel">
<h2>拍一餐，偵探幫你算</h2>
<p>上傳食物照片，AI 辨識菜色與熱量，附毒舌與營養師雙評論。免費額度有限，每人每天 3 次，用完明天再來。</p>
<input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
onChange={(e) => { const f = e.target.files?.[0]; if (f) analyzePhoto(f);}} />
<button className="food-share" onClick={() => fileRef.current?.click()} disabled={busy}>{busy? "分析中…": "拍照或選照片"}</button>
{photoMsg && <p className="food-msg">{photoMsg}</p>}
{photo && (
<div className="food-photo-result">
<p className="food-verdict">{photo.dishName}</p>
<p className="food-kcal">{photo.nutrition.kcal}<small>大卡・健康分數 {photo.healthScore}</small></p>
<ul>{photo.items.map((i) => <li key={i.name}>{i.name}（{i.cooking}）約 {i.calories} 大卡</li>)}</ul>
<blockquote className="food-roast"><span>毒舌版</span>{photo.comment_roast}</blockquote>
<blockquote className="food-pro"><span>營養師版</span>{photo.comment_pro}</blockquote>
</div>
)}
</div>
)}
</div>
);
}
