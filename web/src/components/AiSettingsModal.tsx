import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, RotateCcw, ShieldCheck, Sparkles, Wifi, X } from 'lucide-react';
import type { AiConfig, AiProviderId } from '../types/domain';
import { hadDirtyCharacters, sanitizeApiKey, testDirectAiConnection } from '../services/aiService';
import {
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
} from '../services/storage';

interface AiSettingsModalProps {
  open: boolean;
  config: AiConfig;
  onClose: () => void;
  onSave: (next: AiConfig) => void;
}

const PROVIDERS: Array<{ id: AiProviderId; title: string; subtitle: string }> = [
  {
    id: 'builtin_classics',
    title: '易道典籍实时引擎（推荐 · 免 Key）',
    subtitle: '零配置免费畅用，融合 91 条《周易》《滴天髓》《穷通宝鉴》古籍实时推演',
  },
  {
    id: 'direct_deepseek',
    title: 'DeepSeek V4.1 直连',
    subtitle: '国内直连秒响应，支持 deepseek-flash 与 deepseek-v4-pro 深度思考',
  },
  {
    id: 'direct_gemini',
    title: 'Google Gemini 4 直连',
    subtitle: '支持 gemini-4-hydrogen / gemini-4-neon / gemini-4-carbon 原生流式',
  },
  {
    id: 'direct_openai',
    title: 'OpenAI GPT-5 / 兼容中转直连',
    subtitle: '支持 gpt-5-mini / gpt-5 / 任意兼容 OpenAI 协议的 HTTPS 中转端点',
  },
];

const DEEPSEEK_PRESETS = [
  { label: 'DeepSeek V4.1 Flash (推荐)', value: 'deepseek-flash' },
  { label: 'DeepSeek V4 Pro (深度推理)', value: 'deepseek-v4-pro' },
];

const GEMINI_PRESETS = [
  { label: 'Gemini 4 Hydrogen (推荐)', value: 'gemini-4-hydrogen' },
  { label: 'Gemini 4 Neon (均衡)', value: 'gemini-4-neon' },
  { label: 'Gemini 4 Carbon (旗舰)', value: 'gemini-4-carbon' },
  { label: 'Gemini 3.8 Flash', value: 'gemini-3.8-flash' },
];

const OPENAI_PRESETS = [
  { label: 'GPT-5 Mini (推荐)', value: 'gpt-5-mini' },
  { label: 'GPT-5 (旗舰)', value: 'gpt-5' },
  { label: 'GPT-4.1 Mini', value: 'gpt-4.1-mini' },
];

