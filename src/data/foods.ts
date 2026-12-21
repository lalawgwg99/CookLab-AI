// 台灣常見便當菜色營養估算（每份約值，參考衛福部食品營養成分資料庫與市售便當常見份量）
// kcal 大卡 / p 蛋白質 g / c 碳水 g / f 脂肪 g
export type FoodCat = "main" | "side" | "staple" | "drink";
export interface Food {
  id: string;
  name: string;
  cat: FoodCat;
  kcal: number;
  p: number;
  c: number;
  f: number;
  tags: string[]; // fried 炸 / oily 油 / veg 蔬菜 / protein 高蛋白 / sweet 甜 / soup 湯
}

export const FOODS: Food[] = [
  // 主菜
  { id: "chicken-leg", name: "滷雞腿", cat: "main", kcal: 320, p: 28, c: 6, f: 20, tags: ["protein", "oily"] },
  { id: "fried-chicken-leg", name: "炸雞腿", cat: "main", kcal: 420, p: 26, c: 14, f: 29, tags: ["fried", "oily"] },
  { id: "pork-chop", name: "炸排骨", cat: "main", kcal: 450, p: 24, c: 18, f: 31, tags: ["fried", "oily"] },
  { id: "braised-pork", name: "控肉", cat: "main", kcal: 480, p: 18, c: 8, f: 41, tags: ["oily"] },
  { id: "minced-pork", name: "肉燥", cat: "main", kcal: 280, p: 14, c: 7, f: 21, tags: ["oily"] },
  { id: "fish-fillet", name: "煎魚排", cat: "main", kcal: 240, p: 26, c: 4, f: 13, tags: ["protein"] },
  { id: "saba", name: "烤鯖魚", cat: "main", kcal: 300, p: 24, c: 2, f: 22, tags: ["protein"] },
  { id: "tofu-steak", name: "煎豆腐排", cat: "main", kcal: 180, p: 14, c: 8, f: 10, tags: ["protein"] },
  { id: "three-cup-chicken", name: "三杯雞", cat: "main", kcal: 380, p: 27, c: 12, f: 25, tags: ["oily", "protein"] },
  { id: "kungpao", name: "宮保雞丁", cat: "main", kcal: 340, p: 25, c: 15, f: 20, tags: ["protein"] },
  { id: "beef", name: "滷牛腱", cat: "main", kcal: 260, p: 30, c: 5, f: 13, tags: ["protein"] },
  { id: "sausage", name: "香腸", cat: "main", kcal: 290, p: 12, c: 10, f: 22, tags: ["oily", "sweet"] },
  // 配菜
  { id: "cabbage", name: "炒高麗菜", cat: "side", kcal: 70, p: 2, c: 8, f: 3, tags: ["veg"] },
  { id: "greens", name: "燙青菜", cat: "side", kcal: 45, p: 3, c: 5, f: 1, tags: ["veg"] },
  { id: "broccoli", name: "花椰菜", cat: "side", kcal: 55, p: 4, c: 7, f: 1, tags: ["veg"] },
  { id: "egg", name: "滷蛋", cat: "side", kcal: 85, p: 7, c: 1, f: 6, tags: ["protein"] },
  { id: "steamed-egg", name: "蒸蛋", cat: "side", kcal: 95, p: 8, c: 2, f: 6, tags: ["protein"] },
  { id: "tomato-egg", name: "番茄炒蛋", cat: "side", kcal: 130, p: 7, c: 8, f: 8, tags: ["veg"] },
  { id: "mapo-tofu", name: "麻婆豆腐", cat: "side", kcal: 160, p: 9, c: 7, f: 11, tags: ["oily"] },
  { id: "bean-curd", name: "豆干", cat: "side", kcal: 110, p: 9, c: 6, f: 6, tags: ["protein"] },
  { id: "corn", name: "玉米粒", cat: "side", kcal: 90, p: 3, c: 18, f: 1, tags: ["veg", "sweet"] },
  { id: "pumpkin", name: "南瓜", cat: "side", kcal: 75, p: 2, c: 16, f: 1, tags: ["veg"] },
  { id: "seaweed", name: "海帶絲", cat: "side", kcal: 35, p: 2, c: 5, f: 1, tags: ["veg"] },
  { id: "pickles", name: "酸菜", cat: "side", kcal: 30, p: 1, c: 5, f: 1, tags: ["veg"] },
  { id: "fries", name: "薯條", cat: "side", kcal: 320, p: 4, c: 40, f: 16, tags: ["fried", "oily"] },
  { id: "fried-wonton", name: "炸餛飩", cat: "side", kcal: 210, p: 7, c: 18, f: 13, tags: ["fried"] },
  // 主食
  { id: "rice-full", name: "白飯一碗", cat: "staple", kcal: 280, p: 5, c: 62, f: 1, tags: [] },
  { id: "rice-half", name: "白飯半碗", cat: "staple", kcal: 140, p: 3, c: 31, f: 0, tags: [] },
  { id: "brown-rice", name: "糙米飯一碗", cat: "staple", kcal: 260, p: 6, c: 55, f: 2, tags: ["veg"] },
  { id: "noodles", name: "乾麵", cat: "staple", kcal: 420, p: 12, c: 68, f: 10, tags: ["oily"] },
  { id: "fried-rice", name: "炒飯", cat: "staple", kcal: 550, p: 12, c: 72, f: 22, tags: ["oily"] },
  { id: "sweet-potato", name: "地瓜一條", cat: "staple", kcal: 180, p: 2, c: 42, f: 0, tags: ["veg"] },
  // 飲料與湯
  { id: "wintermelon-tea", name: "冬瓜茶", cat: "drink", kcal: 110, p: 0, c: 28, f: 0, tags: ["sweet"] },
  { id: "black-tea-sweet", name: "全糖紅茶", cat: "drink", kcal: 140, p: 0, c: 35, f: 0, tags: ["sweet"] },
  { id: "bubble-tea", name: "珍珠奶茶", cat: "drink", kcal: 450, p: 5, c: 75, f: 13, tags: ["sweet"] },
  { id: "unsweet-tea", name: "無糖茶", cat: "drink", kcal: 0, p: 0, c: 0, f: 0, tags: [] },
  { id: "miso-soup", name: "味噌湯", cat: "drink", kcal: 60, p: 4, c: 6, f: 2, tags: ["soup"] },
  { id: "corn-soup", name: "玉米濃湯", cat: "drink", kcal: 150, p: 4, c: 18, f: 7, tags: ["soup"] },
];

