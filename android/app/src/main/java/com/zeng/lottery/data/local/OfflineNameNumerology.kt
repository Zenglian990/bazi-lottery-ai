package com.zeng.lottery.data.local

import com.zeng.lottery.data.model.NameGridItem
import com.zeng.lottery.data.model.NameNumerology

/**
 * 端侧离线姓名五格数理引擎（与后端 name_numerology.py 统一标准现代简体笔画与 81 数理吉凶口径）。
 * 确保用户在断网或冷启动瞬间查看命盘页时，同样完整渲染第五张姓名五格卡片。
 */
object OfflineNameNumerology {

    private val CJK_CHAR_REGEX = Regex("[\\u4e00-\\u9fff]")

    private val COMPOUND_SURNAMES = setOf(
        "欧阳", "太史", "端木", "上官", "司马", "东方", "独孤", "南宫", "万俟", "闻人",
        "夏侯", "诸葛", "尉迟", "公羊", "赫连", "澹台", "皇甫", "宗政", "濮阳", "淳于",
        "单于", "太叔", "申屠", "公孙", "仲孙", "轩辕", "令狐", "钟离", "宇文", "长孙",
        "慕容", "鲜于", "闾丘", "司徒", "司空", "亓官", "司寇", "仉督", "子车", "颛孙",
        "巫马", "公西", "漆雕", "乐正", "壤驷", "公良", "拓跋", "夹谷", "宰父", "谷梁"
    )

