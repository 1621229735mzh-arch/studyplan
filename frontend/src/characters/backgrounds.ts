import defaultCanvasUrl from '@/assets/theme/stage-backdrop.webp'
import academyCorridorUrl from '@/assets/theme/portrait-scenes/academy-corridor.webp'
import arcaneObservatoryUrl from '@/assets/theme/portrait-scenes/arcane-observatory.webp'
import battlefieldForgeUrl from '@/assets/theme/portrait-scenes/battlefield-forge.webp'
import desertCitadelUrl from '@/assets/theme/portrait-scenes/desert-citadel.webp'
import enchantedForestUrl from '@/assets/theme/portrait-scenes/enchanted-forest.webp'
import gothicCathedralUrl from '@/assets/theme/portrait-scenes/gothic-cathedral.webp'
import modernNoirUrl from '@/assets/theme/portrait-scenes/modern-noir.webp'
import orientalShrineUrl from '@/assets/theme/portrait-scenes/oriental-shrine.webp'
import royalSanctuaryUrl from '@/assets/theme/portrait-scenes/royal-sanctuary.webp'
import seasideSunsetUrl from '@/assets/theme/portrait-scenes/seaside-sunset.webp'
import stageConcertUrl from '@/assets/theme/portrait-scenes/stage-concert.webp'
import velvetSalonUrl from '@/assets/theme/portrait-scenes/velvet-salon.webp'
import winterPalaceUrl from '@/assets/theme/portrait-scenes/winter-palace.webp'
import type { Portrait } from './catalog'

export type PortraitSceneId =
  | 'gothic-cathedral'
  | 'seaside-sunset'
  | 'velvet-salon'
  | 'stage-concert'
  | 'academy-corridor'
  | 'modern-noir'
  | 'oriental-shrine'
  | 'royal-sanctuary'
  | 'arcane-observatory'
  | 'enchanted-forest'
  | 'winter-palace'
  | 'desert-citadel'
  | 'battlefield-forge'

export interface PortraitBackdrop {
  id: PortraitSceneId | 'classic-canvas'
  url: string
  fallbackUrl: string
}

export const PORTRAIT_SCENE_URLS: Readonly<Record<PortraitSceneId, string>> = {
  'gothic-cathedral': gothicCathedralUrl,
  'seaside-sunset': seasideSunsetUrl,
  'velvet-salon': velvetSalonUrl,
  'stage-concert': stageConcertUrl,
  'academy-corridor': academyCorridorUrl,
  'modern-noir': modernNoirUrl,
  'oriental-shrine': orientalShrineUrl,
  'royal-sanctuary': royalSanctuaryUrl,
  'arcane-observatory': arcaneObservatoryUrl,
  'enchanted-forest': enchantedForestUrl,
  'winter-palace': winterPalaceUrl,
  'desert-citadel': desertCitadelUrl,
  'battlefield-forge': battlefieldForgeUrl
}

export const PORTRAIT_SCENE_IDS: readonly PortraitSceneId[] = Object.keys(
  PORTRAIT_SCENE_URLS
) as PortraitSceneId[]

/**
 * 独立背景层映射（背景图与 Spine 人物完全分离，背景在底层，人物在上层）：
 * 1. 先按具体立绘 id 精确命中 1 对 1 专属背景（可随时替换成单角色定制画作）；
 * 2. 再按服装与角色主题顺序匹配 13 套古典油画场景，覆盖当前全部 208 套立绘；
 * 3. 无立绘或加载失败时兜底回退到经典暗胡桃古典油画布（classic-canvas）。
 */
