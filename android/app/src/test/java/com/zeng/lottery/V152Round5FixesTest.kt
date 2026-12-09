package com.zeng.lottery

import com.zeng.lottery.ai.AiPromptBuilder
import com.zeng.lottery.ai.AiSecurityUtils
import com.zeng.lottery.data.local.BaziEngine
import com.zeng.lottery.data.local.OfflineNameNumerology
import com.zeng.lottery.data.local.PrizeChecker
import com.zeng.lottery.data.model.DrawItem
import com.zeng.lottery.data.model.LotteryType
import com.zeng.lottery.data.model.LunarDate
import com.zeng.lottery.ui.components.splitDivinationSections
import com.zeng.lottery.ui.screens.formatTicketMissSummary
import com.zeng.lottery.ui.screens.isTicketAwaitingDraw
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

/**
 * v1.5.2 第五轮严格审查客户端修复专项回归测试：
 * 1. AI 解盘五段式标题精准切分（不误切正文行内【...】专名）
 * 2. 自配 API Key 清洗（Bearer/零宽字符/换行）、密钥脱敏与直连合规词过滤及尾注自动补齐
 * 3. 收藏夹待开奖新注单识别与福彩 3D 未中奖展示（不显示 +0）
 * 4. 离线端侧姓名五格数理引擎与立春分界 [八字XX年] 附注对齐
 */
class V152Round5FixesTest {

    @Test
    fun testSplitDivinationSectionsPreservesInlineBrackets() {
        val sample = AiPromptBuilder.generateLocalFallback(
            lotteryType = LotteryType.SSQ,
            primaryNumbers = listOf("03", "08", "15", "22", "29", "33"),
            secondaryNumbers = listOf("06"),
            destiny = BaziEngine.analyzeDestinyFromLunar(
                LunarDate(1990, 6, false, 24, 8, 30),
                isMale = true,
                userName = "曾先生"
            ),
            userName = "曾先生"
        )

        val sections = splitDivinationSections(sample)
        assertEquals("应严格切分为 5 大标准章节而非把行内【...】拆碎", 5, sections.size)
        assertEquals("【命盘乾坤】", sections[0].header)
        assertEquals("【数理玄机】", sections[1].header)
        assertEquals("【五行合局】", sections[2].header)
        assertEquals("【灵感吉言】", sections[3].header)
        assertEquals("【理性倡议】", sections[4].header)

        // 行内括号必须完好保留在正文内
        assertTrue(sections[0].body.contains("缘主【曾先生】"))
        assertTrue(sections[1].body.contains("【03, 08, 15, 22, 29, 33】"))
        assertTrue(sections[4].body.contains("理性"))
    }

    @Test
    fun testSplitDivinationSectionsSupportsMarkdownWrappedHeaders() {
        val mdSample = """
            ### **【命盘乾坤】**
            缘主【张伟】喜用【水、木】，格局清朗。
            **【数理玄机】**：号码【01, 06】契合河图一六水。
            【流日补注】
            今日正东财位宜静心。
            【理性倡议】
            彩票属于概率游戏，请理性娱乐，量力而行。
        """.trimIndent()

        val sections = splitDivinationSections(mdSample)
        assertEquals(4, sections.size)
        assertEquals("【命盘乾坤】", sections[0].header)
        assertTrue(sections[0].body.contains("缘主【张伟】"))
        assertEquals("【数理玄机】", sections[1].header)
        assertTrue(sections[1].body.contains("号码【01, 06】"))
        assertEquals("【流日补注】", sections[2].header)
        assertEquals("【理性倡议】", sections[3].header)
    }

    @Test
    fun testApiKeySanitizeAndSecretRedaction() {
        val dirtyKey = " \uFEFFAuthorization: Bearer Bearer sk-abc123XYZ999\u200B\r\n　"
        assertEquals("sk-abc123XYZ999", AiSecurityUtils.sanitizeApiKey(dirtyKey))
        assertTrue(AiSecurityUtils.hadDirtyCharacters(dirtyKey))
        assertFalse(AiSecurityUtils.hadDirtyCharacters("sk-clean12345"))

        val dirtyGemini = "  AIzaSyTestSecretKey1234567890中文非法  "
        assertEquals("AIzaSyTestSecretKey1234567890", AiSecurityUtils.sanitizeApiKey(dirtyGemini))

        val leakedMsg = "Header invalid: x-goog-api-key=AIzaSyTestSecretKey1234567890 Authorization: Bearer sk-live1234567890"
        val safeMsg = AiSecurityUtils.redactSecrets(leakedMsg, listOf("AIzaSyTestSecretKey1234567890"))
        assertFalse(safeMsg.contains("AIzaSyTestSecretKey1234567890"))
        assertFalse(safeMsg.contains("sk-live1234567890"))
        assertTrue(safeMsg.contains("***"))
    }

