import { describe, expect, it } from 'vitest';
import { computeOfflineDestiny, computeOfflineTodayFortune } from '../engine/baziEngine';
import { formatTicketMissSummary, isTicketAwaitingDraw } from '../engine/lotteryRules';
import { analyzeNameNumerology } from '../engine/nameNumerology';
import { computeStatsFromDraws, generateOfflineRecommendations } from '../engine/offlineRecommend';
import { checkTicketPrize } from '../engine/prizeChecker';
import { defaultBirthInput } from '../services/storage';
import type { DrawRecord } from '../types/domain';

describe('八字真太阳时、五格数理与离线排盘引擎', () => {
  it('武汉 114.3°E 11:15 真太阳时精准回拨至巳时（分钟级换辰）', () => {
    const input = {
      ...defaultBirthInput(),
      calendarType: 'solar' as const,
      year: 1995,
      month: 5,
      day: 15,
      hour: 11,
      minute: 15,
      longitude: 114.3,
      cityName: '武汉',
      applyEot: true,
    };
    const d = computeOfflineDestiny(input);
    expect(d.shichen).toBe('巳时');
    expect(d.four_pillars.hour.branch).toBe('巳');
    expect(d.dayun_details && d.dayun_details.length).toBe(8);
  });

  it('姓名五格数理正确处理单姓、复姓与非中文姓名', () => {
    const zeng = analyzeNameNumerology('曾练');
    expect(zeng?.tian_ge?.value).toBe(13);
    expect(zeng?.ren_ge?.value).toBe(20);
    expect(zeng?.zong_ge?.value).toBe(20);

    const compound = analyzeNameNumerology('欧阳明');
    expect(compound?.surname).toBe('欧阳');
    expect(compound?.given_name).toBe('明');

    const english = analyzeNameNumerology('Alice');
    expect(english?.tian_ge).toBeUndefined();
    expect(english?.summary).toContain('非中文汉字');
  });

  it('今日流日黄历与天人感应共振可完全离线推演', () => {
    const d = computeOfflineDestiny(defaultBirthInput());
    const today = computeOfflineTodayFortune(d);
    expect(today.ganzhi_day.length).toBe(2);
    expect(today.cai_shen_position.length).toBeGreaterThan(0);
    expect(today.resonance?.score).toBeGreaterThanOrEqual(60);
  });
});

describe('四大彩种精准对奖、待开奖判定与位置型定胆轮换', () => {
  it('双色球 / 大乐透 / 福彩3D / 七星彩对奖规则精准', () => {
    const ssqDraw: DrawRecord = {
      issue: '2026140',
      draw_date: '2026-12-08',
      primary_numbers: ['01', '05', '12', '18', '24', '33'],
      secondary_numbers: ['09'],
    };
    const ssqTop = checkTicketPrize('ssq', ['01', '05', '12', '18', '24', '33'], ['09'], ssqDraw);
    expect(ssqTop.isWon).toBe(true);
    expect(ssqTop.prizeLevel).toBe('一等奖');

    const ssqSixth = checkTicketPrize('ssq', ['02', '03', '04', '06', '07', '08'], ['09'], ssqDraw);
    expect(ssqSixth.isWon).toBe(true);
    expect(ssqSixth.prizeLevel).toBe('六等奖');

    const fc3dDraw: DrawRecord = {
      issue: '2026330',
      draw_date: '2026-12-08',
      primary_numbers: ['3', '5', '5'],
      secondary_numbers: [],
    };
    const fc3dZ3 = checkTicketPrize('fc3d', ['5', '3', '5'], [], fc3dDraw);
    expect(fc3dZ3.isWon).toBe(true);
    expect(fc3dZ3.prizeLevel).toBe('组选三命中');

    const fc3dMiss = checkTicketPrize('fc3d', ['3', '1', '2'], [], fc3dDraw);
    expect(fc3dMiss.isWon).toBe(false);
    expect(formatTicketMissSummary('fc3d', fc3dMiss.primaryHitCount, fc3dMiss.secondaryHitCount)).toBe(
      '按位命中 1 位'
    );

    const qxcDraw: DrawRecord = {
      issue: '2026140',
      draw_date: '2026-12-08',
      primary_numbers: ['1', '2', '3', '4', '5', '6'],
      secondary_numbers: ['12'],
    };
    const qxcSix = checkTicketPrize('qxc', ['9', '9', '9', '9', '9', '9'], ['12'], qxcDraw);
    expect(qxcSix.isWon).toBe(true);
    expect(qxcSix.prizeLevel).toBe('六等奖');
  });

  it('以 21:30 Asia/Shanghai 为开奖截点精准判定待开奖', () => {
    const afterCutoff = Date.parse('2026-12-08T21:45:00+08:00');
    const beforeCutoff = Date.parse('2026-12-08T20:10:00+08:00');
    expect(isTicketAwaitingDraw(afterCutoff, '2026-12-08')).toBe(true);
    expect(isTicketAwaitingDraw(beforeCutoff, '2026-12-08')).toBe(false);
  });

  it('福彩3D 极窄空间定胆 3 且仅留 {3, 5} 时完整轮换展开 7 种全位次排列', () => {
    const destiny = computeOfflineDestiny(defaultBirthInput());
    const resp = generateOfflineRecommendations({
      lotteryType: 'fc3d',
      destiny,
      strategy: 'balanced',
      count: 7,
      lockedPrimary: [3],
      excludedPrimary: [0, 1, 2, 4, 6, 7, 8, 9],
    });
    expect(resp.recommendations.length).toBe(7);
    const uniqueLines = new Set(resp.recommendations.map((r) => r.primary_numbers.join('')));
    expect(uniqueLines.size).toBe(7);
    // 确认定胆 3 出现在百/十/个各个位次，没有被焊死百位
    const positionsOf3 = new Set<number>();
    for (const item of resp.recommendations) {
      item.primary_numbers.forEach((d, idx) => {
        if (d === '3') positionsOf3.add(idx);
      });
    }
    expect(positionsOf3.size).toBe(3);
  });

  it('离线统计引擎正确计算主/后区冷热与遗漏', () => {
    const draws: DrawRecord[] = [
      { issue: '102', draw_date: '2026-12-08', primary_numbers: ['01', '02', '03', '04', '05', '06'], secondary_numbers: ['07'] },
      { issue: '101', draw_date: '2026-12-06', primary_numbers: ['01', '10', '11', '12', '13', '14'], secondary_numbers: ['08'] },
    ];
    const st = computeStatsFromDraws('ssq', draws);
    expect(st.draws_analyzed).toBe(2);
    expect(st.primary_zone.stats.length).toBe(33);
    expect(st.secondary_zone?.stats.length).toBe(16);
    const ball01 = st.primary_zone.stats.find((x) => x.number === '01');
    expect(ball01?.total_count).toBe(2);
    expect(ball01?.current_omission).toBe(0);
  });
});
