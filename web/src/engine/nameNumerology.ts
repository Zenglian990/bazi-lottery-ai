import type { NameGridDetail, NameNumerology } from '../types/domain';

/**
 * 端侧姓名五格数理引擎（与后端 name_numerology.py 及 Android OfflineNameNumerology.kt 完全同源）。
 */
const CJK_CHAR_RE = /[\u4e00-\u9fff]/;

const COMPOUND_SURNAMES = new Set([
  '欧阳', '太史', '端木', '上官', '司马', '东方', '独孤', '南宫', '万俟', '闻人',
  '夏侯', '诸葛', '尉迟', '公羊', '赫连', '澹台', '皇甫', '宗政', '濮阳', '淳于',
  '单于', '太叔', '申屠', '公孙', '仲孙', '轩辕', '令狐', '钟离', '宇文', '长孙',
  '慕容', '鲜于', '闾丘', '司徒', '司空', '亓官', '司寇', '仉督', '子车', '颛孙',
  '巫马', '公西', '漆雕', '乐正', '壤驷', '公良', '拓跋', '夹谷', '宰父', '谷梁',
]);

const STROKE_DICT: Record<string, number> = {
  曾: 12, 练: 8, 张: 7, 王: 4, 李: 7, 赵: 9, 钱: 10, 孙: 6,
  周: 8, 吴: 7, 郑: 8, 冯: 5, 陈: 7, 褚: 13, 卫: 3, 蒋: 12,
  沈: 7, 韩: 12, 杨: 7, 朱: 6, 秦: 10, 尤: 4, 许: 6, 何: 7,
  吕: 6, 施: 9, 孔: 4, 曹: 11, 严: 7, 华: 6, 金: 8, 魏: 17,
  陶: 10, 姜: 9, 戚: 11, 谢: 12, 邹: 7, 喻: 12, 柏: 9, 水: 4,
  窦: 13, 章: 11, 云: 4, 苏: 7, 潘: 15, 葛: 12, 奚: 10, 范: 8,
  彭: 12, 郎: 8, 鲁: 12, 韦: 4, 昌: 8, 马: 3, 苗: 8, 凤: 4,
  花: 7, 方: 4, 俞: 9, 任: 6, 袁: 10, 柳: 9, 鲍: 13, 史: 5,
  唐: 10, 费: 9, 廉: 13, 岑: 7, 薛: 16, 雷: 13, 贺: 9, 倪: 10,
  汤: 6, 滕: 15, 殷: 10, 罗: 8, 毕: 6, 郝: 9, 邬: 7, 安: 6,
  常: 11, 乐: 5, 于: 3, 时: 7, 傅: 12, 皮: 5, 齐: 6, 康: 11,
  伍: 6, 余: 7, 元: 4, 卜: 2, 顾: 10, 孟: 8, 平: 5, 黄: 11,
  和: 8, 穆: 16, 萧: 11, 尹: 4, 姚: 9, 邵: 7, 湛: 12, 汪: 7,
  祁: 6, 毛: 4, 禹: 9, 狄: 7, 米: 6, 贝: 4, 明: 8, 臧: 14,
  计: 4, 伏: 6, 成: 6, 戴: 17, 谈: 10, 宋: 7, 茅: 8, 庞: 8,
  熊: 14, 纪: 6, 舒: 12, 屈: 8, 项: 9, 祝: 9, 董: 12, 梁: 11,
  杜: 7, 阮: 7, 蓝: 13, 闵: 7, 席: 10, 季: 8, 麻: 11, 强: 12,
  贾: 10, 路: 13, 娄: 9, 危: 6, 江: 6, 童: 12, 颜: 15, 郭: 10,
  梅: 11, 盛: 11, 林: 8, 刁: 2, 钟: 9, 徐: 10, 邱: 7, 骆: 10,
  高: 10, 夏: 10, 蔡: 14, 田: 5, 樊: 15, 胡: 9, 凌: 10, 霍: 16,
  虞: 13, 万: 3, 支: 4, 柯: 9, 管: 14, 卢: 5, 莫: 10, 经: 8,
  房: 8, 裘: 13, 缪: 14, 干: 3, 解: 13, 应: 7, 宗: 8, 丁: 2,
  宣: 9, 邓: 4, 郁: 8, 单: 8, 杭: 8, 洪: 9, 包: 5, 诸: 10,
  左: 5, 石: 5, 崔: 11, 吉: 6, 钮: 9, 龚: 11, 程: 12, 陆: 7,
  翁: 10, 荀: 9, 惠: 12, 甄: 13, 家: 10, 封: 9, 松: 8, 井: 4,
  段: 9, 富: 12, 巫: 7, 焦: 12, 巴: 4, 弓: 3, 牧: 8, 山: 3,
  谷: 7, 车: 4, 侯: 9, 全: 6, 秋: 9, 仲: 6, 伊: 6, 宫: 9,
  宁: 5, 仇: 4, 甘: 5, 厉: 5, 祖: 9, 武: 8, 符: 11, 刘: 6,
  景: 12, 詹: 13, 龙: 5, 叶: 5, 幸: 8, 司: 5, 黎: 15, 白: 5,
  卓: 8, 屠: 11, 池: 6, 乔: 6, 阴: 6, 胥: 9, 能: 10, 苍: 7,
  双: 4, 闻: 9, 翟: 14, 谭: 14, 贡: 7, 姬: 10, 申: 5, 扶: 7,
  桑: 10, 桂: 10, 牛: 4, 寿: 7, 通: 10, 边: 5, 燕: 16, 温: 12,
  庄: 6, 晏: 10, 柴: 10, 阎: 11, 充: 6, 慕: 14, 连: 7, 茹: 9,
  习: 3, 艾: 5, 鱼: 8, 容: 10, 向: 6, 古: 5, 易: 8, 慎: 13,
  廖: 14, 庾: 12, 步: 7, 都: 10, 耿: 10, 满: 13, 弘: 5, 国: 8,
  文: 4, 广: 3, 禄: 12, 东: 5, 欧: 8, 利: 7, 越: 12, 隆: 11,
  师: 6, 巩: 6, 聂: 10, 勾: 4, 敖: 10, 融: 16, 冷: 7, 辛: 7,
  简: 13, 饶: 9, 关: 6, 查: 9, 红: 6, 游: 12, 权: 6, 盖: 11,
  益: 10, 公: 4, 肖: 7, 覃: 12, 涂: 10,
  一: 1, 二: 2, 三: 3, 四: 5, 五: 4, 六: 4, 七: 2, 八: 2, 九: 2, 十: 2,
  天: 4, 地: 6, 人: 2, 大: 3, 小: 3, 中: 4, 子: 3, 生: 5, 德: 15,
  志: 7, 勇: 9, 俊: 9, 伟: 6, 超: 12, 博: 12, 杰: 8, 峰: 10, 海: 10,
  洋: 9, 宇: 6, 辰: 7, 浩: 10, 晨: 11, 曦: 20, 瑞: 13, 祥: 10, 福: 13,
  贵: 9, 荣: 9, 茂: 8, 春: 9, 冬: 5, 光: 6, 辉: 12, 星: 9, 月: 4,
  阳: 6, 晴: 12, 彩: 11, 宝: 8, 财: 7, 丰: 4, 玉: 5, 锦: 13, 秀: 7,
  丽: 7, 美: 9, 佳: 8, 欣: 8, 悦: 10, 顺: 9, 达: 6, 胜: 9, 凯: 8,
  旋: 11, 智: 12, 慧: 15, 贤: 8, 良: 7, 忠: 8, 义: 3, 仁: 4, 礼: 5,
  信: 9, 诚: 8, 敬: 12, 尊: 12, 友: 4, 爱: 10, 恩: 10, 泽: 8, 沛: 7,
  润: 10, 涵: 11, 清: 11, 源: 13, 涛: 10, 泉: 9, 流: 10, 缘: 12, 主: 5,
  娜: 9, 静: 14, 磊: 15, 芳: 7, 敏: 11, 波: 8, 军: 6, 鹏: 13, 飞: 3,
  翔: 12, 轩: 7, 萱: 12, 怡: 8, 琳: 12, 玲: 9, 雪: 11, 婷: 12, 倩: 10,
  建: 8, 刚: 6, 艳: 10, 娟: 10, 霞: 17, 虎: 8, 兰: 5, 竹: 6, 菊: 11,
  枫: 8, 森: 12, 鑫: 24, 淼: 12, 焱: 12, 垚: 9, 晶: 12, 品: 9, 众: 6,
  泰: 10, 喜: 12, 兴: 6, 旺: 8, 发: 5, 功: 5, 健: 10, 洁: 9, 纯: 7,
  雅: 12, 韵: 13, 诗: 8, 画: 8, 琴: 12, 棋: 12, 书: 4, 剑: 9, 豪: 14,
  英: 8, 雄: 12, 腾: 13, 跃: 11, 进: 7, 升: 4, 远: 7, 宽: 10, 宏: 7,
  正: 5, 直: 8, 亮: 9, 耀: 20, 照: 13, 煌: 13, 灿: 7, 烂: 9, 日: 4,
  雨: 8, 露: 21, 风: 4, 电: 5, 霜: 17, 冰: 6, 川: 3, 河: 8, 湖: 12,
  澜: 15, 溪: 13, 渊: 11, 岳: 8, 岭: 8, 岩: 8, 珠: 10, 珍: 9, 琼: 12,
  瑶: 14, 琅: 11, 瑾: 15, 瑜: 13, 琦: 12, 琪: 12, 瑛: 12, 璇: 15, 璐: 17,
  璟: 16, 琛: 12, 绣: 10, 虹: 9, 丹: 4, 青: 8, 紫: 12, 银: 11, 翠: 14,
  碧: 14, 玄: 5, 墨: 15, 彤: 7, 旭: 6, 晓: 10, 晖: 10, 昊: 8, 皓: 12,
  航: 10, 帆: 6, 舟: 6, 桥: 10, 城: 9, 邦: 6, 宙: 8, 寰: 16, 乾: 11,
  坤: 8, 震: 15, 巽: 12, 坎: 7, 离: 10, 艮: 6, 兑: 7, 亨: 7, 贞: 6,
  道: 12, 机: 6, 灵: 7, 哲: 10, 思: 9, 铭: 11, 锋: 12, 锐: 12, 钢: 9,
  铁: 10, 钧: 9, 钊: 7, 铎: 10, 钦: 9, 镇: 15, 钰: 10, 铃: 10, 铜: 11,
  锡: 13, 铮: 11, 嘉: 14, 欢: 6, 善: 12, 真: 10, 孝: 7, 立: 5, 业: 5,
  新: 13, 心: 4, 然: 12, 语: 9, 嫣: 14, 梓: 11, 诺: 10, 桐: 10, 熙: 14,
  睿: 14, 硕: 11, 霖: 16, 宸: 10, 逸: 11, 凡: 3, 彬: 11, 斌: 12, 兵: 7,
  南: 9, 西: 6, 北: 5, 长: 4, 永: 5, 恒: 9, 久: 3, 庆: 6, 萍: 11,
  莲: 10, 芬: 7, 莉: 10, 莎: 10, 菲: 11, 蓉: 13, 蕾: 16, 薇: 16, 颖: 13,
  莹: 10, 媛: 12, 婧: 11, 婉: 11, 妍: 7, 妮: 8, 姗: 8, 娇: 9, 姿: 9,
  妙: 7, 柔: 9, 盈: 9, 梦: 11, 雯: 12, 可: 5, 馨: 20, 艺: 4, 若: 8,
  先: 6, 女: 3, 士: 3, 君: 7,
};

