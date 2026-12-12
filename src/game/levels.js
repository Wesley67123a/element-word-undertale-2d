/**
 * UNDERTALE 2D 版三大主題關卡（Ruins 遺跡 / Snowdin 雪鎮 / Waterfall 星塵洞窟）
 * 每關 16 張化學元素卡散落於 2D 像素地圖開闊處，自由拼出任一有效英文單字（>= 2 張元素）並提交即可開門！
 */
export const LEVELS = [
  {
    id: 1,
    title: 'RUINS 遺跡大門',
    theme: 'ruins',
    npc: 'toriel',
    bgm: 'ruins',
    riddle: '在遺跡草地上收集至少 2 張元素卡，拼出任意英文單字並按提交！',
    elements: ['Ba', 'Na', 'Na', 'C', 'At', 'B', 'N', 'O', 'K', 'H', 'He', 'Li', 'Fe', 'In', 'S', 'P'],
    spawnSlots: [
      { x: 220, y: 310 },
      { x: 980, y: 310 },
      { x: 180, y: 470 },
      { x: 1020, y: 470 },
      { x: 240, y: 640 },
      { x: 960, y: 640 },
      { x: 400, y: 380 },
      { x: 800, y: 380 },
      { x: 380, y: 580 },
      { x: 820, y: 580 },
      { x: 160, y: 780 },
      { x: 1040, y: 780 },
      { x: 370, y: 790 },
      { x: 830, y: 790 },
      { x: 470, y: 270 },
      { x: 730, y: 270 },
    ],
  },
  {
    id: 2,
    title: 'SNOWDIN 雪鎮大門',
    theme: 'snowdin',
    npc: 'papyrus',
    bgm: 'snowy',
    riddle: 'NYEH HEH HEH！收集至少 2 張元素卡拼出英文單字，挑戰我的密碼門！',
    elements: ['Ba', 'Co', 'N', 'C', 'H', 'O', 'Au', 'Fe', 'S', 'I', 'Ca', 'Al', 'Mg', 'Ar', 'Cu', 'Cl'],
    spawnSlots: [
      { x: 210, y: 310 },
      { x: 990, y: 310 },
      { x: 180, y: 480 },
      { x: 1020, y: 480 },
      { x: 240, y: 650 },
      { x: 960, y: 650 },
      { x: 400, y: 390 },
      { x: 800, y: 390 },
      { x: 380, y: 590 },
      { x: 820, y: 590 },
      { x: 170, y: 780 },
      { x: 1030, y: 780 },
      { x: 370, y: 790 },
      { x: 830, y: 790 },
      { x: 470, y: 270 },
      { x: 730, y: 270 },
    ],
  },
  {
    id: 3,
    title: 'WATERFALL 星塵聖殿',
    theme: 'waterfall',
    npc: 'sans',
    bgm: 'sans',
    riddle: 'heya，隨便拼一個你喜歡的英文單字，拿走最後一把鑰匙吧。',
    elements: ['Li', 'Fe', 'Ne', 'O', 'Na', 'P', 'Si', 'N', 'C', 'At', 'In', 'B', 'K', 'He', 'F', 'Ti'],
    spawnSlots: [
      { x: 220, y: 310 },
      { x: 980, y: 310 },
      { x: 180, y: 470 },
      { x: 1020, y: 470 },
      { x: 240, y: 640 },
      { x: 960, y: 640 },
      { x: 400, y: 380 },
      { x: 800, y: 380 },
      { x: 380, y: 580 },
      { x: 820, y: 580 },
      { x: 160, y: 780 },
      { x: 1040, y: 780 },
      { x: 370, y: 790 },
      { x: 830, y: 790 },
      { x: 470, y: 270 },
      { x: 730, y: 270 },
    ],
  },
];

export function buildLevelCardList(level, rng = Math.random) {
  const symbols = [...level.elements];
  const slots = [...level.spawnSlots];

  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  return symbols.map((symbol, index) => ({
    uid: `L${level.id}_C${index}_${symbol}`,
    symbol,
    x: slots[index % slots.length].x,
    y: slots[index % slots.length].y,
    collected: false,
  }));
}