    private val STROKE_DICT: Map<Char, Int> = mapOf(
        // 常见百家姓与高频起名用字（标准现代简体笔画，与后端 STROKE_DICT 同源）
        '曾' to 12, '练' to 8, '张' to 7, '王' to 4, '李' to 7, '赵' to 9, '钱' to 10, '孙' to 6,
        '周' to 8, '吴' to 7, '郑' to 8, '冯' to 5, '陈' to 7, '褚' to 13, '卫' to 3, '蒋' to 12,
        '沈' to 7, '韩' to 12, '杨' to 7, '朱' to 6, '秦' to 10, '尤' to 4, '许' to 6, '何' to 7,
        '吕' to 6, '施' to 9, '孔' to 4, '曹' to 11, '严' to 7, '华' to 6, '金' to 8, '魏' to 17,
        '陶' to 10, '姜' to 9, '戚' to 11, '谢' to 12, '邹' to 7, '喻' to 12, '柏' to 9, '水' to 4,
        '窦' to 13, '章' to 11, '云' to 4, '苏' to 7, '潘' to 15, '葛' to 12, '奚' to 10, '范' to 8,
        '彭' to 12, '郎' to 8, '鲁' to 12, '韦' to 4, '昌' to 8, '马' to 3, '苗' to 8, '凤' to 4,
        '花' to 7, '方' to 4, '俞' to 9, '任' to 6, '袁' to 10, '柳' to 9, '鲍' to 13, '史' to 5,
        '唐' to 10, '费' to 9, '廉' to 13, '岑' to 7, '薛' to 16, '雷' to 13, '贺' to 9, '倪' to 10,
        '汤' to 6, '滕' to 15, '殷' to 10, '罗' to 8, '毕' to 6, '郝' to 9, '邬' to 7, '安' to 6,
        '常' to 11, '乐' to 5, '于' to 3, '时' to 7, '傅' to 12, '皮' to 5, '齐' to 6, '康' to 11,
        '伍' to 6, '余' to 7, '元' to 4, '卜' to 2, '顾' to 10, '孟' to 8, '平' to 5, '黄' to 11,
        '和' to 8, '穆' to 16, '萧' to 11, '尹' to 4, '姚' to 9, '邵' to 7, '湛' to 12, '汪' to 7,
        '祁' to 6, '毛' to 4, '禹' to 9, '狄' to 7, '米' to 6, '贝' to 4, '明' to 8, '臧' to 14,
        '计' to 4, '伏' to 6, '成' to 6, '戴' to 17, '谈' to 10, '宋' to 7, '茅' to 8, '庞' to 8,
        '熊' to 14, '纪' to 6, '舒' to 12, '屈' to 8, '项' to 9, '祝' to 9, '董' to 12, '梁' to 11,
        '杜' to 7, '阮' to 7, '蓝' to 13, '闵' to 7, '席' to 10, '季' to 8, '麻' to 11, '强' to 12,
        '贾' to 10, '路' to 13, '娄' to 9, '危' to 6, '江' to 6, '童' to 12, '颜' to 15, '郭' to 10,
        '梅' to 11, '盛' to 11, '林' to 8, '刁' to 2, '钟' to 9, '徐' to 10, '邱' to 7, '骆' to 10,
        '高' to 10, '夏' to 10, '蔡' to 14, '田' to 5, '樊' to 15, '胡' to 9, '凌' to 10, '霍' to 16,
        '虞' to 13, '万' to 3, '支' to 4, '柯' to 9, '管' to 14, '卢' to 5, '莫' to 10, '经' to 8,
        '房' to 8, '裘' to 13, '缪' to 14, '干' to 3, '解' to 13, '应' to 7, '宗' to 8, '丁' to 2,
        '宣' to 9, '邓' to 4, '郁' to 8, '单' to 8, '杭' to 8, '洪' to 9, '包' to 5, '诸' to 10,
        '左' to 5, '石' to 5, '崔' to 11, '吉' to 6, '钮' to 9, '龚' to 11, '程' to 12, '陆' to 7,
        '翁' to 10, '荀' to 9, '惠' to 12, '甄' to 13, '家' to 10, '封' to 9, '松' to 8, '井' to 4,
        '段' to 9, '富' to 12, '巫' to 7, '焦' to 12, '巴' to 4, '弓' to 3, '牧' to 8, '山' to 3,
        '谷' to 7, '车' to 4, '侯' to 9, '全' to 6, '秋' to 9, '仲' to 6, '伊' to 6, '宫' to 9,
        '宁' to 5, '仇' to 4, '甘' to 5, '厉' to 5, '祖' to 9, '武' to 8, '符' to 11, '刘' to 6,
        '景' to 12, '詹' to 13, '龙' to 5, '叶' to 5, '幸' to 8, '司' to 5, '黎' to 15, '白' to 5,
        '卓' to 8, '屠' to 11, '池' to 6, '乔' to 6, '阴' to 6, '胥' to 9, '能' to 10, '苍' to 7,
        '双' to 4, '闻' to 9, '翟' to 14, '谭' to 14, '贡' to 7, '姬' to 10, '申' to 5, '扶' to 7,
        '桑' to 10, '桂' to 10, '牛' to 4, '寿' to 7, '通' to 10, '边' to 5, '燕' to 16, '温' to 12,
        '庄' to 6, '晏' to 10, '柴' to 10, '阎' to 11, '充' to 6, '慕' to 14, '连' to 7, '茹' to 9,
        '习' to 3, '艾' to 5, '鱼' to 8, '容' to 10, '向' to 6, '古' to 5, '易' to 8, '慎' to 13,
        '廖' to 14, '庾' to 12, '步' to 7, '都' to 10, '耿' to 10, '满' to 13, '弘' to 5, '国' to 8,
        '文' to 4, '广' to 3, '禄' to 12, '东' to 5, '欧' to 8, '利' to 7, '越' to 12, '隆' to 11,
        '师' to 6, '巩' to 6, '聂' to 10, '勾' to 4, '敖' to 10, '融' to 16, '冷' to 7, '辛' to 7,
        '简' to 13, '饶' to 9, '关' to 6, '查' to 9, '红' to 6, '游' to 12, '权' to 6, '盖' to 11,
        '益' to 10, '公' to 4, '肖' to 7, '覃' to 12, '涂' to 10,
        '一' to 1, '二' to 2, '三' to 3, '四' to 5, '五' to 4, '六' to 4, '七' to 2, '八' to 2, '九' to 2, '十' to 2,
        '天' to 4, '地' to 6, '人' to 2, '大' to 3, '小' to 3, '中' to 4, '子' to 3, '生' to 5, '德' to 15,
        '志' to 7, '勇' to 9, '俊' to 9, '伟' to 6, '超' to 12, '博' to 12, '杰' to 8, '峰' to 10, '海' to 10,
        '洋' to 9, '宇' to 6, '辰' to 7, '浩' to 10, '晨' to 11, '曦' to 20, '瑞' to 13, '祥' to 10, '福' to 13,
        '贵' to 9, '荣' to 9, '茂' to 8, '春' to 9, '冬' to 5, '光' to 6, '辉' to 12, '星' to 9, '月' to 4,
        '阳' to 6, '晴' to 12, '彩' to 11, '宝' to 8, '财' to 7, '丰' to 4, '玉' to 5, '锦' to 13, '秀' to 7,
        '丽' to 7, '美' to 9, '佳' to 8, '欣' to 8, '悦' to 10, '顺' to 9, '达' to 6, '胜' to 9, '凯' to 8,
        '旋' to 11, '智' to 12, '慧' to 15, '贤' to 8, '良' to 7, '忠' to 8, '义' to 3, '仁' to 4, '礼' to 5,
        '信' to 9, '诚' to 8, '敬' to 12, '尊' to 12, '友' to 4, '爱' to 10, '恩' to 10, '泽' to 8, '沛' to 7,
        '润' to 10, '涵' to 11, '清' to 11, '源' to 13, '涛' to 10, '泉' to 9, '流' to 10, '缘' to 12, '主' to 5,
        '娜' to 9, '静' to 14, '磊' to 15, '芳' to 7, '敏' to 11, '波' to 8, '军' to 6, '鹏' to 13, '飞' to 3,
        '翔' to 12, '轩' to 7, '萱' to 12, '怡' to 8, '琳' to 12, '玲' to 9, '雪' to 11, '婷' to 12, '倩' to 10,
        '建' to 8, '刚' to 6, '艳' to 10, '娟' to 10, '霞' to 17, '虎' to 8, '兰' to 5, '竹' to 6, '菊' to 11,
        '枫' to 8, '森' to 12, '鑫' to 24, '淼' to 12, '焱' to 12, '垚' to 9, '晶' to 12, '品' to 9, '众' to 6,
        '泰' to 10, '喜' to 12, '兴' to 6, '旺' to 8, '发' to 5, '功' to 5, '健' to 10, '洁' to 9, '纯' to 7,
        '雅' to 12, '韵' to 13, '诗' to 8, '画' to 8, '琴' to 12, '棋' to 12, '书' to 4, '剑' to 9, '豪' to 14,
        '英' to 8, '雄' to 12, '腾' to 13, '跃' to 11, '进' to 7, '升' to 4, '远' to 7, '宽' to 10, '宏' to 7,
        '正' to 5, '直' to 8, '亮' to 9, '耀' to 20, '照' to 13, '煌' to 13, '灿' to 7, '烂' to 9, '日' to 4,
        '雨' to 8, '露' to 21, '风' to 4, '电' to 5, '霜' to 17, '冰' to 6, '川' to 3, '河' to 8, '湖' to 12,
        '澜' to 15, '溪' to 13, '渊' to 11, '岳' to 8, '岭' to 8, '岩' to 8, '珠' to 10, '珍' to 9, '琼' to 12,
        '瑶' to 14, '琅' to 11, '瑾' to 15, '瑜' to 13, '琦' to 12, '琪' to 12, '瑛' to 12, '璇' to 15, '璐' to 17,
        '璟' to 16, '琛' to 12, '绣' to 10, '虹' to 9, '丹' to 4, '青' to 8, '紫' to 12, '银' to 11, '翠' to 14,
        '碧' to 14, '玄' to 5, '墨' to 15, '彤' to 7, '旭' to 6, '晓' to 10, '晖' to 10, '昊' to 8, '皓' to 12,
        '航' to 10, '帆' to 6, '舟' to 6, '桥' to 10, '城' to 9, '邦' to 6, '宙' to 8, '寰' to 16, '乾' to 11,
        '坤' to 8, '震' to 15, '巽' to 12, '坎' to 7, '离' to 10, '艮' to 6, '兑' to 7, '亨' to 7, '贞' to 6,
        '道' to 12, '机' to 6, '灵' to 7, '哲' to 10, '思' to 9, '铭' to 11, '锋' to 12, '锐' to 12, '钢' to 9,
        '铁' to 10, '钧' to 9, '钊' to 7, '铎' to 10, '钦' to 9, '镇' to 15, '钰' to 10, '铃' to 10, '铜' to 11,
        '锡' to 13, '铮' to 11, '嘉' to 14, '欢' to 6, '善' to 12, '真' to 10, '孝' to 7, '立' to 5, '业' to 5,
        '新' to 13, '心' to 4, '然' to 12, '语' to 9, '嫣' to 14, '梓' to 11, '诺' to 10, '桐' to 10, '熙' to 14,
        '睿' to 14, '硕' to 11, '霖' to 16, '宸' to 10, '逸' to 11, '凡' to 3, '彬' to 11, '斌' to 12, '兵' to 7,
        '南' to 9, '西' to 6, '北' to 5, '长' to 4, '永' to 5, '恒' to 9, '久' to 3, '庆' to 6, '萍' to 11,
        '莲' to 10, '芬' to 7, '莉' to 10, '莎' to 10, '菲' to 11, '蓉' to 13, '蕾' to 16, '薇' to 16, '颖' to 13,
        '莹' to 10, '媛' to 12, '婧' to 11, '婉' to 11, '妍' to 7, '妮' to 8, '姗' to 8, '娇' to 9, '姿' to 9,
        '妙' to 7, '柔' to 9, '盈' to 9, '梦' to 11, '雯' to 12, '可' to 5, '馨' to 20, '艺' to 4, '若' to 8,
        '初' to 7, '暖' to 13, '知' to 8, '理' to 11, '培' to 11, '基' to 11, '增' to 15, '壁' to 16, '疆' to 19,
        '楠' to 13, '榕' to 14, '槐' to 13, '栋' to 9, '彦' to 9, '彰' to 14, '影' to 15, '征' to 8, '律' to 9,
        '得' to 11, '御' to 12, '微' to 13, '念' to 8, '怀' to 7, '恭' to 10, '息' to 10, '悟' to 10, '悠' to 11,
        '想' to 13, '意' to 13, '感' to 13, '慈' to 13, '宪' to 9, '战' to 9, '振' to 10, '扬' to 6, '承' to 8,
        '拓' to 8, '捷' to 11, '攀' to 19, '斐' to 12, '旗' to 14, '映' to 9, '昭' to 9, '显' to 9, '晃' to 10,
        '晋' to 10, '畅' to 8, '曜' to 18, '朋' to 8, '朗' to 10, '望' to 11, '朝' to 12, '期' to 12, '本' to 5,
        '杉' to 7, '材' to 7, '村' to 7, '果' to 8, '枝' to 8, '枢' to 8, '柱' to 9, '标' to 9, '树' to 9,
        '格' to 10, '桃' to 10, '桓' to 10, '桦' to 10, '梨' to 11, '梯' to 11, '棱' to 12, '棵' to 12, '植' to 12,
        '楚' to 13, '楷' to 13, '楼' to 13, '榆' to 13, '榛' to 14, '榜' to 14, '樟' to 15, '横' to 15, '樱' to 15,
        '檀' to 17, '歌' to 14, '毅' to 15, '民' to 5, '气' to 4, '汀' to 5, '汇' to 5, '汉' to 5, '沙' to 7,
        '沁' to 7, '沐' to 7, '沧' to 7, '治' to 8, '泊' to 8, '法' to 8, '洛' to 9, '津' to 9, '洲' to 9,
        '活' to 9, '洽' to 9, '派' to 9, '浪' to 10, '淑' to 11, '渐' to 11, '渔' to 11, '渡' to 12, '港' to 12,
        '湘' to 12, '溶' to 13, '滨' to 13, '漫' to 14, '演' to 14, '潇' to 14, '潮' to 15, '澄' to 15, '澈' to 15,
        '澳' to 15, '瀚' to 19, '炎' to 8, '炜' to 8, '炫' to 9, '炳' to 9, '炽' to 9, '烁' to 9, '烈' to 10,
        '烟' to 10, '烨' to 10, '烽' to 11, '焕' to 11, '焰' to 12, '煜' to 13, '熠' to 15, '燃' to 16, '先' to 6,
        '女' to 3, '士' to 3, '君' to 7
    )