const GRID_TAIL_TO_WUXING: Record<number, string> = {
  1: '木', 2: '木',
  3: '火', 4: '火',
  5: '土', 6: '土',
  7: '金', 8: '金',
  9: '水', 0: '水',
};

const FORTUNE_81: Record<number, [string, string]> = {
  1: ['大吉', '太极之数，万物开泰，生发无穷，利禄亨通'],
  2: ['凶', '两仪之数，混沌未开，进退失守，波折叠起'],
  3: ['大吉', '三才之数，阴阳和合，吉祥福禄，求谋如意'],
  4: ['凶', '四象之数，进退维谷，宜守正道，以静制动'],
  5: ['大吉', '五行俱全，生意欣荣，福禄双收，圆满之数'],
  6: ['大吉', '六爻之数，吉人天相，富贵荣华，发展成功'],
  7: ['吉', '七政之数，精力旺盛，独立权威，刚毅果断'],
  8: ['吉', '八卦之成，意志坚强，克难进取，终成大业'],
  9: ['凶', '大成之数，逆境频仍，宜沉潜蓄势'],
  10: ['凶', '终结之数，宜步步为营，守成保泰'],
  11: ['大吉', '旱苗逢雨，草木逢春，枝叶沾露，稳健着实'],
  12: ['凶', '掘井无泉，宜循序渐进，切忌急躁'],
  13: ['大吉', '天赋吉运，能得人望，充满智慧，文武皆宜'],
  14: ['凶', '浮沉不定，宜广结善缘，稳中求进'],
  15: ['大吉', '福寿双全，立身兴家，德高望重，吉祥安康'],
  16: ['大吉', '厚德载物，安富尊荣，财官双美，功成名就'],
  17: ['吉', '权威刚强，突破万难，如日方升，成大事业'],
  18: ['吉', '经商发达，利市百倍，智谋兼备，荣华显达'],
  19: ['凶', '风云蔽月，宜审时度势，谨言慎行'],
  20: ['凶', '志向虽高，多逢考验，宜量力而行'],
  21: ['大吉', '明月光照，独立权威，光风霁月，大展鸿图'],
  22: ['凶', '秋草逢霜，宜厚积薄发，静待时机'],
  23: ['大吉', '旭日东升，名显四方，势如破竹，伟大之昌'],
  24: ['大吉', '锦绣前程，家门余庆，金钱丰盛，白手起家'],
  25: ['吉', '资性英敏，柔中带硬，克成大功，成功发达'],
  26: ['半吉', '变怪奇异，波澜叠起，历险成功'],
  27: ['半吉', '迎新去旧，吉凶互见，宜柔和处世'],
  28: ['凶', '飘泊无定，宜固守根本，以和为贵'],
  29: ['吉', '泉舟顺展，智谋兼备，财力充裕，进取有功'],
  30: ['半吉', '吉凶相半，浮沉不定，宜踏实守正'],
  31: ['大吉', '智勇得志，名利双收，心慈理达，大业成就'],
  32: ['大吉', '池中之龙，风云际会，品德兼优，如龙升天'],
  33: ['大吉', '旭日升天，名闻天下，家门隆昌，才德兼备'],
  34: ['凶', '波折较多，宜守静养晦，平安为上'],
  35: ['吉', '温和平静，优雅发展，文笔畅达，财禄丰盈'],
  36: ['凶', '波澜重叠，宜克制锋芒，量力而行'],
  37: ['吉', '权威显达，吉人天相，热诚忠信，克成大业'],
  38: ['半吉', '宜扬长避短，专攻一艺，保守自安'],
  39: ['吉', '富贵荣华，财帛丰盈，光明磊落，盛运至极'],
  40: ['凶', '谨慎自重，浮沉退难，切忌盲目冒险'],
  41: ['大吉', '天赋吉运，德高望重，事事如意，名利双收'],
  42: ['半吉', '博识多能，精通一艺，始可成功'],
  43: ['凶', '外祥内苦，宜脚踏实地，聚沙成塔'],
  44: ['凶', '宜克制心绪，蓄势以待转机'],
  45: ['吉', '新生泰和，万事如意，富贵荣华，顺风扬帆'],
  46: ['凶', '坎坷沉浮，宜守成待变，以退为进'],
  47: ['大吉', '有贵人助，可成大业，盛运亨通，名利双全'],
  48: ['大吉', '美德丰盛，顾问之数，师表人伦，德智兼备'],
  49: ['半吉', '吉凶各半，变怪多端，吉者自重'],
  50: ['半吉', '一成一败，吉凶互见，宜见好就收'],
  51: ['半吉', '盛衰交加，沉浮不常，自重自守'],
  52: ['吉', '先见之明，理想实现，名利双收，善谋奇策'],
  53: ['半吉', '内实外虚，盛衰相伴，宜守和平'],
  54: ['凶', '困难重重，宜修身养性，切忌贪功'],
  55: ['半吉', '外美内苦，吉凶相半，宜修心性'],
  56: ['凶', '宜蓄积能量，不可好高骛远'],
  57: ['吉', '寒雪青松，白手起家，富贵荣华，晚景甚佳'],
  58: ['半吉', '先苦后甜，晚运亨通，享受安宁'],
  59: ['凶', '宜坚定恒心，忌半途而废'],
  60: ['凶', '动摇不定，宜沉着冷静，择机而动'],
  61: ['吉', '名利双收，修炼成功，繁荣富贵，得享盛誉'],
  62: ['凶', '宜夯实根基，循序渐进'],
  63: ['大吉', '富贵荣华，万事如意，内外和睦，亨通之极'],
  64: ['凶', '沉浮难定，宜平稳守正'],
  65: ['大吉', '巨流归海，富贵长寿，名扬四海，家运昌隆'],
  66: ['凶', '内外多阻，宜静守待时'],
  67: ['大吉', '通达利达，发迹成功，富贵荣华，福禄双收'],
  68: ['大吉', '兴家立业，智虑周密，发财兴家，显达荣华'],
  69: ['凶', '动摇难定，宜静心养德'],
  70: ['凶', '宜慎防耗损，节制为本'],
  71: ['半吉', '吉凶各半，得失相伴，守正自保'],
  72: ['凶', '宜劳逸结合，稳扎稳打'],
  73: ['吉', '平安自守，可得安康'],
  74: ['凶', '宜克己复礼，沉潜待时'],
  75: ['半吉', '守则可安，知足常乐，可得小康'],
  76: ['凶', '宜和睦亲友，谨守财源'],
  77: ['半吉', '先苦后甜，守正待时，晚年享福'],
  78: ['半吉', '得失相半，宜务实精进'],
  79: ['凶', '宜养精蓄锐，静候花开'],
  80: ['凶', '吉凶轮转，知足常乐可化险为夷'],
  81: ['大吉', '最极之数，还本归元，尊荣显达，吉祥如意'],
};

