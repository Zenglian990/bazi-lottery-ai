import React, { useState } from 'react';
import { Award, Bookmark, Clock, Copy, Trash2, X } from 'lucide-react';
import type { DrawRecord, LotteryCode, SavedTicket } from '../types/domain';
import {
  formatBallNumber,
  formatTicketLine,
  formatTicketMissSummary,
  isTicketAwaitingDraw,
  LOTTERY_RULES,
} from '../engine/lotteryRules';
import { checkTicketPrize } from '../engine/prizeChecker';
import { LotteryBall } from './LotteryBall';

interface SavedTicketsModalProps {
  open: boolean;
  tickets: SavedTicket[];
  drawsByType: Record<LotteryCode, DrawRecord[]>;
  onClose: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onCopy: (text: string) => void;
}

/** 收藏票据与自动对奖核验弹窗（支持开奖截点待开奖识别 + 切换往期期号芯片试对）。 */
export const SavedTicketsModal: React.FC<SavedTicketsModalProps> = ({
  open,
  tickets,
  drawsByType,
  onClose,
  onDelete,
  onClearAll,
  onCopy,
}) => {
  const [selectedDrawIdxByTicket, setSelectedDrawIdxByTicket] = useState<Record<string, number>>({});

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <span className="card-title">
            <Bookmark size={17} style={{ color: 'var(--accent-gold)' }} />
            收藏夹与自动对奖（{tickets.length}）
          </span>
          <div className="row-center" style={{ gap: 6 }}>
            {tickets.length > 0 && (
              <button
                className="btn-secondary"
                style={{ minHeight: 32, padding: '4px 10px', fontSize: 12, color: 'var(--accent-red)' }}
                onClick={onClearAll}
              >
                清空
              </button>
            )}
            <button className="icon-btn icon-btn-muted" onClick={onClose} aria-label="关闭收藏夹">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {tickets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-secondary)' }}>
              <Bookmark size={32} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>暂无收藏注单</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                在「智能机选」页点击注单上的收藏图标，即可自动保存并与最新开奖结果精准对奖。
              </div>
            </div>
          ) : (
            tickets.map((t) => {
              const spec = LOTTERY_RULES[t.lotteryType];
              const draws = drawsByType[t.lotteryType] || [];
              const latestDraw = draws[0];
              const manualIdx = selectedDrawIdxByTicket[t.id];
              const awaiting =
                manualIdx === undefined &&
                latestDraw &&
                isTicketAwaitingDraw(t.createdAt, latestDraw.draw_date);
              const activeDraw = manualIdx !== undefined ? draws[manualIdx] : !awaiting ? latestDraw : undefined;
              const prize = activeDraw
                ? checkTicketPrize(t.lotteryType, t.primaryNumbers, t.secondaryNumbers, activeDraw)
                : null;
              const hitP = new Set(prize?.matchedPrimaryIndices || []);
              const hitS = new Set(prize?.matchedSecondaryIndices || []);
              const lineStr = formatTicketLine(t.lotteryType, t.primaryNumbers, t.secondaryNumbers);

              return (
                <div
                  key={t.id}
                  className="card"
                  style={{
                    padding: 13,
                    background: 'var(--bg-elevated)',
                    borderColor: prize?.isWon ? 'var(--accent-green)' : 'var(--outline)',
                  }}
                >
                  <div className="row-between" style={{ marginBottom: 8 }}>
                    <div className="row-center" style={{ gap: 6 }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: 'var(--accent-gold-bg)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        {spec.title}
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {new Date(t.createdAt).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="row-center" style={{ gap: 4 }}>
                      <button
                        className="icon-btn icon-btn-muted"
                        style={{ width: 32, height: 32 }}
                        onClick={() => onCopy(`${spec.title}: ${lineStr}`)}
                        aria-label="复制注单"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        className="icon-btn icon-btn-muted"
                        style={{ width: 32, height: 32, color: 'var(--accent-red)' }}
                        onClick={() => onDelete(t.id)}
                        aria-label="删除注单"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* 彩球展示（命中球绿色高亮环） */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    {t.primaryNumbers.map((n, idx) => (
                      <LotteryBall
                        key={`sp-${idx}`}
                        value={formatBallNumber(n, t.lotteryType, false)}
                        variant={t.lotteryType === 'fc3d' || t.lotteryType === 'qxc' ? 'gold' : 'red'}
                        size="sm"
                        highlighted={Boolean(prize && hitP.has(idx))}
                        dimmed={Boolean(prize && !hitP.has(idx))}
                      />
                    ))}
                    {t.secondaryNumbers.length > 0 && (
                      <>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>+</span>
                        {t.secondaryNumbers.map((n, idx) => (
                          <LotteryBall
                            key={`ss-${idx}`}
                            value={formatBallNumber(n, t.lotteryType, true)}
                            variant="blue"
                            size="sm"
                            highlighted={Boolean(prize && hitS.has(idx))}
                            dimmed={Boolean(prize && !hitS.has(idx))}
                          />
                        ))}
                      </>
                    )}
                  </div>

                  {/* 对奖结果或待开奖状态 */}
                  {awaiting ? (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'var(--accent-indigo-bg)',
                        color: 'var(--accent-indigo)',
                        fontSize: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Clock size={14} />
                      <span>
                        待开奖（收藏晚于最新已开第 {latestDraw.issue} 期，可点下方往期期号试对）
                      </span>
                    </div>
                  ) : prize ? (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: prize.isWon ? 'var(--accent-green-bg)' : 'var(--surface-variant)',
                        color: prize.isWon ? 'var(--accent-green)' : 'var(--text-secondary)',
                        fontSize: 12,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span className="row-center" style={{ gap: 5, fontWeight: 700 }}>
                        {prize.isWon && <Award size={14} />}
                        第 {prize.issue} 期：{prize.isWon ? `${prize.prizeLevel} (${prize.referencePrize})` : '未中奖'}
                      </span>
                      <span>
                        {formatTicketMissSummary(t.lotteryType, prize.primaryHitCount, prize.secondaryHitCount)}
                      </span>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>暂无历史开奖期数据可供核对</div>
                  )}

                  {/* 往期期号芯片切换试对 */}
                  {draws.length > 0 && (
                    <div style={{ marginTop: 9, display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                      {draws.slice(0, 6).map((d, idx) => {
                        const active = activeDraw?.issue === d.issue;
                        return (
                          <button
                            key={d.issue}
                            className={`chip ${active ? 'active' : ''}`}
                            style={{ minHeight: 28, padding: '3px 9px', fontSize: 11, flexShrink: 0 }}
                            onClick={() =>
                              setSelectedDrawIdxByTicket((prev) => ({
                                ...prev,
                                [t.id]: idx,
                              }))
                            }
                          >
                            {idx === 0 ? `最新 ${d.issue}` : d.issue}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
