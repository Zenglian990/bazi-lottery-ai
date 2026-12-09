import type { AiConfig, BirthInputState, SavedTicket, ThemeMode } from '../types/domain';

export const DEFAULT_SERVER_URL = 'https://bazi-lottery-79709693345.asia-east1.run.app';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
export const DEFAULT_OPENAI_MODEL = 'gpt-5-mini';

const KEYS = {
  theme: 'zeng_theme_v1',
  serverUrl: 'zeng_server_url_v1',
  birthInput: 'zeng_birth_input_v1',
  birthProfiles: 'zeng_birth_profiles_v1',
  hasCustomizedBirth: 'zeng_birth_customized_v1',
  hasAcceptedCompliance: 'zeng_compliance_v1',
  savedTickets: 'zeng_saved_tickets_v1',
  aiConfig: 'zeng_ai_config_v1',
  iosInstallDismissed: 'zeng_ios_install_dismissed_v1',
};

const LEGACY_DEEPSEEK_MODELS: Record<string, string> = {
  'deepseek-chat': 'deepseek-flash',
  'deepseek-reasoner': 'deepseek-v4-pro',
  'deepseek-v3': 'deepseek-flash',
  'deepseek-r1': 'deepseek-v4-pro',
};

const LEGACY_GEMINI_MODELS: Record<string, string> = {
  'gemini-1.5-flash': 'gemini-4-hydrogen',
  'gemini-1.5-pro': 'gemini-4-carbon',
  'gemini-2.0-flash': 'gemini-4-hydrogen',
  'gemini-2.0-flash-exp': 'gemini-4-hydrogen',
  'gemini-2.5-flash': 'gemini-4-hydrogen',
  'gemini-2.5-flash-lite': 'gemini-4-hydrogen',
  'gemini-2.5-pro': 'gemini-4-carbon',
  'gemini-3-flash-preview': 'gemini-4-hydrogen',
  'gemini-3-pro-preview': 'gemini-4-carbon',
};

const LEGACY_OPENAI_MODELS: Record<string, string> = {
  'gpt-3.5-turbo': 'gpt-5-mini',
  'gpt-4': 'gpt-5',
  'gpt-4-turbo': 'gpt-5',
  'gpt-4o': 'gpt-5',
  'gpt-4o-mini': 'gpt-5-mini',
};

export function migrateLegacyDeepseekModel(raw: string): string {
  const m = (raw || '').trim();
  if (!m) return DEFAULT_DEEPSEEK_MODEL;
  return LEGACY_DEEPSEEK_MODELS[m.toLowerCase()] ?? m;
}

export function migrateLegacyGeminiModel(raw: string): string {
  const m = (raw || '').trim();
  if (!m) return DEFAULT_GEMINI_MODEL;
  return LEGACY_GEMINI_MODELS[m.toLowerCase()] ?? m;
}

export function migrateLegacyOpenAiModel(raw: string, baseUrl: string): string {
  const m = (raw || '').trim();
  if (!m) return DEFAULT_OPENAI_MODEL;
  const host = (() => {
    try {
      return new URL(baseUrl || 'https://api.openai.com/v1').hostname.toLowerCase();
    } catch {
      return 'api.openai.com';
    }
  })();
  // 第三方自定义中转站原样保留，仅对官方 OpenAI 域名自动迁移老旧模型
  if (host !== 'api.openai.com') return m;
  return LEGACY_OPENAI_MODELS[m.toLowerCase()] ?? m;
}

export function defaultBirthInput(): BirthInputState {
  return {
    id: 'default-profile',
    label: '示例生辰',
    userName: '缘主',
    gender: 'male',
    calendarType: 'lunar',
    year: 1990,
    month: 6,
    day: 25,
    isLeapMonth: false,
    hour: 8,
    minute: 30,
    longitude: 120.0,
    cityName: '东经120° 标准时',
    sect: 2,
    applyEot: false,
    isDst: false,
  };
}

export function defaultAiConfig(): AiConfig {
  return {
    provider: 'builtin_classics',
    deepseekApiKey: '',
    deepseekBaseUrl: 'https://api.deepseek.com/v1',
    deepseekModel: DEFAULT_DEEPSEEK_MODEL,
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL,
    openaiApiKey: '',
    openaiBaseUrl: 'https://api.openai.com/v1',
    openaiModel: DEFAULT_OPENAI_MODEL,
  };
}

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // 隐私模式或配额满时静默忽略
  }
}

export function loadTheme(): ThemeMode {
  return safeGet(KEYS.theme) === 'light' ? 'light' : 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  safeSet(KEYS.theme, theme);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1117' : '#FAF6F0');
  }
}

export function loadServerUrl(): string {
  return safeGet(KEYS.serverUrl)?.trim() || DEFAULT_SERVER_URL;
}

export function saveServerUrl(url: string): void {
  safeSet(KEYS.serverUrl, url.trim() || DEFAULT_SERVER_URL);
}

export function loadBirthInput(): BirthInputState {
  const raw = safeGet(KEYS.birthInput);
  if (!raw) return defaultBirthInput();
  try {
    return { ...defaultBirthInput(), ...JSON.parse(raw) };
  } catch {
    return defaultBirthInput();
  }
}

export function saveBirthInput(input: BirthInputState): void {
  safeSet(KEYS.birthInput, JSON.stringify(input));
}

export function loadBirthProfiles(): BirthInputState[] {
  const raw = safeGet(KEYS.birthProfiles);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBirthProfiles(profiles: BirthInputState[]): void {
  safeSet(KEYS.birthProfiles, JSON.stringify(profiles.slice(0, 12)));
}

export function loadHasCustomizedBirth(): boolean {
  return safeGet(KEYS.hasCustomizedBirth) === '1';
}

export function saveHasCustomizedBirth(v: boolean): void {
  safeSet(KEYS.hasCustomizedBirth, v ? '1' : '0');
}

export function loadHasAcceptedCompliance(): boolean {
  return safeGet(KEYS.hasAcceptedCompliance) === '1';
}

export function saveHasAcceptedCompliance(v: boolean): void {
  safeSet(KEYS.hasAcceptedCompliance, v ? '1' : '0');
}

export function loadSavedTickets(): SavedTicket[] {
  const raw = safeGet(KEYS.savedTickets);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedTickets(tickets: SavedTicket[]): void {
  safeSet(KEYS.savedTickets, JSON.stringify(tickets.slice(0, 100)));
}

export function loadAiConfig(): AiConfig {
  const base = defaultAiConfig();
  const raw = safeGet(KEYS.aiConfig);
  if (!raw) return base;
  try {
    const parsed = { ...base, ...JSON.parse(raw) } as AiConfig;
    parsed.deepseekModel = migrateLegacyDeepseekModel(parsed.deepseekModel);
    parsed.geminiModel = migrateLegacyGeminiModel(parsed.geminiModel);
    parsed.openaiModel = migrateLegacyOpenAiModel(parsed.openaiModel, parsed.openaiBaseUrl);
    return parsed;
  } catch {
    return base;
  }
}

export function saveAiConfig(cfg: AiConfig): void {
  safeSet(KEYS.aiConfig, JSON.stringify(cfg));
}

export function loadIosInstallDismissed(): boolean {
  return safeGet(KEYS.iosInstallDismissed) === '1';
}

export function saveIosInstallDismissed(v: boolean): void {
  safeSet(KEYS.iosInstallDismissed, v ? '1' : '0');
}
