import { Lunar, LunarYear, Solar } from 'lunar-javascript';
import type {
  BaziDestiny,
  BirthInputState,
  DayunDetail,
  FourPillars,
  PillarDetail,
  TodayFortune,
  WuxingScores,
} from '../types/domain';
import { analyzeNameNumerology } from './nameNumerology';

/**
 * 端侧子平八字天文历法与五行数理计算引擎（与后端 lunar_python 同源 6tail 算法）。
 * 支持分钟级真太阳时（经度差 + 天文均时差）、夏令时校正、110 分制五行打分、6 级身强弱、8 步大运及今日流日黄历。
 */

export const STEM_ELEMENTS: Record<string, keyof WuxingScores> = {
  甲: 'wood', 乙: 'wood',
  丙: 'fire', 丁: 'fire',
  戊: 'earth', 己: 'earth',
  庚: 'metal', 辛: 'metal',
  壬: 'water', 癸: 'water',
};

export const BRANCH_ELEMENTS: Record<string, keyof WuxingScores> = {
  子: 'water', 丑: 'earth', 寅: 'wood', 卯: 'wood',
  辰: 'earth', 巳: 'fire', 午: 'fire', 未: 'earth',
  申: 'metal', 酉: 'metal', 戌: 'earth', 亥: 'water',
};

const BRANCH_HIDDEN_STEMS: Record<string, Array<[string, number]>> = {
  子: [['癸', 1.0]],
  丑: [['己', 0.6], ['癸', 0.3], ['辛', 0.1]],
  寅: [['甲', 0.6], ['丙', 0.3], ['戊', 0.1]],
  卯: [['乙', 1.0]],
  辰: [['戊', 0.6], ['乙', 0.3], ['癸', 0.1]],
  巳: [['丙', 0.6], ['戊', 0.3], ['庚', 0.1]],
  午: [['丁', 0.7], ['己', 0.3]],
  未: [['己', 0.6], ['丁', 0.3], ['乙', 0.1]],
  申: [['庚', 0.6], ['壬', 0.3], ['戊', 0.1]],
  酉: [['辛', 1.0]],
  戌: [['戊', 0.6], ['辛', 0.3], ['丁', 0.1]],
  亥: [['壬', 0.7], ['甲', 0.3]],
};

export const ELEMENT_ZH: Record<keyof WuxingScores, string> = {
  wood: '木',
  fire: '火',
  earth: '土',
  metal: '金',
  water: '水',
};

export const ZH_TO_ELEMENT: Record<string, keyof WuxingScores> = {
  木: 'wood',
  火: 'fire',
  土: 'earth',
  金: 'metal',
  水: 'water',
};

const MOTHER_ELEMENT: Record<keyof WuxingScores, keyof WuxingScores> = {
  wood: 'water',
  fire: 'wood',
  earth: 'fire',
  metal: 'earth',
  water: 'metal',
};

const DRAIN_ELEMENT: Record<keyof WuxingScores, keyof WuxingScores> = {
  wood: 'fire',
  fire: 'earth',
  earth: 'metal',
  metal: 'water',
  water: 'wood',
};

const WEALTH_ELEMENT: Record<keyof WuxingScores, keyof WuxingScores> = {
  wood: 'earth',
  fire: 'metal',
  earth: 'water',
  metal: 'wood',
  water: 'fire',
};

const CONTROL_ELEMENT: Record<keyof WuxingScores, keyof WuxingScores> = {
  wood: 'metal',
  fire: 'water',
  earth: 'wood',
  metal: 'fire',
  water: 'earth',
};

/** 河图洛书尾数五行：1/6水、2/7火、3/8木、4/9金、5/0土 */
const HETU_TAIL_TO_ELEMENT: Record<number, keyof WuxingScores> = {
  1: 'water', 6: 'water',
  2: 'fire', 7: 'fire',
  3: 'wood', 8: 'wood',
  4: 'metal', 9: 'metal',
  5: 'earth', 0: 'earth',
};

export function getHetuElement(num: number): keyof WuxingScores {
  const tail = Math.abs(Math.trunc(num)) % 10;
  return HETU_TAIL_TO_ELEMENT[tail] ?? 'earth';
}

