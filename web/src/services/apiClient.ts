import type {
  BaziDestiny,
  BirthInputState,
  DrawRecord,
  LotteryCode,
  LotteryStats,
  RecommendResponse,
  RecommendStrategy,
  TodayFortune,
} from '../types/domain';
import {
  BRANCH_ELEMENTS,
  ELEMENT_ZH,
  getShichenName,
  STEM_ELEMENTS,
} from '../engine/baziEngine';
import { normalizeNameNumerologyFromApi } from '../engine/nameNumerology';
import { DEFAULT_SERVER_URL } from './storage';

const ELEM_KEY_TO_ZH: Record<string, string> = {
  wood: '木',
  fire: '火',
  earth: '土',
  metal: '金',
  water: '水',
  木: '木',
  火: '火',
  土: '土',
  金: '金',
  水: '水',
};

/** 规范化后端 /api/bazi/destiny 响应（补齐大运干支五行喜用高亮、五格字段兼容与数组安全兜底）。 */
export function normalizeDestinyResponse(
  raw: Record<string, unknown>,
  fallbackName: string
): BaziDestiny {
  const data = raw as unknown as BaziDestiny & { name_numerology?: Record<string, unknown> };
  const xiYong = Array.isArray(data.xi_yong_shen) ? data.xi_yong_shen : [];
  const rawDayuns = Array.isArray(data.dayun_details) ? data.dayun_details : [];
  const enrichedDayuns = rawDayuns.map((dy) => {
    const gz = String(dy.gan_zhi || '');
    const stemEl =
      dy.stem_element || (gz.length >= 1 ? ELEMENT_ZH[STEM_ELEMENTS[gz[0]] ?? 'earth'] : '');
    const branchEl =
      dy.branch_element || (gz.length >= 2 ? ELEMENT_ZH[BRANCH_ELEMENTS[gz[1]] ?? 'earth'] : '');
    const isFav =
      typeof dy.is_favorable === 'boolean'
        ? dy.is_favorable
        : Boolean((stemEl && xiYong.includes(stemEl)) || (branchEl && xiYong.includes(branchEl)));
    return {
      ...dy,
      gan_zhi: gz,
      stem_element: stemEl,
      branch_element: branchEl,
      is_favorable: isFav,
    };
  });

  return {
    ...data,
    lacking_elements: Array.isArray(data.lacking_elements) ? data.lacking_elements : [],
    xi_yong_shen: xiYong,
    ji_shen: Array.isArray(data.ji_shen) ? data.ji_shen : [],
    dayun_details: enrichedDayuns,
    calendar_warnings: Array.isArray(data.calendar_warnings) ? data.calendar_warnings : [],
    name_numerology: normalizeNameNumerologyFromApi(data.name_numerology, fallbackName),
    isOfflineComputed: false,
  };
}

/** 规范化后端 /api/bazi/today-fortune 响应（适配 resonance_score/resonance_level/description 字段）。 */
export function normalizeTodayFortuneResponse(raw: Record<string, unknown>): TodayFortune {
  const data = raw as unknown as TodayFortune & {
    resonance?: Record<string, unknown> | null;
  };
  const r = data.resonance;
  let normalizedResonance: TodayFortune['resonance'] = null;
  if (r && typeof r === 'object') {
    const rawScore = Number(r.score ?? r.resonance_score ?? 0);
    const pctScore =
      rawScore > 0 && rawScore <= 1 ? Math.round(rawScore * 100) : Math.round(rawScore);
    const level = String(r.level ?? r.resonance_level ?? '').trim() || '平稳';
    const summary = String(r.summary ?? r.description ?? '').trim();
    const luckyElements = Array.isArray(r.lucky_elements)
      ? r.lucky_elements.map(String)
      : Array.isArray(r.harmonious_elements)
        ? r.harmonious_elements.map(String)
        : undefined;
    normalizedResonance = {
      score: pctScore || 75,
      level,
      summary,
      lucky_direction: r.lucky_direction ? String(r.lucky_direction) : data.cai_shen_position,
      lucky_elements: luckyElements,
    };
  }
  return {
    ...data,
    day_yi: Array.isArray(data.day_yi) ? data.day_yi : [],
    day_ji: Array.isArray(data.day_ji) ? data.day_ji : [],
    resonance: normalizedResonance,
  };
}