function getStroke(ch: string): number {
  if (STROKE_DICT[ch] !== undefined) return STROKE_DICT[ch];
  return CJK_CHAR_RE.test(ch) ? 10 : 0;
}

function makeGrid(val: number, incomplete = false): NameGridDetail {
  const safeVal = Math.max(1, val);
  const wuxing = GRID_TAIL_TO_WUXING[safeVal % 10] ?? '水';
  if (incomplete) {
    return {
      value: safeVal,
      wuxing,
      fortune: '平',
      meaning: '仅输入单姓，补全名字后可推演完整五格',
    };
  }
  const v81 = ((safeVal - 1) % 81) + 1;
  const [fortune, meaning] = FORTUNE_81[v81] ?? ['平', '数理平平，勤勉自立'];
  return { value: safeVal, wuxing, fortune, meaning };
}

export function normalizeNameNumerologyFromApi(
  raw: Record<string, unknown> | null | undefined,
  fallbackName: string
): NameNumerology | null {
  if (!raw || typeof raw !== 'object') return analyzeNameNumerology(fallbackName);
  const parseGrid = (g: unknown): NameGridDetail | undefined => {
    if (!g || typeof g !== 'object') return undefined;
    const o = g as Record<string, unknown>;
    const val = Number(o.value ?? o.strokes ?? 0);
    if (!val) return undefined;
    return {
      value: val,
      wuxing: String(o.wuxing ?? o.element ?? GRID_TAIL_TO_WUXING[val % 10] ?? '水'),
      fortune: String(o.fortune ?? '平'),
      meaning: String(o.meaning ?? o.description ?? ''),
    };
  };
  const tian = parseGrid(raw.tian_ge);
  const ren = parseGrid(raw.ren_ge);
  const di = parseGrid(raw.di_ge);
  const wai = parseGrid(raw.wai_ge);
  const zong = parseGrid(raw.zong_ge);
  if (!tian || !ren || !zong) {
    return analyzeNameNumerology(fallbackName);
  }
  return {
    name: String(raw.name ?? raw.user_name ?? fallbackName),
    surname: raw.surname ? String(raw.surname) : undefined,
    given_name: raw.given_name ? String(raw.given_name) : undefined,
    sancai:
      raw.sancai
        ? String(raw.sancai)
        : `${tian.wuxing}-${ren.wuxing}-${di?.wuxing ?? ren.wuxing}`,
    tian_ge: tian,
    ren_ge: ren,
    di_ge: di,
    wai_ge: wai,
    zong_ge: zong,
    summary: raw.summary ? String(raw.summary) : undefined,
  };
}

