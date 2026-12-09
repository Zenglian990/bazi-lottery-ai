package com.zeng.lottery.ai

/**
 * AI 直连安全与合规辅助工具：
 * 1. 清洗粘贴 API Key 中的 Bearer 前缀、零宽/不可见字符与全角空格；
 * 2. 脱敏异常信息中的明文密钥，严防日志或错误横幅泄露；
 * 3. 直连大模型流式输出违禁绝对化承诺词替换与【理性倡议】自动补全。
 */
object AiSecurityUtils {

    private val BEARER_PREFIX_REGEX = Regex("^(?i)(authorization\\s*:\\s*)?(bearer\\s+)+")
    private val INVISIBLE_CHAR_REGEX = Regex("[\\u200B-\\u200D\\uFEFF\\u00A0\\u3000\\r\\n\\t]")
    private val REDACT_GEMINI_KEY_REGEX = Regex("AIza[0-9A-Za-z_\\-]{10,}")
    private val REDACT_SK_KEY_REGEX = Regex("sk-[0-9A-Za-z_\\-]{8,}")
    private val REDACT_BEARER_REGEX = Regex("(?i)(Bearer\\s+)[0-9A-Za-z._\\-+/=]{6,}")
    private val REDACT_QUERY_KEY_REGEX = Regex("(?i)([?&](?:key|api_key)=)[^&\\s\"']{6,}")

    private val FORBIDDEN_PROMISE_RULES: List<Pair<Regex, String>> = listOf(
        Regex("必定中奖|一定中奖|保证中奖|包中头奖|稳中大奖|必中大奖|绝对中奖|百分百中|100%中") to "吉象可期",
        Regex("稳赚不赔|绝对稳赚|稳赚") to "理性参详",
        Regex("必中|包中") to "机缘相合"
    )

    /**
     * 清洗用户复制粘贴的 API Key：去除换行/零宽字符/重复 Bearer 前缀及非法非可见 ASCII 字符。
     */
    fun sanitizeApiKey(raw: String): String {
        var cleaned = INVISIBLE_CHAR_REGEX.replace(raw, "").trim()
        // 剥离重复粘贴的 "Authorization: Bearer " 或 "Bearer "
        while (BEARER_PREFIX_REGEX.containsMatchIn(cleaned)) {
            cleaned = BEARER_PREFIX_REGEX.replaceFirst(cleaned, "").trim()
        }
        // 仅保留合法 HTTP Header 可见 ASCII 字符 (0x21..0x7E)
        return cleaned.filter { it.code in 0x21..0x7E }
    }

    /**
     * 判断原始输入在清洗后是否发生了非法字符剥离，用于给用户温和提示。
     */
    fun hadDirtyCharacters(raw: String): Boolean {
        val simpleTrim = raw.trim()
        return simpleTrim.isNotEmpty() && sanitizeApiKey(raw) != simpleTrim
    }

    /**
     * 对网络或异常文本中的潜在 API Key 进行正则脱敏，严禁明文密钥回显至 UI 或日志。
     */
    fun redactSecrets(message: String, knownSecrets: List<String> = emptyList()): String {
        var safe = message
        for (secret in knownSecrets) {
            val s = secret.trim()
            if (s.length >= 6) {
                safe = safe.replace(s, "***")
            }
        }
        safe = REDACT_GEMINI_KEY_REGEX.replace(safe, "AIza***")
        safe = REDACT_SK_KEY_REGEX.replace(safe, "sk-***")
        safe = REDACT_BEARER_REGEX.replace(safe, "$1***")
        safe = REDACT_QUERY_KEY_REGEX.replace(safe, "$1***")
        return safe
    }

    /**
     * 清洗直连大模型偶发输出的绝对化中奖承诺词，确保内容合法合规。
     */
    fun sanitizeComplianceText(text: String): String {
        var result = text
        for ((pattern, replacement) in FORBIDDEN_PROMISE_RULES) {
            result = pattern.replace(result, replacement)
        }
        return result
    }

    /**
     * 检查完整解盘正文是否具备【理性倡议】及 4 个必备合规关键词；缺失时返回需自动追加的合规段落。
     */
    fun buildMissingDisclaimerSuffix(fullText: String): String {
        val hasHeader = fullText.contains("【理性倡议】")
        val hasAllKeywords = AiPromptBuilder.MANDATORY_KEYWORDS.all { fullText.contains(it) }
        return if (hasHeader && hasAllKeywords) {
            ""
        } else {
            "\n\n${AiPromptBuilder.MANDATORY_DISCLAIMER_SECTION}"
        }
    }
}
