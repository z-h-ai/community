# ========================================
# Multi-stage build for Next.js standalone deployment (pnpm + turbo prune)
# ========================================

FROM node:22-slim AS base
WORKDIR /app

# 国内构建加速：pnpm/corepack 都走 npmmirror
ENV NPM_CONFIG_REGISTRY=https://registry.npmmirror.com
# puppeteer 是传递依赖，应用运行时不用内置浏览器（线上容器历来就没有），跳过下载
ENV PUPPETEER_SKIP_DOWNLOAD=true
# puppeteer 的 Chrome 二进制走 npmmirror CDN（Google 源境内拉不动）
ENV PUPPETEER_DOWNLOAD_BASE_URL=https://cdn.npmmirror.com/binaries/chrome-for-testing
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

# Enable pnpm via corepack
RUN corepack enable && corepack prepare pnpm@9.12.3 --activate

# ========================================
# Pruner stage (keep only web + deps)
# ========================================
FROM base AS pruner
WORKDIR /app

COPY . .
RUN pnpm dlx turbo@2.5.0 prune --scope=web --docker

# ========================================
# Builder stage
# ========================================
FROM base AS builder
WORKDIR /app

# 国内 apt 加速（必须在首个 apt-get 之前；slim 无 ca-certificates 只能 http）
RUN rm -f /etc/apt/sources.list.d/debian.sources && \
    printf 'deb http://mirrors.cloud.tencent.com/debian bookworm main\ndeb http://mirrors.cloud.tencent.com/debian-security bookworm-security main\n' > /etc/apt/sources.list

# Prisma generate needs OpenSSL and the schema file during install
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y openssl && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Copy pruned manifests and lockfile
COPY --from=pruner /app/out/json/ ./
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml

# Ensure Prisma config and schema exist before postinstall runs
COPY --from=pruner /app/out/full/apps/web/prisma.config.ts ./apps/web/prisma.config.ts
COPY --from=pruner /app/out/full/packages/lib-server/src/database/prisma ./packages/lib-server/src/database/prisma

# Install deps for the pruned workspace
RUN pnpm install --frozen-lockfile

# Copy pruned source
COPY --from=pruner /app/out/full/ ./

# sourcemap 打包脚本不在 workspace 包里，turbo prune 不会带上，单独拷进来（MON-03）
COPY --from=pruner /app/scripts/pack-sourcemaps.mjs ./scripts/pack-sourcemaps.mjs

# Build-time environment variables
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_BUCKET_NAME
ARG NEXT_PUBLIC_S3_ENDPOINT
# 可选的上传限制；未传入时使用 @community/config 内置的默认值
ARG NEXT_PUBLIC_MAX_FILE_SIZE
ARG NEXT_PUBLIC_UPLOAD_TIMEOUT_MS
# 微信登录总开关（WX-LAUNCH-01）：客户端在构建期内联，必须作为构建参数传入；
# 未传入即为关闭。服务端的紧急关闭用运行期变量 WECHAT_LOGIN_ENABLED，见
# packages/lib-server/src/auth/lib/wechat-login-flag.ts
ARG NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=
ARG BUILD_VERSION=development
ARG BUILD_TIME=unknown
ARG GIT_COMMIT=unknown
# 腾讯云 RUM（MON-01/02）：客户端 SDK 的应用 Key 与发布版本，构建期内联；
# NEXT_PUBLIC_RUM_ID 填的是 RUM 应用的 18 位字符串 Key（DescribeProjects 的 Key 字段），
# 不是数字项目 ID——填数字 ID 时 SDK 照常加载，但采集端对每条上报都回 403
# （collect/whitelist 返回 shutdown:true）。默认指向 community 生产应用
# （业务系统 rum-3zsdOxsKM3Z9E6 下的 community-web，数字 ID 160356 仅用于 OpenAPI）；
# 如需指向其他 RUM 应用，部署时传入同名 build-arg 覆盖
ARG NEXT_PUBLIC_RUM_ID=j43PWULao99Q063zRW
ARG NEXT_PUBLIC_BUILD_VERSION=${BUILD_VERSION}

ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_BUCKET_NAME=${NEXT_PUBLIC_BUCKET_NAME}
ENV NEXT_PUBLIC_S3_ENDPOINT=${NEXT_PUBLIC_S3_ENDPOINT}
ENV NEXT_PUBLIC_MAX_FILE_SIZE=${NEXT_PUBLIC_MAX_FILE_SIZE}
ENV NEXT_PUBLIC_UPLOAD_TIMEOUT_MS=${NEXT_PUBLIC_UPLOAD_TIMEOUT_MS}
ENV NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=${NEXT_PUBLIC_WECHAT_LOGIN_ENABLED}
ENV BUILD_VERSION=${BUILD_VERSION}
ENV BUILD_TIME=${BUILD_TIME}
ENV GIT_COMMIT=${GIT_COMMIT}
ENV NEXT_PUBLIC_RUM_ID=${NEXT_PUBLIC_RUM_ID}
ENV NEXT_PUBLIC_BUILD_VERSION=${BUILD_VERSION}

