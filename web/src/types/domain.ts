/** 核心领域模型：与 FastAPI 后端 Pydantic 模型及 Android v1.5.3 完全对齐。 */

export type LotteryCode = 'ssq' | 'dlt' | 'fc3d' | 'qxc';

export type RecommendStrategy = 'balanced' | 'bazi' | 'hot_chase' | 'cold_reversal';

export type ThemeMode = 'dark' | 'light';

export type AiProviderId =
  | 'builtin_classics'
  | 'direct_deepseek'
  | 'direct_gemini'
  | 'direct_openai';

export interface LotteryRuleSpec {
  code: LotteryCode;
  title: string;
  subtitle: string;
  issuingBody: string;
  drawSchedule: string;
  primaryMin: number;
  primaryMax: number;
  primaryCount: number;
  primaryUnique: boolean;
  primarySorted: boolean;
  primaryPadZero: boolean;
  primaryZoneLabel: string;
  secondaryMin?: number;
  secondaryMax?: number;
  secondaryCount: number;
  secondaryUnique: boolean;
  secondarySorted: boolean;
  secondaryPadZero: boolean;
  secondaryZoneLabel?: string;
}

export interface BirthInputState {
  id: string;
  label: string;
  userName: string;
  gender: 'male' | 'female';
  calendarType: 'lunar' | 'solar';
  /** 公历或农历年/月/日（随 calendarType 含义变化） */
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
  hour: number;
  minute: number;
  longitude: number;
  cityName: string;
  sect: 1 | 2;
  applyEot: boolean;
  isDst: boolean;
}

export interface PillarDetail {
  stem: string;
  branch: string;
  pair: string;
  element: string;
  hide_stems: string[];
}

export interface FourPillars {
  year: PillarDetail;
  month: PillarDetail;
  day: PillarDetail;
  hour: PillarDetail;
}

export interface WuxingScores {
  wood: number;
  fire: number;
  earth: number;
  metal: number;
  water: number;
}

export interface NameGridDetail {
  value: number;
  wuxing: string;
  fortune: string;
  meaning: string;
}

export interface NameNumerology {
  name: string;
  surname?: string;
  given_name?: string;
  strokes?: number[];
  total_strokes?: number;
  sancai?: string;
  tian_ge?: NameGridDetail;
  ren_ge?: NameGridDetail;
  di_ge?: NameGridDetail;
  wai_ge?: NameGridDetail;
  zong_ge?: NameGridDetail;
  favorable_elements?: string[];
  summary?: string;
}

export interface DayunDetail {
  gan_zhi: string;
  start_age: number;
  end_age: number;
  start_year: number;
  end_year: number;
  stem_element?: string;
  branch_element?: string;
  is_favorable?: boolean;
}

export interface BaziDestiny {
  solar_datetime: string;
  lunar_datetime: string;
  four_pillars: FourPillars;
  wuxing_scores: WuxingScores;
  wuxing_percentage: Record<string, number>;
  day_master: string;
  day_master_element: string;
  day_master_element_zh: string;
  strength: string;
  strength_level?: string;
  strength_ratio?: number;
  lacking_elements: string[];
  xi_yong_shen: string[];
  ji_shen: string[];
  user_name?: string;
  shichen?: string;
  name_numerology?: NameNumerology | null;
  gender?: string;
  dayun_forward?: boolean;
  dayun_start_age?: number;
  dayun_list?: string[];
  dayun_details?: DayunDetail[];
  calendar_warnings?: string[];
  isOfflineComputed?: boolean;
}

export interface TodayResonance {
  score: number;
  level: string;
  summary: string;
  lucky_color?: string;
  lucky_direction?: string;
  lucky_elements?: string[];
}

export interface TodayFortune {
  solar_date: string;
  solar_datetime: string;
  lunar_date: string;
  ganzhi_year: string;
  ganzhi_month: string;
  ganzhi_day: string;
  ganzhi_hour: string;
  day_nayin: string;
  cai_shen_position: string;
  xi_shen_position: string;
  day_yi: string[];
  day_ji: string[];
  chong_sha: string;
  resonance?: TodayResonance | null;
}

export interface ClassicsEvidence {
  book: string;
  chapter: string;
  quote: string;
  vernacular: string;
  auspicious_numbers: number[];
  category?: string;
}

export interface RecommendationItem {
  bet_index: number;
  primary_numbers: string[];
  secondary_numbers: string[];
  formatted_ticket?: string;
  wuxing_distribution: Record<string, number>;
  score_rationale: string;
  classics_evidence?: ClassicsEvidence | null;
}

export interface RecommendResponse {
  lottery_type: LotteryCode;
  strategy: string;
  recommendations: RecommendationItem[];
  bazi_summary?: Record<string, unknown> | null;
  copy_text?: string;
  user_name?: string;
  today_liuri?: Record<string, unknown> | null;
  isOfflineComputed?: boolean;
}

export interface DrawRecord {
  issue: string;
  draw_date: string;
  primary_numbers: string[];
  secondary_numbers: string[];
  sales_amount?: number;
  pool_amount?: number;
}

export interface NumberStat {
  number: string;
  total_count: number;
  frequency: number;
  hit_rate?: number;
  recent_count: number;
  expected_count: number;
  hot_status: 'hot' | 'warm' | 'cold' | string;
  current_omission: number;
  max_omission: number;
  avg_omission: number;
  desire_index: number;
}

export interface ZoneStat {
  zone_name: string;
  zone_code: string;
  stats: NumberStat[];
}

export interface LotteryStats {
  lottery_type: LotteryCode;
  draws_analyzed: number;
  latest_issue?: string;
  latest_draw_date?: string;
  primary_zone: ZoneStat;
  secondary_zone?: ZoneStat | null;
  isOfflineComputed?: boolean;
}

export interface SavedTicket {
  id: string;
  lotteryType: LotteryCode;
  primaryNumbers: string[];
  secondaryNumbers: string[];
  strategy: string;
  createdAt: number;
  note?: string;
}

export interface PrizeCheckResult {
  issue: string;
  drawDate: string;
  isWon: boolean;
  prizeLevel: string;
  referencePrize: string;
  primaryHitCount: number;
  secondaryHitCount: number;
  matchedPrimaryIndices: number[];
  matchedSecondaryIndices: number[];
}

export interface AiConfig {
  provider: AiProviderId;
  deepseekApiKey: string;
  deepseekBaseUrl: string;
  deepseekModel: string;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
}

export interface ClassicsCorpusChunk {
  id?: number | string;
  book: string;
  chapter: string;
  quote: string;
  vernacular: string;
  auspicious_numbers: number[];
  primary_element?: string;
  category?: string;
}
