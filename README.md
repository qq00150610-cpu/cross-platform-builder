# 跨平台构建签名工具

一个统一管理 Android、鸿蒙(HarmonyOS)、iOS、Windows 四大平台应用构建和签名的自动化工具。支持本地部署和服务器部署，提供 Web API 接口实现远程构建。

## 功能特性

- ✅ **多平台支持**：Android (APK/AAB)、鸿蒙 (HAP/APP)、iOS (IPA)、Windows (MSIX/MSI/EXE)
- ✅ **一键构建**：配置文件驱动，简单命令完成全流程构建
- ✅ **签名管理**：统一的证书管理和签名流程
- ✅ **服务器部署**：支持阿里云等服务器远程构建
- ✅ **Web API**：RESTful 接口，支持 CI/CD 集成
- ✅ **构建队列**：任务队列管理，支持并发构建
- ✅ **产物存储**：构建产物自动归档和下载

## 系统架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         客户端层                                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ Web UI   │  │ REST API │  │   CLI    │  │  CI/CD 集成     │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         服务层 (Flask/Gunicorn)                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │  构建调度器   │  │  任务队列    │  │   证书安全管理       │   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         构建环境层                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ Android  │  │  鸿蒙    │  │  iOS     │  │ Windows  │        │
│  │ SDK      │  │ DevEco   │  │ Xcode    │  │ MSIX SDK │        │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘        │
└─────────────────────────────────────────────────────────────────┘
```

## 环境要求

### 服务器环境

| 项目 | 要求 |
|------|------|
| 操作系统 | Ubuntu 20.04+ / CentOS 7+ / Debian 10+ |
| CPU | 4 核以上（推荐 8 核） |
| 内存 | 8GB 以上（推荐 16GB） |
| 磁盘 | 100GB 以上 SSD |
| 网络 | 公网带宽 5Mbps 以上 |

### 构建环境依赖

#### Android 构建环境

| 组件 | 版本要求 | 安装方式 |
|------|---------|---------|
| JDK | 17+ | apt / SDKMAN |
| Gradle | 8.0+ | apt / SDKMAN |
| Android SDK | 最新稳定版 | 官方安装脚本 |
| Build Tools | 34.0+ | Android SDK Manager |
| Platform Tools | 最新版 | Android SDK Manager |

#### 鸿蒙构建环境

| 组件 | 版本要求 | 安装方式 |
|------|---------|---------|
| Node.js | 18+ | apt / nvm |
| Hvigor | 3.0+ | npm |
| DevEco CLI | 最新版 | npm |
| Java JDK | 11+ | apt |

#### Windows 构建环境

| 组件 | 版本要求 | 安装方式 |
|------|---------|---------|
| Windows SDK | 10.0.19041+ | 官方下载 |
| .NET SDK | 6.0+ | 官方下载 |
| MSIX Packaging Tool | 最新版 | Microsoft Store |

#### iOS 构建环境（限制说明）

⚠️ **重要限制**：iOS 构建必须在 macOS 环境下进行，无法在 Linux/Windows 服务器上完成。

**解决方案：**
1. 使用 Mac 云服务（MacStadium、Mac-in-Cloud）
2. 使用 CI/CD 服务（GitHub Actions macOS runner、Bitrise）
3. 配置远程 macOS 机器作为构建节点

## 快速开始

### 本地部署

```bash
# 1. 克隆项目
git clone https://github.com/your-org/cross-platform-builder.git
cd cross-platform-builder

# 2. 安装依赖
pip install -r requirements.txt

# 3. 配置平台环境
# 参考 docs/使用指南.md 配置各平台构建环境

# 4. 启动服务
python scripts/build.py --serve

# 5. 访问 Web UI
# http://localhost:5000
```

### 服务器部署

```bash
# 1. 上传项目到服务器
scp -r ./cross-platform-builder user@your-server:/opt/

# 2. 运行服务器初始化脚本
chmod +x scripts/server_setup.sh
sudo ./scripts/server_setup.sh

# 3. 配置服务
cp config/server.yaml.example config/server.yaml
# 编辑 config/server.yaml 配置服务器参数

# 4. 启动服务
sudo systemctl start build-server
sudo systemctl enable build-server

# 5. 使用 Nginx 反向代理（可选）
sudo cp deploy/nginx.conf /etc/nginx/sites-available/build-server
sudo ln -s /etc/nginx/sites-available/build-server /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 项目结构

