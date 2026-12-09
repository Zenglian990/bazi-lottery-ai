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
import { getShichenName } from '../engine/baziEngine';
import { normalizeNameNumerologyFromApi } from '../engine/nameNumerology';
import { DEFAULT_SERVER_URL } from './storage';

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
  const data = (await resp.json()) as BaziDestiny & { name_numerology?: Record<string, unknown> };
  return {
    ...data,
    name_numerology: normalizeNameNumerologyFromApi(
      data.name_numerology,
      input.userName.trim() || '缘主'
    ),
    isOfflineComputed: false,
  };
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
  return (await resp.json()) as TodayFortune;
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
  const data = (await resp.json()) as RecommendResponse;
  return { ...data, isOfflineComputed: false };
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
