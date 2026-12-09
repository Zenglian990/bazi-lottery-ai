package com.zeng.lottery.ai

import com.google.gson.Gson
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.io.IOException

/**
 * Google Gemini v1beta streamGenerateContent SSE 直连客户端。
 */
class GeminiClient(private val okHttpClient: OkHttpClient) {

    private val gson = Gson()

    fun parseGeminiDelta(data: String): String {
        return try {
            val json = gson.fromJson(data, JsonObject::class.java)
            val candidates = json.getAsJsonArray("candidates")
            if (candidates != null && candidates.size() > 0) {
                val candidate = candidates.get(0).asJsonObject
                val content = candidate.getAsJsonObject("content")
                val parts = content?.getAsJsonArray("parts")
                if (parts != null && parts.size() > 0) {
                    val sb = StringBuilder()
                    for (i in 0 until parts.size()) {
                        val partObj = parts.get(i).asJsonObject
                        // 过滤 Gemini 2.5 内部思考块 (thought=true)，防止推理草稿混入中文卦辞
                        val isThought = partObj.get("thought")?.takeIf { !it.isJsonNull }?.asBoolean == true
                        if (isThought) continue
                        val text = partObj.get("text")?.takeIf { !it.isJsonNull }?.asString
                        if (!text.isNullOrEmpty()) {
                            sb.append(text)
                        }
                    }
                    return sb.toString()
                }
            }
            ""
        } catch (_: Exception) {
            ""
        }
    }

    fun streamDivination(
        prompt: String,
        apiKey: String,
        model: String,
        systemPrompt: String = ""
    ): Flow<String> = callbackFlow {
        val cleanKey = AiSecurityUtils.sanitizeApiKey(apiKey)
        if (cleanKey.isBlank()) {
            close(IOException("Gemini API Key 格式无效或为空，请检查是否包含非法字符"))
            return@callbackFlow
        }
        val targetModel = KeyStoreManager.migrateLegacyGeminiModel(model)
        val url = "https://generativelanguage.googleapis.com/v1beta/models/$targetModel:streamGenerateContent?alt=sse"

        val jsonPayload = JsonObject().apply {
            if (systemPrompt.isNotBlank()) {
                val sysObj = JsonObject().apply {
                    val sysParts = JsonArray()
                    sysParts.add(JsonObject().apply { addProperty("text", systemPrompt) })
                    add("parts", sysParts)
                }
                add("systemInstruction", sysObj)
            }

            val contentsArray = JsonArray()
            val contentObj = JsonObject().apply {
                addProperty("role", "user")
                val partsArray = JsonArray()
                val partObj = JsonObject().apply { addProperty("text", prompt) }
                partsArray.add(partObj)
                add("parts", partsArray)
            }
            contentsArray.add(contentObj)
            add("contents", contentsArray)

            val genConfig = JsonObject().apply {
                addProperty("temperature", 0.7)
                // 预留充裕输出空间，防止 Gemini 2.5 Pro/Flash 内部思考链占用导致五章卦辞半途截断
                addProperty("maxOutputTokens", 8192)
            }
            add("generationConfig", genConfig)
        }

        val requestBody = jsonPayload.toString().toRequestBody("application/json; charset=utf-8".toMediaType())
        val request = try {
            Request.Builder()
                .url(url)
                .post(requestBody)
                .header("Accept", "text/event-stream")
                .header("x-goog-api-key", cleanKey)
                .build()
        } catch (e: Exception) {
            close(IOException(AiSecurityUtils.redactSecrets("Gemini 请求构造失败：${e.message ?: "请检查模型名与 API Key"}", listOf(cleanKey))))
            return@callbackFlow
        }

        val listener = object : EventSourceListener() {
            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                val delta = parseGeminiDelta(data)
                if (delta.isNotEmpty()) {
                    trySend(delta)
                }
            }

            override fun onClosed(eventSource: EventSource) {
                close()
            }

            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                val code = response?.code
                val rawMsg = when (code) {
                    400 -> "Gemini 请求参数或模型名异常 (HTTP 400)"
                    401 -> "Gemini API Key 无效或已失效 (HTTP 401)"
                    403 -> "Gemini API Key 权限不足或地区受限 (HTTP 403)"
                    404 -> "Gemini 模型名称不存在或已下线 (HTTP 404)"
                    429 -> "Gemini API 频率超限或配额耗尽 (HTTP 429)"
                    else -> t?.message ?: "Gemini SSE 连接异常 (HTTP ${code ?: "未知"})"
                }
                val safeMsg = AiSecurityUtils.redactSecrets(rawMsg, listOf(cleanKey))
                close(IOException(safeMsg))
            }
        }

        val eventSource = EventSources.createFactory(okHttpClient).newEventSource(request, listener)
        awaitClose {
            eventSource.cancel()
        }
    }

    /**
     * 轻量测试 Gemini API Key 与目标模型连通性（仅拉取模型元数据，零 Token 消耗）。
     */
    fun testConnection(apiKey: String, model: String): Pair<Boolean, String> {
        val cleanKey = AiSecurityUtils.sanitizeApiKey(apiKey)
        if (cleanKey.isBlank()) return Pair(false, "API Key 为空或包含非法字符")
        val targetModel = KeyStoreManager.migrateLegacyGeminiModel(model)
        val url = "https://generativelanguage.googleapis.com/v1beta/models/$targetModel"
        return try {
            val request = Request.Builder()
                .url(url)
                .get()
                .header("x-goog-api-key", cleanKey)
                .build()
            okHttpClient.newCall(request).execute().use { resp ->
                when (resp.code) {
                    in 200..299 -> Pair(true, "连通正常！已验证模型 $targetModel")
                    400 -> Pair(false, "API Key 格式或参数异常 (HTTP 400)")
                    401, 403 -> Pair(false, "API Key 无效、无权限或当前网络地区受限 (HTTP ${resp.code})")
                    404 -> Pair(false, "模型名 $targetModel 不存在 (HTTP 404)")
                    429 -> Pair(false, "API 频率超限或免费额度耗尽 (HTTP 429)")
                    else -> Pair(false, "服务端返回异常状态 (HTTP ${resp.code})")
                }
            }
        } catch (e: Exception) {
            val safe = AiSecurityUtils.redactSecrets(e.message ?: "网络连接超时", listOf(cleanKey))
            Pair(false, "连接失败：$safe")
        }
    }
}
