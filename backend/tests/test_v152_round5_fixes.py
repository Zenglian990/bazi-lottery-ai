"""v1.5.2 第五轮严格审查后端修复回归测试：
1. 位置型彩种（福彩3D / 七星彩）定胆随机位次分布与极窄组合空间轮换补齐
2. exact_hour / exact_minute 分钟级真太阳时精确换时辰（零破坏既有 shichen 契约）
3. 纯 ASGI 流式 MaxBodySizeMiddleware 拦截超大 Content-Length 与 chunked 流式防 OOM
4. v1.5.2 版本号与健康检查契约
"""
import asyncio
import json

from fastapi.testclient import TestClient

from backend.app.main import MaxBodySizeMiddleware, app
from backend.app.services.bazi_engine import calculate_four_pillars
from backend.app.services.numerology_engine import recommend_lottery_tickets


client = TestClient(app)


def test_fc3d_locked_primary_distributes_across_positions():
    """福彩3D主区定胆 [3] 生成多注时，胆码必现且不再永远锁死在百位。"""
    bazi = calculate_four_pillars(
        birth_datetime="1995-08-18 10:30:00",
        calendar_type="solar",
        longitude=120.0,
    )
    res_det = recommend_lottery_tickets(
        bazi_analysis=bazi,
        lottery_type="fc3d",
        count=10,
        deterministic=True,
        locked_primary=[3],
    )
    tickets = [r["primary_numbers"] for r in res_det["recommendations"]]
    assert len(tickets) == 10
    for nums in tickets:
        assert len(nums) == 3
        assert "3" in nums
    # 10 注中百位不应 100% 全部为 '3'，胆码应分散在多个位次
    hundreds_is_3 = sum(1 for nums in tickets if nums[0] == "3")
    assert hundreds_is_3 < len(tickets), f"fc3d 胆码仍锁死在百位: {tickets}"
    positions_with_3 = {idx for nums in tickets for idx, v in enumerate(nums) if v == "3"}
    assert len(positions_with_3) >= 2, f"fc3d 胆码位次覆盖不足: {tickets}"


def test_qxc_locked_primary_distributes_across_positions():
    """七星彩主区定胆 [7, 9] 生成 10 注时，前两位不再永远焊死为 ['7', '9']。"""
    bazi = calculate_four_pillars(
        birth_datetime="1992-03-21 15:00:00",
        calendar_type="solar",
        longitude=114.3,
    )
    res = recommend_lottery_tickets(
        bazi_analysis=bazi,
        lottery_type="qxc",
        count=10,
        deterministic=True,
        locked_primary=[7, 9],
    )
    tickets = [r["primary_numbers"] for r in res["recommendations"]]
    assert len(tickets) == 10
    for nums in tickets:
        assert len(nums) == 6
        assert "7" in nums and "9" in nums
    prefix_locked = sum(1 for nums in tickets if nums[:2] == ["7", "9"])
    assert prefix_locked < len(tickets), f"qxc 胆码仍锁死在前两位: {tickets}"


def test_fc3d_narrow_space_fallback_rotates_locked_digit():
    """福彩3D极窄组合空间（仅剩数字3与5、定胆3）应通过位次轮换补齐全部7种不同直选排列而非静默少注。"""
    bazi = calculate_four_pillars(
        birth_datetime="1990-05-12 09:00:00",
        calendar_type="solar",
        longitude=120.0,
    )
    res = recommend_lottery_tickets(
        bazi_analysis=bazi,
        lottery_type="fc3d",
        count=7,
        deterministic=True,
        locked_primary=[3],
        excluded_primary=[0, 1, 2, 4, 6, 7, 8, 9],
    )
    tickets = [tuple(r["primary_numbers"]) for r in res["recommendations"]]
    assert len(tickets) == 7
    expected = {
        ("3", "3", "3"),
        ("3", "3", "5"),
        ("3", "5", "3"),
        ("5", "3", "3"),
        ("3", "5", "5"),
        ("5", "3", "5"),
        ("5", "5", "3"),
    }
    assert set(tickets) == expected