/** 规范化后端 /api/bazi/recommend 响应（严防福彩3D secondary_numbers=null 崩溃并将五行分布统一转为中文键）。 */
export function normalizeRecommendResponse(raw: Record<string, unknown>): RecommendResponse {
  const data = raw as unknown as RecommendResponse;
  const recs = Array.isArray(data.recommendations) ? data.recommendations : [];
  const normalizedRecs = recs.map((item, idx) => {
    const rawDist = item.wuxing_distribution && typeof item.wuxing_distribution === 'object'
      ? item.wuxing_distribution
      : {};
    const zhDist: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawDist)) {
      const zhKey = ELEM_KEY_TO_ZH[k.toLowerCase()] ?? ELEM_KEY_TO_ZH[k] ?? k;
      zhDist[zhKey] = (zhDist[zhKey] || 0) + (Number(v) || 0);
    }
    return {
      ...item,
      bet_index: item.bet_index ?? idx + 1,
      primary_numbers: Array.isArray(item.primary_numbers) ? item.primary_numbers.map(String) : [],
      secondary_numbers: Array.isArray(item.secondary_numbers)
        ? item.secondary_numbers.map(String)
        : [],
      wuxing_distribution: zhDist,
      score_rationale: item.score_rationale || '',
      classics_evidence: item.classics_evidence
        ? {
            ...item.classics_evidence,
            auspicious_numbers: Array.isArray(item.classics_evidence.auspicious_numbers)
              ? item.classics_evidence.auspicious_numbers
              : [],
          }
        : null,
    };
  });
  return {
    ...data,
    recommendations: normalizedRecs,
    isOfflineComputed: false,
  };
}

/** 校验用户配置的服务器地址（线上强制 HTTPS，仅本机开发允许 HTTP）。 */
export function validateServerUrl(raw: string): { valid: boolean; valueOrError: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { valid: true, valueOrError: DEFAULT_SERVER_URL };
  if (trimmed === 'http://' || trimmed === 'https://') {
    return { valid: false, valueOrError: '请输入完整的域名或地址' };
  }
  const withScheme =
    trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol === 'http:') {
      const h = u.hostname.toLowerCase();
      if (h !== 'localhost' && h !== '127.0.0.1') {
        return { valid: false, valueOrError: '安全策略仅允许本地地址使用 HTTP，线上地址请使用 HTTPS' };
      }
    } else if (u.protocol !== 'https:') {
      return { valid: false, valueOrError: '仅支持 HTTPS 协议地址' };
    }
    return { valid: true, valueOrError: `${u.origin}${u.pathname}`.replace(/\/+$/, '') };
  } catch {
    return { valid: false, valueOrError: 'URL 格式非法，请检查域名与协议' };
  }
}

/** 针对 Cloud Run 缩容至 0 后冷启动偶发 5xx/超时执行一次退避重试。 */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs = 20000,
  retries = 1
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      const transient5xx = resp.status === 500 || resp.status === 502 || resp.status === 503 || resp.status === 504;
      if (!transient5xx || attempt >= retries) {
        return resp;
      }
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt >= retries) throw err;
    }
    await new Promise((r) => setTimeout(r, 1400));
  }
  throw lastErr ?? new Error('网络请求失败');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 构造与后端 _BaseBaziInputModel 完全对齐的生辰请求体（含分钟级 exact_hour / exact_minute）。 */
export function buildBaziPayload(input: BirthInputState): Record<string, unknown> {
  const safeName = (input.userName || '').trim().slice(0, 20) || '缘主';
  const base: Record<string, unknown> = {
    calendar_type: input.calendarType,
    gender: input.gender,
    longitude: input.longitude,
    sect: input.sect,
    user_name: safeName,
    shichen: getShichenName(input.hour),
    exact_hour: input.hour,
    exact_minute: input.minute,
    apply_eot: input.applyEot,
    is_dst: input.isDst,
  };
  if (input.calendarType === 'lunar') {
    base.lunar_year = input.year;
    base.lunar_month = input.month;
    base.lunar_day = input.day;
    base.is_leap_month = input.isLeapMonth;
    base.lunar_hour = getShichenName(input.hour);
  } else {
    base.birth_datetime = `${input.year}-${pad2(input.month)}-${pad2(input.day)}T${pad2(input.hour)}:${pad2(input.minute)}:00`;
  }
  return base;
}

