# 证书模板说明

此目录存放各平台签名证书的模板和说明文件。

## 目录结构

```
keystore/
├── README.md              # 本文件
├── android/
│   └── keystore_template.properties  # Android 密钥库配置模板
├── harmony/
│   └── harmony_cert_template.json     # 鸿蒙证书配置模板
├── ios/
│   └── ios_cert_template.json         # iOS 证书配置模板
└── windows/
    └── windows_cert_template.json     # Windows 证书配置模板
```

## 各平台证书要求

### Android

**必需文件：**
- `.jks` 或 `.keystore` 格式的密钥库文件
- 密钥库密码
- 密钥别名 (Key Alias)
- 密钥密码

**配置示例 (keystore.properties)：**
```properties
storePassword=your-keystore-password
keyPassword=your-key-password
keyAlias=your-key-alias
storeFile=/path/to/your-keystore.jks
```

### 鸿蒙 HarmonyOS

**必需文件：**
- `.p12` 格式的密钥库文件
- `.p7b` 格式的 Profile 文件
- `.cer` 格式的证书文件
- 密钥库密码
- 密钥密码

**配置参数：**
- keyAlias: 密钥别名
- keystoreFile: 密钥库文件路径 (.p12)
- profileFile: Profile 文件路径 (.p7b)
- appCertFile: 应用证书文件路径 (.cer)

### iOS

**必需文件：**
- `.p12` 格式的签名证书（含私钥）
- `.mobileprovision` 格式的描述文件
- Apple Developer Team ID

**注意：** iOS 签名只能在 macOS 环境下进行。

### Windows

**必需文件：**
- `.pfx` 格式的代码签名证书
- 证书密码
- 可选：时间戳服务器 URL

**时间戳服务器推荐：**
- http://timestamp.digicert.com
- http://timestamp.sectigo.com
- http://timestamp.globalsign.com

## 安全建议

1. **密钥备份**：始终备份签名密钥并妥善保管
2. **密钥保密**：不要将密钥提交到代码仓库
3. **权限控制**：设置文件权限为 600（仅所有者可读写）
4. **密码管理**：使用密码管理器存储敏感信息
5. **环境变量**：生产环境使用环境变量存储密码

## 证书有效期

| 平台 | 推荐有效期 | 续期提醒 |
|------|----------|---------|
| Android | 25 年以上 | 提前 3 个月 |
| 鸿蒙 | 1 年 | 提前 1 个月 |
| iOS | 1 年 | 提前 1 个月 |
| Windows | 1-3 年 | 提前 1 个月 |

## 获取证书

### Android
- [Google Play Console](https://play.google.com/console)
- 或自签名（用于非 Google Play 分发）

### 鸿蒙
- [华为开发者联盟](https://developer.huawei.com/consumer/cn/)
- AppGallery Connect → 用户与访问 → 证书管理

### iOS
- [Apple Developer Program](https://developer.apple.com/programs/)
- Apple Developer 网站 → Certificates, Identifiers & Profiles

### Windows
- 第三方 CA（如 DigiCert, Sectigo）
- 或自签名（用于测试）