/** AI 大模型与 API Key 配置弹窗（2026-12 现役旗舰型号 + 零 Token 连通性验证 + 本地安全存储）。 */
export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  open,
  config,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<AiConfig>(config);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [dirtyWarn, setDirtyWarn] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setTestResult(null);
      setDirtyWarn(false);
    }
  }, [open, config]);

  if (!open) return null;

  const activeKey =
    draft.provider === 'direct_deepseek'
      ? draft.deepseekApiKey
      : draft.provider === 'direct_gemini'
        ? draft.geminiApiKey
        : draft.openaiApiKey;

  const activeBaseUrl =
    draft.provider === 'direct_deepseek'
      ? draft.deepseekBaseUrl
      : draft.provider === 'direct_openai'
        ? draft.openaiBaseUrl
        : '';

  const activeModel =
    draft.provider === 'direct_deepseek'
      ? draft.deepseekModel
      : draft.provider === 'direct_gemini'
        ? draft.geminiModel
        : draft.openaiModel;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testDirectAiConnection(
      draft.provider,
      activeKey,
      activeBaseUrl,
      activeModel
    );
    setTestResult(res);
    setTesting(false);
  };

  const handleSave = () => {
    const cleaned: AiConfig = {
      ...draft,
      deepseekApiKey: sanitizeApiKey(draft.deepseekApiKey),
      geminiApiKey: sanitizeApiKey(draft.geminiApiKey),
      openaiApiKey: sanitizeApiKey(draft.openaiApiKey),
      deepseekModel: draft.deepseekModel.trim() || DEFAULT_DEEPSEEK_MODEL,
      geminiModel: draft.geminiModel.trim() || DEFAULT_GEMINI_MODEL,
      openaiModel: draft.openaiModel.trim() || DEFAULT_OPENAI_MODEL,
      deepseekBaseUrl: draft.deepseekBaseUrl.trim() || 'https://api.deepseek.com/v1',
      openaiBaseUrl: draft.openaiBaseUrl.trim() || 'https://api.openai.com/v1',
    };
    onSave(cleaned);
    onClose();
  };

  const handleRestoreFree = () => {
    const next: AiConfig = { ...draft, provider: 'builtin_classics' };
    setDraft(next);
    onSave(next);
    onClose();
  };

  return (
    <div className="modal-backdrop center-modal" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <span className="card-title">
            <Sparkles size={17} style={{ color: 'var(--accent-gold)' }} />
            AI 深度解盘引擎配置
          </span>
          <button className="icon-btn icon-btn-muted" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body">
          <div className="banner-info" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              您的个人 API Key 仅保存在本机浏览器本地存储，请求直接从您的设备发往所选 AI 官网，绝不经由我们的云端中转或记录。
            </span>
          </div>

          {/* 通道列表 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PROVIDERS.map((p) => {
              const selected = draft.provider === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, provider: p.id }));
                    setTestResult(null);
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '11px 13px',
                    borderRadius: 14,
                    background: selected ? 'var(--accent-gold-bg)' : 'var(--surface-variant)',
                    border: `1px solid ${selected ? 'var(--accent-gold)' : 'var(--outline)'}`,
                  }}
                >
                  <div className="row-between">
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: selected ? 'var(--accent-gold)' : 'var(--text-primary)' }}>
                      {p.title}
                    </span>
                    {selected && <CheckCircle2 size={16} style={{ color: 'var(--accent-gold)' }} />}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>{p.subtitle}</div>
                </button>
              );
            })}
          </div>

          {/* 自配 Key 详细表单 */}
          {draft.provider !== 'builtin_classics' && (
            <div className="card" style={{ background: 'var(--bg-elevated)', padding: 13, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div className="section-label">
                  <span className="row-center" style={{ gap: 5 }}>
                    <KeyRound size={13} /> API Key（自动清洗多余空格与 Bearer 前缀）
                  </span>
                </div>
                <input
                  type="password"
                  autoComplete="off"
                  className="input-field"
                  placeholder={
                    draft.provider === 'direct_gemini' ? '粘贴 AIza... 开头的 Gemini Key' : '粘贴 sk-... 开头的 API Key'
                  }
                  value={activeKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDirtyWarn(hadDirtyCharacters(val));
                    setDraft((prev) =>
                      prev.provider === 'direct_deepseek'
                        ? { ...prev, deepseekApiKey: val }
                        : prev.provider === 'direct_gemini'
                          ? { ...prev, geminiApiKey: val }
                          : { ...prev, openaiApiKey: val }
                    );
                  }}
                />
                {dirtyWarn && (
                  <div style={{ fontSize: 11.5, color: 'var(--accent-gold)', marginTop: 5 }}>
                    检测到粘贴文本含不可见字符或 Bearer 前缀，保存与测试时将自动清洗。
                  </div>
                )}
              </div>

              {(draft.provider === 'direct_deepseek' || draft.provider === 'direct_openai') && (
                <div>
                  <div className="section-label">API Base URL（仅允许 HTTPS）</div>
                  <input
                    type="url"
                    className="input-field"
                    value={activeBaseUrl}
                    placeholder={
                      draft.provider === 'direct_deepseek'
                        ? 'https://api.deepseek.com/v1'
                        : 'https://api.openai.com/v1'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) =>
                        prev.provider === 'direct_deepseek'
                          ? { ...prev, deepseekBaseUrl: val }
                          : { ...prev, openaiBaseUrl: val }
                      );
                    }}
                  />
                </div>
              )}

              <div>
                <div className="section-label">选择或输入现役模型 ID</div>
                <div className="chip-row" style={{ marginBottom: 8 }}>
                  {(draft.provider === 'direct_deepseek'
                    ? DEEPSEEK_PRESETS
                    : draft.provider === 'direct_gemini'
                      ? GEMINI_PRESETS
                      : OPENAI_PRESETS
                  ).map((preset) => (
                    <button
                      key={preset.value}
                      className={`chip ${activeModel === preset.value ? 'active' : ''}`}
                      onClick={() =>
                        setDraft((prev) =>
                          prev.provider === 'direct_deepseek'
                            ? { ...prev, deepseekModel: preset.value }
                            : prev.provider === 'direct_gemini'
                              ? { ...prev, geminiModel: preset.value }
                              : { ...prev, openaiModel: preset.value }
                        )
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  className="input-field"
                  value={activeModel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) =>
                      prev.provider === 'direct_deepseek'
                        ? { ...prev, deepseekModel: val }
                        : prev.provider === 'direct_gemini'
                          ? { ...prev, geminiModel: val }
                          : { ...prev, openaiModel: val }
                    );
                  }}
                />
              </div>

              <button className="btn-ghost-indigo" onClick={handleTest} disabled={testing}>
                <Wifi size={14} />
                {testing ? '正在零 Token 检测连通性...' : '测试 Key 连通性（零 Token 消耗）'}
              </button>

              {testResult && (
                <div className={testResult.ok ? 'banner-info' : 'banner-warn'}>
                  {testResult.ok ? '✅ ' : '⚠️ '}
                  {testResult.message}
                </div>
              )}
            </div>
          )}

          <div className="row-between" style={{ gap: 8 }}>
            <button className="btn-secondary" onClick={handleRestoreFree}>
              <RotateCcw size={14} />
              恢复免费通道
            </button>
            <button className="btn-primary" style={{ flex: 1 }} onClick={handleSave}>
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
