# AzureKiln Komodo Panel

一个面向 Komodo Core 的独立管理面板：**Vue 3 + TypeScript + Vite** 前端 + **Node.js 24** 反向代理 /
静态站点服务，**零运行时 npm 依赖**，只对外暴露 `19204` 一个端口，全程透明代理到未被修改的
Komodo Core（默认 `9120`）。

> A standalone management panel for Komodo Core: a **Vue 3 + TypeScript + Vite**
> front end served by a zero-dependency **Node.js 24** reverse proxy + static
> server that exposes exactly **one** port (`19204`) and transparently proxies to
> an **unmodified** Komodo Core (default `9120`).

## 技术栈 / Stack

| 层 / Layer | 选型 / Choice |
|---|---|
| 前端框架 / Front end | Vue 3（`<script setup lang="ts">`）+ Vue Router 4 + TypeScript |
| 构建 / Build | Vite；产物输出到 `web/dist/` |
| 服务端 / Server | Node.js 24 LTS，纯 ESM，仅 `node:http`/`https`/`net`/`tls`/`fs`/`path`/`url` |
| 运行时依赖 / Runtime deps | **零**（生产镜像内无 `node_modules`） |
| 容器镜像 / Image | 构建阶段 `node:24.22.3-alpine3.23`；运行阶段 `alpine:3.23` + `apk add nodejs` |

---

## 1. 它做了什么 / What it does

| 请求路径 / Path | 处理者 / Handler | 说明 / Notes |
|---|---|---|
| `GET /panel/health` | 面板 | 不触碰 Core；`?checkUpstream=1` 时才探测 `${KOMODO_UPSTREAM}/version` |
| `GET /panel/runtime-config` | 面板 | 返回 `defaultLocale`、`upstreamConfigured` |
| `/auth`, `/read`, `/write`, `/execute`, `/user`, `/terminal`, `/listener`, `/supporter`, `/version`, `/docs`, `/openapi.json`, `/client` | 透明 HTTP 代理 | 保留 `Cookie`、多值 `Set-Cookie`、`Authorization`、`X-API-*`、`Location`、`Host`、`X-Forwarded-*`；**不缓冲**流式响应 |
| `UPGRADE /ws/*`（`/ws/update`、`/ws/terminal?...`、`/ws/periphery`） | 原始 TCP/TLS WebSocket 隧道 | 完整保留查询串与 `X-API-SIGNATURE` 等签名头，双向透传 |
| `/assets/*`、`/favicon.svg` 等 | 静态文件（`web/dist`） | `/assets/*` 为 `immutable` 长缓存 |
| 其余 `GET`/`HEAD` | SPA 回退 → `web/dist/index.html` | `Cache-Control: no-cache` |

服务端代码位于 `server/`，只使用 `node:*` 内建模块：

- `server/index.js` — 入口，导出 `createPanelServer(config)` 便于测试，直接执行时自动启动并处理 `SIGINT`/`SIGTERM` 优雅退出
- `server/config.js` — 环境变量解析与校验（默认端口 `19204`，上游 URL 校验并拒绝内嵌账号密码）
- `server/routes.js` — 面板端点与前缀路由分类（`panel` / `proxy` / `static`）
- `server/proxy.js` — HTTP/HTTPS 反向代理 + 原始 WebSocket 升级隧道
- `server/static.js` — 加固静态文件服务（目录穿越/点文件 `403`、缺失 `index.html` `503`）
- `server/logger.js` — 单行结构化日志，绝不记录 Cookie/Authorization/查询串/请求体

---

## 2. 快速开始（本地）/ Quick start (local)

```bash
# 本地需要 Node.js >= 22.12；生产镜像使用 Alpine 打包的 Node 24 LTS。
KOMODO_UPSTREAM=http://127.0.0.1:9120 PORT=19204 node server/index.js
```

前端（Vue 3 + Vite）构建产物放在 `web/dist/`（`npm run build`）。未构建时访问页面会返回 `503`
并提示执行构建。

---

## 3. Docker 部署 / Docker deployment

### 3.1 拉取镜像 / Pulled image

```bash
cp .env.example .env    # 按需修改 KOMODO_UPSTREAM、ALLOWED_HOSTS 等
docker compose up -d
```

默认绑定 `127.0.0.1:19204`，并注入 `extra_hosts: ["host.docker.internal:host-gateway"]`，
让 Linux 上也能通过 `host.docker.internal` 访问宿主机上的 Komodo Core。

### 3.2 本地源码构建 / Build from source

```bash
docker compose -f docker-compose.yaml -f docker-compose.build.yaml up -d --build
```

`Dockerfile` 为两阶段构建，与 `azurekiln-gateway-checkin` 使用完全相同的瘦身运行时模式：

