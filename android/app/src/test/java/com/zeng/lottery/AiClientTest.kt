package com.zeng.lottery

import com.zeng.lottery.ai.AiConfig
import com.zeng.lottery.ai.AiPromptBuilder
import com.zeng.lottery.ai.AiProvider
import com.zeng.lottery.ai.BackendAiClient
import com.zeng.lottery.ai.GeminiClient
import com.zeng.lottery.ai.KeyStoreManager
import com.zeng.lottery.ai.OpenAiClient
import com.zeng.lottery.data.api.ApiClient
import com.zeng.lottery.data.local.BaziEngine
import com.zeng.lottery.data.model.LotteryType
import okhttp3.OkHttpClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime

/**
 * Unit test suite for Android AI Divination Module (com.zeng.lottery.ai).
 * Verifies prompt generation, SSE chunk parsers, KeyStoreManager masking/fallback, and compliance.
 */
class AiClientTest {

    private val dummyClient = OkHttpClient()

    @Test
    fun testAiPromptBuilderGeneration() {
        val dt = LocalDateTime.of(1990, 8, 15, 8, 30)
        val destiny = BaziEngine.analyzeDestiny(dt, isMale = true)
        val primary = listOf("03", "06", "11", "18", "21", "28")
        val secondary = listOf("09")

        val sysPrompt = AiPromptBuilder.buildSystemPrompt()
        val userPrompt = AiPromptBuilder.buildUserPrompt(
            lotteryType = LotteryType.SSQ,
            primaryNumbers = primary,
            secondaryNumbers = secondary,
            destiny = destiny,
            birthDateTime = dt
        )

        // System prompt contains required 5 sections
        for (sec in AiPromptBuilder.MANDATORY_SECTIONS) {
            assertTrue("System prompt must require section $sec", sysPrompt.contains(sec))
        }
        for (kw in AiPromptBuilder.MANDATORY_KEYWORDS) {
            assertTrue("System prompt must require keyword $kw", sysPrompt.contains(kw))
        }

        // User prompt contains bazi details and lottery numbers
        assertTrue(userPrompt.contains("双色球"))
        assertTrue(userPrompt.contains("03, 06, 11, 18, 21, 28"))
        assertTrue(userPrompt.contains("09"))
        assertTrue(userPrompt.contains(destiny.dayMaster))
        assertTrue(userPrompt.contains(destiny.strength))
    }

    @Test
    fun testGeminiSseChunkParsing() {
        val geminiClient = GeminiClient(dummyClient)

        val sampleJson = """
            {
              "candidates": [
                {
                  "content": {
                    "parts": [
                      {
                        "text": "【命盘乾坤】求测者日主生旺。"
                      }
                    ]
                  }
                }
              ]
            }
        """.trimIndent()

        val delta = geminiClient.parseGeminiDelta(sampleJson)
        assertEquals("【命盘乾坤】求测者日主生旺。", delta)

        // Empty/Malformed chunk returns empty string without crashing
        assertEquals("", geminiClient.parseGeminiDelta("{}"))
        assertEquals("", geminiClient.parseGeminiDelta("invalid json"))
    }

    @Test
    fun testOpenAiSseChunkParsing() {
        val openAiClient = OpenAiClient(dummyClient)

        val sampleChunk = """
            {
              "id": "chatcmpl-123",
              "choices": [
                {
                  "index": 0,
                  "delta": {
                    "content": "【数理玄机】尾数一六合水。"
                  }
                }
              ]
            }
        """.trimIndent()

        val (delta, isDone) = openAiClient.parseOpenAiDelta(sampleChunk)
        assertEquals("【数理玄机】尾数一六合水。", delta)
        assertFalse(isDone)

        // Test DeepSeek reasoning_content chunk in thinking mode
        val reasoningChunk = """
            {
              "id": "chatcmpl-reasoning-1",
              "choices": [
                {
                  "index": 0,
                  "delta": {
                    "reasoning_content": "推演天干合化，水木相生..."
                  }
                }
              ]
            }
        """.trimIndent()
        val (rDelta, rDone) = openAiClient.parseOpenAiDelta(reasoningChunk)
        assertEquals("推演天干合化，水木相生...", rDelta)
        assertFalse(rDone)

        // Test [DONE] sentinel
        val (doneDelta, doneStatus) = openAiClient.parseOpenAiDelta("[DONE]")
        assertEquals("", doneDelta)
        assertTrue(doneStatus)
    }

    @Test
    fun testBackendRelaySseParsing() {
        val backendClient = BackendAiClient(dummyClient)

        val normalChunk = """{"delta": "五行流转生化", "done": false}"""
        val (delta, done) = backendClient.parseBackendDelta(normalChunk)
        assertEquals("五行流转生化", delta)
        assertFalse(done)

        val endChunk = """{"delta": "", "done": true}"""
        val (endDelta, endDone) = backendClient.parseBackendDelta(endChunk)
        assertEquals("", endDelta)
        assertTrue(endDone)
    }