export function getHetuElementZh(num: number): string {
  return ELEMENT_ZH[getHetuElement(num)];
}

export function getShichenName(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '早子时';
  if (h === 23) return '晚子时';
  if (h <= 2) return '丑时';
  if (h <= 4) return '寅时';
  if (h <= 6) return '卯时';
  if (h <= 8) return '辰时';
  if (h <= 10) return '巳时';
  if (h <= 12) return '午时';
  if (h <= 14) return '未时';
  if (h <= 16) return '申时';
  if (h <= 18) return '酉时';
  if (h <= 20) return '戌时';
  return '亥时';
}

/** 天文均时差（分钟），与后端 bazi_engine.py 公式完全同源。 */
export function computeEquationOfTimeMinutes(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  const dayOfYear = Math.floor((current - start) / 86_400_000);
  const b = (2 * Math.PI * (dayOfYear - 81)) / 365;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

/** 根据经度与可选均时差、夏令时校正真太阳时（返回 UTC 语义时间戳构造的年月日时分秒）。 */
export function adjustTrueSolarTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  longitude: number,
  applyEot: boolean,
  isDst: boolean
): { year: number; month: number; day: number; hour: number; minute: number; second: number; deltaMinutes: number } {
  const baseMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const dstOffsetMin = isDst ? -60 : 0;
  const lonDeltaMin = (longitude - 120.0) * 4.0;
  const useEot = applyEot || Math.abs(longitude - 120.0) > 1e-6;
  const eotMin = useEot ? computeEquationOfTimeMinutes(year, month, day) : 0;
  const totalDeltaMin = dstOffsetMin + lonDeltaMin + eotMin;
  const adjusted = new Date(baseMs + Math.round(totalDeltaMin * 60) * 1000);
  return {
    year: adjusted.getUTCFullYear(),
    month: adjusted.getUTCMonth() + 1,
    day: adjusted.getUTCDate(),
    hour: adjusted.getUTCHours(),
    minute: adjusted.getUTCMinutes(),
    second: adjusted.getUTCSeconds(),
    deltaMinutes: totalDeltaMin,
  };
}

/** 查询某农历年的闰月月份（无闰月返回 0）。 */
export function getLunarLeapMonth(lunarYear: number): number {
  try {
    return LunarYear.fromYear(lunarYear).getLeapMonth();
  } catch {
    return 0;
  }
}

/** 查询某农历年月的实际天数（29 或 30）。 */
export function getLunarMonthDays(lunarYear: number, lunarMonth: number, isLeap: boolean): number {
  try {
    const leapMonth = getLunarLeapMonth(lunarYear);
    const m = isLeap && leapMonth === lunarMonth ? -lunarMonth : lunarMonth;
    const ly = LunarYear.fromYear(lunarYear);
    const lm = ly.getMonth(m);
    return lm ? lm.getDayCount() : 29;
  } catch {
    return 29;
  }
}

/** 将 BirthInputState 统一规范化为公历年月日时分（同时收集历法边界提示）。 */
export function resolveSolarFromInput(input: BirthInputState): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (input.calendarType === 'solar') {
    const maxDay = new Date(input.year, input.month, 0).getDate();
    const safeDay = Math.min(input.day, maxDay);
    if (safeDay !== input.day) {
      warnings.push(`公历 ${input.year}年${input.month}月仅有 ${maxDay} 天，已自动校准为 ${safeDay} 日`);
    }
    return {
      year: input.year,
      month: input.month,
      day: safeDay,
      hour: input.hour,
      minute: input.minute,
      warnings,
    };
  }

  // 农历转公历（闰月与大小月安全兜底）
  const leapMonth = getLunarLeapMonth(input.year);
  let actualLeap = input.isLeapMonth;
  if (actualLeap && leapMonth !== input.month) {
    actualLeap = false;
    warnings.push(`农历 ${input.year}年无闰${input.month}月，已自动按平月排盘`);
  }
  const maxDay = getLunarMonthDays(input.year, input.month, actualLeap);
  const safeDay = Math.min(input.day, maxDay);
  if (safeDay !== input.day) {
    warnings.push(`农历 ${input.year}年${actualLeap ? '闰' : ''}${input.month}月仅有 ${maxDay} 天，已校准为 ${safeDay} 日`);
  }

  const lunarMonthArg = actualLeap ? -input.month : input.month;
  const lunar = Lunar.fromYmdHms(input.year, lunarMonthArg, safeDay, input.hour, input.minute, 0);
  const solar = lunar.getSolar();
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: input.hour,
    minute: input.minute,
    warnings,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makePillar(stem: string, branch: string): PillarDetail {
  const se = ELEMENT_ZH[STEM_ELEMENTS[stem] ?? 'metal'];
  const be = ELEMENT_ZH[BRANCH_ELEMENTS[branch] ?? 'metal'];
  return {
    stem,
    branch,
    pair: `${stem}${branch}`,
    element: `${se}${be}`,
    hide_stems: (BRANCH_HIDDEN_STEMS[branch] ?? []).map(([s]) => s),
  };
}

