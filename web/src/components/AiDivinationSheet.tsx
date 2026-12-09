import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import type { AiConfig, LotteryCode } from '../types/domain';
import { LOTTERY_RULES } from '../engine/lotteryRules';
import { splitDivinationSections } from '../services/aiService';
import { LotteryBall } from './LotteryBall';

interface AiDivinationSheetProps {
  open: boolean;
  lotteryType: LotteryCode;
  betIndex: number;
  primaryNumbers: string[];
  secondaryNumbers: string[];
  text: string;
  reasoningText: string;
  fallbackNotice: string | null;
  isStreaming: boolean;
  aiConfig: AiConfig;
  onClose: () => void;
  onRetry: () => void;
  onOpenAiSettings: () => void;
  onCopy: (content: string) => void;
}

const PROVIDER_BADGE: Record<AiConfig['provider'], string> = {
  builtin_classics: '易道典籍实时引擎（免费免 Key）',
  direct_deepseek: 'DeepSeek V4.1 直连',
  direct_gemini: 'Google Gemini 4 直连',
  direct_openai: 'OpenAI GPT-5 / 兼容直连',
};

/** 底部抽屉式 AI 易道深度解盘（100% 对齐 Android v1.5.2 五段章节切分与高对比度护眼配色）。 */
export const AiDivinationSheet: React.FC<AiDivinationSheetProps> = ({
  open,
  lotteryType,
  betIndex,
  primaryNumbers,
  secondaryNumbers,
  text,
  reasoningText,
  fallbackNotice,
  isStreaming,
  aiConfig,
  onClose,
  onRetry,
  onOpenAiSettings,
  onCopy,
}) => {
  const [showReasoning, setShowReasoning] = useState(false);

  const sections = useMemo(() => splitDivinationSections(text), [text]);
  if (!open) return null;

  const spec = LOTTERY_RULES[lotteryType];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div>
            <div className="card-title">
              <Sparkles size={17} style={{ color: 'var(--accent-gold)' }} />
              易道 AI 深度解盘 · 第 {betIndex} 注
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              {spec.title} · {PROVIDER_BADGE[aiConfig.provider]}
            </div>
          </div>
          <div className="row-center" style={{ gap: 4 }}>
            <button
              className="icon-btn"
              onClick={onOpenAiSettings}
              title="切换 AI 模型 / 配置 API Key"
              aria-label="切换 AI 模型"
            >
              <Settings2 size={18} />
            </button>
            <button className="icon-btn icon-btn-muted" onClick={onClose} aria-label="关闭解盘">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {/* 当前解读奖号条 */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 6,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'var(--surface-variant)',
            }}
          >
            {primaryNumbers.map((n, idx) => (
              <LotteryBall
                key={`p-${idx}`}
                value={n}
                variant={lotteryType === 'fc3d' || lotteryType === 'qxc' ? 'gold' : 'red'}
                size="sm"
              />
            ))}
            {secondaryNumbers.length > 0 && (
              <>
                <span style={{ color: 'var(--text-muted)', fontWeight: 700, margin: '0 2px' }}>+</span>
                {secondaryNumbers.map((n, idx) => (
                  <LotteryBall key={`s-${idx}`} value={n} variant="blue" size="sm" />
                ))}
              </>
            )}
          </div>

          {/* 透明降级提示横幅 */}
          {fallbackNotice && (
            <div className="banner-warn" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{fallbackNotice}</span>
            </div>
          )}

          {/* 深度推理思考链折叠块（DeepSeek V4.1 / Gemini 4 Thinking） */}
          {reasoningText && (
            <div
              style={{
                borderRadius: 13,
                border: '0.5px solid rgba(140, 158, 255, 0.35)',
                background: 'var(--accent-indigo-bg)',
                overflow: 'hidden',
              }}
            >
              <button
                onClick={() => setShowReasoning((v) => !v)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  color: 'var(--accent-indigo)',
                  fontSize: 12.5,
                  fontWeight: 700,
                }}
              >
                <span className="row-center" style={{ gap: 6 }}>
                  <Brain size={14} />
                  大模型深度推理过程（{reasoningText.length} 字）
                </span>
                {showReasoning ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {showReasoning && (
                <div
                  style={{
                    padding: '0 12px 12px',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.65,
                  }}
                >
                  {reasoningText}
                </div>
              )}
            </div>
          )}

          {/* 五段式结构化正文卡片 */}
          {sections.length === 0 && isStreaming ? (
            <div className="row-center" style={{ padding: '24px 0', justifyContent: 'center', color: 'var(--accent-gold)' }}>
              <RefreshCw size={18} className="spin" />
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>正在推演命盘乾坤与河图数理...</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sections.map((sec, idx) => {
                const isDisclaimer = sec.title === '理性倡议';
                return (
                  <div
                    key={`${sec.title}-${idx}`}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 14,
                      background: isDisclaimer ? 'var(--accent-indigo-bg)' : 'var(--bg-elevated)',
                      border: `0.5px solid ${isDisclaimer ? 'rgba(140,158,255,0.38)' : 'var(--outline)'}`,
                    }}
                  >
                    {sec.title && (
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          color: isDisclaimer ? 'var(--accent-indigo)' : 'var(--accent-gold)',
                          marginBottom: 6,
                        }}
                      >
                        【{sec.title}】
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: 13.5,
                        lineHeight: 1.72,
                        color: 'var(--text-primary)',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {sec.body}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 底部操作条 */}
          <div className="row-between" style={{ gap: 10, paddingTop: 4 }}>
            <button
              className="btn-secondary"
              style={{ flex: 1 }}
              disabled={isStreaming}
              onClick={onRetry}
            >
              <RefreshCw size={15} className={isStreaming ? 'spin' : ''} />
              {isStreaming ? '推演中...' : '重新解盘'}
            </button>
            <button
              className="btn-primary"
              style={{ flex: 1 }}
              disabled={!text}
              onClick={() => onCopy(text)}
            >
              <Copy size={15} />
              复制解盘全文
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