    @Test
    fun testKeyStoreManagerMaskingAndFallback() {
        // Test Key Masking
        assertEquals("sk-••••••••1234", KeyStoreManager.maskApiKey("sk-abcdefghijk1234"))
        assertEquals("AIza••••••••5678", KeyStoreManager.maskApiKey("AIzaSyBw12345678"))
        assertEquals("", KeyStoreManager.maskApiKey(""))

        // Test Pure JVM Encryption / Decryption Roundtrip
        val secretKey = "test-secret-key-gemini-2026"
        val encrypted = KeyStoreManager.encrypt(secretKey)
        assertTrue("Encrypted payload should contain colon IV separator", encrypted.contains(":"))
        val decrypted = KeyStoreManager.decrypt(encrypted)
        assertEquals(secretKey, decrypted)

        // Test Default Model Names in AiConfig (2026-12 active frontier models)
        val defaultConfig = AiConfig()
        assertEquals("deepseek-flash", defaultConfig.deepseekModel)
        assertEquals("gemini-4-hydrogen", defaultConfig.geminiModel)
        assertEquals("gpt-5-mini", defaultConfig.openaiModel)
        assertEquals(AiProvider.DIRECT_DEEPSEEK.defaultModel, "deepseek-flash")
        assertEquals(AiProvider.DIRECT_GEMINI.defaultModel, "gemini-4-hydrogen")
        assertEquals(AiProvider.DIRECT_OPENAI.defaultModel, "gpt-5-mini")

        // Test Config Save & Load with JVM Fallback + Legacy Model Auto-Migration
        val testConfig = AiConfig(
            provider = AiProvider.DIRECT_DEEPSEEK,
            deepseekApiKey = "sk-deepseek-test-9999",
            deepseekBaseUrl = "https://api.deepseek.com/v1",
            deepseekModel = "deepseek-chat",
            geminiApiKey = "AIzaSyTestKey9999",
            geminiModel = "gemini-2.5-flash",
            openaiApiKey = "sk-test-openai-key-8888",
            openaiBaseUrl = "https://api.openai.com/v1",
            openaiModel = "gpt-4o-mini"
        )
        KeyStoreManager.saveAiConfig(null, testConfig)
        val loaded = KeyStoreManager.loadAiConfig(null)

        assertEquals(AiProvider.DIRECT_DEEPSEEK, loaded.provider)
        assertEquals("sk-deepseek-test-9999", loaded.deepseekApiKey)
        assertEquals("https://api.deepseek.com/v1", loaded.deepseekBaseUrl)
        // 已退服旧模型名在加载时自动无感迁移至现役稳定型号，防止老用户升级后 404
        assertEquals("deepseek-flash", loaded.deepseekModel)
        assertEquals("AIzaSyTestKey9999", loaded.geminiApiKey)
        assertEquals("gemini-4-hydrogen", loaded.geminiModel)
        assertEquals("sk-test-openai-key-8888", loaded.openaiApiKey)
        assertEquals("https://api.openai.com/v1", loaded.openaiBaseUrl)
        assertEquals("gpt-5-mini", loaded.openaiModel)

        // 验证第三方兼容接口自定义模型不被误改，且 GPT-5 / DeepSeek V4.1 协议正确构建
        assertEquals("Qwen/Qwen3-32B", KeyStoreManager.migrateLegacyOpenAiModel("Qwen/Qwen3-32B", "https://api.siliconflow.cn/v1"))
        assertEquals("deepseek-v4-pro", KeyStoreManager.migrateLegacyDeepseekModel("deepseek-reasoner"))
        assertEquals("gemini-4-neon", KeyStoreManager.migrateLegacyGeminiModel("gemini-2.5-pro"))
        assertEquals("gemini-3.8-flash", KeyStoreManager.migrateLegacyGeminiModel("gemini-3.8-flash"))

        val gpt5Payload = OpenAiClient.buildChatCompletionsPayload("gpt-5-mini", "sys", "usr")
        assertEquals(8192, gpt5Payload.get("max_completion_tokens").asInt)
        assertFalse(gpt5Payload.has("max_tokens"))
        assertFalse(gpt5Payload.has("temperature"))

        val deepseekV4Payload = OpenAiClient.buildChatCompletionsPayload("deepseek-flash", "sys", "usr")
        assertEquals(8192, deepseekV4Payload.get("max_tokens").asInt)

        // Test individual API Key Save & Get
        KeyStoreManager.saveApiKey(null, "custom_provider", "sk-custom-secret-12345")
        val customKey = KeyStoreManager.getApiKey(null, "custom_provider")
        assertEquals("sk-custom-secret-12345", customKey)

        // Test defensive decryption of legacy plain keys without colon
        assertEquals("gsk_custom_groq_key_12345", KeyStoreManager.decrypt("gsk_custom_groq_key_12345"))
        assertEquals("sk-test-deepseek-unencrypted", KeyStoreManager.decrypt("sk-test-deepseek-unencrypted"))
        assertEquals("", KeyStoreManager.decrypt(""))
        assertEquals("", KeyStoreManager.decrypt("   "))
        // Corrupted base64 with colon does not throw exception
        val corruptedResult = KeyStoreManager.decrypt(":::invalid:::")
        assertNotNull(corruptedResult)
        assertEquals("", KeyStoreManager.maskApiKey(null))
    }

