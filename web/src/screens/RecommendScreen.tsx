import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Dices,
  Lock,
  RefreshCw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BaziDestiny,
  BirthInputState,
  LotteryCode,
  RecommendationItem,
  RecommendResponse,
  RecommendStrategy,
} from '../types/domain';
import {
  formatBallNumber,
  formatTicketLine,
  LOTTERY_ORDER,
  LOTTERY_RULES,
  STRATEGY_LIST,
} from '../engine/lotteryRules';
import { LotteryBall } from '../components/LotteryBall';

interface RecommendScreenProps {
  lotteryType: LotteryCode;
  birthInput: BirthInputState;
  hasCustomizedBirth: boolean;
  destiny: BaziDestiny;
  recommendation: RecommendResponse | null;
  strategy: RecommendStrategy;
  betCount: number;
  isLoading: boolean;
  useCustomWeights: boolean;
  wBazi: number;
  wFreq: number;
  wOmission: number;
  lockedPrimary: number[];
  excludedPrimary: number[];
  lockedSecondary: number[];
  excludedSecondary: number[];
  savedCount: number;
  onSelectLottery: (code: LotteryCode) => void;
  onSelectStrategy: (s: RecommendStrategy) => void;
  onSelectBetCount: (c: number) => void;
  onToggleCustomWeights: (v: boolean) => void;
  onUpdateWeights: (b: number, f: number, o: number) => void;
  onTogglePrimaryConstraint: (n: number) => void;
  onToggleSecondaryConstraint: (n: number) => void;
  onClearConstraints: () => void;
  onReroll: () => void;
  onOpenDivination: (item: RecommendationItem) => void;
  onSaveTicket: (item: RecommendationItem) => void;
  onSaveAll: () => void;
  onCopy: (text: string) => void;
  onOpenSavedModal: () => void;
  onGoBirthTab: () => void;
}

const BET_COUNTS = [1, 3, 5, 10];

