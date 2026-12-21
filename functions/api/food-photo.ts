// 食光偵探拍照辨識：Workers AI 免費額度 + KV 硬封頂（每 IP 每日 3 次、全站每日 300 次）
interface Env {
  AI: { run: (model: string, input: unknown) => Promise<{ response?: string }> };
  AI_RATE_LIMITS: { get: (k: string) => Promise<string | null>; put: (k: string, v: string, o?: { expirationTtl?: number }) => Promise<void> };
}

const PROMPT = `分析這張食物照片，只回傳 JSON（繁體中文），不要其他文字：
{"dishName":"菜名","healthScore":0到100的數字,"items":[{"name":"食材","cooking":"烹飪法","calories":數字}],"nutrition":{"kcal":數字,"p":數字,"c":數字,"f":數字},"comment_roast":"毒舌版短評80字內，台灣網路酸民口吻","comment_pro":"營養師版短評80字內"}`;

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  try {
    const today = new Date().toISOString().slice(0, 10);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const ipKey = `food-photo:ip:${today}:${ip}`;
    const allKey = `food-photo:all:${today}`;
    const [ipCount, allCount] = await Promise.all([
      env.AI_RATE_LIMITS.get(ipKey).then((v) => Number(v || 0)),
      env.AI_RATE_LIMITS.get(allKey).then((v) => Number(v || 0)),
    ]);
    if (ipCount >= 3) return json({ error: "今天的拍照額度用完了，明天再來。組便當和掃條碼不限次數。" }, 429);
    if (allCount >= 300) return json({ error: "今天全站拍照額度已滿，明天再來。組便當和掃條碼不限次數。" }, 429);

    const { image } = (await request.json()) as { image?: string };
    if (!image || image.length > 2_000_000) return json({ error: "照片太大或讀不到，換一張試試。" }, 400);
    const bytes = Uint8Array.from(atob(image), (ch) => ch.charCodeAt(0));

    const result = await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", {
      prompt: PROMPT,
      image: [...bytes],
      max_tokens: 700,
    });
    const text = (result.response || "").replace(/```json|```/g, "").trim();
    const start = text.indexOf("{"); const end = text.lastIndexOf("}");
    if (start < 0 || end < 0) return json({ error: "偵探看不懂這張照片，換個角度拍清楚一點。" }, 422);
    const parsed = JSON.parse(text.slice(start, end + 1));

    await Promise.all([
      env.AI_RATE_LIMITS.put(ipKey, String(ipCount + 1), { expirationTtl: 90000 }),
      env.AI_RATE_LIMITS.put(allKey, String(allCount + 1), { expirationTtl: 90000 }),
    ]);
    return json(parsed);
  } catch (e) {
    return json({ error: "分析失敗，稍後再試。", detail: String(e).slice(0, 200) }, 500);
  }
};
