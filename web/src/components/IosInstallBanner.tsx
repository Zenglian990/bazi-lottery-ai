import React, { useMemo, useState } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { loadIosInstallDismissed, saveIosInstallDismissed } from '../services/storage';

interface IosInstallBannerProps {
  forceShowGuide?: boolean;
  onCloseGuide?: () => void;
}

/** 检测当前是否运行在 iPhone / iPad 浏览器且尚未安装为桌面独立 PWA。 */
export function detectIosBrowserNotStandalone(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches;
  return isIos && !isStandalone;
}

/** iPhone / iPad Safari 专属「添加到主屏幕」优雅一步引导条与图文弹窗。 */
export const IosInstallBanner: React.FC<IosInstallBannerProps> = ({
  forceShowGuide = false,
  onCloseGuide,
}) => {
  const isIosBrowser = useMemo(() => detectIosBrowserNotStandalone(), []);
  const [dismissed, setDismissed] = useState<boolean>(() => loadIosInstallDismissed());
  const [showGuideModal, setShowGuideModal] = useState(false);

  const modalOpen = forceShowGuide || showGuideModal;

  const handleCloseModal = () => {
    setShowGuideModal(false);
    onCloseGuide?.();
  };

  return (
    <>
      {isIosBrowser && !dismissed && (
        <div
          className="card"
          style={{
            padding: '11px 13px',
            borderColor: 'var(--outline-strong)',
            background: 'linear-gradient(135deg, var(--accent-gold-bg), var(--surface))',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Smartphone size={20} style={{ color: 'var(--accent-gold)', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>安装到 iPhone 桌面 · 原生全屏体验</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              点击 Safari 底部「分享」→「添加到主屏幕」，免 App Store 秒装
            </div>
          </div>
          <button
            className="btn-ghost-gold"
            style={{ padding: '5px 10px', minHeight: 32, flexShrink: 0 }}
            onClick={() => setShowGuideModal(true)}
          >
            步骤
          </button>
          <button
            aria-label="关闭安装提示"
            style={{ color: 'var(--text-muted)', padding: 4 }}
            onClick={() => {
              setDismissed(true);
              saveIosInstallDismissed(true);
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop center-modal" onClick={handleCloseModal}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <span className="card-title">
                <Smartphone size={18} style={{ color: 'var(--accent-gold)' }} />
                iPhone / iPad 添加到主屏幕教程
              </span>
              <button className="icon-btn icon-btn-muted" onClick={handleCloseModal} aria-label="关闭">
                <X size={18} />
              </button>
            </div>
            <div className="sheet-body">
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                本应用已完整适配 iOS Safari PWA 独立全屏模式。添加到桌面后无浏览器地址栏、支持离线排盘选号且自动热更新，无需付费或每 7 天重签：
              </div>
              <div className="card" style={{ background: 'var(--surface-variant)', padding: 13 }}>
                <div className="row-center" style={{ marginBottom: 10 }}>
                  <span className="ball ball-gold ball-xs">1</span>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>使用 iPhone 自带 Safari 浏览器打开本页</div>
                </div>
                <div className="row-center" style={{ marginBottom: 10 }}>
                  <span className="ball ball-gold ball-xs">2</span>
                  <div style={{ fontSize: 13.5 }}>
                    点击屏幕底部工具栏中间的 <Share size={14} style={{ verticalAlign: 'middle', color: 'var(--accent-indigo)' }} />{' '}
                    <strong>分享图标</strong>
                  </div>
                </div>
                <div className="row-center" style={{ marginBottom: 10 }}>
                  <span className="ball ball-gold ball-xs">3</span>
                  <div style={{ fontSize: 13.5 }}>
                    向上滑动菜单，点击 <PlusSquare size={14} style={{ verticalAlign: 'middle', color: 'var(--accent-gold)' }} />{' '}
                    <strong>「添加到主屏幕」</strong>
                  </div>
                </div>
                <div className="row-center">
                  <span className="ball ball-gold ball-xs">4</span>
                  <div style={{ fontSize: 13.5 }}>
                    点击右上角 <strong>「添加」</strong>，桌面即刻出现「曾练彩票助手」独立图标！
                  </div>
                </div>
              </div>
              <button className="btn-primary" style={{ width: '100%' }} onClick={handleCloseModal}>
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
