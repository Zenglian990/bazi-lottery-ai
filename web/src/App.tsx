import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CloudOff,
  Compass,
  Dices,
  Moon,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type {
  AiConfig,
  BaziDestiny,
  BirthInputState,
  DrawRecord,
  LotteryCode,
  LotteryStats,
  RecommendationItem,
  RecommendResponse,
  RecommendStrategy,
  SavedTicket,
  ThemeMode,
  TodayFortune,
} from './types/domain';
import { computeOfflineDestiny, computeOfflineTodayFortune } from './engine/baziEngine';
import {
  computeStatsFromDraws,
  generateOfflineRecommendations,
  loadOfflineSeedData,
} from './engine/offlineRecommend';
import { LOTTERY_RULES } from './engine/lotteryRules';
import {
  fetchDestiny,
  fetchLotteryHistory,
  fetchLotteryStats,
  fetchRecommendation,
  fetchTodayFortune,
} from './services/apiClient';
import { streamDivination } from './services/aiService';
import {
  loadAiConfig,
  loadBirthInput,
  loadBirthProfiles,
  loadHasAcceptedCompliance,
  loadHasCustomizedBirth,
  loadSavedTickets,
  loadServerUrl,
  loadTheme,
  saveAiConfig,
  saveBirthInput,
  saveBirthProfiles,
  saveHasAcceptedCompliance,
  saveHasCustomizedBirth,
  saveSavedTickets,
  saveServerUrl,
  saveTheme,
} from './services/storage';
import { AiDivinationSheet } from './components/AiDivinationSheet';
import { AiSettingsModal } from './components/AiSettingsModal';
import { IosInstallBanner } from './components/IosInstallBanner';
import { ComplianceModal, ServerSettingsModal } from './components/Modals';
import { SavedTicketsModal } from './components/SavedTicketsModal';
import { BirthScreen } from './screens/BirthScreen';
import { DestinyScreen } from './screens/DestinyScreen';
import { RecommendScreen } from './screens/RecommendScreen';
import { StatsScreen } from './screens/StatsScreen';

type TabIndex = 0 | 1 | 2 | 3;