const PORTRAIT_BACKDROP_OVERRIDES: Readonly<Record<string, PortraitSceneId>> = {
  // 样例指定：悠丝缇亚 · 血之贪食者
  e0c23ea74844db57eba8: 'gothic-cathedral',
  // 复合/特殊命名精确归位，避免被通用词误命中
  '9650afaab8bb2af797bf': 'arcane-observatory', // 山城恋 · 无限宇宙之全一 (版本 1)
  '5031ad452893f2f0f253': 'arcane-observatory', // 山城恋 · 无限宇宙之全一 (版本 2)
  '04d9ae7a445d770ec75c': 'seaside-sunset', // 露比雅 · 女仆比基尼
  dbfc6c557503de663a55: 'seaside-sunset', // 席比雅 · 比基尼特工
  d8195ccca087f4e16cc9: 'seaside-sunset', // 威廉明娜 · 水上乐园女王
  '745b7055712aa7217ee6': 'winter-palace', // 威廉明娜 · 银雪凝光女王
  '33ca8c0bb91b6865d695': 'velvet-salon', // 伊柯利普斯 · 恶梦兔女郎
  d9979c4659056cc449cf: 'velvet-salon', // 莉亚特里斯 · 女仆代号R (版本 1)
  '0dc8576fc0571ff858d5': 'velvet-salon', // 莉亚特里斯 · 女仆代号R (版本 2)
  '4f4e549a06f338ba5b2f': 'velvet-salon', // 露比雅 · 女仆代号C
  b8c1510f78e4e089c60f: 'gothic-cathedral', // 黎维塔 · 暗黑圣女
  '6a40e26770457e19e754': 'arcane-observatory', // 伊柯利普斯 · 空间魔女
  '3e25b93bd59ed3125916': 'arcane-observatory', // 莎赫拉查德 · 苍蓝魔女
  efd5ca61278da36170df: 'arcane-observatory', // 西利亚 · 大魔女后裔
  bce998a904ae821cb2ee: 'academy-corridor', // 莎赫拉查德 · 魔法学校教授
  '437011c55b2ac5a9684d': 'winter-palace', // 班塔纳 · 白雪公主
  '3db0cad8cb2b944d672b': 'velvet-salon', // 克蕾西亚 · 爱丽丝
  '1fce2823eed9606da152': 'royal-sanctuary', // 芮彼泰雅 · 纯白祝福
  '632195ac8768f2556180': 'stage-concert', // 米卡艾拉 · 签名女王
  '062dd68200d47a3a1d6d': 'stage-concert', // 莉亚特里斯 · 罗戴夫之星
  '8841aa9934e63eda72da': 'academy-corridor' // 艾玛 · 校园女王
}

interface SceneRule {
  id: PortraitSceneId
  keywords: readonly string[]
}