    @Test
    fun testApiClientBaseUrlValidation() {
        val original = ApiClient.getBaseUrl()
        try {
            // Null or blank falls back to PRODUCTION_CLOUD_URL
            ApiClient.setBaseUrl(null)
            assertEquals(ApiClient.PRODUCTION_CLOUD_URL, ApiClient.getBaseUrl())

            ApiClient.setBaseUrl("   ")
            assertEquals(ApiClient.PRODUCTION_CLOUD_URL, ApiClient.getBaseUrl())

            // Missing scheme automatically prepends https://
            ApiClient.setBaseUrl("my-server.example.com")
            assertEquals("https://my-server.example.com/", ApiClient.getBaseUrl())

            // Existing http:// is preserved
            ApiClient.setBaseUrl("http://192.168.1.100:8000")
            assertEquals("http://192.168.1.100:8000/", ApiClient.getBaseUrl())

            // Invalid format falls back safely
            ApiClient.setBaseUrl("https://")
            assertEquals(ApiClient.PRODUCTION_CLOUD_URL, ApiClient.getBaseUrl())
        } finally {
            ApiClient.setBaseUrl(original)
        }
    }

    @Test
    fun testFallbackDivinationDisclaimerPresence() {
        val dt = LocalDateTime.of(1988, 5, 20, 10, 0)
        val destiny = BaziEngine.analyzeDestiny(dt, isMale = true)
        val primary = listOf("05", "10", "15", "20", "25")
        val secondary = listOf("01", "06")

        val fallback = AiPromptBuilder.generateLocalFallback(
            lotteryType = LotteryType.DLT,
            primaryNumbers = primary,
            secondaryNumbers = secondary,
            destiny = destiny
        )

        // Strictly verify 5 sections
        for (sec in AiPromptBuilder.MANDATORY_SECTIONS) {
            assertTrue("Fallback text must contain $sec", fallback.contains(sec))
        }

        // Strictly verify mandatory responsible gaming keywords
        for (kw in AiPromptBuilder.MANDATORY_KEYWORDS) {
            assertTrue("Fallback text must contain keyword '$kw'", fallback.contains(kw))
        }
    }

    @Test
    fun testApiKeyInputSanitizationAndKeyStoreEdgeCases() {
        // 1. Newline and carriage return sanitation simulation
        val dirtyPastedKey = "  sk-test-123456\r\n\t  "
        val sanitized = dirtyPastedKey.trim().replace("\r", "").replace("\n", "")
        assertEquals("sk-test-123456", sanitized)

        val multilineKey = "sk-first-line\nsecond-line\r\n"
        val cleanedMultiline = if (multilineKey.contains('\r') || multilineKey.contains('\n')) {
            multilineKey.replace("\r", "").replace("\n", "")
        } else {
            multilineKey
        }
        assertEquals("sk-first-linesecond-line", cleanedMultiline)

        // 2. KeyStore edge cases: keys with special characters, colons, unicode
        val complexKey = "sk-proj_1234:special-key!@#$%^&*()_+=~`{}|[]<>?"
        val enc = KeyStoreManager.encrypt(complexKey)
        val dec = KeyStoreManager.decrypt(enc)
        assertEquals(complexKey, dec)

        // Empty and blank
        assertEquals("", KeyStoreManager.encrypt(""))
        assertEquals("", KeyStoreManager.decrypt(""))
        assertEquals("", KeyStoreManager.decrypt("   "))

        // Pure colon payload
        val colonPayload = "::::"
        val colonDec = KeyStoreManager.decrypt(colonPayload)
        assertNotNull(colonDec)

        // Null safe
        val maskedNull = KeyStoreManager.maskApiKey(null)
        assertEquals("", maskedNull)
        val maskedShort = KeyStoreManager.maskApiKey("12345")
        assertEquals("••••••••", maskedShort)
    }
}
