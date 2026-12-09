package com.zeng.lottery.ai

/**
 * Configuration model for AI Divination dual-mode integration.
 */
data class AiConfig(
    val provider: AiProvider = AiProvider.BACKEND_RELAY,
    val deepseekApiKey: String = "",
    val deepseekBaseUrl: String = "https://api.deepseek.com/v1",
    val deepseekModel: String = "deepseek-flash",
    val geminiApiKey: String = "",
    val geminiModel: String = "gemini-4-hydrogen",
    val openaiApiKey: String = "",
    val openaiBaseUrl: String = "https://api.openai.com/v1",
    val openaiModel: String = "gpt-5-mini"
)