const PORTRAIT_SCENE_RULES: readonly SceneRule[] = [
  {
    id: 'seaside-sunset',
    keywords: [
      '泳池派对',
      '海滨',
      '比基尼',
      '水上',
      '海洋',
      '大海女帝',
      '海军队长',
      '救生员',
      '暑假'
    ]
  },
  {
    id: 'winter-palace',
    keywords: ['银雪', '雪泉', '雪花之舞', '寒日温暖', '白雪公主']
  },
  {
    id: 'velvet-salon',
    keywords: [
      '兔女郎',
      '女仆',
      '管家',
      '梦中的新娘',
      '可爱小姐',
      '稚心佳人',
      '机智恋人',
      '只属于你的猫咪',
      '客栈晴晖',
      '奇迹玫瑰',
      '奇迹紫罗兰',
      '爱丽丝'
    ]
  },
  {
    id: 'stage-concert',
    keywords: ['偶像', 'DJ', '风之舞姬', '折桂之姿', '罗戴夫之星', '签名女王']
  },
  {
    id: 'academy-corridor',
    keywords: [
      '田径社',
      '剑道社',
      '游戏社',
      '漫画研究社',
      '保健部',
      '纪律部',
      '魔法学校',
      '校园女王',
      '学生',
      '问题儿童',
      '美少女信奉者'
    ]
  },
  {
    id: 'oriental-shrine',
    keywords: [
      '温泉',
      '天御鸟命',
      '羽前京香',
      '出云天花',
      '斑鸠',
      '日影',
      '夜樱',
      '温和的破坏者',
      '天守传人',
      '道士',
      '净化巫女',
      '明月',
      '白雷'
    ]
  },
  {
    id: 'desert-citadel',
    keywords: ['沙漠', '木乃伊', '部族大战士', '神枪手', '卡迪斯的子弹']
  },
  {
    id: 'modern-noir',
    keywords: [
      '新进员工',
      '代号',
      'B级老板',
      '霓虹',
      '专家',
      '热火涂鸦',
      '反乌托邦',
      '过热',
      '机械人女王',
      '炸弹帽衫',
      '野犬',
      '印鉴掠夺者'
    ]
  },
  {
    id: 'gothic-cathedral',
    keywords: [
      '血之贪食者',
      '血骑士',
      '死神',
      '暗黑',
      '使徒',
      '背叛之夜',
      '猜忌之夜',
      '玄夜',
      '堕落',
      '恶魔',
      '诅咒之星',
      '杀人娃娃',
      '恶作剧幽灵',
      '惊悚之梦',
      '被封印的欲望',
      '诱惑之翼'
    ]
  },
  {
    id: 'arcane-observatory',
    keywords: [
      '无限宇宙',
      '星光守护者',
      '贪婪之星',
      '虚无之星',
      '大魔法师',
      '魔女',
      '魔物学家',
      '未知探究者',
      '魔法匠心',
      '洛琪希',
      '启示之梦',
      '潜藏的梦',
      '霍尔蒙克斯'
    ]
  },
  {
    id: 'royal-sanctuary',
    keywords: [
      '圣女',
      '女神官',
      '神圣',
      '大主教',
      '祭司',
      '神职者',
      '剑后',
      '钢铁君主',
      '葛洛堤的女王',
      '信实之翼',
      '找回的命运',
      '纯白祝福',
      '小公主',
      '深情解放者',
      '恢复师'
    ]
  },
  {
    id: 'enchanted-forest',
    keywords: [
      '草药猎人',
      '罗宾汉',
      '妖精弓手',
      '星风之女',
      '小红帽',
      '白色猫咪',
      '自然之爪',
      '流浪猫',
      '卖南瓜的少女',
      '受祝福的冒险家',
      '卢戈猎人',
      '小猎人',
      '迷雾神射手',
      '穿透魔弓',
      '侠盗少女'
    ]
  },
  {
    id: 'battlefield-forge',
    keywords: [
      '战场猛兽',
      '创造铁砧',
      '破剑士',
      '毁灭之星',
      '毁灭天使',
      '钢铁引擎',
      '先锋大将',
      '佣兵骑士',
      '见习枪兵',
      '卢戈卫队',
      '战地医疗兵',
      '战斗医生',
      '哥布林杀手',
      '炸弹狂',
      '复仇的誓言',
      '孤独生还者',
      '传奇退役',
      '解放掠夺者',
      '迷宫的门卫'
    ]
  }
]

function makeBackdrop(id: PortraitSceneId): PortraitBackdrop {
  return {
    id,
    url: PORTRAIT_SCENE_URLS[id],
    fallbackUrl: defaultCanvasUrl
  }
}

export function resolvePortraitBackdrop(portrait?: Pick<Portrait, 'id' | 'character' | 'costume' | 'variant'>): PortraitBackdrop {
  if (!portrait) {
    return { id: 'classic-canvas', url: defaultCanvasUrl, fallbackUrl: defaultCanvasUrl }
  }
  const exact = PORTRAIT_BACKDROP_OVERRIDES[portrait.id]
  if (exact) {
    return makeBackdrop(exact)
  }
  const text = `${portrait.character} ${portrait.costume} ${portrait.variant}`
  for (const rule of PORTRAIT_SCENE_RULES) {
    if (rule.keywords.some(keyword => text.includes(keyword))) {
      return makeBackdrop(rule.id)
    }
  }
  return { id: 'classic-canvas', url: defaultCanvasUrl, fallbackUrl: defaultCanvasUrl }
}
