import React, { useEffect, useState } from 'react';
import { Network, RotateCcw, Server, ShieldAlert, Smartphone, X } from 'lucide-react';
import { pingServerHealth, validateServerUrl } from '../services/apiClient';
import { DEFAULT_SERVER_URL } from '../services/storage';

interface ServerSettingsModalProps {
  open: boolean;
  serverUrl: string;
  isOffline: boolean;
  onClose: () => void;
  onSaveUrl: (url: string) => void;
  onOpenCompliance: () => void;
  onOpenIosGuide: () => void;
}

/** 服务器地址配置、实时健康探测与 iOS 安装入口弹窗。 */
export const ServerSettingsModal: React.FC<ServerSettingsModalProps> = ({
  open,
  serverUrl,
  isOffline,
  onClose,
  onSaveUrl,
  onOpenCompliance,
  onOpenIosGuide,
}) => {
  const [urlDraft, setUrlDraft] = useState(serverUrl);
  const [pinging, setPinging] = useState(false);
  const [pingRes, setPingRes] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setUrlDraft(serverUrl);
      setPingRes(null);
    }
  }, [open, serverUrl]);

  if (!open) return null;

  const handlePing = async () => {
    setPinging(true);
    setPingRes(null);
    const res = await pingServerHealth(urlDraft);
    setPingRes(res);
    setPinging(false);
  };

  const handleSave = () => {
    const check = validateServerUrl(urlDraft);
    if (!check.valid) {
      setPingRes({ ok: false, message: check.valueOrError });
      return;
    }
    onSaveUrl(check.valueOrError);
    onClose();
  };

  return (
    <div className="modal-backdrop center-modal" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <span className="card-title">
            <Server size={17} style={{ color: 'var(--accent-gold)' }} />
            云端引擎与系统设置
          </span>
          <button className="icon-btn icon-btn-muted" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body">
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            当前运行状态：
            <strong style={{ color: isOffline ? 'var(--accent-gold)' : 'var(--accent-green)' }}>
              {isOffline ? '端侧离线同源引擎（断网可用）' : '已连接云端实时开奖与排盘中枢'}
            </strong>
          </div>

          <div>
            <div className="section-label">后端 API 地址（默认已接亚太 Cloud Run 集群）</div>
            <input
              type="url"
              className="input-field"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder={DEFAULT_SERVER_URL}
            />
          </div>

          <div className="row-between" style={{ gap: 8 }}>
            <button className="btn-ghost-indigo" style={{ flex: 1 }} onClick={handlePing} disabled={pinging}>
              <Network size={14} />
              {pinging ? '探测延迟中...' : '实时连通性测速'}
            </button>
            <button
              className="btn-secondary"
              onClick={() => {
                setUrlDraft(DEFAULT_SERVER_URL);
                setPingRes(null);
              }}
            >
              <RotateCcw size={14} />
              恢复官方云端
            </button>
          </div>

          {pingRes && (
            <div className={pingRes.ok ? 'banner-info' : 'banner-warn'}>
              {pingRes.ok ? '✅ ' : '⚠️ '}
              {pingRes.message}
            </div>
          )}

          <div style={{ borderTop: '0.5px solid var(--outline)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              className="btn-secondary"
              style={{ justifyContent: 'space-between', width: '100%' }}
              onClick={() => {
                onClose();
                onOpenIosGuide();
              }}
            >
              <span className="row-center" style={{ gap: 8 }}>
                <Smartphone size={15} style={{ color: 'var(--accent-gold)' }} />
                iPhone / iPad 添加到主屏幕教程
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>查看</span>
            </button>

            <button
              className="btn-secondary"
              style={{ justifyContent: 'space-between', width: '100%' }}
              onClick={() => {
                onClose();
                onOpenCompliance();
              }}
            >
              <span className="row-center" style={{ gap: 8 }}>
                <ShieldAlert size={15} style={{ color: 'var(--accent-indigo)' }} />
                理性娱乐与数据隐私合规声明
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>v1.5.3 PWA</span>
            </button>
          </div>

          <button className="btn-primary" style={{ width: '100%' }} onClick={handleSave}>
            保存并刷新连接
          </button>
        </div>
      </div>
    </div>
  );
};

interface ComplianceModalProps {
  open: boolean;
  onAccept: () => void;
}

/** 首次启动及随时可阅的理性娱乐与隐私合规声明弹窗。 */
export const ComplianceModal: React.FC<ComplianceModalProps> = ({ open, onAccept }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop center-modal">
      <div className="sheet-panel">
        <div className="sheet-handle" />
        <div className="sheet-header">
          <span className="card-title">
            <ShieldAlert size={18} style={{ color: 'var(--accent-gold)' }} />
            理性娱乐与隐私声明
          </span>
        </div>
        <div className="sheet-body">
          <div style={{ fontSize: 13.5, lineHeight: 1.75, color: 'var(--text-primary)' }}>
            <p style={{ margin: '0 0 10px' }}>
              <strong>1. 概率属性与理性提示：</strong>
              双色球、大乐透、福彩3D、七星彩均属于独立随机概率游戏。本工具结合传统子平八字易理文化与历史开奖统计规律生成参考号码，仅供文化兴趣与娱乐消遣，<strong>不构成任何中奖承诺或投资建议</strong>。请量力而行，切勿沉迷，未满 18 周岁严禁购买彩票。
            </p>
            <p style={{ margin: '0 0 10px' }}>
              <strong>2. 零售彩声明：</strong>
              本应用仅提供数据分析与模拟机选，不提供任何在线购彩、代购、资金充值或投注交易功能。
            </p>
            <p style={{ margin: 0 }}>
              <strong>3. 本地隐私优先：</strong>
              您的生辰档案、收藏注单及可选的个人 AI API Key 均保存在您的设备本地浏览器存储中；个人 AI Key 仅直连对应大模型官网，绝不上传至我们的服务器。
            </p>
          </div>
          <button className="btn-primary" style={{ width: '100%' }} onClick={onAccept}>
            我已阅读并承诺理性娱乐
          </button>
        </div>
      </div>
    </div>
  );
};