export function analyzeNameNumerology(name: string): NameNumerology | null {
  const raw = name.trim();
  if (!raw) return null;

  const cjkChars = Array.from(raw).filter((ch) => CJK_CHAR_RE.test(ch));
  if (cjkChars.length === 0) {
    return {
      name: raw,
      summary: `【${raw}】非中文汉字姓名，不套用汉字五格剖象数理。`,
    };
  }

  const joined = cjkChars.join('');
  const isCompound = cjkChars.length >= 2 && COMPOUND_SURNAMES.has(joined.slice(0, 2));
  const surname = isCompound ? joined.slice(0, 2) : joined.slice(0, 1);
  const givenName = isCompound ? joined.slice(2) : joined.slice(1);

  const sStrokes = Array.from(surname).map(getStroke);
  const gStrokes = Array.from(givenName).map(getStroke);
  const hasGiven = givenName.length > 0;

  let tianGe: number;
  let renGe: number;
  let diGe: number;
  let waiGe: number;
  let zongGe: number;

  if (surname.length === 1) {
    const s1 = sStrokes[0];
    tianGe = s1 + 1;
    if (givenName.length === 1) {
      const g1 = gStrokes[0];
      renGe = s1 + g1;
      diGe = g1 + 1;
      zongGe = s1 + g1;
      waiGe = 2;
    } else if (givenName.length >= 2) {
      const g1 = gStrokes[0];
      const gSum = gStrokes.reduce((a, b) => a + b, 0);
      renGe = s1 + g1;
      diGe = gSum;
      zongGe = s1 + diGe;
      waiGe = Math.max(2, zongGe - renGe + 1);
    } else {
      renGe = s1;
      diGe = 1;
      zongGe = s1;
      waiGe = 1;
    }
  } else {
    const [s1, s2] = sStrokes;
    tianGe = s1 + s2;
    if (givenName.length === 1) {
      const g1 = gStrokes[0];
      renGe = s2 + g1;
      diGe = g1 + 1;
      zongGe = s1 + s2 + g1;
      waiGe = s1 + 1;
    } else if (givenName.length >= 2) {
      const g1 = gStrokes[0];
      const gSum = gStrokes.reduce((a, b) => a + b, 0);
      renGe = s2 + g1;
      diGe = gSum;
      zongGe = s1 + s2 + diGe;
      waiGe = Math.max(2, zongGe - renGe);
    } else {
      renGe = s2;
      diGe = 1;
      zongGe = s1 + s2;
      waiGe = s1;
    }
  }

  const tian = makeGrid(tianGe);
  const ren = makeGrid(renGe);
  const di = makeGrid(diGe, !hasGiven);
  const wai = makeGrid(waiGe, !hasGiven);
  const zong = makeGrid(zongGe);

  return {
    name: joined,
    surname,
    given_name: givenName,
    strokes: [...sStrokes, ...gStrokes],
    total_strokes: [...sStrokes, ...gStrokes].reduce((a, b) => a + b, 0),
    sancai: `${tian.wuxing}-${ren.wuxing}-${di.wuxing}`,
    tian_ge: tian,
    ren_ge: ren,
    di_ge: di,
    wai_ge: wai,
    zong_ge: zong,
    summary: `缘主【${joined}】五格剖象（标准简体笔画）：人格 ${ren.value}(${ren.fortune}) 属${ren.wuxing}，总格 ${zong.value}(${zong.fortune}) 属${zong.wuxing}，三才配置 ${tian.wuxing}-${ren.wuxing}-${di.wuxing}。`,
  };
}
