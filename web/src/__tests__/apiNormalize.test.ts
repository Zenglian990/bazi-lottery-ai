import { describe, expect, it } from 'vitest';
import {
  normalizeDestinyResponse,
  normalizeRecommendResponse,
  normalizeTodayFortuneResponse,
} from '../services/apiClient';

describe('线上 Cloud Run 真实 JSON 契约规范化与空值防崩溃回归测试', () => {
  it('福彩3D 后端返回 secondary_numbers: null 时自动归一化为空数组且五行分布转中文', () => {
    const raw = {
      lottery_type: 'fc3d',
      strategy: 'balanced',
      recommendations: [
        {
          bet_index: 1,
          primary_numbers: ['3', '8', '8'],
          secondary_numbers: null,
          formatted_ticket: '3 8 8',
          wuxing_distribution: { wood: 3, fire: 0, earth: 0, metal: 0, water: 0 },
          score_rationale: '测验理由',
          classics_evidence: {
            book: '《周易》',
            chapter: '风天小畜',
            quote: '大象曰...',
            vernacular: '白话...',
            auspicious_numbers: [3, 8],
          },
        },
      ],
    };
    const norm = normalizeRecommendResponse(raw);
    expect(norm.recommendations[0].secondary_numbers).toEqual([]);
    expect(norm.recommendations[0].wuxing_distribution['木']).toBe(3);
    expect(norm.recommendations[0].wuxing_distribution['wood']).toBeUndefined();
  });

  it('today-fortune 后端 resonance_score(0.88)/resonance_level/description 映射为百分制与摘要', () => {
    const raw = {
      solar_date: '2026-12-09',
      solar_datetime: '2026-12-09 16:00:00',
      lunar_date: '丙午年 冬月初一',
      ganzhi_year: '丙午',
      ganzhi_month: '庚子',
      ganzhi_day: '丁巳',
      ganzhi_hour: '戊申',
      day_nayin: '沙中土',
      cai_shen_position: '正西',
      xi_shen_position: '正南',
      day_yi: ['祈福'],
      day_ji: ['动土'],
      chong_sha: '冲猪 煞东',
      resonance: {
        resonance_score: 0.88,
        resonance_level: '大吉',
        harmonious_elements: ['火'],
        description: '今日流日丁巳(火火)，直合喜用神。',
      },
    };
    const norm = normalizeTodayFortuneResponse(raw);
    expect(norm.resonance?.score).toBe(88);
    expect(norm.resonance?.level).toBe('大吉');
    expect(norm.resonance?.summary).toContain('今日流日丁巳');
    expect(norm.resonance?.lucky_elements).toEqual(['火']);
  });

  it('destiny 后端 dayun_details 自动补齐天干地支五行属性与喜用标记，并兼容 name_numerology.user_name', () => {
    const raw = {
      solar_datetime: '1990-08-15 08:30:00',
      lunar_datetime: '1990年六月廿五',
      four_pillars: {
        year: { stem: '庚', branch: '午', pair: '庚午', element: '金火', hide_stems: ['丁', '己'] },
        month: { stem: '甲', branch: '申', pair: '甲申', element: '木金', hide_stems: ['庚', '壬', '戊'] },
        day: { stem: '庚', branch: '子', pair: '庚子', element: '金水', hide_stems: ['癸'] },
        hour: { stem: '庚', branch: '辰', pair: '庚辰', element: '金土', hide_stems: ['戊', '乙', '癸'] },
      },
      wuxing_scores: { wood: 12, fire: 10, earth: 15, metal: 50, water: 23 },
      wuxing_percentage: { wood: 0.1, fire: 0.1, earth: 0.14, metal: 0.45, water: 0.21 },
      day_master: '庚',
      day_master_element: 'metal',
      day_master_element_zh: '金',
      strength: '身强',
      lacking_elements: [],
      xi_yong_shen: ['木', '火'],
      ji_shen: ['金', '土'],
      dayun_details: [{ gan_zhi: '乙酉', start_age: 9, end_age: 18, start_year: 1998, end_year: 2007 }],
      name_numerology: {
        user_name: '曾先生',
        tian_ge: { value: 13, element: '火', fortune: '大吉', description: '大吉' },
        ren_ge: { value: 22, element: '木', fortune: '凶', description: '秋草逢霜' },
        zong_ge: { value: 27, element: '金', fortune: '半吉', description: '半吉' },
      },
    };
    const norm = normalizeDestinyResponse(raw, '缘主');
    expect(norm.dayun_details?.[0].stem_element).toBe('木');
    expect(norm.dayun_details?.[0].branch_element).toBe('金');
    expect(norm.dayun_details?.[0].is_favorable).toBe(true);
    expect(norm.name_numerology?.name).toBe('曾先生');
  });
});