```
跨平台构建工具/
├── README.md                      # 项目说明
├── 构建打包签名方式汇总.md         # 平台构建方式汇总
├── requirements.txt               # Python 依赖
├── config/                        # 配置文件目录
│   ├── server.yaml                # 服务器配置
│   ├── android.json               # Android 构建配置
│   ├── harmony.json               # 鸿蒙构建配置
│   ├── ios.json                   # iOS 构建配置
│   └── windows.json               # Windows 构建配置
├── scripts/                       # 脚本目录
│   ├── build.py                   # 主构建脚本
│   ├── server_setup.sh            # 服务器初始化脚本
│   └── docker/                    # Docker 相关
│       ├── Dockerfile
│       └── docker-compose.yml
├── templates/                      # 模板目录
│   └── keystore/                  # 证书模板说明
├── docs/                          # 文档目录
│   └── 使用指南.md
└── storage/                       # 构建产物存储（运行时创建）
    ├── builds/
    ├── certificates/
    └── logs/
```

## API 使用说明

### 基础信息

- **Base URL**: `http://your-server:5000/api/v1`
- **认证方式**: API Key (`X-API-Key` 请求头)
- **数据格式**: JSON

### 认证

```bash
# 在请求头中添加 API Key
curl -H "X-API-Key: your-api-key" \
     -H "Content-Type: application/json" \
     https://your-server/api/v1/builds
```

### API 端点

#### 1. 创建构建任务

```http
POST /builds
```

**请求示例：**
```json
{
  "platform": "android",
  "project_path": "/projects/my-app",
  "variant": "release",
  "signing": {
    "config_name": "production",
    "keystore_password": "xxx",
    "key_password": "xxx"
  },
  "options": {
    "output_format": "apk",
    "minify_enabled": true
  },
  "webhook_url": "https://your-webhook.com/notify"
}
```

**响应示例：**
```json
{
  "id": "build-20240101-abc123",
  "status": "queued",
  "platform": "android",
  "created_at": "2024-01-01T10:00:00Z",
  "estimated_duration": 300
}
```

#### 2. 查询构建状态

```http
GET /builds/{build_id}
```

**响应示例：**
```json
{
  "id": "build-20240101-abc123",
  "status": "completed",
  "platform": "android",
  "progress": 100,
  "started_at": "2024-01-01T10:00:05Z",
  "completed_at": "2024-01-01T10:05:30Z",
  "output": {
    "path": "/storage/builds/build-20240101-abc123/output.apk",
    "size": 25600000
  }
}
```

#### 3. 下载构建产物

```http
GET /builds/{build_id}/download
```

#### 4. 获取构建日志

```http
GET /builds/{build_id}/logs
```

#### 5. 取消构建

```http
DELETE /builds/{build_id}
```

#### 6. 列出构建历史

```http
GET /builds?platform=android&status=completed&page=1&limit=20
```

#### 7. 获取服务器状态

```http
GET /server/status
```

**响应示例：**
```json
{
  "status": "healthy",
  "platforms": {
    "android": { "available": true, "version": "34.0.0" },
    "harmony": { "available": true, "version": "3.2.0" },
    "ios": { "available": false, "note": "Requires macOS" },
    "windows": { "available": true, "version": "10.0.19041" }
  },
  "queue": {
    "pending": 2,
    "running": 1,
    "completed_today": 15
  },
  "storage": {
    "used": 5368709120,
    "total": 107374182400
  }
}
```

#### 8. 验证签名证书

```http
POST /certificates/verify
```

**请求示例：**
```json
{
  "platform": "android",
  "cert_path": "/storage/certificates/keystore.jks",
  "cert_password": "xxx"
}
```

### Webhook 通知

构建完成后会向配置的 `webhook_url` 发送 POST 通知：

```json
{
  "event": "build.completed",
  "build_id": "build-20240101-abc123",
  "status": "completed",
  "platform": "android",
  "output_size": 25600000,
  "download_url": "https://your-server/api/v1/builds/build-20240101-abc123/download",
  "timestamp": "2024-01-01T10:05:30Z"
}
```

## 配置文件说明

### Android 配置 (config/android.json)