def test_exact_hour_minute_overrides_coarse_shichen_for_true_solar_time():
    """显式传 exact_hour/exact_minute 时按真实分钟参与真太阳时换时辰；未传时保持旧 shichen 契约。"""
    # 武汉经度 114.3°：相对东经120° 减约 22.8 分钟
    # 11:15 属午时（11:00-13:00），真太阳时约 10:52 应跨回巳时
    precise = calculate_four_pillars(
        calendar_type="solar",
        birth_datetime="2000-06-15 11:15:00",
        longitude=114.3,
        shichen="午时",
        exact_hour=11,
        exact_minute=15,
        apply_eot=False,
    )
    assert precise["four_pillars"]["hour"]["branch"] == "巳"
    assert precise["shichen"] == "巳时"

    # 农历模式同样尊重 exact_hour / exact_minute
    precise_lunar = calculate_four_pillars(
        calendar_type="lunar",
        lunar_year=2000,
        lunar_month=5,
        lunar_day=14,
        longitude=114.3,
        shichen="午时",
        exact_hour=11,
        exact_minute=15,
        apply_eot=False,
    )
    assert precise_lunar["four_pillars"]["hour"]["branch"] == "巳"
    assert precise_lunar["shichen"] == "巳时"

    # 兼容性契约：未传 exact_hour 时，shichen="午时" 仍按 12:00 计算，减 22.8 分后为 11:37 仍在午时
    legacy = calculate_four_pillars(
        calendar_type="solar",
        birth_datetime="2000-06-15 08:00:00",
        longitude=114.3,
        shichen="午时",
        apply_eot=False,
    )
    assert legacy["four_pillars"]["hour"]["branch"] == "午"


def test_exact_hour_minute_http_endpoints_and_validation():
    """HTTP 端点透传 exact_hour/exact_minute 并拦截越界值。"""
    resp = client.post(
        "/api/bazi/destiny",
        json={
            "calendar_type": "solar",
            "birth_datetime": "2000-06-15 11:15:00",
            "longitude": 114.3,
            "shichen": "午时",
            "exact_hour": 11,
            "exact_minute": 15,
            "apply_eot": False,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["four_pillars"]["hour"]["branch"] == "巳"
    assert body["shichen"] == "巳时"

    bad = client.post(
        "/api/bazi/destiny",
        json={
            "calendar_type": "solar",
            "birth_datetime": "2000-06-15 11:15:00",
            "exact_hour": 24,
        },
    )
    assert bad.status_code == 422


def test_max_body_size_middleware_blocks_oversized_http_post():
    """超过 64KB 的公开 POST 请求被直接拦截返回 HTTP 413 且仍带安全响应头。"""
    huge_payload = '{"calendar_type":"solar","user_name":"' + ("a" * 70000) + '"}'
    resp = client.post(
        "/api/bazi/destiny",
        content=huge_payload.encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 413
    assert resp.json().get("detail") == "Request payload too large"
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert resp.headers.get("X-Request-ID")


def test_max_body_size_middleware_aborts_chunked_stream_early():
    """无 Content-Length 的 chunked 流式大包在超过阈值瞬间即中断读取，严防 OOM。"""
    downstream_called = False

    async def dummy_app(scope, receive, send):
        nonlocal downstream_called
        downstream_called = True

    mw = MaxBodySizeMiddleware(dummy_app, max_bytes=1024)
    chunks_delivered = 0

    async def fake_receive():
        nonlocal chunks_delivered
        chunks_delivered += 1
        # 每次吐出 512 字节，第 3 块累计 1536 > 1024 应立刻中止，不会继续拉取第 4~100 块
        return {
            "type": "http.request",
            "body": b"x" * 512,
            "more_body": chunks_delivered < 100,
        }

    sent_messages = []

    async def fake_send(msg):
        sent_messages.append(msg)

    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/bazi/destiny",
        "headers": [(b"transfer-encoding", b"chunked")],
    }

    asyncio.run(mw(scope, fake_receive, fake_send))
    assert not downstream_called
    assert chunks_delivered == 3, f"应在刚超 1024B 时立即中断读取，实际读了 {chunks_delivered} 块"
    assert sent_messages[0]["type"] == "http.response.start"
    assert sent_messages[0]["status"] == 413


def test_max_body_size_middleware_replays_body_and_forwards_disconnect():
    """合法小包被完整重放给下游，且后续读取透传原始 http.disconnect 兼容 SSE。"""
    received_in_app = []

    async def dummy_app(scope, receive, send):
        received_in_app.append(await receive())
        received_in_app.append(await receive())
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    mw = MaxBodySizeMiddleware(dummy_app, max_bytes=1024)
    events = iter([
        {"type": "http.request", "body": b'{"hello":', "more_body": True},
        {"type": "http.request", "body": b'"world"}', "more_body": False},
        {"type": "http.disconnect"},
    ])

    async def fake_receive():
        return next(events)

    sent = []

    async def fake_send(msg):
        sent.append(msg)

    scope = {"type": "http", "method": "POST", "path": "/api/ai/divination", "headers": []}
    asyncio.run(mw(scope, fake_receive, fake_send))
    assert received_in_app[0] == {"type": "http.request", "body": b'{"hello":"world"}', "more_body": False}
    assert received_in_app[1] == {"type": "http.disconnect"}
    assert sent[0]["status"] == 200


def test_health_reports_v152():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["version"] == "1.5.2"