| 阶段 / Stage | 基础镜像 / Base | 作用 / Role |
|---|---|---|
| `build` | `node:24.22.3-alpine3.23` | `npm ci` + `vite build`，把 Vue 3 SPA 编成 `web/dist/` |
| 运行时 / runtime | **`alpine:3.23`** + `apk add --no-cache nodejs` | 仅复制 `package.json`、`server/`、`web/dist/` |

运行时镜像刻意不使用 `node:24-alpine`：Alpine 的 `nodejs` 包**不带 npm / yarn / corepack /
node-gyp 头文件**，也避免了官方 node 镜像的 ICU 体积，镜像约 **28 MB（压缩）/ ~105 MB（解压）**。
`ca-certificates` 作为 `nodejs` 的依赖被自动带入，上游 HTTPS 校验保持开启。

- 非 root 运行：`addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node`，`USER node`（UID/GID 1000）
- `EXPOSE 19204`，`HEALTHCHECK` 调用 `http://127.0.0.1:19204/panel/health`（不触碰 Core，Core 故障不会误重启面板）
- 构建时校验 `web/dist/index.html` 存在，缺失则构建失败
- 服务端代码不使用 `Intl` / `toLocale*` / `localeCompare` 等 ICU 依赖，因此瘦身镜像无需 full-icu 数据

### 3.3 连接 Komodo Core 的三种方式 / Three upstream modes

| 模式 / Mode | `KOMODO_UPSTREAM` | 需要改的 compose 配置 |
|---|---|---|
| **1. Docker 宿主机网关（默认）** | `http://host.docker.internal:9120` | 无需改动，保持默认 `extra_hosts` |
| **2. host 网络模式** | `http://127.0.0.1:9120` | 启用 `network_mode: host`，注释 `ports` 段 |
| **3. 共享 Docker 网络** | `http://komodo-core:9120` | 加入 Core 所在 network，删除 `extra_hosts` |

示例（模式 3，把面板接入 Komodo 的 compose 网络）：

```yaml
services:
  komodo-panel:
    environment:
      KOMODO_UPSTREAM: http://komodo-core:9120
    extra_hosts: []
    networks: [komodo]

networks:
  komodo:
    external: true
    name: komodo_default
```

---

## 4. 反向代理只暴露 19204 / Expose ONLY port 19204

浏览器与 IdP 回调都只经过面板的 `19204`。Komodo Core 的 `9120` 不必对外，也不需要任何改动。

**Nginx**

```nginx
server {
    listen 443 ssl http2;
    server_name komodo.example.com;
    # ssl_certificate ... / ssl_certificate_key ...

    location / {
        proxy_pass http://127.0.0.1:19204;
        proxy_http_version 1.1;

        # WebSocket（/ws/update、/ws/terminal、/ws/periphery）
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;

        # 流式终端与长连接
        proxy_buffering off;
        proxy_read_timeout 3600s;
    }
}
```

**Caddy**

```caddyfile
komodo.example.com {
    reverse_proxy 127.0.0.1:19204 {
        flush_interval -1
    }
}
```

要点：
- 必须转发 `Host`（或设置 `KOMODO_PRESERVE_HOST=true` 的默认行为），否则 OIDC 回调地址与 Passkey RP ID 会不匹配。
- WebSocket 需要 `Upgrade`/`Connection` 头与长 `proxy_read_timeout`。
- 关闭响应缓冲（`proxy_buffering off` / `flush_interval -1`），否则 `/terminal/execute` 会整段卡住。

---

## 5. SSO 零改造说明 / SSO without touching `komodo-main`

1. Komodo Core 保持 `KOMODO_HOST=https://komodo.example.com`（本地调试可用 `http://localhost:19204`）。
2. 浏览器访问 `https://komodo.example.com/auth/oidc/login`（或 `/auth/github/login`、`/auth/external/<slug>/login`），
   请求进入面板 `19204` 并被原样代理到 Core `9120`。
3. 面板转发 `Host`、`Cookie`、`X-Forwarded-For`、`X-Forwarded-Proto`、`X-Forwarded-Host`，
   并把 Core 返回的多条 `Set-Cookie`（OAuth state/PKCE）与 `302 Location` 原样回传给浏览器。
4. IdP 回调到 `https://komodo.example.com/auth/<provider>/callback`，同样经面板进入 Core。
5. Core 校验通过后重定向到 `https://komodo.example.com/?token=<exchange_token>`；
   SPA 的 Router 拦截 `?token=`，换取 JWT 并恢复原页面（`?backto=`）。
6. 因为同源，Passkey WebAuthn 的 RP ID 天然正确，`/listener/*` 的 GitHub/GitLab webhook 也在同一域名下工作。