/** 端侧离线完整八字排盘、五行量化、喜用神与 8 步大运推演。 */
export function computeOfflineDestiny(input: BirthInputState): BaziDestiny {
  const resolved = resolveSolarFromInput(input);
  const adj = adjustTrueSolarTime(
    resolved.year,
    resolved.month,
    resolved.day,
    resolved.hour,
    resolved.minute,
    input.longitude,
    input.applyEot,
    input.isDst
  );

  const solar = Solar.fromYmdHms(adj.year, adj.month, adj.day, adj.hour, adj.minute, adj.second);
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();
  eightChar.setSect(input.sect);

  const fourPillars: FourPillars = {
    year: makePillar(eightChar.getYearGan(), eightChar.getYearZhi()),
    month: makePillar(eightChar.getMonthGan(), eightChar.getMonthZhi()),
    day: makePillar(eightChar.getDayGan(), eightChar.getDayZhi()),
    hour: makePillar(eightChar.getTimeGan(), eightChar.getTimeZhi()),
  };

  // 110 分制五行量化（与后端 wuxing_engine.py 及 Android BaziEngine.kt 权重一致）
  const scores: WuxingScores = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const addStem = (stem: string, w: number) => {
    const e = STEM_ELEMENTS[stem];
    if (e) scores[e] += w;
  };
  const addBranch = (branch: string, w: number) => {
    const hiddens = BRANCH_HIDDEN_STEMS[branch] ?? [];
    for (const [hs, ratio] of hiddens) {
      const e = STEM_ELEMENTS[hs];
      if (e) scores[e] += w * ratio;
    }
  };

  addStem(fourPillars.year.stem, 10);
  addBranch(fourPillars.year.branch, 10);
  addStem(fourPillars.month.stem, 12);
  addBranch(fourPillars.month.branch, 35);
  addStem(fourPillars.day.stem, 12);
  addBranch(fourPillars.day.branch, 15);
  addStem(fourPillars.hour.stem, 8);
  addBranch(fourPillars.hour.branch, 8);

  const totalScore = Math.max(
    1,
    scores.wood + scores.fire + scores.earth + scores.metal + scores.water
  );
  const roundedScores: WuxingScores = {
    wood: Number(scores.wood.toFixed(2)),
    fire: Number(scores.fire.toFixed(2)),
    earth: Number(scores.earth.toFixed(2)),
    metal: Number(scores.metal.toFixed(2)),
    water: Number(scores.water.toFixed(2)),
  };
  const wuxingPercentage: Record<string, number> = {
    wood: Number((scores.wood / totalScore).toFixed(4)),
    fire: Number((scores.fire / totalScore).toFixed(4)),
    earth: Number((scores.earth / totalScore).toFixed(4)),
    metal: Number((scores.metal / totalScore).toFixed(4)),
    water: Number((scores.water / totalScore).toFixed(4)),
  };

  const dayMaster = fourPillars.day.stem;
  const dmElem = STEM_ELEMENTS[dayMaster] ?? 'metal';
  const motherElem = MOTHER_ELEMENT[dmElem];
  const drainElem = DRAIN_ELEMENT[dmElem];
  const wealthElem = WEALTH_ELEMENT[dmElem];
  const controlElem = CONTROL_ELEMENT[dmElem];

  const selfScore = scores[dmElem] + scores[motherElem];
  const strengthRatio = Number((selfScore / totalScore).toFixed(4));
  const isStrong = strengthRatio >= 0.5;
  const strength = isStrong ? '身强' : '身弱';
  let strengthLevel = '中和';
  if (strengthRatio >= 0.68) strengthLevel = '极强';
  else if (strengthRatio >= 0.56) strengthLevel = '身强';
  else if (strengthRatio >= 0.5) strengthLevel = '中和偏强';
  else if (strengthRatio >= 0.44) strengthLevel = '中和偏弱';
  else if (strengthRatio >= 0.32) strengthLevel = '身弱';
  else strengthLevel = '极弱';

  const favCandidates: Array<keyof WuxingScores> = isStrong
    ? [controlElem, wealthElem, drainElem]
    : [motherElem, dmElem];
  const jiCandidates: Array<keyof WuxingScores> = isStrong
    ? [motherElem, dmElem]
    : [controlElem, wealthElem, drainElem];

  favCandidates.sort((a, b) => scores[a] - scores[b]);
  const xiYongShen = favCandidates.slice(0, 2).map((e) => ELEMENT_ZH[e]);
  const jiShen = jiCandidates.slice(0, 2).map((e) => ELEMENT_ZH[e]);
  const lacking = (Object.keys(scores) as Array<keyof WuxingScores>)
    .filter((k) => scores[k] < 5.0)
    .map((k) => ELEMENT_ZH[k]);

  // 计算 8 步大运详表
  const dayunDetails: DayunDetail[] = [];
  const dayunList: string[] = [];
  let dayunStartAge = 1;
  let dayunForward = true;
  try {
    const yun = eightChar.getYun(input.gender === 'male' ? 1 : 0, input.sect);
    dayunForward = Boolean(yun.isForward());
    dayunStartAge = yun.getStartYear();
    const daYuns = yun.getDaYun(9);
    for (const dy of daYuns) {
      const gz = dy.getGanZhi();
      if (!gz || gz.length < 2) continue;
      const sElem = ELEMENT_ZH[STEM_ELEMENTS[gz[0]] ?? 'earth'];
      const bElem = ELEMENT_ZH[BRANCH_ELEMENTS[gz[1]] ?? 'earth'];
      dayunList.push(gz);
      dayunDetails.push({
        gan_zhi: gz,
        start_age: dy.getStartAge(),
        end_age: dy.getEndAge(),
        start_year: dy.getStartYear(),
        end_year: dy.getEndYear(),
        stem_element: sElem,
        branch_element: bElem,
        is_favorable: xiYongShen.includes(sElem) || xiYongShen.includes(bElem),
      });
      if (dayunDetails.length >= 8) break;
    }
  } catch {
    // 边界日期安全兜底
  }

  // 立春换年附注
  const lunarYearGz = lunar.getYearInGanZhi();
  const baziYearGz = fourPillars.year.pair;
  const lichunNote = lunarYearGz !== baziYearGz ? ` [八字${baziYearGz}年]` : '';
  const lunarDatetimeStr = `${lunar.getYear()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()} ${getShichenName(adj.hour)}${lichunNote}`;
  const solarDatetimeStr = `${adj.year}-${pad2(adj.month)}-${pad2(adj.day)} ${pad2(adj.hour)}:${pad2(adj.minute)}:${pad2(adj.second)}`;

  const warnings = [...resolved.warnings];
  if (Math.abs(adj.deltaMinutes) >= 1) {
    const sign = adj.deltaMinutes > 0 ? '+' : '';
    warnings.push(
      `已按 ${input.cityName || `东经${input.longitude}°`} 校准真太阳时（${sign}${adj.deltaMinutes.toFixed(1)} 分钟 -> ${pad2(adj.hour)}:${pad2(adj.minute)} ${getShichenName(adj.hour)}）`
    );
  }

  return {
    solar_datetime: solarDatetimeStr,
    lunar_datetime: lunarDatetimeStr,
    four_pillars: fourPillars,
    wuxing_scores: roundedScores,
    wuxing_percentage: wuxingPercentage,
    day_master: dayMaster,
    day_master_element: dmElem,
    day_master_element_zh: ELEMENT_ZH[dmElem],
    strength,
    strength_level: strengthLevel,
    strength_ratio: strengthRatio,
    lacking_elements: lacking,
    xi_yong_shen: xiYongShen,
    ji_shen: jiShen,
    user_name: input.userName.trim() || '缘主',
    shichen: getShichenName(adj.hour),
    name_numerology: analyzeNameNumerology(input.userName.trim() || '缘主'),
    gender: input.gender,
    dayun_forward: dayunForward,
    dayun_start_age: dayunStartAge,
    dayun_list: dayunList,
    dayun_details: dayunDetails,
    calendar_warnings: warnings,
    isOfflineComputed: true,
  };
}