export const App: React.FC = () => {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [tab, setTab] = useState<TabIndex>(0);
  const [serverUrl, setServerUrl] = useState<string>(() => loadServerUrl());
  const [isOffline, setIsOffline] = useState<boolean>(false);

  const [birthInput, setBirthInput] = useState<BirthInputState>(() => loadBirthInput());
  const [profiles, setProfiles] = useState<BirthInputState[]>(() => loadBirthProfiles());
  const [hasCustomizedBirth, setHasCustomizedBirth] = useState<boolean>(() => loadHasCustomizedBirth());
  const [hasAcceptedCompliance, setHasAcceptedCompliance] = useState<boolean>(() =>
    loadHasAcceptedCompliance()
  );

  // 首帧毫秒级端侧同源计算，彻底消除冷启动白屏等待
  const [destiny, setDestiny] = useState<BaziDestiny>(() => computeOfflineDestiny(loadBirthInput()));
  const [todayFortune, setTodayFortune] = useState<TodayFortune>(() =>
    computeOfflineTodayFortune(computeOfflineDestiny(loadBirthInput()))
  );

  const [lotteryType, setLotteryType] = useState<LotteryCode>('ssq');
  const [strategy, setStrategy] = useState<RecommendStrategy>('balanced');
  const [betCount, setBetCount] = useState<number>(3);
  const [useCustomWeights, setUseCustomWeights] = useState<boolean>(false);
  const [wBazi, setWBazi] = useState<number>(40);
  const [wFreq, setWFreq] = useState<number>(35);
  const [wOmission, setWOmission] = useState<number>(25);

  const [lockedPrimary, setLockedPrimary] = useState<number[]>([]);
  const [excludedPrimary, setExcludedPrimary] = useState<number[]>([]);
  const [lockedSecondary, setLockedSecondary] = useState<number[]>([]);
  const [excludedSecondary, setExcludedSecondary] = useState<number[]>([]);

  const [statsByType, setStatsByType] = useState<Partial<Record<LotteryCode, LotteryStats>>>({});
  const [drawsByType, setDrawsByType] = useState<Record<LotteryCode, DrawRecord[]>>({
    ssq: [],
    dlt: [],
    fc3d: [],
    qxc: [],
  });
  const [recommendation, setRecommendation] = useState<RecommendResponse | null>(() =>
    generateOfflineRecommendations({
      lotteryType: 'ssq',
      destiny: computeOfflineDestiny(loadBirthInput()),
      strategy: 'balanced',
      count: 3,
      userName: loadBirthInput().userName,
    })
  );

  const [isRecommending, setIsRecommending] = useState(false);
  const [isStatsLoading, setIsStatsLoading] = useState(false);
  const [savedTickets, setSavedTickets] = useState<SavedTicket[]>(() => loadSavedTickets());
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());

  // 弹窗状态
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [showCompliance, setShowCompliance] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  // AI 解盘流式抽屉状态
  const [divinationItem, setDivinationItem] = useState<RecommendationItem | null>(null);
  const [divinationText, setDivinationText] = useState('');
  const [divinationReasoning, setDivinationReasoning] = useState('');
  const [divinationNotice, setDivinationNotice] = useState<string | null>(null);
  const [isAiStreaming, setIsAiStreaming] = useState(false);
  const aiAbortRef = useRef<AbortController | null>(null);

  // Toast 通知
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const recommendSeqRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const copyText = useCallback(
    async (text: string) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        showToast('已复制到剪贴板');
      } catch {
        showToast('复制失败，请长按文本手动复制');
      }
    },
    [showToast]
  );

  // 同步 HTML 主题属性与 iOS 状态栏 theme-color
  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  // 异步载入离线开奖种子作为冷启动/断网兜底
  useEffect(() => {
    let active = true;
    loadOfflineSeedData().then((seed) => {
      if (!active) return;
      setDrawsByType((prev) => ({
        ssq: prev.ssq.length ? prev.ssq : seed.ssq || [],
        dlt: prev.dlt.length ? prev.dlt : seed.dlt || [],
        fc3d: prev.fc3d.length ? prev.fc3d : seed.fc3d || [],
        qxc: prev.qxc.length ? prev.qxc : seed.qxc || [],
      }));
      setStatsByType((prev) => {
        const next = { ...prev };
        (['ssq', 'dlt', 'fc3d', 'qxc'] as LotteryCode[]).forEach((c) => {
          if (!next[c] && seed[c]?.length) {
            next[c] = computeStatsFromDraws(c, seed[c]);
          }
        });
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // 拉取云端八字命盘与今日黄历（失败自动保持端侧同源计算结果）
  const syncDestinyAndFortune = useCallback(
    async (input: BirthInputState, targetUrl: string) => {
      const localDestiny = computeOfflineDestiny(input);
      setDestiny(localDestiny);
      setTodayFortune(computeOfflineTodayFortune(localDestiny));

      try {
        const [cloudDestiny, cloudFortune] = await Promise.all([
          fetchDestiny(targetUrl, input),
          fetchTodayFortune(targetUrl, input),
        ]);
        setDestiny(cloudDestiny);
        setTodayFortune(cloudFortune);
        setIsOffline(false);
        return cloudDestiny;
      } catch {
        setIsOffline(true);
        return localDestiny;
      }
    },
    []
  );

  // 拉取当前彩种走势统计与历史开奖
  const syncLotteryData = useCallback(
    async (code: LotteryCode, targetUrl: string) => {
      setIsStatsLoading(true);
      try {
        const [cloudStats, cloudHistory] = await Promise.all([
          fetchLotteryStats(targetUrl, code),
          fetchLotteryHistory(targetUrl, code, 30),
        ]);
        setStatsByType((prev) => ({ ...prev, [code]: cloudStats }));
        setDrawsByType((prev) => ({ ...prev, [code]: cloudHistory }));
        setIsOffline(false);
      } catch {
        setIsOffline(true);
      } finally {
        setIsStatsLoading(false);
      }
    },
    []
  );

  // 执行云端/离线双轨选号（带请求序号防竞态覆盖）
  const runRecommend = useCallback(
    async (override?: {
      code?: LotteryCode;
      input?: BirthInputState;
      destinyObj?: BaziDestiny;
      strat?: RecommendStrategy;
      cnt?: number;
      customW?: boolean;
      wb?: number;
      wf?: number;
      wo?: number;
      lp?: number[];
      ep?: number[];
      ls?: number[];
      es?: number[];
      url?: string;
    }) => {
      const seq = ++recommendSeqRef.current;
      const code = override?.code ?? lotteryType;
      const input = override?.input ?? birthInput;
      const destObj = override?.destinyObj ?? destiny;
      const strat = override?.strat ?? strategy;
      const cnt = override?.cnt ?? betCount;
      const customW = override?.customW ?? useCustomWeights;
      const wb = override?.wb ?? wBazi;
      const wf = override?.wf ?? wFreq;
      const wo = override?.wo ?? wOmission;
      const lp = override?.lp ?? lockedPrimary;
      const ep = override?.ep ?? excludedPrimary;
      const ls = override?.ls ?? lockedSecondary;
      const es = override?.es ?? excludedSecondary;
      const url = override?.url ?? serverUrl;

      setIsRecommending(true);
      // 当彩种或命盘变化时，首帧毫秒级同步渲染端侧同源结果，彻底消除新旧彩种/旧命盘短暂混显
      const instantLocal = generateOfflineRecommendations({
        lotteryType: code,
        destiny: destObj,
        stats: statsByType[code],
        strategy: strat,
        count: cnt,
        useCustomWeights: customW,
        wBazi: wb,
        wFreq: wf,
        wOmission: wo,
        lockedPrimary: lp,
        excludedPrimary: ep,
        lockedSecondary: ls,
        excludedSecondary: es,
        userName: input.userName,
      });
      if (override?.code !== undefined || override?.input !== undefined || override?.destinyObj !== undefined) {
        setRecommendation(instantLocal);
      }

      try {
        const cloudResp = await fetchRecommendation(url, input, {
          lotteryType: code,
          count: cnt,
          strategy: strat,
          useCustomWeights: customW,
          wBazi: wb,
          wFreq: wf,
          wOmission: wo,
          lockedPrimary: lp,
          excludedPrimary: ep,
          lockedSecondary: ls,
          excludedSecondary: es,
        });
        if (seq !== recommendSeqRef.current) return;
        setRecommendation(cloudResp);
        setIsOffline(false);
      } catch {
        if (seq !== recommendSeqRef.current) return;
        setIsOffline(true);
        setRecommendation(instantLocal);
      } finally {
        if (seq === recommendSeqRef.current) setIsRecommending(false);
      }
    },
    [
      lotteryType,
      birthInput,
      destiny,
      strategy,
      betCount,
      useCustomWeights,
      wBazi,
      wFreq,
      wOmission,
      lockedPrimary,
      excludedPrimary,
      lockedSecondary,
      excludedSecondary,
      serverUrl,
      statsByType,
    ]
  );

  // 初始启动联调云端
  useEffect(() => {
    void (async () => {
      const resolvedDestiny = await syncDestinyAndFortune(birthInput, serverUrl);
      await Promise.all([
        syncLotteryData(lotteryType, serverUrl),
        runRecommend({ destinyObj: resolvedDestiny }),
      ]);
    })();
    // 仅在首次挂载或更换服务器地址时全量拉取
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverUrl]);

  const handleSelectLottery = (code: LotteryCode) => {
    if (code === lotteryType) return;
    setLotteryType(code);
    setLockedPrimary([]);
    setExcludedPrimary([]);
    setLockedSecondary([]);
    setExcludedSecondary([]);
    void syncLotteryData(code, serverUrl);
    void runRecommend({ code, lp: [], ep: [], ls: [], es: [] });
  };

  const toggleConstraint = (num: number, isSecondary: boolean) => {
    const spec = LOTTERY_RULES[lotteryType];
    const maxLock = isSecondary ? Math.max(1, spec.secondaryCount) : Math.max(1, spec.primaryCount - 1);
    const locked = isSecondary ? lockedSecondary : lockedPrimary;
    const excluded = isSecondary ? excludedSecondary : excludedPrimary;
    const setLocked = isSecondary ? setLockedSecondary : setLockedPrimary;
    const setExcluded = isSecondary ? setExcludedSecondary : setExcludedPrimary;

    if (locked.includes(num)) {
      setLocked(locked.filter((x) => x !== num));
      setExcluded([...excluded, num]);
    } else if (excluded.includes(num)) {
      setExcluded(excluded.filter((x) => x !== num));
    } else {
      if (locked.length >= maxLock) {
        showToast(`${isSecondary ? '后区' : '主区'}最多可定胆 ${maxLock} 个号码`);
        return;
      }
      setLocked([...locked, num]);
    }
  };

  const handleLockFromStats = (num: number, isSecondary: boolean) => {
    const spec = LOTTERY_RULES[lotteryType];
    const maxLock = isSecondary ? Math.max(1, spec.secondaryCount) : Math.max(1, spec.primaryCount - 1);
    if (isSecondary) {
      const nextEx = excludedSecondary.filter((x) => x !== num);
      const nextLk = lockedSecondary.includes(num)
        ? lockedSecondary
        : lockedSecondary.length < maxLock
          ? [...lockedSecondary, num]
          : lockedSecondary;
      setExcludedSecondary(nextEx);
      setLockedSecondary(nextLk);
    } else {
      const nextEx = excludedPrimary.filter((x) => x !== num);
      const nextLk = lockedPrimary.includes(num)
        ? lockedPrimary
        : lockedPrimary.length < maxLock
          ? [...lockedPrimary, num]
          : lockedPrimary;
      setExcludedPrimary(nextEx);
      setLockedPrimary(nextLk);
    }
    showToast(`已将 ${num} 加入${isSecondary ? '后区' : '主区'}定胆，切换「智能机选」生效`);
  };

  const handleExcludeFromStats = (num: number, isSecondary: boolean) => {
    if (isSecondary) {
      setLockedSecondary((prev) => prev.filter((x) => x !== num));
      setExcludedSecondary((prev) => (prev.includes(num) ? prev : [...prev, num]));
    } else {
      setLockedPrimary((prev) => prev.filter((x) => x !== num));
      setExcludedPrimary((prev) => (prev.includes(num) ? prev : [...prev, num]));
    }
    showToast(`已将 ${num} 加入${isSecondary ? '后区' : '主区'}杀号，切换「智能机选」生效`);
  };

  // 启动 AI 解盘流
  const startDivination = useCallback(
    (item: RecommendationItem, overrideCfg?: AiConfig) => {
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      setDivinationItem(item);
      setDivinationText('');
      setDivinationReasoning('');
      setDivinationNotice(null);
      setIsAiStreaming(true);

      void streamDivination({
        config: overrideCfg ?? aiConfig,
        lotteryType,
        primaryNumbers: item.primary_numbers || [],
        secondaryNumbers: item.secondary_numbers || [],
        destiny,
        userName: birthInput.userName || '缘主',
        ticketIndex: item.bet_index - 1,
        signal: controller.signal,
        onDelta: (chunk) => setDivinationText((prev) => prev + chunk),
        onReasoningDelta: (chunk) => setDivinationReasoning((prev) => prev + chunk),
        onFallback: (reason) => setDivinationNotice(reason),
      }).finally(() => {
        if (aiAbortRef.current === controller) {
          setIsAiStreaming(false);
        }
      });
    },
    [aiConfig, lotteryType, destiny, birthInput.userName]
  );

  const handleCloseDivination = () => {
    aiAbortRef.current?.abort();
    setIsAiStreaming(false);
    setDivinationItem(null);
  };

  const handleSaveSingleTicket = (item: RecommendationItem) => {
    const ticket: SavedTicket = {
      id: `tk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      lotteryType,
      primaryNumbers: item.primary_numbers || [],
      secondaryNumbers: item.secondary_numbers || [],
      strategy,
      createdAt: Date.now(),
    };
    const next = [ticket, ...savedTickets].slice(0, 100);
    setSavedTickets(next);
    saveSavedTickets(next);
    showToast(`已收藏第 ${item.bet_index} 注，可在「收藏对奖」自动核对`);
  };

  const handleSaveAllTickets = () => {
    const items = recommendation?.recommendations || [];
    if (!items.length) return;
    const now = Date.now();
    const additions: SavedTicket[] = items.map((item, idx) => ({
      id: `tk-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      lotteryType,
      primaryNumbers: item.primary_numbers || [],
      secondaryNumbers: item.secondary_numbers || [],
      strategy,
      createdAt: now,
    }));
    const next = [...additions, ...savedTickets].slice(0, 100);
    setSavedTickets(next);
    saveSavedTickets(next);
    showToast(`已一键收藏本批 ${items.length} 注号码`);
  };

  const handleOpenSavedModal = () => {
    setShowSavedModal(true);
    // 后台顺带预拉其他有收藏彩种的最新开奖用于即时对奖
    const typesInSaved = Array.from(new Set(savedTickets.map((t) => t.lotteryType)));
    for (const c of typesInSaved) {
      if (!drawsByType[c]?.length) {
        void syncLotteryData(c, serverUrl);
      }
    }
  };

  return (
    <div className="app-shell">
      {/* 顶部毛玻璃导航栏 */}
      <header className="top-bar">
        <div className="brand-wrap">
          <img src="./pwa-192x192.png" alt="曾练彩票助手" className="brand-logo" />
          <span className="brand-title">曾练彩票助手</span>
          {isOffline && (
            <span className="badge-offline">
              <CloudOff size={11} />
              离线引擎
            </span>
          )}
        </div>
        <div className="top-actions">
          <button
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? '切换宣纸浅色主题' : '切换玄墨暗金主题'}
            title={theme === 'dark' ? '切换宣纸浅色主题' : '切换玄墨暗金主题'}
          >
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            className="icon-btn"
            onClick={() => setShowAiSettings(true)}
            aria-label="AI 模型与 API Key 设置"
            title="AI 模型与 API Key 设置"
          >
            <Sparkles size={19} />
          </button>
          <button
            className="icon-btn icon-btn-muted"
            onClick={() => setShowServerSettings(true)}
            aria-label="服务器与系统设置"
            title="服务器与系统设置"
          >
            <Settings size={19} />
          </button>
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="main-content">
        <IosInstallBanner forceShowGuide={showIosGuide} onCloseGuide={() => setShowIosGuide(false)} />

        {tab === 0 && (
          <RecommendScreen
            lotteryType={lotteryType}
            birthInput={birthInput}
            hasCustomizedBirth={hasCustomizedBirth}
            destiny={destiny}
            recommendation={recommendation}
            strategy={strategy}
            betCount={betCount}
            isLoading={isRecommending}
            useCustomWeights={useCustomWeights}
            wBazi={wBazi}
            wFreq={wFreq}
            wOmission={wOmission}
            lockedPrimary={lockedPrimary}
            excludedPrimary={excludedPrimary}
            lockedSecondary={lockedSecondary}
            excludedSecondary={excludedSecondary}
            savedCount={savedTickets.length}
            onSelectLottery={handleSelectLottery}
            onSelectStrategy={(s) => {
              setStrategy(s);
              void runRecommend({ strat: s, customW: false });
            }}
            onSelectBetCount={(c) => {
              setBetCount(c);
              void runRecommend({ cnt: c });
            }}
            onToggleCustomWeights={(v) => {
              setUseCustomWeights(v);
              void runRecommend({ customW: v });
            }}
            onUpdateWeights={(b, f, o) => {
              setWBazi(b);
              setWFreq(f);
              setWOmission(o);
            }}
            onTogglePrimaryConstraint={(n) => toggleConstraint(n, false)}
            onToggleSecondaryConstraint={(n) => toggleConstraint(n, true)}
            onClearConstraints={() => {
              setLockedPrimary([]);
              setExcludedPrimary([]);
              setLockedSecondary([]);
              setExcludedSecondary([]);
              showToast('已清空定胆与杀号条件');
            }}
            onReroll={() => void runRecommend()}
            onOpenDivination={(item) => startDivination(item)}
            onSaveTicket={handleSaveSingleTicket}
            onSaveAll={handleSaveAllTickets}
            onCopy={(txt) => void copyText(txt)}
            onOpenSavedModal={handleOpenSavedModal}
            onGoBirthTab={() => setTab(3)}
          />
        )}

        {tab === 1 && (
          <DestinyScreen
            destiny={destiny}
            todayFortune={todayFortune}
            onGoBirthTab={() => setTab(3)}
          />
        )}

        {tab === 2 && (
          <StatsScreen
            lotteryType={lotteryType}
            stats={statsByType[lotteryType] ?? null}
            draws={drawsByType[lotteryType] || []}
            isLoading={isStatsLoading}
            lockedPrimary={lockedPrimary}
            excludedPrimary={excludedPrimary}
            lockedSecondary={lockedSecondary}
            excludedSecondary={excludedSecondary}
            onSelectLottery={handleSelectLottery}
            onLockNumber={handleLockFromStats}
            onExcludeNumber={handleExcludeFromStats}
          />
        )}

        {tab === 3 && (
          <BirthScreen
            birthInput={birthInput}
            profiles={profiles}
            onApplyBirth={(next, switchToRecommend) => {
              setBirthInput(next);
              saveBirthInput(next);
              setHasCustomizedBirth(true);
              saveHasCustomizedBirth(true);
              showToast(`已更新【${next.userName}】生辰排盘`);
              void (async () => {
                const d = await syncDestinyAndFortune(next, serverUrl);
                await runRecommend({ input: next, destinyObj: d });
              })();
              if (switchToRecommend) setTab(0);
            }}
            onSaveProfile={(prof) => {
              const next = [prof, ...profiles.filter((x) => x.id !== prof.id)].slice(0, 12);
              setProfiles(next);
              saveBirthProfiles(next);
              showToast(`已保存档案：${prof.label}`);
            }}
            onDeleteProfile={(id) => {
              const next = profiles.filter((x) => x.id !== id);
              setProfiles(next);
              saveBirthProfiles(next);
              showToast('已删除生辰档案');
            }}
          />
        )}
      </main>

      {/* 底部 4-Tab iOS 原生毛玻璃导航栏 */}
      <nav className="bottom-nav" aria-label="主导航">
        {[
          { idx: 0 as TabIndex, label: '智能机选', Icon: Dices },
          { idx: 1 as TabIndex, label: '命盘格局', Icon: Compass },
          { idx: 2 as TabIndex, label: '冷热走势', Icon: TrendingUp },
          { idx: 3 as TabIndex, label: '生辰排盘', Icon: Calendar },
        ].map(({ idx, label, Icon }) => (
          <button
            key={idx}
            className={`nav-item ${tab === idx ? 'active' : ''}`}
            onClick={() => {
              setTab(idx);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={tab === idx ? 'page' : undefined}
          >
            <Icon size={20} strokeWidth={tab === idx ? 2.4 : 1.9} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* AI 深度解盘抽屉 */}
      <AiDivinationSheet
        open={Boolean(divinationItem)}
        lotteryType={lotteryType}
        betIndex={divinationItem?.bet_index ?? 1}
        primaryNumbers={divinationItem?.primary_numbers ?? []}
        secondaryNumbers={divinationItem?.secondary_numbers ?? []}
        text={divinationText}
        reasoningText={divinationReasoning}
        fallbackNotice={divinationNotice}
        isStreaming={isAiStreaming}
        aiConfig={aiConfig}
        onClose={handleCloseDivination}
        onRetry={() => divinationItem && startDivination(divinationItem)}
        onOpenAiSettings={() => setShowAiSettings(true)}
        onCopy={(txt) => void copyText(txt)}
      />

      {/* AI 模型配置弹窗 */}
      <AiSettingsModal
        open={showAiSettings}
        config={aiConfig}
        onClose={() => setShowAiSettings(false)}
        onSave={(next) => {
          setAiConfig(next);
          saveAiConfig(next);
          showToast('AI 引擎配置已保存');
          if (divinationItem) {
            startDivination(divinationItem, next);
          }
        }}
      />

      {/* 收藏夹与自动对奖弹窗 */}
      <SavedTicketsModal
        open={showSavedModal}
        tickets={savedTickets}
        drawsByType={drawsByType}
        onClose={() => setShowSavedModal(false)}
        onDelete={(id) => {
          const next = savedTickets.filter((t) => t.id !== id);
          setSavedTickets(next);
          saveSavedTickets(next);
          showToast('已移除收藏注单');
        }}
        onClearAll={() => {
          setSavedTickets([]);
          saveSavedTickets([]);
          showToast('已清空收藏夹');
        }}
        onCopy={(txt) => void copyText(txt)}
      />

      {/* 云端设置与合规弹窗 */}
      <ServerSettingsModal
        open={showServerSettings}
        serverUrl={serverUrl}
        isOffline={isOffline}
        onClose={() => setShowServerSettings(false)}
        onSaveUrl={(u) => {
          setServerUrl(u);
          saveServerUrl(u);
          showToast('服务器配置已更新');
        }}
        onOpenCompliance={() => setShowCompliance(true)}
        onOpenIosGuide={() => setShowIosGuide(true)}
      />

      <ComplianceModal
        open={!hasAcceptedCompliance || showCompliance}
        onAccept={() => {
          setHasAcceptedCompliance(true);
          saveHasAcceptedCompliance(true);
          setShowCompliance(false);
        }}
      />

      {toast && (
        <div className="toast-bar" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};