    @Test
    fun testDirectComplianceFilterAndDisclaimerSuffix() {
        val raw = "本期号码必定中奖，跟着买稳赚不赔，绝对包中头奖！"
        val sanitized = AiSecurityUtils.sanitizeComplianceText(raw)
        assertFalse(sanitized.contains("必定中奖"))
        assertFalse(sanitized.contains("稳赚不赔"))
        assertFalse(sanitized.contains("包中"))

        val missingSuffix = AiSecurityUtils.buildMissingDisclaimerSuffix("【命盘乾坤】\n吉象可期。")
        assertTrue(missingSuffix.contains("【理性倡议】"))
        assertTrue(missingSuffix.contains("量力而行"))

        val completeText = "【命盘乾坤】\n吉象可期。\n\n${AiPromptBuilder.MANDATORY_DISCLAIMER_SECTION}"
        assertEquals("", AiSecurityUtils.buildMissingDisclaimerSuffix(completeText))
    }

    @Test
    fun testAwaitingDrawDetectionAndFc3dMissSummary() {
        val tz = ZoneId.of("Asia/Shanghai")
        val afterDrawMillis = LocalDateTime.of(2026, 12, 9, 10, 0).atZone(tz).toInstant().toEpochMilli()
        val beforeDrawMillis = LocalDateTime.of(2026, 12, 8, 18, 0).atZone(tz).toInstant().toEpochMilli()

        assertTrue("2026-12-09 收藏的新票对 2026-12-08 开奖期应标为待开奖", isTicketAwaitingDraw(afterDrawMillis, "2026-12-08"))
        assertFalse("2026-12-08 18:00 收藏的票对当晚 21:30 开奖期应正常核对", isTicketAwaitingDraw(beforeDrawMillis, "2026-12-08"))
        assertFalse(isTicketAwaitingDraw(afterDrawMillis, ""))

        val fc3dDraw = DrawItem(
            issue = "2026328",
            drawDate = "2026-12-08",
            primaryNumbers = listOf("1", "5", "9"),
            secondaryNumbers = emptyList()
        )
        val miss3d = PrizeChecker.checkTicket(LotteryType.FC3D, listOf(1, 2, 3), emptyList(), fc3dDraw)
        assertFalse(miss3d.isWon)
        val summary3d = formatTicketMissSummary(LotteryType.FC3D, miss3d)
        assertFalse("福彩3D未中奖文案不应出现 +0", summary3d.contains("+0"))
        assertTrue(summary3d.contains("按位命中 1 位"))

        val ssqDraw = DrawItem(
            issue = "2026141",
            drawDate = "2026-12-08",
            primaryNumbers = listOf("01", "05", "12", "18", "24", "31"),
            secondaryNumbers = listOf("09")
        )
        val missSsq = PrizeChecker.checkTicket(LotteryType.SSQ, listOf(1, 2, 3, 4, 6, 7), listOf(2), ssqDraw)
        assertTrue(formatTicketMissSummary(LotteryType.SSQ, missSsq).contains("命中 1+0"))
    }

    @Test
    fun testOfflineNameNumerologyAndLichunAnnotation() {
        // 核验“曾练”与后端 name_numerology.py 完全一致（曾12画、练8画）
        val num = OfflineNameNumerology.analyze("曾练")
        assertNotNull(num)
        assertTrue(num!!.isChineseName)
        assertEquals("曾", num.surname)
        assertEquals("练", num.givenName)
        assertEquals(13, num.tianGe?.value)
        assertEquals(20, num.renGe?.value)
        assertEquals(9, num.diGe?.value)
        assertEquals(2, num.waiGe?.value)
        assertEquals(20, num.zongGe?.value)
        assertEquals(5, num.resolvedFiveGrids.size)
        assertTrue(num.nameLuckyNumbers.isNotEmpty())

        // 复姓拆分
        val compound = OfflineNameNumerology.analyze("欧阳修")
        assertEquals("欧阳", compound?.surname)
        assertEquals("修", compound?.givenName)

        // 非中文名优雅提示
        val english = OfflineNameNumerology.analyze("Alice")
        assertNotNull(english)
        assertFalse(english!!.isChineseName)

        // 离线 analyzeDestinyFromLunar 必须自动填充 nameNumerology
        val offlineDestiny = BaziEngine.analyzeDestinyFromLunar(
            LunarDate(1995, 7, false, 15, 10, 0),
            isMale = true,
            userName = "曾先生"
        )
        assertNotNull(offlineDestiny.nameNumerology)
        assertEquals(5, offlineDestiny.nameNumerology!!.resolvedFiveGrids.size)

        // 春节与立春之间（如 2025-01-30 正月初二，立春前：农历乙巳年，八字甲辰年）应附注 [八字甲辰年]
        val preLichun = BaziEngine.analyzeDestiny(
            LocalDateTime.of(2025, 1, 30, 12, 0),
            isMale = true,
            longitude = 120.0,
            userName = "曾练"
        )
        assertTrue(
            "立春前春节期间应标注 [八字甲辰年]，实际: ${preLichun.lunarDatetime}",
            preLichun.lunarDatetime.contains("[八字甲辰年]")
        )
    }
}