/** 端侧计算今日流日黄历与缘主命盘天人感应共振（离线可用）。 */
export function computeOfflineTodayFortune(destiny?: BaziDestiny | null): TodayFortune {
  const now = new Date();
  const solar = Solar.fromYmdHms(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds()
  );
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();

  const dayStem = lunar.getDayGan();
  const dayBranch = lunar.getDayZhi();
  const stemElemZh = ELEMENT_ZH[STEM_ELEMENTS[dayStem] ?? 'earth'];
  const branchElemZh = ELEMENT_ZH[BRANCH_ELEMENTS[dayBranch] ?? 'earth'];

  let score = 74;
  let level = '平稳顺遂';
  let summary = `今日流日【${dayStem}${dayBranch}】（${stemElemZh}${branchElemZh}），气机温和，适合静心复盘与理性参详。`;

  if (destiny) {
    const xi = destiny.xi_yong_shen || [];
    const ji = destiny.ji_shen || [];
    const hitXi = (xi.includes(stemElemZh) ? 1 : 0) + (xi.includes(branchElemZh) ? 1 : 0);
    const hitJi = (ji.includes(stemElemZh) ? 1 : 0) + (ji.includes(branchElemZh) ? 1 : 0);
    if (hitXi >= 2) {
      score = 92;
      level = '天人合契 · 上吉';
      summary = `今日流日【${dayStem}${dayBranch}】干支双喜用神（${xi.join('、')}）齐临，灵感清朗，吉气充盈！`;
    } else if (hitXi === 1 && hitJi === 0) {
      score = 84;
      level = '喜神相照 · 中吉';
      summary = `今日流日【${dayStem}${dayBranch}】携您喜用五行，命盘气机流通，宜循喜用吉数顺势布局。`;
    } else if (hitJi >= 2) {
      score = 62;
      level = '慎行守正 · 平';
      summary = `今日流日【${dayStem}${dayBranch}】与命局偏冲，宜以静制动、小额娱乐、切忌追高。`;
    } else {
      score = 76;
      level = '中和有度 · 小吉';
      summary = `今日流日【${dayStem}${dayBranch}】五行中和，配合喜用【${xi.join('、') || '平衡'}】可稳健参详。`;
    }
  }

  return {
    solar_date: `${solar.getYear()}-${pad2(solar.getMonth())}-${pad2(solar.getDay())}`,
    solar_datetime: `${solar.getYear()}-${pad2(solar.getMonth())}-${pad2(solar.getDay())} ${pad2(solar.getHour())}:${pad2(solar.getMinute())}:${pad2(solar.getSecond())}`,
    lunar_date: `${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    ganzhi_year: ec.getYear(),
    ganzhi_month: ec.getMonth(),
    ganzhi_day: `${dayStem}${dayBranch}`,
    ganzhi_hour: ec.getTime(),
    day_nayin: lunar.getDayNaYin(),
    cai_shen_position: lunar.getDayPositionCaiDesc(),
    xi_shen_position: lunar.getDayPositionXiDesc(),
    day_yi: lunar.getDayYi().slice(0, 6),
    day_ji: lunar.getDayJi().slice(0, 5),
    chong_sha: `冲${lunar.getDayChongDesc()} 煞${lunar.getDaySha()}`,
    resonance: {
      score,
      level,
      summary,
      lucky_direction: lunar.getDayPositionCaiDesc(),
      lucky_elements: destiny?.xi_yong_shen ?? [stemElemZh],
    },
  };
}