export async function pingServerHealth(
  baseUrl: string
): Promise<{ ok: boolean; message: string; version?: string }> {
  const check = validateServerUrl(baseUrl);
  if (!check.valid) return { ok: false, message: check.valueOrError };
  const start = performance.now();
  try {
    const resp = await fetchWithRetry(`${check.valueOrError}/api/health`, { method: 'GET' }, 18000, 1);
    const ms = Math.round(performance.now() - start);
    if (!resp.ok) {
      return { ok: false, message: `服务返回状态码 HTTP ${resp.status} (${ms}ms)` };
    }
    const json = (await resp.json()) as { version?: string; status?: string };
    const verPart = json.version ? ` · v${json.version}` : '';
    return { ok: true, message: `连接正常 (${ms}ms${verPart})`, version: json.version };
  } catch (e) {
    const msg = e instanceof Error && e.name === 'AbortError' ? '连接超时（云端可能正在冷启动）' : '网络不可达或被拦截';
    return { ok: false, message: msg };
  }
}

export async function fetchDestiny(baseUrl: string, input: BirthInputState): Promise<BaziDestiny> {
  const clean = baseUrl.replace(/\/+$/, '');
  const resp = await fetchWithRetry(`${clean}/api/bazi/destiny`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildBaziPayload(input)),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as Record<string, unknown>;
  return normalizeDestinyResponse(data, input.userName.trim() || '缘主');
}

export async function fetchTodayFortune(
  baseUrl: string,
  input: BirthInputState
): Promise<TodayFortune> {
  const clean = baseUrl.replace(/\/+$/, '');
  const resp = await fetchWithRetry(`${clean}/api/bazi/today-fortune`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildBaziPayload(input)),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as Record<string, unknown>;
  return normalizeTodayFortuneResponse(data);
}

export interface CloudRecommendParams {
  lotteryType: LotteryCode;
  count: number;
  strategy: RecommendStrategy;
  useCustomWeights: boolean;
  wBazi: number;
  wFreq: number;
  wOmission: number;
  lockedPrimary: number[];
  excludedPrimary: number[];
  lockedSecondary: number[];
  excludedSecondary: number[];
}

export async function fetchRecommendation(
  baseUrl: string,
  input: BirthInputState,
  params: CloudRecommendParams
): Promise<RecommendResponse> {
  const clean = baseUrl.replace(/\/+$/, '');
  const body: Record<string, unknown> = {
    ...buildBaziPayload(input),
    lottery_type: params.lotteryType,
    count: params.count,
    strategy: params.strategy,
  };
  if (params.useCustomWeights) {
    body.w_bazi = params.wBazi;
    body.w_freq = params.wFreq;
    body.w_omission = params.wOmission;
  }
  if (params.lockedPrimary.length > 0) body.locked_primary = params.lockedPrimary;
  if (params.excludedPrimary.length > 0) body.excluded_primary = params.excludedPrimary;
  if (params.lockedSecondary.length > 0) body.locked_secondary = params.lockedSecondary;
  if (params.excludedSecondary.length > 0) body.excluded_secondary = params.excludedSecondary;

  const resp = await fetchWithRetry(`${clean}/api/bazi/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as Record<string, unknown>;
  return normalizeRecommendResponse(data);
}

export async function fetchLotteryStats(
  baseUrl: string,
  lotteryType: LotteryCode
): Promise<LotteryStats> {
  const clean = baseUrl.replace(/\/+$/, '');
  const resp = await fetchWithRetry(`${clean}/api/lottery/stats/${lotteryType}`, {
    method: 'GET',
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as LotteryStats;
  return { ...data, isOfflineComputed: false };
}

export async function fetchLotteryHistory(
  baseUrl: string,
  lotteryType: LotteryCode,
  limit = 30
): Promise<DrawRecord[]> {
  const clean = baseUrl.replace(/\/+$/, '');
  const resp = await fetchWithRetry(`${clean}/api/lottery/history/${lotteryType}?page=1&limit=${limit}`, {
    method: 'GET',
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = (await resp.json()) as { records?: DrawRecord[] };
  return (data.records || []).map((r) => ({
    ...r,
    secondary_numbers: r.secondary_numbers || [],
  }));
}
