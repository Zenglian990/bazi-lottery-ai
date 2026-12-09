import type { LotteryCode, LotteryRuleSpec, RecommendStrategy } from '../types/domain';

/** 中国官方四大彩种现行规则常量（与后端 lottery_rules.py 与 Android LotteryType.kt 100% 对齐）。 */
export const LOTTERY_RULES: Record<LotteryCode, LotteryRuleSpec> = {
  ssq: {
    code: 'ssq',
    title: '双色球',
    subtitle: '6红 (01-33) + 1蓝 (01-16)',
    issuingBody: '中国福利彩票',
    drawSchedule: '每周二、四、日 21:15 开奖',
    primaryMin: 1,
    primaryMax: 33,
    primaryCount: 6,
    primaryUnique: true,
    primarySorted: true,
    primaryPadZero: true,
    primaryZoneLabel: '红球区',
    secondaryMin: 1,
    secondaryMax: 16,
    secondaryCount: 1,
    secondaryUnique: true,
    secondarySorted: true,
    secondaryPadZero: true,
    secondaryZoneLabel: '蓝球区',
  },
  dlt: {
    code: 'dlt',
    title: '大乐透',
    subtitle: '5前区 (01-35) + 2后区 (01-12)',
    issuingBody: '中国体育彩票',
    drawSchedule: '每周一、三、六 21:25 开奖',
    primaryMin: 1,
    primaryMax: 35,
    primaryCount: 5,
    primaryUnique: true,
    primarySorted: true,
    primaryPadZero: true,
    primaryZoneLabel: '前区',
    secondaryMin: 1,
    secondaryMax: 12,
    secondaryCount: 2,
    secondaryUnique: true,
    secondarySorted: true,
    secondaryPadZero: true,
    secondaryZoneLabel: '后区',
  },
  fc3d: {
    code: 'fc3d',
    title: '福彩3D',
    subtitle: '3位数字 (百/十/个位 0-9)',
    issuingBody: '中国福利彩票',
    drawSchedule: '每日 21:15 开奖',
    primaryMin: 0,
    primaryMax: 9,
    primaryCount: 3,
    primaryUnique: false,
    primarySorted: false,
    primaryPadZero: false,
    primaryZoneLabel: '百十个位',
    secondaryCount: 0,
    secondaryUnique: false,
    secondarySorted: false,
    secondaryPadZero: false,
  },
  qxc: {
    code: 'qxc',
    title: '七星彩',
    subtitle: '前6位 (0-9) + 第7位 (0-14)',
    issuingBody: '中国体育彩票',
    drawSchedule: '每周二、五、日 21:25 开奖',
    primaryMin: 0,
    primaryMax: 9,
    primaryCount: 6,
    primaryUnique: false,
    primarySorted: false,
    primaryPadZero: false,
    primaryZoneLabel: '前6位',
    secondaryMin: 0,
    secondaryMax: 14,
    secondaryCount: 1,
    secondaryUnique: true,
    secondarySorted: false,
    secondaryPadZero: false,
    secondaryZoneLabel: '第7位',
  },
};

export const LOTTERY_ORDER: LotteryCode[] = ['ssq', 'dlt', 'fc3d', 'qxc'];

export interface StrategyMeta {
  id: RecommendStrategy;
  label: string;
  desc: string;
  weights: { bazi: number; freq: number; omission: number };
}

export const STRATEGY_LIST: StrategyMeta[] = [
  {
    id: 'balanced',
    label: '易数均衡',
    desc: '命理喜用 40% + 历史频次 35% + 遗漏补位 25%',
    weights: { bazi: 40, freq: 35, omission: 25 },
  },
  {
    id: 'bazi',
    label: '纯命理主导',
    desc: '喜用神河图洛书 75% + 统计辅助 25%',
    weights: { bazi: 75, freq: 15, omission: 10 },
  },
  {
    id: 'hot_chase',
    label: '追热顺势',
    desc: '高频热号 60% + 命理喜用 25% + 遗漏 15%',
    weights: { bazi: 25, freq: 60, omission: 15 },
  },
  {
    id: 'cold_reversal',
    label: '抄底回补',
    desc: '高遗漏冷号 60% + 命理喜用 25% + 频次 15%',
    weights: { bazi: 25, freq: 15, omission: 60 },
  },
];

export function formatBallNumber(
  num: number | string,
  lotteryType: LotteryCode,
  isSecondary = false
): string {
  const n = typeof num === 'number' ? num : parseInt(String(num).trim(), 10);
  if (Number.isNaN(n)) return String(num);
  const spec = LOTTERY_RULES[lotteryType];
  const pad = isSecondary ? spec.secondaryPadZero : spec.primaryPadZero;
  return pad ? String(n).padStart(2, '0') : String(n);
}

export function formatTicketLine(
  lotteryType: LotteryCode,
  primary: string[],
  secondary: string[] = []
): string {
  const p = primary.map((x) => formatBallNumber(x, lotteryType, false)).join(' ');
  if (secondary.length === 0) return p;
  const s = secondary.map((x) => formatBallNumber(x, lotteryType, true)).join(' ');
  return `${p} + ${s}`;
}

/**
 * 判断某注收藏票据是否晚于最新开奖期截点（21:30 Asia/Shanghai），若是则标为「待开奖」。
 * 与 Android v1.5.2 RecommendScreen.isTicketAwaitingDraw 规则 100% 一致。
 */
export function isTicketAwaitingDraw(
  ticketTimestampMillis: number,
  latestDrawDate?: string | null
): boolean {
  if (!latestDrawDate || !/^\d{4}-\d{2}-\d{2}$/.test(latestDrawDate.trim())) {
    return false;
  }
  const cutoffUtcMs = Date.parse(`${latestDrawDate.trim()}T21:30:00+08:00`);
  if (Number.isNaN(cutoffUtcMs)) return false;
  return ticketTimestampMillis > cutoffUtcMs;
}

/**
 * 格式化未中奖命中摘要（福彩3D无后区不显示 "+0"）。
 */
export function formatTicketMissSummary(
  lotteryType: LotteryCode,
  primaryHitCount: number,
  secondaryHitCount: number
): string {
  if (lotteryType === 'fc3d') {
    return `按位命中 ${primaryHitCount} 位`;
  }
  if (lotteryType === 'qxc') {
    return `前6位按位中 ${primaryHitCount} + 第7位中 ${secondaryHitCount}`;
  }
  return `命中 ${primaryHitCount}+${secondaryHitCount}`;
}

export function formatYuan(amount?: number | null): string {
  if (!amount || amount <= 0) return '--';
  if (amount >= 100_000_000) {
    return `${(amount / 100_000_000).toFixed(2)} 亿元`;
  }
  if (amount >= 10_000) {
    return `${(amount / 10_000).toFixed(1)} 万元`;
  }
  return `${amount.toLocaleString('zh-CN')} 元`;
}