# Hard fail early if required public endpoints are missing
RUN : "${NEXT_PUBLIC_SITE_URL:?NEXT_PUBLIC_SITE_URL is required}" \
 && : "${NEXT_PUBLIC_BUCKET_NAME:?NEXT_PUBLIC_BUCKET_NAME is required}" \
 && : "${NEXT_PUBLIC_S3_ENDPOINT:?NEXT_PUBLIC_S3_ENDPOINT is required}"

# Build application
# BETTER_AUTH_SECRET is required by the auth library at import time but is only
# meaningful at runtime (session signing). Provide a dummy value so the build
# can proceed; the real secret is injected via environment variables at runtime.
RUN --mount=type=cache,target=/app/apps/web/.next/cache \
    NODE_OPTIONS="--max-old-space-size=8192" \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    BETTER_AUTH_SECRET="build-placeholder-secret-replaced-at-runtime" \
    pnpm run build

# MON-03：浏览器端 sourcemap 不进运行镜像的静态目录——.map 带 sourcesContent，
# 对外可下载就等于公开前端源码。打包成 /opt/community-sourcemaps.tgz
# （version + manifest + maps/），并产出一份删掉 .map 的 static 副本；runner 只拿
# 这两样。部署后 CI 从镜像里取出 tgz 上传腾讯云 RUM，用来还原错误堆栈。
RUN node scripts/pack-sourcemaps.mjs \
 && tar -czf /opt/community-sourcemaps.tgz -C /opt/community-sourcemaps . \
 && rm -rf /opt/community-sourcemaps

# ========================================
# Runner stage
# ========================================
FROM node:22-slim AS runner
WORKDIR /app

ARG BUILD_VERSION=development
ARG BUILD_TIME=unknown
ARG GIT_COMMIT=unknown
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_BUCKET_NAME
ARG NEXT_PUBLIC_S3_ENDPOINT
ARG NEXT_PUBLIC_MAX_FILE_SIZE
ARG NEXT_PUBLIC_UPLOAD_TIMEOUT_MS
ARG NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=

ENV NODE_ENV=production \
    PORT=8999 \
    HOSTNAME="0.0.0.0" \
    TZ=Asia/Shanghai \
    BUILD_VERSION=${BUILD_VERSION} \
    BUILD_TIME=${BUILD_TIME} \
    GIT_COMMIT=${GIT_COMMIT} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_BUCKET_NAME=${NEXT_PUBLIC_BUCKET_NAME} \
    NEXT_PUBLIC_S3_ENDPOINT=${NEXT_PUBLIC_S3_ENDPOINT} \
    NEXT_PUBLIC_MAX_FILE_SIZE=${NEXT_PUBLIC_MAX_FILE_SIZE} \
    NEXT_PUBLIC_UPLOAD_TIMEOUT_MS=${NEXT_PUBLIC_UPLOAD_TIMEOUT_MS} \
    NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=${NEXT_PUBLIC_WECHAT_LOGIN_ENABLED}

RUN rm -f /etc/apt/sources.list.d/debian.sources && \
    printf 'deb http://mirrors.cloud.tencent.com/debian bookworm main\ndeb http://mirrors.cloud.tencent.com/debian-security bookworm-security main\n' > /etc/apt/sources.list
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y openssl wget tzdata && \
    ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && \
    echo $TZ > /etc/timezone && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

RUN groupadd --system --gid 88 nodejs && \
    useradd --system --uid 88 --gid nodejs nextjs

# Copy necessary files from builder
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
# 静态目录用 builder 阶段去掉 .map 的副本；sourcemap 只以压缩包形式随镜像走（见 MON-03）
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static-nomaps ./apps/web/.next/static
COPY --from=builder /opt/community-sourcemaps.tgz /opt/community-sourcemaps.tgz
COPY --from=builder --chown=nextjs:nodejs /app/packages/lib-server/src/database/prisma ./packages/lib-server/src/database/prisma

USER nextjs

EXPOSE 8999

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD wget -q --spider "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1

CMD ["node", "apps/web/server.js"]