/** Tab 0：智能机选主屏（彩种切换 + 策略/自定义权重 + 定胆杀号号盘 + 立体彩球注单 + 古籍印证 + 收藏与 AI 解盘）。 */
export const RecommendScreen: React.FC<RecommendScreenProps> = ({
  lotteryType,
  birthInput,
  hasCustomizedBirth,
  destiny,
  recommendation,
  strategy,
  betCount,
  isLoading,
  useCustomWeights,
  wBazi,
  wFreq,
  wOmission,
  lockedPrimary,
  excludedPrimary,
  lockedSecondary,
  excludedSecondary,
  savedCount,
  onSelectLottery,
  onSelectStrategy,
  onSelectBetCount,
  onToggleCustomWeights,
  onUpdateWeights,
  onTogglePrimaryConstraint,
  onToggleSecondaryConstraint,
  onClearConstraints,
  onReroll,
  onOpenDivination,
  onSaveTicket,
  onSaveAll,
  onCopy,
  onOpenSavedModal,
  onGoBirthTab,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showConstraintPicker, setShowConstraintPicker] = useState(false);
  const [expandedClassics, setExpandedClassics] = useState<Record<number, boolean>>({});

  const spec = LOTTERY_RULES[lotteryType];
  const constraintCount =
    lockedPrimary.length + excludedPrimary.length + lockedSecondary.length + excludedSecondary.length;
  const bets = recommendation?.recommendations || [];

  const primaryPool: number[] = [];
  for (let i = spec.primaryMin; i <= spec.primaryMax; i++) primaryPool.push(i);
  const secondaryPool: number[] = [];
  if (spec.secondaryCount > 0 && spec.secondaryMin !== undefined && spec.secondaryMax !== undefined) {
    for (let i = spec.secondaryMin; i <= spec.secondaryMax; i++) secondaryPool.push(i);
  }

  return (
    <>
      {/* 新手未自定义生辰轻引导条 */}
      {!hasCustomizedBirth && (
        <button className="banner-gold" onClick={onGoBirthTab}>
          <Calendar size={18} style={{ color: 'var(--accent-gold)', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              当前为示例生辰排盘（{destiny.lunar_datetime.split(' ')[0]}）
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--accent-gold)', marginTop: 1 }}>
              点此录入您的真实生辰八字与姓名，解锁专属喜用吉数
            </div>
          </div>
          <ChevronRight size={17} style={{ color: 'var(--accent-gold)', flexShrink: 0 }} />
        </button>
      )}

      {/* 彩种四选一分段器 */}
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
        <div className="row-between" style={{ marginTop: 9, fontSize: 11.5, color: 'var(--text-secondary)' }}>
          <span>{spec.subtitle}</span>
          <span>{spec.drawSchedule}</span>
        </div>
      </div>

      {/* 策略、注数、高级权重与定胆杀号控制卡 */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <div className="card-title">
              <Dices size={17} style={{ color: 'var(--accent-gold)' }} />
              {birthInput.userName || '缘主'} · 喜用【{destiny.xi_yong_shen.join('、') || '中和'}】
            </div>
            <div className="card-subtitle" style={{ marginTop: 2 }}>
              {destiny.four_pillars.year.pair} · {destiny.four_pillars.month.pair} · {destiny.four_pillars.day.pair} ·{' '}
              {destiny.four_pillars.hour.pair}（{destiny.strength_level || destiny.strength}）
            </div>
          </div>
          <button className="btn-ghost-indigo" onClick={onOpenSavedModal}>
            <Bookmark size={14} />
            收藏对奖{savedCount > 0 ? ` (${savedCount})` : ''}
          </button>
        </div>

        {/* 策略选择 */}
        <div className="section-label">推演策略</div>
        <div className="grid-2" style={{ marginBottom: 12 }}>
          {STRATEGY_LIST.map((st) => {
            const active = !useCustomWeights && strategy === st.id;
            return (
              <button
                key={st.id}
                onClick={() => {
                  if (useCustomWeights) onToggleCustomWeights(false);
                  onSelectStrategy(st.id);
                }}
                style={{
                  textAlign: 'left',
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: active ? 'var(--accent-gold-bg)' : 'var(--surface-variant)',
                  border: `1px solid ${active ? 'var(--accent-gold)' : 'var(--outline)'}`,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: active ? 'var(--accent-gold)' : 'var(--text-primary)' }}>
                  {st.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{st.desc}</div>
              </button>
            );
          })}
        </div>

        {/* 注数 + 高级面板开关 */}
        <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="row-center" style={{ gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>注数</span>
            {BET_COUNTS.map((c) => (
              <button
                key={c}
                className={`chip ${betCount === c ? 'active' : ''}`}
                style={{ minHeight: 30, padding: '4px 10px' }}
                onClick={() => onSelectBetCount(c)}
              >
                {c}注
              </button>
            ))}
          </div>

          <div className="row-center" style={{ gap: 6 }}>
            <button
              className={`chip ${useCustomWeights || showAdvanced ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '4px 9px' }}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              <Sliders size={12} />
              权重
            </button>
            <button
              className={`chip ${constraintCount > 0 || showConstraintPicker ? 'active' : ''}`}
              style={{ minHeight: 30, padding: '4px 9px' }}
              onClick={() => setShowConstraintPicker((v) => !v)}
            >
              <Lock size={12} />
              定胆杀号{constraintCount > 0 ? ` (${constraintCount})` : ''}
            </button>
          </div>
        </div>

        {/* 自定义权重面板 */}
        {showAdvanced && (
          <div
            style={{
              padding: 12,
              borderRadius: 13,
              background: 'var(--bg-elevated)',
              border: '0.5px solid var(--outline)',
              marginBottom: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <label className="row-between" style={{ fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              <span>启用自定义三维权重（覆写预设策略）</span>
              <input
                type="checkbox"
                checked={useCustomWeights}
                onChange={(e) => onToggleCustomWeights(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--accent-gold)' }}
              />
            </label>
            {useCustomWeights && (
              <>
                <WeightRow
                  label="八字命理喜用"
                  value={wBazi}
                  onChange={(v) => onUpdateWeights(v, wFreq, wOmission)}
                />
                <WeightRow
                  label="历史高频热号"
                  value={wFreq}
                  onChange={(v) => onUpdateWeights(wBazi, v, wOmission)}
                />
                <WeightRow
                  label="高遗漏回补"
                  value={wOmission}
                  onChange={(v) => onUpdateWeights(wBazi, wFreq, v)}
                />
              </>
            )}
          </div>
        )}

        {/* 定胆杀号交互号盘 */}
        {showConstraintPicker && (
          <div
            style={{
              padding: 12,
              borderRadius: 13,
              background: 'var(--bg-elevated)',
              border: '0.5px solid var(--outline)',
              marginBottom: 12,
            }}
          >
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                点击号码循环切换：<strong style={{ color: 'var(--accent-gold)' }}>金环定胆</strong> →{' '}
                <strong style={{ color: 'var(--accent-red)' }}>划线杀号</strong> → 取消
              </span>
              {constraintCount > 0 && (
                <button
                  style={{ fontSize: 12, color: 'var(--accent-red)', fontWeight: 700 }}
                  onClick={onClearConstraints}
                >
                  清空
                </button>
              )}
            </div>

            <div className="section-label">{spec.primaryZoneLabel}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: secondaryPool.length ? 12 : 0 }}>
              {primaryPool.map((n) => {
                const isLocked = lockedPrimary.includes(n);
                const isExcluded = excludedPrimary.includes(n);
                return (
                  <button
                    key={`cp-${n}`}
                    className={`pick-ball ${isLocked ? 'locked' : isExcluded ? 'excluded' : ''}`}
                    onClick={() => onTogglePrimaryConstraint(n)}
                  >
                    {formatBallNumber(n, lotteryType, false)}
                  </button>
                );
              })}
            </div>

            {secondaryPool.length > 0 && (
              <>
                <div className="section-label">{spec.secondaryZoneLabel}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {secondaryPool.map((n) => {
                    const isLocked = lockedSecondary.includes(n);
                    const isExcluded = excludedSecondary.includes(n);
                    return (
                      <button
                        key={`cs-${n}`}
                        className={`pick-ball ${isLocked ? 'locked' : isExcluded ? 'excluded' : ''}`}
                        onClick={() => onToggleSecondaryConstraint(n)}
                      >
                        {formatBallNumber(n, lotteryType, true)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* 当前已选定胆/杀号摘要胶囊 */}
        {constraintCount > 0 && !showConstraintPicker && (
          <div className="row-between" style={{ marginBottom: 10, padding: '7px 10px', borderRadius: 10, background: 'var(--surface-variant)', fontSize: 11.5 }}>
            <div style={{ color: 'var(--text-secondary)' }}>
              {lockedPrimary.length > 0 && (
                <span style={{ color: 'var(--accent-gold)', marginRight: 8 }}>
                  定胆：{lockedPrimary.map((n) => formatBallNumber(n, lotteryType, false)).join(' ')}
                </span>
              )}
              {excludedPrimary.length > 0 && (
                <span style={{ color: 'var(--accent-red)', marginRight: 8 }}>
                  杀号：{excludedPrimary.map((n) => formatBallNumber(n, lotteryType, false)).join(' ')}
                </span>
              )}
              {lockedSecondary.length > 0 && (
                <span style={{ color: 'var(--accent-indigo)', marginRight: 8 }}>
                  后区定胆：{lockedSecondary.map((n) => formatBallNumber(n, lotteryType, true)).join(' ')}
                </span>
              )}
              {excludedSecondary.length > 0 && (
                <span style={{ color: 'var(--accent-red)' }}>
                  后区杀号：{excludedSecondary.map((n) => formatBallNumber(n, lotteryType, true)).join(' ')}
                </span>
              )}
            </div>
            <button onClick={onClearConstraints} aria-label="清空定胆杀号">
              <X size={14} style={{ color: 'var(--text-muted)' }} />
            </button>
          </div>
        )}

        {/* 主推演按钮 */}
        <div className="row-between" style={{ gap: 8 }}>
          <button className="btn-primary" style={{ flex: 1 }} onClick={onReroll} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? 'spin' : ''} />
            {isLoading ? '易数推演中...' : `换一批 ${spec.title} 灵感号码`}
          </button>
          {bets.length > 1 && (
            <button className="btn-secondary" onClick={onSaveAll} title="一键收藏全部注单">
              <Bookmark size={15} />
              全藏
            </button>
          )}
          {bets.length > 0 && (
            <button
              className="btn-secondary"
              onClick={() => {
                const text = bets
                  .map(
                    (b) =>
                      `第${b.bet_index}注: ${formatTicketLine(lotteryType, b.primary_numbers || [], b.secondary_numbers || [])}`
                  )
                  .join('\n');
                onCopy(`【曾练彩票助手 · ${spec.title}】\n${text}`);
              }}
              title="复制全部注单"
            >
              <Copy size={15} />
            </button>
          )}
        </div>
      </div>

      {/* 推荐号码票面卡片列表 */}
      {bets.map((item) => {
        const safePrimary = item.primary_numbers || [];
        const safeSecondary = item.secondary_numbers || [];
        const line = formatTicketLine(lotteryType, safePrimary, safeSecondary);
        const showClassic = Boolean(expandedClassics[item.bet_index]);
        const elemPairs = Object.entries(item.wuxing_distribution || {}).filter(([, v]) => v > 0);

        return (
          <div key={item.bet_index} className="card card-highlight">
            <div className="row-between" style={{ marginBottom: 11 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--accent-gold)' }}>
                第 {item.bet_index} 注 · {spec.title}
              </span>
              <div className="row-center" style={{ gap: 6 }}>
                <button
                  className="btn-ghost-gold"
                  style={{ minHeight: 32, padding: '4px 10px' }}
                  onClick={() => onOpenDivination(item)}
                >
                  <Sparkles size={13} />
                  AI 解盘
                </button>
                <button
                  className="icon-btn icon-btn-muted"
                  style={{ width: 32, height: 32 }}
                  onClick={() => onSaveTicket(item)}
                  aria-label="收藏此注"
                  title="收藏并自动对奖"
                >
                  <Bookmark size={15} />
                </button>
                <button
                  className="icon-btn icon-btn-muted"
                  style={{ width: 32, height: 32 }}
                  onClick={() => onCopy(`${spec.title} 第${item.bet_index}注: ${line}`)}
                  aria-label="复制此注"
                  title="复制号码"
                >
                  <Copy size={15} />
                </button>
              </div>
            </div>

            {/* 3D 彩球排布 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginBottom: 11 }}>
              {safePrimary.map((num, idx) => (
                <LotteryBall
                  key={`bp-${idx}`}
                  value={formatBallNumber(num, lotteryType, false)}
                  variant={lotteryType === 'fc3d' || lotteryType === 'qxc' ? 'gold' : 'red'}
                />
              ))}
              {safeSecondary.length > 0 && (
                <>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 800, fontSize: 15, margin: '0 2px' }}>+</span>
                  {safeSecondary.map((num, idx) => (
                    <LotteryBall
                      key={`bs-${idx}`}
                      value={formatBallNumber(num, lotteryType, true)}
                      variant="blue"
                    />
                  ))}
                </>
              )}
            </div>

            {/* 五行河图标签与易理简评 */}
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {item.score_rationale}
            </div>
            {elemPairs.length > 0 && (
              <div className="chip-row" style={{ marginTop: 8 }}>
                {elemPairs.map(([el, cnt]) => (
                  <span
                    key={el}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'var(--surface-variant)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {el} {cnt}
                  </span>
                ))}
              </div>
            )}

            {/* 易学典籍印证折叠块 */}
            {item.classics_evidence && (
              <div
                style={{
                  marginTop: 10,
                  borderRadius: 12,
                  background: 'var(--surface-variant)',
                  overflow: 'hidden',
                }}
              >
                <button
                  onClick={() =>
                    setExpandedClassics((prev) => ({ ...prev, [item.bet_index]: !showClassic }))
                  }
                  style={{
                    width: '100%',
                    padding: '8px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--accent-indigo)',
                  }}
                >
                  <span className="row-center" style={{ gap: 6 }}>
                    <BookOpen size={13} />
                    典籍印证：{item.classics_evidence.book} · {item.classics_evidence.chapter}
                  </span>
                  {showClassic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {showClassic && (
                  <div style={{ padding: '0 11px 11px', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                    <div style={{ color: 'var(--text-primary)', fontStyle: 'italic', marginBottom: 4 }}>
                      『{item.classics_evidence.quote}』
                    </div>
                    <div>{item.classics_evidence.vernacular}</div>
                    {item.classics_evidence.auspicious_numbers.length > 0 && (
                      <div style={{ marginTop: 5, color: 'var(--accent-gold)', fontWeight: 700 }}>
                        票面印证数：{item.classics_evidence.auspicious_numbers.join('、')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', padding: '2px 8px 6px' }}>
        彩票为独立随机概率事件，以上号码仅供文化趣味与理性娱乐参考，请量力而行。
      </div>
    </>
  );
};

const WeightRow: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div>
    <div className="row-between" style={{ fontSize: 12, marginBottom: 4 }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <strong style={{ color: 'var(--accent-gold)' }}>{value}%</strong>
    </div>
    <input
      type="range"
      min={0}
      max={100}
      step={5}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ width: '100%', accentColor: 'var(--accent-gold)' }}
    />
  </div>
);
