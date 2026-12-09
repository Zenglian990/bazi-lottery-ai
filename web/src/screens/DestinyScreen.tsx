import React from 'react';
import { Calendar, Compass, Flame, Layers, Sparkles, UserCheck } from 'lucide-react';
import type { BaziDestiny, PillarDetail, TodayFortune } from '../types/domain';
import { WuxingRadar } from '../components/WuxingRadar';

interface DestinyScreenProps {
  destiny: BaziDestiny;
  todayFortune: TodayFortune;
  onGoBirthTab: () => void;
}

const ELEMENT_COLOR_MAP: Record<string, string> = {
  金: 'var(--el-metal)',
  木: 'var(--el-wood)',
  水: 'var(--el-water)',
  火: 'var(--el-fire)',
  土: 'var(--el-earth)',
};

function getElemColor(el: string): string {
  return ELEMENT_COLOR_MAP[el] || 'var(--accent-gold)';
}

/** Tab 1：命盘格局（今日流日黄历共振 + 四柱排盘 + 五行雷达图 + 八步大运 + 姓名五格数理）。 */
export const DestinyScreen: React.FC<DestinyScreenProps> = ({
  destiny,
  todayFortune,
  onGoBirthTab,
}) => {
  const pillars: Array<{ title: string; detail: PillarDetail }> = [
    { title: '年柱', detail: destiny.four_pillars.year },
    { title: '月柱', detail: destiny.four_pillars.month },
    { title: '日柱(元神)', detail: destiny.four_pillars.day },
    { title: '时柱', detail: destiny.four_pillars.hour },
  ];

  const nm = destiny.name_numerology;
  const grids = nm
    ? [
        { label: '天格', data: nm.tian_ge },
        { label: '人格', data: nm.ren_ge },
        { label: '地格', data: nm.di_ge },
        { label: '外格', data: nm.wai_ge },
        { label: '总格', data: nm.zong_ge },
      ].filter((g) => g.data)
    : [];

  return (
    <>
      {/* 1. 今日流日黄历与天人感应共振 */}
      <div className="card card-highlight">
        <div className="card-header" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
          <span className="card-title">
            <Compass size={17} style={{ color: 'var(--accent-gold)' }} />
            今日流日与天人共振
          </span>
          {todayFortune.resonance && (
            <span
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 800,
                background: 'var(--accent-gold-bg)',
                color: 'var(--accent-gold)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              契合 {todayFortune.resonance.score} · {todayFortune.resonance.level}
            </span>
          )}
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
          {todayFortune.solar_date} · {todayFortune.lunar_date} · 流日{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{todayFortune.ganzhi_day}</strong>（{todayFortune.day_nayin}）
        </div>

        {todayFortune.resonance?.summary && (
          <div
            style={{
              fontSize: 13,
              lineHeight: 1.65,
              padding: '9px 11px',
              borderRadius: 12,
              background: 'var(--surface-variant)',
              marginBottom: 10,
            }}
          >
            {todayFortune.resonance.summary}
          </div>
        )}

        <div className="grid-2" style={{ fontSize: 12 }}>
          <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--bg-elevated)' }}>
            <span style={{ color: 'var(--text-muted)' }}>财神方位：</span>
            <strong style={{ color: 'var(--accent-gold)' }}>{todayFortune.cai_shen_position}</strong>
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--bg-elevated)' }}>
            <span style={{ color: 'var(--text-muted)' }}>喜神方位：</span>
            <strong style={{ color: 'var(--accent-red)' }}>{todayFortune.xi_shen_position}</strong>
          </div>
        </div>

        <div style={{ marginTop: 9, fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {todayFortune.day_yi.length > 0 && (
            <div>
              <strong style={{ color: 'var(--accent-green)' }}>宜：</strong>
              {todayFortune.day_yi.join('、')}
            </div>
          )}
          {todayFortune.day_ji.length > 0 && (
            <div>
              <strong style={{ color: 'var(--accent-red)' }}>忌：</strong>
              {todayFortune.day_ji.join('、')}
            </div>
          )}
          <div style={{ color: 'var(--text-muted)' }}>{todayFortune.chong_sha}</div>
        </div>
      </div>

      {/* 2. 四柱八字排盘 */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <Sparkles size={17} style={{ color: 'var(--accent-gold)' }} />
              {destiny.user_name || '缘主'} · {destiny.gender === 'female' ? '坤造(女)' : '乾造(男)'}四柱排盘
            </div>
            <div className="card-subtitle" style={{ marginTop: 2 }}>
              {destiny.lunar_datetime}
            </div>
          </div>
          <button className="btn-ghost-gold" onClick={onGoBirthTab}>
            <Calendar size={13} />
            改生辰
          </button>
        </div>

        <div className="grid-4">
          {pillars.map(({ title, detail }) => {
            const stemEl = detail.element?.[0] || '金';
            const branchEl = detail.element?.[1] || '土';
            return (
              <div
                key={title}
                style={{
                  padding: '10px 6px',
                  borderRadius: 14,
                  background: 'var(--bg-elevated)',
                  border: title.includes('日柱') ? '1px solid var(--outline-strong)' : '0.5px solid var(--outline)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>{title}</div>
                <div style={{ fontSize: 22, fontWeight: 900, color: getElemColor(stemEl), lineHeight: 1.2 }}>
                  {detail.stem}
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, color: getElemColor(branchEl), lineHeight: 1.25 }}>
                  {detail.branch}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 5 }}>{detail.element}</div>
                {detail.hide_stems.length > 0 && (
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
                    藏 {detail.hide_stems.join(' ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {destiny.calendar_warnings && destiny.calendar_warnings.length > 0 && (
          <div className="banner-info" style={{ marginTop: 10 }}>
            {destiny.calendar_warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}
      </div>

      {/* 3. 五行 110 分能量雷达与喜用神格局 */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">
            <Flame size={17} style={{ color: 'var(--accent-gold)' }} />
            五行能量格局 · {destiny.strength_level || destiny.strength}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            日主 <strong style={{ color: getElemColor(destiny.day_master_element_zh) }}>{destiny.day_master}{destiny.day_master_element_zh}</strong>
          </span>
        </div>

        <WuxingRadar scores={destiny.wuxing_scores} />

        <div className="grid-2" style={{ marginTop: 10 }}>
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--accent-gold-bg)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 4 }}>喜用神（宜补助）</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent-gold)' }}>
              {destiny.xi_yong_shen.join(' · ') || '均衡'}
            </div>
          </div>
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--accent-red-bg)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 4 }}>忌神（宜回避）</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent-red)' }}>
              {destiny.ji_shen.join(' · ') || '无明显忌神'}
            </div>
          </div>
        </div>

        {destiny.lacking_elements.length > 0 && (
          <div style={{ marginTop: 9, fontSize: 12, color: 'var(--text-secondary)' }}>
            五行偏缺：<strong style={{ color: 'var(--accent-indigo)' }}>{destiny.lacking_elements.join('、')}</strong>
          </div>
        )}
      </div>

      {/* 4. 八步大运时间轴 */}
      {destiny.dayun_details && destiny.dayun_details.length > 0 && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <Layers size={17} style={{ color: 'var(--accent-indigo)' }} />
              八步大运时间轴
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              {destiny.dayun_forward ? '顺行' : '逆行'} · {destiny.dayun_start_age ?? 1} 岁起运
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {destiny.dayun_details.map((dy, idx) => (
              <div
                key={`${dy.gan_zhi}-${idx}`}
                style={{
                  minWidth: 74,
                  padding: '10px 8px',
                  borderRadius: 13,
                  textAlign: 'center',
                  background: dy.is_favorable ? 'var(--accent-gold-bg)' : 'var(--bg-elevated)',
                  border: `1px solid ${dy.is_favorable ? 'var(--outline-strong)' : 'var(--outline)'}`,
                  flexShrink: 0,
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  {dy.start_age}-{dy.end_age}岁
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 900,
                    margin: '4px 0',
                    color: dy.is_favorable ? 'var(--accent-gold)' : 'var(--text-primary)',
                  }}
                >
                  {dy.gan_zhi}
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                  {dy.stem_element || ''}
                  {dy.branch_element || ''}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
                  {dy.start_year}起
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. 姓名五格剖象数理卡片 */}
      {nm && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <UserCheck size={17} style={{ color: 'var(--accent-gold)' }} />
              姓名五格剖象 · {nm.name}
            </span>
            {nm.sancai && (
              <span style={{ fontSize: 11.5, color: 'var(--accent-indigo)', fontWeight: 700 }}>
                三才 {nm.sancai}
              </span>
            )}
          </div>

          {grids.length > 0 && (
            <div className="grid-5" style={{ marginBottom: 10 }}>
              {grids.map((g) => (
                <div
                  key={g.label}
                  style={{
                    padding: '8px 4px',
                    borderRadius: 11,
                    background: 'var(--bg-elevated)',
                    border: '0.5px solid var(--outline)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{g.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: getElemColor(g.data!.wuxing), margin: '2px 0' }}>
                    {g.data!.value}
                  </div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: g.data!.fortune.includes('吉') ? 'var(--accent-green)' : 'var(--text-secondary)' }}>
                    {g.data!.fortune} · {g.data!.wuxing}
                  </div>
                </div>
              ))}
            </div>
          )}

          {nm.summary && (
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{nm.summary}</div>
          )}
        </div>
      )}
    </>
  );
};