**无需修改 `komodo-main` 的任何代码或配置**（除其既有的 `KOMODO_HOST`）。

---

## 6. 配置项 / Environment variables

| 变量 | 默认值 | 说明 |
|---|---|---|
| `HOST` | `0.0.0.0` | 监听地址 |
| `PORT` | `19204` | 面板监听端口 |
| `KOMODO_UPSTREAM` | `http://127.0.0.1:9120` | Komodo Core 上游地址，仅 `http:`/`https:`，不得含账号密码 |
| `KOMODO_PRESERVE_HOST` | `true` | 转发浏览器原始 `Host` 头；`false` 时使用上游 host |
| `KOMODO_UPSTREAM_INSECURE_TLS` | `false` | 仅字面量 `true` 才跳过上游 TLS 校验（启动会告警） |
| `STATIC_DIR` | `<repo>/web/dist` | 静态文件目录，支持相对仓库根路径 |
| `ALLOWED_HOSTS` | 空 | 逗号分隔的 Host 白名单（DNS rebinding 防护），空表示不限制 |
| `REQUEST_TIMEOUT_MS` | `120000` | 普通 HTTP 请求超时；`0` 不限；流式 `/terminal/execute` 与 `/ws/*` 始终不限 |
| `DEFAULT_LOCALE` | `zh-CN` | 默认语言：`zh-CN` / `zh-TW` / `en` |
| `LOG_LEVEL` | `info` | `error` / `warn` / `info` / `debug` |

仅由 `docker-compose.yaml` / `docker-compose.build.yaml` 消费（面板进程本身不读取）：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PANEL_BIND_HOST` | `127.0.0.1` | 宿主机绑定地址；改为 `0.0.0.0` 才对外直连（建议仍由反向代理终止 TLS） |
| `PANEL_PORT` | `19204` | 宿主机发布端口；容器内始终是 `19204` |
| `PANEL_IMAGE` | `ghcr.io/azurekiln2333/azurekiln-komodo-panel:latest` | 拉取的发布镜像 |
| `PANEL_CONTAINER_NAME` | `komodo-panel` | 容器名 |
| `PANEL_RESTART` | `unless-stopped` | 重启策略 |
| `PANEL_BUILD_IMAGE` | `komodo-panel:local` | 仅 `docker-compose.build.yaml`：源码构建出的镜像标签 |

---

## 7. 错误语义 / Error semantics

- 上游返回的任何 HTTP 状态（`2xx`/`3xx`/`4xx`/`5xx`）原样透传，不改写响应体。
- 上游不可达 → `502` `{ "error": "Upstream Komodo Core unreachable", "code": "UPSTREAM_UNREACHABLE", "upstream": "..." }`。
- 上游超时 → `504` `{ "code": "UPSTREAM_TIMEOUT" }`。
- WebSocket 上游连接失败 → 原始 socket 返回 `HTTP/1.1 502 Bad Gateway`。
- 静态目录穿越 / 点文件 → `403`；非 `GET`/`HEAD` 的未知路径 → `405`；缺少 `web/dist/index.html` → `503`。
- 前端凭此区分 Core 自身的 `401`/`403` 与代理的 `502`/`504`，进入重试态而不是误退出登录。

---

## 8. 测试 / Tests

```bash
npm test                      # 服务端 + 前端
node --test test/server/*.test.mjs
node --test test/frontend/*.test.mjs
node scripts/smoke-test-19204.mjs
```

`scripts/smoke-test-19204.mjs` 在真实 `19204` 上起面板进程，对端到端链路做 9 项实测（健康检查、SPA 回退、
`/auth` 多 `Set-Cookie` 与 `302`、`/read` JSON、`/terminal/execute` 分块流式、`/ws/update` 与 `/ws/terminal` 双向帧）；
它要求 `web/dist/index.html` 已由 `npm run build` 产出，缺失即失败（`--allow-mock-dist` 才会退回临时桩，仅供早期开发）。

覆盖：
- `test/server/config.test.mjs` — 默认端口 `19204`、上游 URL 校验与凭据拒绝、布尔/超时/白名单解析
- `test/server/static.test.mjs` — 静态服务、`immutable` 缓存、SPA 回退、路径穿越 `403`、缺失 `dist` `503`
- `test/server/proxy.test.mjs` — 真实 mock HTTP + WebSocket 上游：`/read`、`/write`、`/execute`、`/user`、`/version`、
  `/listener`、`/docs`；`/auth` 多 `Set-Cookie` + `302 Location`；`/terminal/execute` 分块流式；
  `/ws/update` 与 `/ws/terminal?...` 握手与双向消息；上游关闭返回 `502`