```json
{
  "platform": "android",
  "build_tools_version": "34.0.0",
  "sdk_platform": "android-34",
  "gradle_version": "8.2",
  "signing": {
    "default_config": "production",
    "configs": {
      "production": {
        "keystore_path": "/storage/certificates/prod.jks",
        "key_alias": "production-key",
        "v1_signing": true,
        "v2_signing": true,
        "v3_signing": false
      },
      "staging": {
        "keystore_path": "/storage/certificates/staging.jks",
        "key_alias": "staging-key",
        "v1_signing": true,
        "v2_signing": true
      }
    }
  },
  "output": {
    "directory": "build/outputs",
    "naming_pattern": "{app_name}_{variant}_{version}_{timestamp}"
  }
}
```

### 鸿蒙配置 (config/harmony.json)

```json
{
  "platform": "harmony",
  "hvigor_version": "3.2.0",
  "node_version": "18",
  "signing": {
    "default_config": "production",
    "configs": {
      "production": {
        "keystore_path": "/storage/certificates/prod.p12",
        "profile_path": "/storage/certificates/prod.p7b",
        "cert_path": "/storage/certificates/prod.cer",
        "key_alias": "prod-key"
      }
    }
  },
  "output": {
    "directory": "build/outputs",
    "format": "hap"
  }
}
```

## 命令行使用

### Python CLI

```bash
# Android 构建
python scripts/build.py android --project /path/to/project --variant release

# 鸿蒙构建
python scripts/build.py harmony --project /path/to/project --mode release

# Windows 构建
python scripts/build.py windows --project /path/to/project --format msix

# 查看构建状态
python scripts/build.py status --build-id build-xxx

# 下载构建产物
python scripts/build.py download --build-id build-xxx --output ./downloads
```

## Docker 部署

### 构建 Docker 镜像

```bash
cd scripts/docker
docker build -t cross-platform-builder:latest .
```

### 使用 Docker Compose 启动

```bash
# 编辑 docker-compose.yml 配置
vim docker-compose.yml

# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

### Docker Compose 配置示例

```yaml
version: '3.8'
services:
  builder:
    image: cross-platform-builder:latest
    container_name: build-server
    ports:
      - "5000:5000"
    volumes:
      - ./config:/app/config
      - ./storage:/app/storage
    environment:
      - FLASK_ENV=production
      - API_KEY=${API_KEY}
    restart: unless-stopped
```

## 安全说明

### 证书安全

1. **密钥存储**：所有签名密钥存储在 `/storage/certificates` 目录
2. **权限控制**：证书文件权限设置为 600（仅所有者可读写）
3. **加密存储**：生产环境建议使用加密文件系统或密钥管理服务
4. **备份策略**：定期备份证书，建议离线存储

### API 安全

1. **认证**：所有 API 请求需要提供有效的 API Key
2. **传输加密**：生产环境必须使用 HTTPS
3. **请求限制**：API 请求频率限制（默认 100次/分钟）
4. **审计日志**：记录所有 API 请求和构建操作

### CI/CD 集成

#### GitHub Actions 示例

```yaml
name: Build App
on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Trigger Build
        run: |
          curl -X POST https://build-server/api/v1/builds \
            -H "X-API-Key: ${{ secrets.BUILD_API_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{
              "platform": "android",
              "project_path": "/projects/my-app",
              "variant": "release"
            }'
```

## 故障排除

### 常见问题

| 问题 | 可能原因 | 解决方案 |
|------|---------|---------|
| Android 构建失败 | SDK 未安装 | 运行 `android_sdk_setup.sh` |
| 签名验证失败 | 密钥库密码错误 | 检查配置文件 |
| 服务启动失败 | 端口被占用 | 检查端口配置 |
| 构建产物无法下载 | 文件权限问题 | 检查 storage 目录权限 |

### 日志查看

```bash
# 服务日志
tail -f /var/log/build-server/app.log

# Nginx 日志
tail -f /var/log/nginx/build-server.log

# Docker 日志
docker logs -f build-server
```

## 许可证

MIT License

## 联系方式

- 项目主页：https://github.com/your-org/cross-platform-builder
- 问题反馈：https://github.com/your-org/cross-platform-builder/issues

---

## 新增功能

### 🌐 Web UI 界面

现代化的 Web 界面，支持：
- 深色/浅色主题切换
- 响应式布局设计
- 拖拽文件上传
- 实时构建进度
- 构建历史管理
- 证书安全管理

启动方式：
```bash
python scripts/build.py --server
```

### 🔄 GitHub Actions 集成

支持使用 GitHub Actions 进行 iOS 构建：
- 无需本地 macOS 环境
- 通过 Web UI 一键触发
- 实时查看构建状态
- 自动下载构建产物

详见：[GitHub Actions 配置指南](./docs/GitHub_Actions配置.md)
