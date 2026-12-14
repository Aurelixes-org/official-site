# @aurelix/marketing

Aurelix 独立静态公开官网（目标域名：`https://aurelixes.com`），与 `portal.aurelixes.com` 解耦，零前端运行时依赖。

## 构建与预览

```sh
# 生产构建（可索引，默认 canonical 指向 https://aurelixes.com）
npm run build

# 预览环境构建（输出 noindex 与 Disallow: /，避免预览站被搜索引擎收录）
npm run build:preview

# 启动本地静态预览服务器（默认 http://127.0.0.1:4173/）
npm run preview

# 运行静态产物与路由测试
npm test
```

## 静态部署路由要求

构建产物位于 `dist/`，包含：

- `/` → `index.html`（中文首页）
- `/clients/` → `clients/index.html`（中文客户端与协议说明）
- `/billing/` → `billing/index.html`（中文计费说明）
- `/terms/` → `terms/index.html`（中文服务条款）
- `/privacy/` → `privacy/index.html`（中文隐私政策）
- `/en/` → `en/index.html`（English Home）
- `/en/clients/` → `en/clients/index.html`（English Supported Clients & Protocols）
- `/en/billing/` → `en/billing/index.html`（English Billing Rules）
- `/en/terms/` → `en/terms/index.html`（English Terms of Service）
- `/en/privacy/` → `en/privacy/index.html`（English Privacy Policy）
- `/robots.txt` → 纯文本爬虫规则与 Sitemap 地址
- `/sitemap.xml` → 有效 XML，仅包含公开可索引 URL
- `/404.html` → 404 错误页

静态托管层必须遵守以下行为：

1. 不存在的路径返回 HTTP `404`（可使用 `/404.html`），禁止将未知路径、`/robots.txt` 或 `/sitemap.xml` 回落到 `/index.html` 并返回 `200`。
2. `/clients`、`/billing`、`/terms`、`/privacy`、`/en`、`/en/clients`、`/en/billing`、`/en/terms`、`/en/privacy` 建议 `301` 重定向至带尾部斜杠的规范路径，与 canonical 和 `sitemap.xml` 保持一致。
3. Nginx 示例：`try_files $uri $uri/ =404;` 配合 `error_page 404 /404.html;`。
4. Cloudflare Pages 检测到根目录 `404.html` 后会自动启用静态 404 模式，不触发 SPA 回落。
5. 预览部署使用 `build:preview`（或 `MARKETING_INDEXABLE=false`），生产部署使用默认 `build`，不得将 `noindex` 带入生产产物。

## 通过 Git 集成部署到 Cloudflare Workers（Static Assets）

在 Cloudflare Dashboard 中选择 **Create application → From Git repository → Connect GitHub** 连接本仓库，静态输出目录已通过根目录的 `wrangler.jsonc`（`assets.directory: "./dist"`）声明，Cloudflare 构建配置保持默认即可：

- **Production branch**：`main`
- **Build command**：`npm run build`
- **Deploy command**：`npx wrangler deploy`
- **Root directory**：`/`
- **Preview 环境变量**：建议为 Preview 环境设置 `MARKETING_INDEXABLE=false`，构建时会自动输出 `noindex`、`Disallow: /` 以及 `_headers`（`X-Robots-Tag: noindex, nofollow`），防止预览域名被搜索引擎收录
- **自定义域名**：在项目 **Settings → Domains & Routes** 中绑定 `aurelixes.com`

### 说明

- `wrangler.jsonc` 已配置 `html_handling: "force-trailing-slash"` 与 `not_found_handling: "404-page"`，自动将无尾部斜杠路径规范重定向到带尾部斜杠路径，并在未知路径返回 HTTP `404` + `/404.html`。
- GitHub Actions（`.github/workflows/ci.yml`）会在 push 到 `main` 和 PR 时自动执行构建与路由测试校验，无需配置任何 Cloudflare Secrets。
