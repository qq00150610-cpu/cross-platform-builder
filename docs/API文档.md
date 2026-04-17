# API 文档

本文档描述跨平台构建工具的 Web API 接口。

## 基础信息

- **Base URL**: `/api/v1`
- **认证方式**: Bearer Token (API Key)
- **请求格式**: JSON
- **响应格式**: JSON

## 认证

在请求头中添加 Authorization:

```
Authorization: Bearer <your-api-key>
```

## 构建相关接口

### 获取构建列表

```
GET /api/v1/builds
```

**查询参数**:

| 参数 | 类型 | 描述 |
|------|------|------|
| platform | string | 平台筛选 (android/ios/harmony/windows) |
| status | string | 状态筛选 (pending/running/success/failed) |
| days | int | 最近天数 (默认 30) |
| page | int | 页码 (默认 1) |
| limit | int | 每页数量 (默认 20) |

**响应示例**:

```json
{
  "builds": [
    {
      "id": "build-20240115-abc123",
      "platform": "android",
      "status": "success",
      "variant": "release",
      "output_format": "apk",
      "created_at": "2024-01-15T10:30:00Z",
      "completed_at": "2024-01-15T10:45:00Z",
      "duration": 900
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

### 创建构建任务

```
POST /api/v1/builds
```

**请求体**:

```json
{
  "platform": "android",
  "variant": "release",
  "output_format": "apk",
  "signing_config": "production"
}
```

**响应示例**:

```json
{
  "build_id": "build-20240115-abc123",
  "status": "pending",
  "message": "构建任务已创建"
}
```

### 获取构建状态

```
GET /api/v1/builds/{build_id}
```

**响应示例**:

```json
{
  "id": "build-20240115-abc123",
  "platform": "android",
  "status": "running",
  "progress": 50,
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:35:00Z"
}
```

### 获取构建日志

```
GET /api/v1/builds/{build_id}/logs
```

**响应示例**:

```
[10:30:00] 开始构建...
[10:30:05] 下载依赖...
[10:30:15] 编译源码...
[10:35:00] 构建成功
```

### 取消构建

```
POST /api/v1/builds/{build_id}/cancel
```

**响应示例**:

```json
{
  "success": true,
  "message": "构建已取消"
}
```

### 下载构建产物

```
GET /api/v1/builds/{build_id}/download
```

**响应**: 文件流

---

## iOS 构建接口 (GitHub Actions)

### 触发 GitHub Actions 构建

```
POST /api/v1/ios/trigger
```

**请求体**:

```json
{
  "repo": "owner/project-name",
  "branch": "main",
  "platform": "ios",
  "scheme": "YourApp",
  "configuration": "Release",
  "export_method": "app-store"
}
```

**响应示例**:

```json
{
  "run_id": 12345678,
  "status": "queued",
  "repo": "owner/project-name",
  "workflow": "iOS Build",
  "html_url": "https://github.com/owner/project-name/actions/runs/12345678"
}
```

### 查询构建状态

```
GET /api/v1/ios/status/{run_id}
```

**响应示例**:

```json
{
  "id": 12345678,
  "status": "in_progress",
  "conclusion": null,
  "name": "iOS Build",
  "head_branch": "main",
  "head_sha": "abc123...",
  "run_started_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:35:00Z",
  "html_url": "https://github.com/owner/project-name/actions/runs/12345678",
  "jobs": [
    {
      "id": 111,
      "name": "build",
      "status": "in_progress",
      "conclusion": null
    }
  ]
}
```

### 下载构建产物

```
GET /api/v1/ios/download/{run_id}
```

**响应**: 压缩的 IPA 文件

### 取消构建

```
POST /api/v1/ios/cancel/{run_id}
```

---

## 证书管理接口

### 获取证书列表

```
GET /api/v1/certificates
```

**响应示例**:

```json
{
  "certificates": [
    {
      "id": "cert-abc123",
      "name": "生产环境证书",
      "type": "android",
      "status": "valid",
      "expires_at": "2025-12-31T23:59:59Z",
      "created_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

### 上传证书

```
POST /api/v1/certificates/upload
```

**请求体** (multipart/form-data):

| 字段 | 类型 | 描述 |
|------|------|------|
| file | file | 证书文件 |
| name | string | 证书名称 |
| type | string | 证书类型 (android/ios/harmony) |
| password | string | 证书密码 |

**响应示例**:

```json
{
  "success": true,
  "certificate_id": "cert-abc123",
  "message": "证书上传成功"
}
```

### 删除证书

```
DELETE /api/v1/certificates/{certificate_id}
```

**响应示例**:

```json
{
  "success": true,
  "message": "证书已删除"
}
```

### 下载证书

```
GET /api/v1/certificates/{certificate_id}/download
```

**响应**: 文件流

---

## GitHub 集成接口

### 验证 GitHub 连接

```
POST /api/v1/github/validate
```

**请求体**:

```json
{
  "username": "your-username",
  "token": "ghp_xxxx..."
}
```

**响应示例**:

```json
{
  "valid": true,
  "username": "your-username",
  "name": "Your Name",
  "plan": "free"
}
```

### 获取仓库列表

```
GET /api/v1/github/repos
```

**响应示例**:

```json
{
  "repos": [
    {
      "name": "my-ios-app",
      "full_name": "your-username/my-ios-app",
      "private": true,
      "default_branch": "main"
    }
  ]
}
```

### 获取 Workflow 列表

```
GET /api/v1/github/workflows?repo=owner/repo
```

**响应示例**:

```json
{
  "workflows": [
    {
      "id": 12345,
      "name": "iOS Build",
      "path": ".github/workflows/ios-build.yml",
      "state": "active"
    }
  ]
}
```

---

## 设置接口

### 获取设置

```
GET /api/v1/settings
```

**响应示例**:

```json
{
  "github": {
    "username": "your-username",
    "configured": true
  },
  "server": {
    "host": "localhost",
    "port": 5000,
    "storage_path": "./storage"
  },
  "theme": "light"
}
```

### 更新设置

```
PUT /api/v1/settings
```

**请求体**:

```json
{
  "server": {
    "host": "0.0.0.0",
    "port": 8080
  },
  "theme": "dark"
}
```

### 保存 GitHub 设置

```
POST /api/v1/settings/github
```

**请求体**:

```json
{
  "username": "your-username",
  "token": "ghp_xxxx..."
}
```

---

## 错误响应

错误响应格式:

```json
{
  "error": "错误描述",
  "message": "详细错误信息",
  "code": "ERROR_CODE"
}
```

**常见错误码**:

| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| UNAUTHORIZED | 401 | 未授权 |
| FORBIDDEN | 403 | 权限不足 |
| NOT_FOUND | 404 | 资源不存在 |
| VALIDATION_ERROR | 400 | 参数验证失败 |
| BUILD_FAILED | 500 | 构建失败 |
| SERVER_ERROR | 500 | 服务器内部错误 |

---

## 速率限制

- 默认限制: 100 请求/分钟
- 构建相关: 20 请求/分钟
