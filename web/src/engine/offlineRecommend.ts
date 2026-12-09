import classicsCorpusRaw from '../data/classicsCorpus.json';
import type {
  BaziDestiny,
  ClassicsCorpusChunk,
  ClassicsEvidence,
  DrawRecord,
  LotteryCode,
  LotteryStats,
  NumberStat,
  RecommendationItem,
  RecommendResponse,
  RecommendStrategy,
} from '../types/domain';
import { getHetuElementZh } from './baziEngine';
import { formatBallNumber, formatTicketLine, LOTTERY_RULES, STRATEGY_LIST } from './lotteryRules';

const CLASSICS_CORPUS = classicsCorpusRaw as ClassicsCorpusChunk[];

let cachedSeedData: Record<LotteryCode, DrawRecord[]> | null = null;

/** 按需从 public/seed_lottery_data.json 异步载入离线历史开奖种子数据（不膨胀首屏主 JS 包）。 */
export async function loadOfflineSeedData(): Promise<Record<LotteryCode, DrawRecord[]>> {
  if (cachedSeedData) return cachedSeedData;
  try {
    const resp = await fetch('./seed_lottery_data.json');
    if (resp.ok) {
      const json = (await resp.json()) as Record<LotteryCode, DrawRecord[]>;
      cachedSeedData = json;
      return json;
    }
  } catch {
    // 测试环境或极端断网回退为空
  }
  return { ssq: [], dlt: [], fc3d: [], qxc: [] };
}

/** 根据历史开奖记录，按后端 lottery_stats.py 同一口径计算冷/热/温频次与遗漏热力指标。 */
export function computeStatsFromDraws(lotteryType: LotteryCode, draws: DrawRecord[]): LotteryStats {
  const spec = LOTTERY_RULES[lotteryType];
  const n = draws.length;
  const recentWindow = Math.min(30, n);

  const computeZone = (
    minVal: number,
    maxVal: number,
    pickCount: number,
    isSecondary: boolean,
    zoneName: string,
    zoneCode: string
  ) => {
    const domainSize = maxVal - minVal + 1;
    const expectedRecent = recentWindow > 0 ? (recentWindow * pickCount) / domainSize : 1;
    const stats: NumberStat[] = [];

    for (let num = minVal; num <= maxVal; num++) {
      const formatted = formatBallNumber(num, lotteryType, isSecondary);
      let totalCount = 0;
      let distinctDraws = 0;
      let recentCount = 0;
      let currentOmission = n;
      let foundCurrent = false;
      let maxOmission = 0;
      let gap = 0;

      for (let i = 0; i < n; i++) {
        const arr = isSecondary ? draws[i].secondary_numbers || [] : draws[i].primary_numbers || [];
        let hitsInDraw = 0;
        for (const token of arr) {
          if (parseInt(token, 10) === num) hitsInDraw++;
        }
        if (hitsInDraw > 0) {
          totalCount += hitsInDraw;
          distinctDraws++;
          if (i < recentWindow) recentCount += hitsInDraw;
          if (!foundCurrent) {
            currentOmission = i;
            foundCurrent = true;
          }
          if (gap > maxOmission) maxOmission = gap;
          gap = 0;
        } else {
          gap++;
        }
      }
      if (gap > maxOmission) maxOmission = gap;

      const avgOmission = n > 0 ? (n - distinctDraws) / (distinctDraws + 1) : 1;
      const desireIndex = avgOmission > 0 ? currentOmission / avgOmission : 0;
      let hotStatus: 'hot' | 'warm' | 'cold' = 'warm';
      if (recentCount >= expectedRecent * 1.25) hotStatus = 'hot';
      else if (recentCount <= expectedRecent * 0.75) hotStatus = 'cold';

      stats.push({
        number: formatted,
        total_count: totalCount,
        frequency: n > 0 ? Number((totalCount / n).toFixed(4)) : 0,
        hit_rate: n > 0 ? Number((distinctDraws / n).toFixed(4)) : 0,
        recent_count: recentCount,
        expected_count: Number(expectedRecent.toFixed(2)),
        hot_status: hotStatus,
        current_omission: currentOmission,
        max_omission: maxOmission,
        avg_omission: Number(avgOmission.toFixed(2)),
        desire_index: Number(desireIndex.toFixed(2)),
      });
    }

    return { zone_name: zoneName, zone_code: zoneCode, stats };
  };

  const primaryZone = computeZone(
    spec.primaryMin,
    spec.primaryMax,
    spec.primaryCount,
    false,
    spec.primaryZoneLabel,
    'primary'
  );

  const secondaryZone =
    spec.secondaryCount > 0 && spec.secondaryMin !== undefined && spec.secondaryMax !== undefined
      ? computeZone(
          spec.secondaryMin,
          spec.secondaryMax,
          spec.secondaryCount,
          true,
          spec.secondaryZoneLabel || '后区',
          'secondary'
        )
      : null;

  return {
    lottery_type: lotteryType,
    draws_analyzed: n,
    latest_issue: draws[0]?.issue,
    latest_draw_date: draws[0]?.draw_date,
    primary_zone: primaryZone,
    secondary_zone: secondaryZone,
    isOfflineComputed: true,
  };
}