    private val GRID_TAIL_TO_WUXING = mapOf(
        1 to "木", 2 to "木",
        3 to "火", 4 to "火",
        5 to "土", 6 to "土",
        7 to "金", 8 to "金",
        9 to "水", 0 to "水"
    )

    private val FORTUNE_81: Map<Int, Pair<String, String>> = mapOf(
        1 to ("大吉" to "太极之数，万物开泰，生发无穷，利禄亨通"),
        2 to ("凶" to "两仪之数，混沌未开，进退失守，波折叠起"),
        3 to ("大吉" to "三才之数，阴阳和合，吉祥福禄，求谋如意"),
        4 to ("凶" to "四象之数，进退维谷，宜守正道，以静制动"),
        5 to ("大吉" to "五行俱全，生意欣荣，福禄双收，圆满之数"),
        6 to ("大吉" to "六爻之数，吉人天相，富贵荣华，发展成功"),
        7 to ("吉" to "七政之数，精力旺盛，独立权威，刚毅果断"),
        8 to ("吉" to "八卦之成，意志坚强，克难进取，终成大业"),
        9 to ("凶" to "大成之数，逆境频仍，宜沉潜蓄势"),
        10 to ("凶" to "终结之数，宜步步为营，守成保泰"),
        11 to ("大吉" to "旱苗逢雨，草木逢春，枝叶沾露，稳健着实"),
        12 to ("凶" to "掘井无泉，宜循序渐进，切忌急躁"),
        13 to ("大吉" to "天赋吉运，能得人望，充满智慧，文武皆宜"),
        14 to ("凶" to "浮沉不定，宜广结善缘，稳中求进"),
        15 to ("大吉" to "福寿双全，立身兴家，德高望重，吉祥安康"),
        16 to ("大吉" to "厚德载物，安富尊荣，财官双美，功成名就"),
        17 to ("吉" to "权威刚强，突破万难，如日方升，成大事业"),
        18 to ("吉" to "经商发达，利市百倍，智谋兼备，荣华显达"),
        19 to ("凶" to "风云蔽月，宜审时度势，谨言慎行"),
        20 to ("凶" to "志向虽高，多逢考验，宜量力而行"),
        21 to ("大吉" to "明月光照，独立权威，光风霁月，大展鸿图"),
        22 to ("凶" to "秋草逢霜，宜厚积薄发，静待时机"),
        23 to ("大吉" to "旭日东升，名显四方，势如破竹，伟大之昌"),
        24 to ("大吉" to "锦绣前程，家门余庆，金钱丰盛，白手起家"),
        25 to ("吉" to "资性英敏，柔中带硬，克成大功，成功发达"),
        26 to ("半吉" to "变怪奇异，波澜叠起，历险成功"),
        27 to ("半吉" to "迎新去旧，吉凶互见，宜柔和处世"),
        28 to ("凶" to "飘泊无定，宜固守根本，以和为贵"),
        29 to ("吉" to "泉舟顺展，智谋兼备，财力充裕，进取有功"),
        30 to ("半吉" to "吉凶相半，浮沉不定，宜踏实守正"),
        31 to ("大吉" to "智勇得志，名利双收，心慈理达，大业成就"),
        32 to ("大吉" to "池中之龙，风云际会，品德兼优，如龙升天"),
        33 to ("大吉" to "旭日升天，名闻天下，家门隆昌，才德兼备"),
        34 to ("凶" to "波折较多，宜守静养晦，平安为上"),
        35 to ("吉" to "温和平静，优雅发展，文笔畅达，财禄丰盈"),
        36 to ("凶" to "波澜重叠，宜克制锋芒，量力而行"),
        37 to ("吉" to "权威显达，吉人天相，热诚忠信，克成大业"),
        38 to ("半吉" to "宜扬长避短，专攻一艺，保守自安"),
        39 to ("吉" to "富贵荣华，财帛丰盈，光明磊落，盛运至极"),
        40 to ("凶" to "谨慎自重，浮沉退难，切忌盲目冒险"),
        41 to ("大吉" to "天赋吉运，德高望重，事事如意，名利双收"),
        42 to ("半吉" to "博识多能，精通一艺，始可成功"),
        43 to ("凶" to "外祥内苦，宜脚踏实地，聚沙成塔"),
        44 to ("凶" to "宜克制心绪，蓄势以待转机"),
        45 to ("吉" to "新生泰和，万事如意，富贵荣华，顺风扬帆"),
        46 to ("凶" to "坎坷沉浮，宜守成待变，以退为进"),
        47 to ("大吉" to "有贵人助，可成大业，盛运亨通，名利双全"),
        48 to ("大吉" to "美德丰盛，顾问之数，师表人伦，德智兼备"),
        49 to ("半吉" to "吉凶各半，变怪多端，吉者自重"),
        50 to ("半吉" to "一成一败，吉凶互见，宜见好就收"),
        51 to ("半吉" to "盛衰交加，沉浮不常，自重自守"),
        52 to ("吉" to "先见之明，理想实现，名利双收，善谋奇策"),
        53 to ("半吉" to "内实外虚，盛衰相伴，宜守和平"),
        54 to ("凶" to "困难重重，宜修身养性，切忌贪功"),
        55 to ("半吉" to "外美内苦，吉凶相半，宜修心性"),
        56 to ("凶" to "宜蓄积能量，不可好高骛远"),
        57 to ("吉" to "寒雪青松，白手起家，富贵荣华，晚景甚佳"),
        58 to ("半吉" to "先苦后甜，晚运亨通，享受安宁"),
        59 to ("凶" to "宜坚定恒心，忌半途而废"),
        60 to ("凶" to "动摇不定，宜沉着冷静，择机而动"),
        61 to ("吉" to "名利双收，修炼成功，繁荣富贵，得享盛誉"),
        62 to ("凶" to "宜夯实根基，循序渐进"),
        63 to ("大吉" to "富贵荣华，万事如意，内外和睦，亨通之极"),
        64 to ("凶" to "沉浮难定，宜平稳守正"),
        65 to ("大吉" to "巨流归海，富贵长寿，名扬四海，家运昌隆"),
        66 to ("凶" to "内外多阻，宜静守待时"),
        67 to ("大吉" to "通达利达，发迹成功，富贵荣华，福禄双收"),
        68 to ("大吉" to "兴家立业，智虑周密，发财兴家，显达荣华"),
        69 to ("凶" to "动摇难定，宜静心养德"),
        70 to ("凶" to "宜慎防耗损，节制为本"),
        71 to ("半吉" to "吉凶各半，得失相伴，守正自保"),
        72 to ("凶" to "宜劳逸结合，稳扎稳打"),
        73 to ("吉" to "平安自守，可得安康"),
        74 to ("凶" to "宜克己复礼，沉潜待时"),
        75 to ("半吉" to "守则可安，知足常乐，可得小康"),
        76 to ("凶" to "宜和睦亲友，谨守财源"),
        77 to ("半吉" to "先苦后甜，守正待时，晚年享福"),
        78 to ("半吉" to "得失相半，宜务实精进"),
        79 to ("凶" to "宜养精蓄锐，静候花开"),
        80 to ("凶" to "吉凶轮转，知足常乐可化险为夷"),
        81 to ("大吉" to "最极之数，还本归元，尊荣显达，吉祥如意")
    )

