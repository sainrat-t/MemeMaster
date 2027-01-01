"""Mobile Capacitor support routes:
- HTTPS YouTube IFrame relay (`/embed/trailer/{youtube_key}`) avoiding iOS Error 150/153 on `capacitor://localhost`
- iOS Universal Links (`/.well-known/apple-app-site-association`)
- Android App Links (`/.well-known/assetlinks.json`)
"""

from __future__ import annotations

import json
import re
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_admin
from app.core.config import get_settings
from app.db.session import get_db
from app.models.user import User
from app.services.push_delivery_service import (
    deactivate_device_push_token,
    dispatch_due_push_notifications,
    register_device_push_token,
)

router = APIRouter(tags=["mobile"])

_YT_KEY_RE = re.compile(r"^[A-Za-z0-9_-]{6,20}$")


def _build_trailer_relay_html(youtube_key: str) -> str:
    safe_key_json = json.dumps(youtube_key)
    return f"""<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <title>FilmIsland trailer relay</title>
    <style>
      html, body {{
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
      }}
      #player, iframe {{
        width: 100%;
        height: 100%;
        border: 0;
        display: block;
        pointer-events: none;
      }}
    </style>
  </head>
  <body>
    <div id="player"></div>
    <script>
      (function () {{
        var VIDEO_ID = {safe_key_json};
        var ytPlayer = null;
        var lastState = -1;

        function post(event, extra) {{
          try {{
            var msg = Object.assign({{ source: 'filmarena-yt-relay', event: event }}, extra || {{}});
            window.parent.postMessage(msg, '*');
          }} catch (e) {{}}
        }}

        function disableCaptions(p) {{
          if (!p) return;
          try {{
            if (p.unloadModule) {{
              p.unloadModule('captions');
              p.unloadModule('cc');
            }}
          }} catch (e) {{}}
        }}

        function sendTelemetry() {{
          if (!ytPlayer) return;
          try {{
            post('telemetry', {{
              state: ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : lastState,
              currentTime: ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0,
              muted: ytPlayer.isMuted ? ytPlayer.isMuted() : true
            }});
          }} catch (e) {{}}
        }}

        window.addEventListener('message', function (ev) {{
          var data = ev && ev.data;
          if (!data || data.target !== 'filmarena-yt-relay' || !ytPlayer) return;
          try {{
            switch (data.cmd) {{
              case 'play':
                disableCaptions(ytPlayer);
                ytPlayer.playVideo();
                break;
              case 'pause':
                if (ytPlayer.pauseVideo) ytPlayer.pauseVideo();
                break;
              case 'mute':
                ytPlayer.mute();
                break;
              case 'unmute':
                ytPlayer.unMute();
                if (ytPlayer.setVolume) ytPlayer.setVolume(typeof data.value === 'number' ? data.value : 100);
                break;
              case 'setVolume':
                if (ytPlayer.setVolume) ytPlayer.setVolume(Number(data.value || 100));
                break;
              case 'seekTo':
                ytPlayer.seekTo(Number(data.value || 0), true);
                break;
              case 'unloadCaptions':
                disableCaptions(ytPlayer);
                break;
            }}
            sendTelemetry();
          }} catch (e) {{}}
        }});

        window.onYouTubeIframeAPIReady = function () {{
          ytPlayer = new window.YT.Player('player', {{
            videoId: VIDEO_ID,
            playerVars: {{
              autoplay: 0,
              mute: 1,
              controls: 0,
              playsinline: 1,
              rel: 0,
              modestbranding: 1,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              cc_load_policy: 0,
              origin: window.location.origin
            }},
            events: {{
              onReady: function (e) {{
                disableCaptions(e.target);
                post('ready', {{ muted: true, state: -1, currentTime: 0 }});
                setInterval(sendTelemetry, 250);
              }},
              onApiChange: function (e) {{
                disableCaptions(e.target);
              }},
              onStateChange: function (e) {{
                lastState = e.data;
                if (e.data === 1) {{
                  disableCaptions(e.target);
                }}
                post('state', {{
                  state: e.data,
                  currentTime: e.target.getCurrentTime ? e.target.getCurrentTime() : 0,
                  muted: e.target.isMuted ? e.target.isMuted() : true
                }});
                if (e.data === 0) {{
                  try {{
                    e.target.seekTo(0, true);
                    e.target.playVideo();
                  }} catch (err) {{}}
                }}
              }},
              onError: function (e) {{
                post('error', {{ code: e ? e.data : 0 }});
              }}
            }}
          }});
        }};

        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }})();
    </script>
  </body>
</html>
"""