/** 匹配古籍典籍印证（与后端 yijing_rag_service.py 同口径：严格取真实票面交集数字）。 */
export function matchClassicsEvidence(
  primaryNumbers: string[],
  favorableElements: string[],
  ticketIndex = 0
): ClassicsEvidence {
  const numSet = new Set(primaryNumbers.map((x) => parseInt(x, 10)).filter((n) => !Number.isNaN(n)));
  const favSet = new Set(favorableElements);
  const categories = ['hexagram', 'qimen', 'tiao_hou', 'meihua'];
  const targetCat = categories[ticketIndex % categories.length];

  const scoreChunk = (c: ClassicsCorpusChunk): [number, number] => {
    let overlap = 0;
    for (const n of c.auspicious_numbers || []) {
      if (numSet.has(n)) overlap++;
    }
    const elemBonus = c.primary_element && favSet.has(c.primary_element) ? 2 : 0;
    return [overlap + elemBonus, overlap];
  };

  let best: ClassicsCorpusChunk | null = null;
  let bestScore: [number, number] = [-1, -1];

  for (const chunk of CLASSICS_CORPUS) {
    if (chunk.category === targetCat) {
      const sc = scoreChunk(chunk);
      if (sc[0] > bestScore[0] || (sc[0] === bestScore[0] && sc[1] > bestScore[1])) {
        bestScore = sc;
        best = chunk;
      }
    }
  }
  if (!best || bestScore[0] <= 0) {
    for (const chunk of CLASSICS_CORPUS) {
      const sc = scoreChunk(chunk);
      if (sc[0] > bestScore[0] || (sc[0] === bestScore[0] && sc[1] > bestScore[1])) {
        bestScore = sc;
        best = chunk;
      }
    }
  }
  const picked = best ?? CLASSICS_CORPUS[0];
  const matched = Array.from(
    new Set((picked?.auspicious_numbers || []).filter((n) => numSet.has(n)))
  ).sort((a, b) => a - b);

  return {
    book: picked?.book?.startsWith('《') ? picked.book : `《${picked?.book || '周易'}》`,
    chapter: picked?.chapter || '大有卦第十四',
    quote: picked?.quote || '火在天上，大有。君子以遏恶扬善，顺天休命。',
    vernacular: picked?.vernacular || '顺应天地数理节律，平衡刚柔，理性参详。',
    auspicious_numbers: matched,
    category: picked?.category || 'hexagram',
  };
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function weightedPickOne(candidates: number[], weightMap: Map<number, number>): number {
  let total = 0;
  for (const c of candidates) total += Math.max(0.05, weightMap.get(c) ?? 1);
  let r = Math.random() * total;
  for (const c of candidates) {
    r -= Math.max(0.05, weightMap.get(c) ?? 1);
    if (r <= 0) return c;
  }
  return candidates[candidates.length - 1];
}

export interface OfflineRecommendOptions {
  lotteryType: LotteryCode;
  destiny: BaziDestiny;
  stats?: LotteryStats | null;
  strategy: RecommendStrategy;
  count: number;
  useCustomWeights?: boolean;
  wBazi?: number;
  wFreq?: number;
  wOmission?: number;
  lockedPrimary?: number[];
  excludedPrimary?: number[];
  lockedSecondary?: number[];
  excludedSecondary?: number[];
  userName?: string;
}

/**
 * 端侧智能加权选号引擎（支持定胆杀号、福彩3D/七星彩全位次定胆洗牌与极窄空间轮换全排列兜底，对齐后端 v1.5.2）。
 */
export function generateOfflineRecommendations(opts: OfflineRecommendOptions): RecommendResponse {
  const spec = LOTTERY_RULES[opts.lotteryType];
  const stratMeta = STRATEGY_LIST.find((s) => s.id === opts.strategy) ?? STRATEGY_LIST[0];
  const wb = opts.useCustomWeights && opts.wBazi !== undefined ? opts.wBazi : stratMeta.weights.bazi;
  const wf = opts.useCustomWeights && opts.wFreq !== undefined ? opts.wFreq : stratMeta.weights.freq;
  const wo = opts.useCustomWeights && opts.wOmission !== undefined ? opts.wOmission : stratMeta.weights.omission;
  const wSum = Math.max(1, wb + wf + wo);
  const normB = wb / wSum;
  const normF = wf / wSum;
  const normO = wo / wSum;

  const xiSet = new Set(opts.destiny.xi_yong_shen || []);
  const jiSet = new Set(opts.destiny.ji_shen || []);

  const buildWeightMap = (
    minVal: number,
    maxVal: number,
    zoneStats?: NumberStat[]
  ): Map<number, number> => {
    const statByNum = new Map<number, NumberStat>();
    for (const st of zoneStats || []) {
      statByNum.set(parseInt(st.number, 10), st);
    }
    const map = new Map<number, number>();
    for (let n = minVal; n <= maxVal; n++) {
      const elemZh = getHetuElementZh(n);
      const baziScore = xiSet.has(elemZh) ? 1.0 : jiSet.has(elemZh) ? 0.35 : 0.65;
      const st = statByNum.get(n);
      const freqScore = st ? Math.min(1, st.frequency * 4 + 0.2) : 0.5;
      const omisScore = st ? Math.min(1, st.desire_index / 2.2) : 0.5;
      map.set(n, Math.max(0.08, baziScore * normB + freqScore * normF + omisScore * normO));
    }
    return map;
  };

  const pWeights = buildWeightMap(spec.primaryMin, spec.primaryMax, opts.stats?.primary_zone.stats);
  const sWeights =
    spec.secondaryCount > 0 && spec.secondaryMin !== undefined && spec.secondaryMax !== undefined
      ? buildWeightMap(spec.secondaryMin, spec.secondaryMax, opts.stats?.secondary_zone?.stats)
      : new Map<number, number>();

  const sampleZone = (
    minVal: number,
    maxVal: number,
    pickCount: number,
    unique: boolean,
    sortedOut: boolean,
    weights: Map<number, number>,
    locked: number[],
    excluded: number[]
  ): number[] => {
    const exSet = new Set(excluded);
    const validLocked = locked.filter((n) => n >= minVal && n <= maxVal && !exSet.has(n));
    const chosen: number[] = [];
    for (const lk of validLocked) {
      if (chosen.length < pickCount && (!unique || !chosen.includes(lk))) {
        chosen.push(lk);
      }
    }
    const pool: number[] = [];
    for (let n = minVal; n <= maxVal; n++) {
      if (!exSet.has(n)) pool.push(n);
    }
    const fallbackPool: number[] = [];
    for (let n = minVal; n <= maxVal; n++) fallbackPool.push(n);

    while (chosen.length < pickCount) {
      let avail = unique ? pool.filter((n) => !chosen.includes(n)) : pool;
      if (avail.length === 0) {
        avail = unique ? fallbackPool.filter((n) => !chosen.includes(n)) : fallbackPool;
      }
      chosen.push(weightedPickOne(avail, weights));
    }

    if (sortedOut) {
      chosen.sort((a, b) => a - b);
    } else if (validLocked.length > 0) {
      // 位置型彩种（福彩3D / 七星彩）定胆后随机打散位次，避免永远焊死百位
      shuffleInPlace(chosen);
    }
    return chosen;
  };

  const targetCount = Math.max(1, Math.min(20, opts.count));
  const seenKeys = new Set<string>();
  const recommendations: RecommendationItem[] = [];

  const pushBet = (pNums: number[], sNums: number[]) => {
    const key = `${pNums.join(',')}|${sNums.join(',')}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);

    const pStr = pNums.map((n) => formatBallNumber(n, opts.lotteryType, false));
    const sStr = sNums.map((n) => formatBallNumber(n, opts.lotteryType, true));
    const dist: Record<string, number> = { 金: 0, 木: 0, 水: 0, 火: 0, 土: 0 };
    for (const n of [...pNums, ...sNums]) {
      const e = getHetuElementZh(n);
      dist[e] = (dist[e] || 0) + 1;
    }
    const betIdx = recommendations.length + 1;
    const classics = matchClassicsEvidence(pStr, opts.destiny.xi_yong_shen || [], betIdx - 1);
    const activeElems = Object.entries(dist)
      .filter(([, c]) => c > 0)
      .map(([k, c]) => `${k}${c}`)
      .join('·');

    recommendations.push({
      bet_index: betIdx,
      primary_numbers: pStr,
      secondary_numbers: sStr,
      formatted_ticket: formatTicketLine(opts.lotteryType, pStr, sStr),
      wuxing_distribution: dist,
      score_rationale: `${stratMeta.label}策略：契合喜用【${(opts.destiny.xi_yong_shen || []).join('、') || '平衡'}】，全票河图分布 ${activeElems}。`,
      classics_evidence: classics,
    });
    return true;
  };

  let attempts = 0;
  while (recommendations.length < targetCount && attempts < targetCount * 40) {
    attempts++;
    const pNums = sampleZone(
      spec.primaryMin,
      spec.primaryMax,
      spec.primaryCount,
      spec.primaryUnique,
      spec.primarySorted,
      pWeights,
      opts.lockedPrimary || [],
      opts.excludedPrimary || []
    );
    const sNums =
      spec.secondaryCount > 0 && spec.secondaryMin !== undefined && spec.secondaryMax !== undefined
        ? sampleZone(
            spec.secondaryMin,
            spec.secondaryMax,
            spec.secondaryCount,
            spec.secondaryUnique,
            spec.secondarySorted,
            sWeights,
            opts.lockedSecondary || [],
            opts.excludedSecondary || []
          )
        : [];
    pushBet(pNums, sNums);
  }

  // 极窄空间位置型轮换兜底（例如福彩3D 仅剩 2 个候选数字并定胆 1 个时，完整展开循环左移与合法排列）
  if (!spec.primarySorted && recommendations.length < targetCount) {
    const exSet = new Set(opts.excludedPrimary || []);
    const avail: number[] = [];
    for (let n = spec.primaryMin; n <= spec.primaryMax; n++) {
      if (!exSet.has(n)) avail.push(n);
    }
    const required = (opts.lockedPrimary || []).filter((n) => avail.includes(n));
    if (avail.length > 0 && avail.length <= 4 && spec.primaryCount <= 6) {
      const enumerate = (prefix: number[]) => {
        if (recommendations.length >= targetCount) return;
        if (prefix.length === spec.primaryCount) {
          if (required.every((r) => prefix.includes(r))) {
            const sNums =
              spec.secondaryCount > 0 && spec.secondaryMin !== undefined && spec.secondaryMax !== undefined
                ? sampleZone(
                    spec.secondaryMin,
                    spec.secondaryMax,
                    spec.secondaryCount,
                    spec.secondaryUnique,
                    spec.secondarySorted,
                    sWeights,
                    opts.lockedSecondary || [],
                    opts.excludedSecondary || []
                  )
                : [];
            pushBet([...prefix], sNums);
          }
          return;
        }
        for (const digit of avail) {
          prefix.push(digit);
          enumerate(prefix);
          prefix.pop();
          if (recommendations.length >= targetCount) return;
        }
      };
      enumerate([]);
    }
  }

  const copyText = recommendations
    .map((r) => `第${r.bet_index}注: ${r.formatted_ticket}`)
    .join('\n');

  return {
    lottery_type: opts.lotteryType,
    strategy: opts.strategy,
    recommendations,
    copy_text: copyText,
    user_name: opts.userName || opts.destiny.user_name || '缘主',
    isOfflineComputed: true,
  };
}