    fun getStroke(ch: Char): Int {
        STROKE_DICT[ch]?.let { return it }
        return if (CJK_CHAR_REGEX.matches(ch.toString())) 10 else 0
    }

    private fun gridWuxing(value: Int): String = GRID_TAIL_TO_WUXING[value % 10] ?: "水"

    private fun makeGridItem(value: Int, incomplete: Boolean = false): NameGridItem {
        val safeVal = value.coerceAtLeast(1)
        if (incomplete) {
            return NameGridItem(
                value = safeVal,
                fortune = "平",
                meaning = "仅输入单姓（未填名），补全名字后可推演完整五格",
                wuxing = gridWuxing(safeVal)
            )
        }
        val v81 = ((safeVal - 1) % 81) + 1
        val (fortune, desc) = FORTUNE_81[v81] ?: ("平" to "数理平平，勤勉自立")
        return NameGridItem(
            value = safeVal,
            fortune = fortune,
            meaning = desc,
            wuxing = gridWuxing(safeVal)
        )
    }

    /**
     * 离线端侧计算中文姓名五格剖象、81 数理与个人精选吉数。
     */
    fun analyze(name: String): NameNumerology? {
        val raw = name.trim()
        if (raw.isEmpty()) return null

        val cjkChars = raw.filter { CJK_CHAR_REGEX.matches(it.toString()) }
        if (cjkChars.isEmpty()) {
            return NameNumerology(
                surname = "",
                givenName = "",
                strokeStandard = "现代标准简体笔画",
                isChineseName = false,
                summary = "【$raw】非中文汉字姓名，不套用汉字五格剖象数理。"
            )
        }

        val (surname, givenName) = if (cjkChars.length >= 2 && cjkChars.substring(0, 2) in COMPOUND_SURNAMES) {
            cjkChars.substring(0, 2) to cjkChars.substring(2)
        } else {
            cjkChars.substring(0, 1) to cjkChars.substring(1)
        }

        val sStrokes = surname.map { getStroke(it) }
        val gStrokes = givenName.map { getStroke(it) }
        val unmapped = cjkChars.filter { it !in STROKE_DICT }.toList().distinct()
        val hasGiven = givenName.isNotEmpty()

        val tianGe: Int
        val renGe: Int
        val diGe: Int
        val waiGe: Int
        val zongGe: Int

        if (surname.length == 1) {
            val s1 = sStrokes[0]
            tianGe = s1 + 1
            when {
                givenName.length == 1 -> {
                    val g1 = gStrokes[0]
                    renGe = s1 + g1
                    diGe = g1 + 1
                    zongGe = s1 + g1
                    waiGe = 2
                }
                givenName.length >= 2 -> {
                    val g1 = gStrokes[0]
                    val gSum = gStrokes.sum()
                    renGe = s1 + g1
                    diGe = gSum
                    zongGe = s1 + diGe
                    waiGe = (zongGe - renGe + 1).coerceAtLeast(2)
                }
                else -> {
                    renGe = s1
                    diGe = 1
                    zongGe = s1
                    waiGe = 1
                }
            }
        } else {
            val s1 = sStrokes[0]
            val s2 = sStrokes[1]
            tianGe = s1 + s2
            when {
                givenName.length == 1 -> {
                    val g1 = gStrokes[0]
                    renGe = s2 + g1
                    diGe = g1 + 1
                    zongGe = s1 + s2 + g1
                    waiGe = s1 + 1
                }
                givenName.length >= 2 -> {
                    val g1 = gStrokes[0]
                    val gSum = gStrokes.sum()
                    renGe = s2 + g1
                    diGe = gSum
                    zongGe = s1 + s2 + diGe
                    waiGe = (zongGe - renGe).coerceAtLeast(2)
                }
                else -> {
                    renGe = s2
                    diGe = 1
                    zongGe = s1 + s2
                    waiGe = s1
                }
            }
        }

        val tianInfo = makeGridItem(tianGe)
        val renInfo = makeGridItem(renGe)
        val diInfo = makeGridItem(diGe, incomplete = !hasGiven)
        val waiInfo = makeGridItem(waiGe, incomplete = !hasGiven)
        val zongInfo = makeGridItem(zongGe)

        val luckyOrdered = mutableListOf<Int>()
        fun addLucky(n: Int) {
            if (n in 1..35 && n !in luckyOrdered) luckyOrdered.add(n)
        }
        listOf(renGe to renInfo, zongGe to zongInfo, diGe to diInfo).forEach { (v, info) ->
            if ("吉" in info.fortune && v in 1..35) addLucky(v)
        }
        addLucky(if (renGe % 10 == 0) 10 else renGe % 10)
        addLucky(if (zongGe % 10 == 0) 10 else zongGe % 10)

        val hetuTails = when (renInfo.wuxing) {
            "木" -> listOf(3, 8)
            "火" -> listOf(2, 7)
            "土" -> listOf(5, 10)
            "金" -> listOf(4, 9)
            else -> listOf(1, 6)
        }
        for (ht in hetuTails) {
            if (luckyOrdered.size < 4) addLucky(ht)
        }
        val luckyNums = luckyOrdered.take(4).sorted()
        val charStrokes = cjkChars.associate { it.toString() to getStroke(it) }
        val note = if (unmapped.isNotEmpty()) "（其中 ${unmapped.joinToString("/")} 为非常用字按中性笔画估算）" else ""
        val summary = "缘主【$cjkChars】五格剖象（标准简体笔画）：人格$renGe(${renInfo.fortune})属${renInfo.wuxing}，" +
            "总格$zongGe(${zongInfo.fortune})属${zongInfo.wuxing}。" +
            "核心共振数：${luckyNums.joinToString(", ")}。$note"

        return NameNumerology(
            surname = surname,
            givenName = givenName,
            strokeStandard = "现代标准简体笔画",
            isChineseName = true,
            surnameStrokes = sStrokes,
            givenStrokes = gStrokes,
            characterStrokes = charStrokes,
            tianGe = tianInfo,
            renGe = renInfo,
            diGe = diInfo,
            waiGe = waiInfo,
            zongGe = zongInfo,
            primaryElement = renInfo.wuxing,
            nameLuckyNumbers = luckyNums,
            summary = summary
        )
    }
}