@router.get("/embed/trailer/{youtube_key}", include_in_schema=False)
async def trailer_https_relay(youtube_key: str) -> HTMLResponse:
    clean = youtube_key.strip()
    if not _YT_KEY_RE.match(clean):
        raise HTTPException(status_code=400, detail="Identifiant YouTube invalide.")
    return HTMLResponse(
        content=_build_trailer_relay_html(clean),
        headers={
            "Cache-Control": "public, max-age=3600",
            "Referrer-Policy": "strict-origin-when-cross-origin",
        },
    )


@router.get("/.well-known/apple-app-site-association", include_in_schema=False)
async def apple_app_site_association() -> JSONResponse:
    settings = get_settings()
    team_id = (settings.MOBILE_APPLE_TEAM_ID or "TEAMIDTBD0").strip()
    bundle_id = (settings.MOBILE_IOS_BUNDLE_ID or "fr.studiolamarck.filmarena").strip()
    app_id = f"{team_id}.{bundle_id}"
    payload: dict[str, Any] = {
        "applinks": {
            "apps": [],
            "details": [
                {
                    "appID": app_id,
                    "appIDs": [app_id],
                    "paths": [
                        "/cinema/rejoindre/*",
                        "/swap/*",
                        "/t/*",
                        "/ile/*",
                        "/@*",
                        "/welcome*",
                        "/tape-report*",
                    ],
                    "components": [
                        {"/": "/cinema/rejoindre/*"},
                        {"/": "/swap/*"},
                        {"/": "/t/*"},
                        {"/": "/ile/*"},
                        {"/": "/@*"},
                        {"/": "/welcome*"},
                        {"/": "/tape-report*"},
                    ],
                }
            ],
        }
    }
    return JSONResponse(content=payload, media_type="application/json")


@router.get("/.well-known/assetlinks.json", include_in_schema=False)
async def android_asset_links() -> JSONResponse:
    settings = get_settings()
    pkg = (settings.MOBILE_ANDROID_PACKAGE_NAME or "fr.studiolamarck.filmarena").strip()
    raw_fps = settings.MOBILE_ANDROID_SHA256_FINGERPRINTS or ""
    fingerprints = [fp.strip() for fp in raw_fps.split(",") if fp.strip()]
    payload: list[dict[str, Any]] = [
        {
            "relation": ["delegate_permission/common.handle_all_urls"],
            "target": {
                "namespace": "android_app",
                "package_name": pkg,
                "sha256_cert_fingerprints": fingerprints,
            },
        }
    ]
    return JSONResponse(content=payload, media_type="application/json")


class RegisterDevicePushRequest(BaseModel):
    platform: Literal["ios", "android"]
    token: str = Field(min_length=12, max_length=512)
    app_version: str | None = Field(default=None, max_length=32)


class UnregisterDevicePushRequest(BaseModel):
    token: str | None = Field(default=None, max_length=512)


@router.post("/api/push/devices")
async def api_register_device_push(
    payload: RegisterDevicePushRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        row = await register_device_push_token(
            db,
            user_id=user.id,
            platform=payload.platform,
            token=payload.token,
            app_version=payload.app_version,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    await db.commit()
    return {
        "ok": True,
        "platform": row.platform,
        "is_active": row.is_active,
    }


@router.delete("/api/push/devices")
async def api_unregister_device_push(
    payload: UnregisterDevicePushRequest | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    deactivated = await deactivate_device_push_token(
        db,
        user_id=user.id,
        token=payload.token if payload else None,
    )
    await db.commit()
    return {"ok": True, "deactivated": deactivated}


@router.post("/api/admin/push/dispatch")
async def api_admin_dispatch_push(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    res = await dispatch_due_push_notifications(db)
    await db.commit()
    return res
