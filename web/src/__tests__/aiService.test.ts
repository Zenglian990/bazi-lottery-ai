import { describe, expect, it } from 'vitest';
import { computeOfflineDestiny } from '../engine/baziEngine';
import {
  buildMissingDisclaimerSuffix,
  buildOpenAiCompatPayload,
  generateBuiltinClassicsText,
  MANDATORY_KEYWORDS,
  redactSecrets,
  sanitizeApiKey,
  sanitizeComplianceText,
  splitDivinationSections,
  validateDirectBaseUrl,
} from '../services/aiService';
import {
  defaultBirthInput,
  migrateLegacyDeepseekModel,
  migrateLegacyGeminiModel,
  migrateLegacyOpenAiModel,
} from '../services/storage';

describe('AI 直连安全清洗、章节切分、现役模型迁移与协议适配', () => {
  it('清洗重复 Bearer、零宽字符与脱敏明文 API Key', () => {
    expect(sanitizeApiKey('  Authorization: Bearer Bearer \u200Bsk-test123456\n ')).toBe('sk-test123456');
    const redacted = redactSecrets(
      'Auth failed for Bearer sk-abc123456789 and AIzaSyD1234567890abcdef ?key=secret9999',
      ['my-custom-secret']
    );
    expect(redacted).not.toContain('sk-abc123456789');
    expect(redacted).not.toContain('AIzaSyD1234567890abcdef');
    expect(redacted).not.toContain('secret9999');
  });

  it('违禁绝对化承诺词实时清洗并自动补齐【理性倡议】', () => {
    const cleaned = sanitizeComplianceText('此号必定中奖，绝对稳赚不赔，包中！');
    expect(cleaned).not.toContain('必定中奖');
    expect(cleaned).not.toContain('稳赚不赔');
    expect(cleaned).not.toContain('包中');

    const suffix = buildMissingDisclaimerSuffix('【命盘乾坤】测试内容');
    expect(suffix).toContain('【理性倡议】');
    for (const kw of MANDATORY_KEYWORDS) {
      expect(suffix).toContain(kw);
    }
  });

  it('splitDivinationSections 兼容多层 Markdown 前缀且保留正文行内【...】不碎裂', () => {
    const raw = [
      '### **【命盘乾坤】**',
      '缘主【曾先生】日主【庚金】，气机沛然。',
      '',
      '**【数理玄机】**：尾数合于【河图】之数。',
      '',
      '【理性倡议】',
      '彩票属于概率游戏，请理性娱乐，量力而行。',
    ].join('\n');
    const sections = splitDivinationSections(raw);
    expect(sections.map((s) => s.title)).toEqual(['命盘乾坤', '数理玄机', '理性倡议']);
    expect(sections[0].body).toContain('缘主【曾先生】日主【庚金】');
    expect(sections[1].body).toContain('【河图】');
  });

  it('2026-12 老模型 ID 自动迁移至现役旗舰，且不误伤第三方中转模型', () => {
    expect(migrateLegacyDeepseekModel('deepseek-chat')).toBe('deepseek-flash');
    expect(migrateLegacyDeepseekModel('deepseek-reasoner')).toBe('deepseek-v4-pro');
    expect(migrateLegacyGeminiModel('gemini-2.5-flash')).toBe('gemini-4-hydrogen');
    expect(migrateLegacyGeminiModel('gemini-2.5-pro')).toBe('gemini-4-carbon');
    expect(migrateLegacyOpenAiModel('gpt-4o-mini', 'https://api.openai.com/v1')).toBe('gpt-5-mini');
    expect(migrateLegacyOpenAiModel('gpt-4o-mini', 'https://relay.example.com/v1')).toBe('gpt-4o-mini');
  });

  it('GPT-5 自动切换 max_completion_tokens=8192 且省略 temperature；严禁内网 Base URL', () => {
    const gpt5Payload = buildOpenAiCompatPayload('sys', 'usr', 'gpt-5-mini', true);
    expect(gpt5Payload.max_completion_tokens).toBe(8192);
    expect(gpt5Payload.max_tokens).toBeUndefined();
    expect(gpt5Payload.temperature).toBeUndefined();

    const dsPayload = buildOpenAiCompatPayload('sys', 'usr', 'deepseek-flash', true);
    expect(dsPayload.max_tokens).toBe(8192);

    expect(() => validateDirectBaseUrl('http://api.openai.com/v1')).toThrow();
    expect(() => validateDirectBaseUrl('https://127.0.0.1/v1')).toThrow();
    expect(validateDirectBaseUrl('https://api.deepseek.com/v1/')).toBe('https://api.deepseek.com/v1');
  });

  it('零 Key 易道典籍推演引擎完整输出五段式合规解盘', () => {
    const destiny = computeOfflineDestiny(defaultBirthInput());
    const text = generateBuiltinClassicsText('ssq', ['03', '08', '16', '21', '28', '31'], ['06'], destiny, '曾先生', 0);
    const sections = splitDivinationSections(text);
    expect(sections.map((s) => s.title)).toEqual(['命盘乾坤', '数理玄机', '五行合局', '灵感吉言', '理性倡议']);
    for (const kw of MANDATORY_KEYWORDS) {
      expect(text).toContain(kw);
    }
  });
});
