# GitHub Actions 配置指南

本文档详细介绍如何使用 GitHub Actions 进行 iOS 应用构建。

---

## 目录

1. [快速开始](#快速开始)
2. [创建 GitHub Personal Access Token](#创建-github-personal-access-token)
3. [配置仓库 Secrets](#配置仓库-secrets)
4. [使用 Workflow 模板](#使用-workflow-模板)
5. [触发构建](#触发构建)
6. [下载构建产物](#下载构建产物)
7. [常见问题](#常见问题)

---

## 快速开始

### 前提条件

1. 一个 GitHub 账号
2. iOS 项目代码（已推送到 GitHub）
3. Apple 开发者账号和签名证书

### 步骤概览

```
1. 创建 GitHub Token
       ↓
2. 配置仓库 Secrets
       ↓
3. 添加 Workflow 文件
       ↓
4. 触发构建
```

---

## 创建 GitHub Personal Access Token

### 为什么需要 Token？

GitHub Personal Access Token (PAT) 用于：
- 通过 API 访问你的 GitHub 仓库
- 触发 GitHub Actions workflows
- 管理构建产物

### 创建步骤

#### 步骤 1: 访问 GitHub 设置

1. 登录 GitHub 账号
2. 点击右上角头像 → **Settings**

![GitHub Settings](https://docs.github.com/assets/images/help/settings/user-settings-ui.png)

#### 步骤 2: 进入 Developer settings

在左侧菜单底部，点击 **Developer settings**

![Developer settings](https://docs.github.com/assets/images/help/settings/developer_settings.png)

#### 步骤 3: 生成新 Token

1. 选择 **Personal access tokens** → **Tokens (classic)**
2. 点击 **Generate new token**
3. 设置 Token 名称（如 `ios-build-token`）
4. 设置过期时间（建议 30-90 天）

#### 步骤 4: 勾选权限

必须勾选以下权限：

| 权限范围 | 权限名称 | 说明 |
|---------|---------|------|
| `repo` | Full control of private repositories | 完全控制私有仓库 |
| `workflow` | Manage GitHub Actions workflows | 管理 workflows |

**注意**：
- 如果你的仓库是公开的，`public_repo` 权限即可
- 如果需要访问私有仓库，必须选择 `repo` → **Full control of private repositories**

![Token 权限](https://docs.github.com/assets/images/help/settings/token_scopes.png)

#### 步骤 5: 生成并保存 Token

1. 点击 **Generate token**
2. **立即复制 Token 并保存**！

⚠️ **重要提示**：
- 关闭页面后将无法再次查看完整 Token
- 不要将 Token 提交到代码仓库
- 建议在服务器上使用环境变量存储

---

## 配置仓库 Secrets

Secrets 是加密的环境变量，用于在 GitHub Actions 中存储敏感信息。

### 必需的 Secrets

| Secret 名称 | 描述 | 如何获取 |
|-------------|------|---------|
| `IOS_CERTIFICATE` | 签名证书 (.p12) Base64 编码 | 见下方说明 |
| `IOS_CERTIFICATE_PASSWORD` | 证书密码 | 设置证书时设定 |
| `IOS_PROVISIONING_PROFILE` | Provisioning Profile Base64 编码 | 见下方说明 |
| `PROVISIONING_PROFILE_NAME` | Profile 文件名（不带扩展名） | Xcode 中查看 |

### 添加 Secrets 步骤

#### 1. 准备证书文件

**导出 .p12 证书**

1. 打开 macOS 上的 **钥匙串访问**
2. 找到你的 iOS 证书（Apple Distribution 或 iPhone Developer）
3. 右键 → **导出**
4. 选择格式 **Personal Information Exchange (.p12)**
5. 设置导出密码（这个密码就是 `IOS_CERTIFICATE_PASSWORD`）
6. 保存文件

**导出 Provisioning Profile**

1. 登录 [Apple Developer Console](https://developer.apple.com)
2. 进入 **Certificates, Identifiers & Profiles**
3. 下载对应的 Provisioning Profile 文件（.mobileprovision）

#### 2. Base64 编码

在 macOS/Linux 终端执行：

```bash
# 编码证书
base64 -i certificate.p12 -o certificate_base64.txt

# 编码 Profile
base64 -i "YourApp.mobileprovision" -o profile_base64.txt
```

或者一行命令：

```bash
# 证书
base64 -i certificate.p12 | tr -d '\n'

# Profile
base64 -i "YourApp.mobileprovision" | tr -d '\n'
```

#### 3. 添加到仓库

1. 进入 GitHub 仓库
2. 点击 **Settings** → **Secrets and variables** → **Actions**
3. 点击 **New repository secret**
4. 添加以下 Secrets：

| Name | Secret |
|------|--------|
| `IOS_CERTIFICATE` | 证书的 Base64 编码字符串 |
| `IOS_CERTIFICATE_PASSWORD` | 导出证书时设置的密码 |
| `IOS_PROVISIONING_PROFILE` | Profile 的 Base64 编码字符串 |
| `PROVISIONING_PROFILE_NAME` | Profile 文件名（不含扩展名） |

![添加 Secret](https://docs.github.com/assets/images/help/actions/secrets.png)

---

## 使用 Workflow 模板

### 方式一：复制 workflow 文件

1. 复制 `workflows/ios-build.yml` 文件
2. 粘贴到你的 iOS 项目中：`your-ios-app/.github/workflows/ios-build.yml`

### 方式二：创建 workflow

在 GitHub 仓库中：

1. 点击 **Actions** 标签
2. 点击 **New workflow**
3. 选择 **Set up a workflow yourself**
4. 粘贴 workflow 内容
5. 点击 **Start commit**

### 配置说明

编辑 workflow 文件，调整以下参数：

```yaml
inputs:
  scheme:
    description: 'Xcode Scheme 名称'
    required: true
    default: 'YourApp'  # 改为你的项目 Scheme
```

---

## 触发构建

### 方式一：网页触发

1. 进入 GitHub 仓库
2. 点击 **Actions** 标签
3. 选择 **iOS Build** workflow
4. 点击 **Run workflow**
5. 填写参数：
   - **Scheme**: 你的 Xcode scheme 名称
   - **Configuration**: Release 或 Debug
   - **Export Method**: app-store / ad-hoc / enterprise / development
6. 点击 **Run workflow**

![触发构建](https://docs.github.com/assets/images/help/actions/actions_workflow.png)

### 方式二：API 触发

使用跨平台构建工具 Web UI 或 API：

```bash
curl -X POST http://localhost:5000/api/v1/ios/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "repo": "your-username/your-ios-app",
    "branch": "main",
    "scheme": "YourApp",
    "configuration": "Release",
    "export_method": "app-store"
  }'
```

### 方式三：自动触发

编辑 workflow 文件启用自动触发：

```yaml
on:
  push:
    branches:
      - main
      - develop
    paths:
      - '**.swift'
      - '**.xcodeproj/**'
```

---

## 下载构建产物

### 方式一：网页下载

1. 进入 GitHub 仓库 → **Actions**
2. 选择构建任务
3. 点击构建任务名称
4. 在 **Artifacts** 部分下载 IPA

### 方式二：API 下载

```bash
# 获取构建产物下载链接
curl http://localhost:5000/api/v1/ios/download/{run_id}

# 直接下载
curl -O http://localhost:5000/api/v1/ios/download/{run_id}
```

### 方式三：使用 CLI

```bash
python scripts/github_actions.py download \
  --token YOUR_TOKEN \
  --repo owner/repo \
  --run-id 12345678
```

---

## 常见问题

### Q: 构建失败 "No certificates found"

**原因**：证书未正确配置或已过期

**解决**：
1. 检查钥匙串中的证书是否有效
2. 确保证书包含正确的签名能力
3. 验证 Provisioning Profile 与证书匹配

### Q: 构建失败 "Profile not found"

**原因**：`PROVISIONING_PROFILE_NAME` 与实际文件名不匹配

**解决**：
1. 检查 Profile 文件的实际名称
2. 确保 Secrets 中的名称完全一致（区分大小写）
3. Profile 名称不应包含 `.mobileprovision` 扩展名

### Q: 构建超时

**原因**：免费版 GitHub Actions macOS runner 有时间限制

**解决**：
1. 优化构建过程
2. 启用缓存（workflow 中已配置）
3. 考虑使用付费版获得更多时长

### Q: 权限不足

**原因**：Token 权限配置不正确

**解决**：
1. 确认 Token 具有 `repo` 和 `workflow` 权限
2. 如果是组织仓库，可能需要额外授权

### Q: 如何更新证书？

1. 在 Apple Developer 更新证书
2. 重新导出 .p12 和 Profile
3. 更新仓库 Secrets
4. 重新触发构建

### Q: 可以使用自动签名吗？

可以，但需要额外配置。修改 workflow：

```yaml
- name: Build
  run: |
    xcodebuild \
      -project *.xcodeproj \
      -scheme "$SCHEME" \
      -configuration "$CONFIG" \
      CODE_SIGN_IDENTITY="Apple Development" \
      CODE_SIGNING_REQUIRED=YES \
      CODE_SIGNING_ALLOWED=YES \
      PROVISIONING_PROFILE_SPECIFIER="$PROVISIONING_PROFILE_NAME"
```

---

## GitHub Actions 用量限制

### 免费版

| 资源 | 限制 |
|------|------|
| macOS 分钟数/月 | 0 分钟（需要付费） |
| 总构建分钟数 | 2000 分钟（Linux/Windows） |
| 并发任务数 | 1 |
| Artifact 存储 | 500 MB |
| Artifact 保存时间 | 90 天 |

### 付费版 (Pro/Team/Enterprise)

| 资源 | Pro | Team | Enterprise |
|------|-----|------|------------|
| macOS 分钟数/月 | 250 分钟 | 250 分钟 | 3000 分钟 |
| 总构建分钟数 | 3000 分钟 | 3000 分钟 | 50000 分钟 |
| 并发任务数 | 5 | 5 | 10 |
| Artifact 存储 | 10 GB | 10 GB | 100 GB |

### 节省分钟数技巧

1. **启用构建缓存**
   ```yaml
   - uses: actions/cache@v3
     with:
       path: |
         ~/Library/Developer/Xcode/DerivedData
         ~/Library/Caches/CocoaPods
   ```

2. **增量构建**
   - 只在代码变更时触发构建
   - 避免全量 clean build

3. **优化依赖安装**
   ```yaml
   - name: Cache CocoaPods
     uses: actions/cache@v3
     with:
       path: Pods
       key: ${{ runner.os }}-pods-${{ hashFiles('**/Podfile.lock') }}
   ```

---

## 获取帮助

- [GitHub Actions 文档](https://docs.github.com/actions)
- [Apple Developer 文档](https://developer.apple.com/documentation)
- [Xcode 命令行工具](https://developer.apple.com/documentation/xcode)