export const CAT_LABEL: Record<FoodCat, string> = {
  main: "主菜",
  side: "配菜",
  staple: "主食",
  drink: "飲料與湯",
};

export interface MealResult {
  kcal: number; p: number; c: number; f: number;
  score: number; roast: string; pro: string; verdict: string;
}

export function analyzeMeal(items: Food[]): MealResult {
  const kcal = items.reduce((s, i) => s + i.kcal, 0);
  const p = items.reduce((s, i) => s + i.p, 0);
  const c = items.reduce((s, i) => s + i.c, 0);
  const f = items.reduce((s, i) => s + i.f, 0);
  const fried = items.filter((i) => i.tags.includes("fried")).length;
  const veg = items.filter((i) => i.tags.includes("veg")).length;
  const sweet = items.filter((i) => i.tags.includes("sweet")).length;

  let score = 100;
  if (kcal > 900) score -= 30; else if (kcal > 750) score -= 18; else if (kcal > 650) score -= 8;
  if (kcal > 0 && kcal < 400) score -= 10;
  score -= fried * 12;
  score -= sweet * 8;
  if (veg === 0) score -= 15; else if (veg >= 2) score += 5;
  if (p >= 30) score += 5; else if (p < 15) score -= 10;
  if (f > 35) score -= 12;
  score = Math.max(5, Math.min(98, score));

  const verdict = score >= 85 ? "模範便當" : score >= 70 ? "還算均衡" : score >= 55 ? "熱量超標" : score >= 40 ? "油膩警告" : "熱量炸彈";

  const roast =
    kcal >= 1100 ? `這一餐 ${kcal} 大卡，你不是在吃便當，你是在幫自己儲備冬眠糧食。` :
    fried >= 2 ? "炸的配炸的，油鍋是你家親戚是不是？血管在抗議了。" :
    sweet >= 1 && kcal > 800 ? "便當配全糖飲料，血糖坐雲霄飛車，下午直接斷電給你看。" :
    veg === 0 ? "整盒沒有一片綠色，腸胃表示：我也要放假。" :
    kcal < 400 && kcal > 0 ? "吃這麼少是想修仙？下午餓到啃桌角不要怪我沒提醒。" :
    score >= 85 ? "難得，居然是均衡的一餐。說吧，是不是營養師在旁邊盯著你。" :
    "普普通通的一餐，不功不過，跟你的人生一樣平穩。";

  const pro =
    veg === 0 ? "建議至少加一份深綠色蔬菜，纖維和鉀都補得上。" :
    fried >= 1 ? "炸物換成滷或烤，同樣蛋白質少約 100 大卡和一半油脂。" :
    sweet >= 1 ? "飲料改無糖茶，一天直接少 100 大卡以上，不用少吃正餐。" :
    p < 20 ? "蛋白質偏低，加一顆滷蛋或豆干，飽足感會好很多。" :
    kcal > 850 ? "總量偏高，主食減半碗就能回到合理區間。" :
    "蛋白質、蔬菜、主食比例不錯，維持這個組合就好。";

  return { kcal, p, c, f, score, roast, pro, verdict };
}
