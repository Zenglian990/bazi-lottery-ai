"""针对 iOS PWA 跨域预检、白名单隔离及错误态 CORS 头保留的测试。"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient

from backend.app.core.config import _parse_origins
from backend.app.main import (
    GlobalRateLimitMiddleware,
    MaxBodySizeMiddleware,
    SecurityHeadersMiddleware,
)


def _build_cors_app(allowed_origins: list[str], max_bytes: int = 1024) -> FastAPI:
    """按生产相同中间件栈顺序构造最小测试应用。"""
    test_app = FastAPI()

    @test_app.post("/api/bazi/recommend")
    async def dummy_recommend(payload: dict):
        return {"ok": True, "size": len(str(payload))}

    test_app.add_middleware(MaxBodySizeMiddleware, max_bytes=max_bytes)
    test_app.add_middleware(GlobalRateLimitMiddleware, max_requests_per_min=120, force_enable=False)
    test_app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "X-Request-ID"],
    )
    test_app.add_middleware(SecurityHeadersMiddleware)
    return test_app


def test_parse_origins_supports_pwa_and_blocks_wildcard():
    raw = "https://bazi-lottery-79709693345.asia-east1.run.app, https://zenglian990.github.io, *"
    parsed = _parse_origins(raw)
    assert parsed == [
        "https://bazi-lottery-79709693345.asia-east1.run.app",
        "https://zenglian990.github.io",
    ]


def test_pwa_origin_preflight_and_413_preserve_cors_headers():
    pwa_origin = "https://zenglian990.github.io"
    app = _build_cors_app([pwa_origin], max_bytes=256)
    client = TestClient(app)

    # 1. OPTIONS 预检通过并携带安全响应头
    pre = client.options(
        "/api/bazi/recommend",
        headers={
            "Origin": pwa_origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type",
        },
    )
    assert pre.status_code == 200
    assert pre.headers.get("access-control-allow-origin") == pwa_origin
    assert pre.headers.get("x-content-type-options") == "nosniff"

    # 2. 超限 413 响应仍外包 CORSMiddleware，前端可正常读取状态码而非裸 CORS 错误
    oversized = client.post(
        "/api/bazi/recommend",
        content=("x" * 512).encode("utf-8"),
        headers={"Origin": pwa_origin, "Content-Type": "application/json"},
    )
    assert oversized.status_code == 413
    assert oversized.headers.get("access-control-allow-origin") == pwa_origin
    assert oversized.headers.get("x-request-id")

    # 3. 陌生第三方 Origin 被拒绝返回 Allow-Origin
    evil = client.options(
        "/api/bazi/recommend",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert evil.headers.get("access-control-allow-origin") is None
