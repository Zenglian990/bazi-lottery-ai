import React, { useEffect, useState } from 'react';
import { BarChart3, Flame, History, Lock, Snowflake, TrendingUp, X, Ban } from 'lucide-react';
import type { DrawRecord, LotteryCode, LotteryStats, NumberStat } from '../types/domain';
import { formatBallNumber, formatYuan, LOTTERY_ORDER, LOTTERY_RULES } from '../engine/lotteryRules';
import { LotteryBall } from '../components/LotteryBall';

interface StatsScreenProps {
  lotteryType: LotteryCode;
  stats: LotteryStats | null;
  draws: DrawRecord[];
  isLoading: boolean;
  lockedPrimary: number[];
  excludedPrimary: number[];
  lockedSecondary: number[];
  excludedSecondary: number[];
  onSelectLottery: (code: LotteryCode) => void;
  onLockNumber: (num: number, isSecondary: boolean) => void;
  onExcludeNumber: (num: number, isSecondary: boolean) => void;
}

/** Tab 2：冷热走势（主/后区三联同步：冷热温排行 + 频次柱状图 + 全号盘遗漏热力矩阵 + 一键定胆杀号 + 历史开奖）。 */
export const StatsScreen: React.FC<StatsScreenProps> = ({
  lotteryType,
  stats,
  draws,
  isLoading,
  lockedPrimary,
  excludedPrimary,
  lockedSecondary,
  excludedSecondary,
  onSelectLottery,
  onLockNumber,
  onExcludeNumber,
}) => {
  const [zoneTab, setZoneTab] = useState<'primary' | 'secondary'>('primary');
  const [inspectItem, setInspectItem] = useState<NumberStat | null>(null);

  const spec = LOTTERY_RULES[lotteryType];
  const hasSecondary = Boolean(stats?.secondary_zone && stats.secondary_zone.stats.length > 0);

  useEffect(() => {
    if (!hasSecondary && zoneTab === 'secondary') {
      setZoneTab('primary');
    }
    setInspectItem(null);
  }, [lotteryType, hasSecondary, zoneTab]);

  const activeZone = zoneTab === 'secondary' && hasSecondary ? stats!.secondary_zone! : stats?.primary_zone;
  const activeStats = activeZone?.stats || [];
  const isSec = zoneTab === 'secondary' && hasSecondary;

  const hotList = [...activeStats].sort((a, b) => b.recent_count - a.recent_count || b.total_count - a.total_count).slice(0, 6);
  const coldList = [...activeStats].sort((a, b) => b.current_omission - a.current_omission || a.recent_count - b.recent_count).slice(0, 6);
  const topFreqList = [...activeStats].sort((a, b) => b.total_count - a.total_count).slice(0, 10);
  const maxFreqCount = Math.max(1, ...topFreqList.map((s) => s.total_count));
  const maxOmission = Math.max(1, ...activeStats.map((s) => s.current_omission));

  const activeLocked = isSec ? lockedSecondary : lockedPrimary;
  const activeExcluded = isSec ? excludedSecondary : excludedPrimary;

  return (
    <>
      {/* 彩种选择 + 主/后区三联切换 */}
      <div className="card" style={{ padding: 12 }}>
        <div className="segmented" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {LOTTERY_ORDER.map((code) => (
            <button
              key={code}
              className={`segmented-item ${lotteryType === code ? 'active' : ''}`}
              onClick={() => onSelectLottery(code)}
            >
              {LOTTERY_RULES[code].title}
            </button>
          ))}
        </div>

        {hasSecondary && (
          <div className="segmented" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 10 }}>
            <button
              className={`segmented-item ${zoneTab === 'primary' ? 'active' : ''}`}
              onClick={() => setZoneTab('primary')}
            >
              {spec.primaryZoneLabel}走势
            </button>
            <button
              className={`segmented-item ${zoneTab === 'secondary' ? 'active' : ''}`}
              onClick={() => setZoneTab('secondary')}
            >
              {spec.secondaryZoneLabel || '后区'}走势
            </button>
          </div>
        )}

        <div className="row-between" style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-secondary)' }}>
          <span>已分析近 {stats?.draws_analyzed ?? 0} 期官方开奖</span>
          <span>最新期号：{stats?.latest_issue || '--'}</span>
        </div>
      </div>

      {isLoading && activeStats.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>
          正在加载走势统计数据...
        </div>
      ) : (
        <>
          {/* 1. 冷热排行 */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <TrendingUp size={17} style={{ color: 'var(--accent-gold)' }} />
                {activeZone?.zone_name} · 冷热风向标
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>近30期热号 & 高遗漏冷号</span>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div className="section-label">
                <span className="row-center" style={{ gap: 5, color: 'var(--accent-red)' }}>
                  <Flame size={13} /> 近期高热号码
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {hotList.map((st) => (
                  <button
                    key={`hot-${st.number}`}
                    onClick={() => setInspectItem(st)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      padding: '6px 8px',
                      borderRadius: 12,
                      background: 'var(--bg-elevated)',
                      border: '0.5px solid var(--outline)',
                    }}
                  >
                    <LotteryBall value={st.number} variant={isSec ? 'blue' : 'red'} size="sm" />
                    <span style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>{st.recent_count}次</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="section-label">
                <span className="row-center" style={{ gap: 5, color: 'var(--accent-indigo)' }}>
                  <Snowflake size={13} /> 高遗漏回补候选
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {coldList.map((st) => (
                  <button
                    key={`cold-${st.number}`}
                    onClick={() => setInspectItem(st)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      padding: '6px 8px',
                      borderRadius: 12,
                      background: 'var(--bg-elevated)',
                      border: '0.5px solid var(--outline)',
                    }}
                  >
                    <LotteryBall value={st.number} variant={isSec ? 'blue' : 'gold'} size="sm" />
                    <span style={{ fontSize: 10.5, color: 'var(--accent-indigo)' }}>遗{st.current_omission}期</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. 频次柱状图 */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <BarChart3 size={17} style={{ color: 'var(--accent-gold)' }} />
                {activeZone?.zone_name} · 历史频次 Top 10
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {topFreqList.map((st) => {
                const pct = Math.max(8, Math.round((st.total_count / maxFreqCount) * 100));
                return (
                  <button
                    key={`bar-${st.number}`}
                    onClick={() => setInspectItem(st)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}
                  >
                    <LotteryBall value={st.number} variant={isSec ? 'blue' : 'red'} size="xs" />
                    <div
                      style={{
                        flex: 1,
                        height: 10,
                        borderRadius: 99,
                        background: 'var(--surface-variant)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          borderRadius: 99,
                          background: isSec
                            ? 'linear-gradient(90deg, #1e88e5, #80d8ff)'
                            : 'linear-gradient(90deg, #ffb300, #ff6e6e)',
                        }}
                      />
                    </div>
                    <span style={{ width: 64, textAlign: 'right', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {st.total_count}次 · 遗{st.current_omission}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. 全号盘遗漏热力矩阵（支持点击直达定胆/杀号） */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                {activeZone?.zone_name} · 全号盘遗漏热力矩阵
              </span>
              <span style={{ fontSize: 11, color: 'var(--accent-gold)' }}>点号码定胆/杀号</span>
            </div>
            <div className="heat-grid">
              {activeStats.map((st) => {
                const nInt = parseInt(st.number, 10);
                const isLocked = activeLocked.includes(nInt);
                const isExcluded = activeExcluded.includes(nInt);
                const heat = Math.min(1, st.current_omission / maxOmission);
                const bg = isLocked
                  ? 'var(--accent-gold-bg)'
                  : isExcluded
                    ? 'var(--accent-red-bg)'
                    : heat >= 0.7
                      ? 'rgba(140, 158, 255, 0.24)'
                      : heat >= 0.4
                        ? 'rgba(255, 179, 0, 0.14)'
                        : 'var(--bg-elevated)';
                return (
                  <button
                    key={`hm-${st.number}`}
                    onClick={() => setInspectItem(st)}
                    style={{
                      padding: '7px 2px',
                      borderRadius: 10,
                      background: bg,
                      border: `1px solid ${
                        isLocked
                          ? 'var(--accent-gold)'
                          : isExcluded
                            ? 'var(--accent-red)'
                            : 'var(--outline)'
                      }`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 2,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 800,
                        color: isExcluded ? 'var(--accent-red)' : isLocked ? 'var(--accent-gold)' : 'var(--text-primary)',
                        textDecoration: isExcluded ? 'line-through' : 'none',
                      }}
                    >
                      {st.number}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>遗{st.current_omission}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 4. 近期历史开奖记录 */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">
            <History size={17} style={{ color: 'var(--accent-gold)' }} />
            近期官方开奖公告（近 {Math.min(15, draws.length)} 期）
          </span>
        </div>
        {draws.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: 16 }}>
            暂无历史开奖记录
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {draws.slice(0, 15).map((d) => (
              <div
                key={d.issue}
                style={{
                  padding: '10px 12px',
                  borderRadius: 13,
                  background: 'var(--bg-elevated)',
                  border: '0.5px solid var(--outline)',
                }}
              >
                <div className="row-between" style={{ marginBottom: 7, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>第 {d.issue} 期</strong>
                  <span>{d.draw_date}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  {d.primary_numbers.map((n, idx) => (
                    <LotteryBall
                      key={`dp-${idx}`}
                      value={formatBallNumber(n, lotteryType, false)}
                      variant={lotteryType === 'fc3d' || lotteryType === 'qxc' ? 'gold' : 'red'}
                      size="xs"
                    />
                  ))}
                  {(d.secondary_numbers || []).length > 0 && (
                    <>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>+</span>
                      {(d.secondary_numbers || []).map((n, idx) => (
                        <LotteryBall
                          key={`ds-${idx}`}
                          value={formatBallNumber(n, lotteryType, true)}
                          variant="blue"
                          size="xs"
                        />
                      ))}
                    </>
                  )}
                </div>
                {((d.sales_amount || 0) > 0 || (d.pool_amount || 0) > 0) && (
                  <div className="row-between" style={{ marginTop: 7, fontSize: 11, color: 'var(--text-muted)' }}>
                    <span>销量：{formatYuan(d.sales_amount)}</span>
                    <span>奖池：{formatYuan(d.pool_amount)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 号码详情与一键定胆/杀号底部弹层 */}
      {inspectItem && (
        <div className="modal-backdrop center-modal" onClick={() => setInspectItem(null)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <div className="row-center" style={{ gap: 10 }}>
                <LotteryBall value={inspectItem.number} variant={isSec ? 'blue' : 'red'} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>
                    {spec.title} · {activeZone?.zone_name} 号码 {inspectItem.number}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    冷热判定：{inspectItem.hot_status === 'hot' ? '热号' : inspectItem.hot_status === 'cold' ? '冷号' : '温号'}
                  </div>
                </div>
              </div>
              <button className="icon-btn icon-btn-muted" onClick={() => setInspectItem(null)} aria-label="关闭">
                <X size={18} />
              </button>
            </div>
            <div className="sheet-body">
              <div className="grid-2">
                <MetricBox label="总出现次数" value={`${inspectItem.total_count} 次`} />
                <MetricBox label="近30期频次" value={`${inspectItem.recent_count} 次`} />
                <MetricBox label="当前遗漏" value={`${inspectItem.current_omission} 期`} />
                <MetricBox label="历史最大遗漏" value={`${inspectItem.max_omission} 期`} />
                <MetricBox label="平均遗漏" value={`${inspectItem.avg_omission} 期`} />
                <MetricBox label="欲出指数" value={`${inspectItem.desire_index}`} />
              </div>

              <div className="row-between" style={{ gap: 10 }}>
                <button
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    onLockNumber(parseInt(inspectItem.number, 10), isSec);
                    setInspectItem(null);
                  }}
                >
                  <Lock size={15} />
                  设为{isSec ? '后区' : '主区'}定胆
                </button>
                <button
                  className="btn-secondary"
                  style={{ flex: 1, color: 'var(--accent-red)' }}
                  onClick={() => {
                    onExcludeNumber(parseInt(inspectItem.number, 10), isSec);
                    setInspectItem(null);
                  }}
                >
                  <Ban size={15} />
                  设为{isSec ? '后区' : '主区'}杀号
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const MetricBox: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-elevated)', border: '0.5px solid var(--outline)' }}>
    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{label}</div>
    <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{value}</div>
  </div>
);
