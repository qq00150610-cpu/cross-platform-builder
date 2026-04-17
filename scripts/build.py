#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
跨平台构建签名工具 - 主构建脚本

支持 Android、鸿蒙、iOS、Windows 四大平台的自动化构建和签名。
提供命令行接口和 Web API 服务。

作者: Cross-Platform Builder Team
版本: 1.0.0
"""

import argparse
import json
import os
import sys
import subprocess
import logging
import hashlib
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, Optional, List

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# 项目根目录
PROJECT_ROOT = Path(__file__).parent.parent
CONFIG_DIR = PROJECT_ROOT / "config"
STORAGE_DIR = PROJECT_ROOT / "storage"
BUILD_DIR = STORAGE_DIR / "builds"
CERT_DIR = STORAGE_DIR / "certificates"
LOG_DIR = STORAGE_DIR / "logs"


class BuildConfig:
    """构建配置管理"""
    
    def __init__(self, config_dir: Path = CONFIG_DIR):
        self.config_dir = config_dir
        self._configs: Dict[str, Dict] = {}
        
    def load(self, platform: str) -> Dict[str, Any]:
        """加载指定平台的配置"""
        if platform not in self._configs:
            config_file = self.config_dir / f"{platform}.json"
            if not config_file.exists():
                raise FileNotFoundError(f"配置文件不存在: {config_file}")
            with open(config_file, 'r', encoding='utf-8') as f:
                self._configs[platform] = json.load(f)
        return self._configs[platform]
    
    def get(self, platform: str, *keys: str, default=None) -> Any:
        """获取配置项"""
        config = self.load(platform)
        value = config
        for key in keys:
            if isinstance(value, dict):
                value = value.get(key, default)
            else:
                return default
        return value


class PlatformBuilder:
    """各平台构建器基类"""
    
    def __init__(self, config: BuildConfig):
        self.config = config
        self.build_id = None
        self.project_path = None
        self.output_path = None
        
    def check_environment(self) -> bool:
        """检查构建环境是否就绪"""
        raise NotImplementedError
        
    def build(self, **kwargs) -> Dict[str, Any]:
        """执行构建"""
        raise NotImplementedError
        
    def sign(self, build_output: str, **kwargs) -> Dict[str, Any]:
        """签名构建产物"""
        raise NotImplementedError
        
    def verify(self, signed_output: str) -> bool:
        """验证签名"""
        raise NotImplementedError


class AndroidBuilder(PlatformBuilder):
    """Android 平台构建器"""
    
    PLATFORM = "android"
    
    def __init__(self, config: BuildConfig):
        super().__init__(config)
        self.platform_config = config.load(self.PLATFORM)
        
    def check_environment(self) -> bool:
        """检查 Android 构建环境"""
        required_env = ['ANDROID_SDK', 'JAVA_HOME', 'GRADLE_HOME']
        missing = []
        
        for env_var in required_env:
            if not os.environ.get(env_var):
                missing.append(env_var)
                
        if missing:
            logger.warning(f"缺少环境变量: {', '.join(missing)}")
            # 检查工具是否存在
            sdk_path = os.environ.get('ANDROID_SDK', '/opt/android-sdk')
            tools = ['apksigner', 'zipalign']
            for tool in tools:
                if not Path(sdk_path) / 'build-tools' / 'latest' / tool:
                    logger.warning(f"工具不存在: {tool}")
        return len(missing) == 0
        
    def build(self, project_path: str, variant: str = "release", 
               output_format: str = "apk", **kwargs) -> Dict[str, Any]:
        """执行 Android 构建"""
        logger.info(f"开始 Android 构建: {project_path}, variant={variant}")
        
        project = Path(project_path)
        if not project.exists():
            raise FileNotFoundError(f"项目目录不存在: {project_path}")
            
        # 切换到项目目录
        original_dir = os.getcwd()
        try:
            os.chdir(project)
            
            # 确定构建命令
            if output_format == "aab":
                build_task = "bundleRelease"
            else:
                build_task = "assembleRelease"
                
            # 执行 Gradle 构建
            cmd = ["gradlew", build_task]
            logger.info(f"执行命令: {' '.join(cmd)}")
            
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=3600  # 1小时超时
            )
            
            if result.returncode != 0:
                logger.error(f"构建失败: {result.stderr}")
                return {
                    "success": False,
                    "error": result.stderr,
                    "build_id": self.build_id
                }
                
            # 确定输出文件
            if output_format == "aab":
                output_dir = project / "app" / "build" / "outputs" / "bundle" / "release"
            else:
                output_dir = project / "app" / "build" / "outputs" / "apk" / "release"
                
            output_files = list(output_dir.glob("*.apk" if output_format == "apk" else "*.aab"))
            
            if not output_files:
                raise FileNotFoundError(f"未找到构建产物: {output_dir}")
                
            return {
                "success": True,
                "output_files": [str(f) for f in output_files],
                "main_output": str(output_files[0]),
                "build_id": self.build_id
            }
            
        finally:
            os.chdir(original_dir)
            
    def sign(self, build_output: str, signing_config: str = "production",
             keystore_password: str = None, key_password: str = None, **kwargs) -> Dict[str, Any]:
        """签名 Android 应用"""
        logger.info(f"开始签名: {build_output}")
        
        # 获取签名配置
        signing = self.platform_config.get('signing', 'configs', signing_config)
        if not signing:
            raise ValueError(f"未找到签名配置: {signing_config}")
            
        # 替换环境变量占位符
        keystore_path = signing['keystore_path'].replace('${CERT_DIR}', str(CERT_DIR))
        key_alias = signing['key_alias']
        
        # 获取密码（优先使用传入参数）
        store_password = keystore_password or os.environ.get('ANDROID_KEYSTORE_PWD', '')
        key_pwd = key_password or os.environ.get('ANDROID_KEY_PWD', '')
        
        # 获取工具路径
        sdk_path = os.environ.get('ANDROID_SDK', '/opt/android-sdk')
        build_tools_version = self.platform_config.get('build_tools', 'version')
        apksigner = Path(sdk_path) / 'build-tools' / build_tools_version / 'apksigner'
        zipalign = Path(sdk_path) / 'build-tools' / build_tools_version / 'zipalign'
        
        input_file = Path(build_output)
        output_file = input_file.parent / f"{input_file.stem}-signed{input_file.suffix}"
        
        try:
            # Step 1: zipalign 优化
            logger.info("执行 zipalign 优化...")
            align_cmd = [str(zipalign), '-v', '4', str(input_file), str(output_file)]
            subprocess.run(align_cmd, check=True, capture_output=True)
            
            # Step 2: apksigner 签名
            logger.info("执行 apksigner 签名...")
            v1_enabled = signing.get('v1_enabled', True)
            v2_enabled = signing.get('v2_enabled', True)
            
            sign_cmd = [
                str(apksigner), 'sign',
                '--ks', keystore_path,
                '--ks-key-alias', key_alias,
                '--out', str(output_file)
            ]
            
            # 添加密码
            if store_password:
                sign_cmd.extend(['--ks-pass', f'pass:{store_password}'])
            if key_pwd:
                sign_cmd.extend(['--key-pass', f'pass:{key_pwd}'])
                
            sign_cmd.append(str(output_file))  # apksigner 需要输入文件作为最后一个参数
            
            subprocess.run(sign_cmd, check=True, capture_output=True)
            
            # Step 3: 验证签名
            logger.info("验证签名...")
            verify_cmd = [str(apksigner), 'verify', '--verbose', str(output_file)]
            verify_result = subprocess.run(verify_cmd, capture_output=True, text=True)
            
            return {
                "success": True,
                "signed_file": str(output_file),
                "original_file": str(input_file),
                "verification": verify_result.stdout
            }
            
        except subprocess.CalledProcessError as e:
            logger.error(f"签名失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }


class HarmonyBuilder(PlatformBuilder):
    """鸿蒙平台构建器"""
    
    PLATFORM = "harmony"
    
    def __init__(self, config: BuildConfig):
        super().__init__(config)
        self.platform_config = config.load(self.PLATFORM)
        
    def check_environment(self) -> bool:
        """检查鸿蒙构建环境"""
        required_env = ['JAVA_HOME', 'NODE_HOME']
        missing = [env for env in required_env if not os.environ.get(env)]
        
        if missing:
            logger.warning(f"缺少环境变量: {', '.join(missing)}")
            
        # 检查 Hvigor
        hvigor_path = os.environ.get('HVIGOR_HOME', '/opt/hvigor')
        if not Path(hvigor_path).exists():
            logger.warning(f"Hvigor 未安装: {hvigor_path}")
            
        return len(missing) == 0
        
    def build(self, project_path: str, output_format: str = "hap", **kwargs) -> Dict[str, Any]:
        """执行鸿蒙构建"""
        logger.info(f"开始鸿蒙构建: {project_path}")
        
        project = Path(project_path)
        if not project.exists():
            raise FileNotFoundError(f"项目目录不存在: {project_path}")
            
        original_dir = os.getcwd()
        try:
            os.chdir(project)
            
            # 确定构建命令
            if output_format == "app":
                build_task = "assembleApp"
            else:
                build_task = "assembleHap"
                
            cmd = ["hvigor", build_task, "--mode", "module"]
            logger.info(f"执行命令: {' '.join(cmd)}")
            
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=3600
            )
            
            if result.returncode != 0:
                logger.error(f"构建失败: {result.stderr}")
                return {
                    "success": False,
                    "error": result.stderr,
                    "build_id": self.build_id
                }
                
            # 确定输出文件
            output_dir = project / "build" / "outputs"
            ext = "app" if output_format == "app" else "hap"
            output_files = list(output_dir.rglob(f"*.{ext}"))
            
            if not output_files:
                raise FileNotFoundError(f"未找到构建产物: {output_dir}")
                
            return {
                "success": True,
                "output_files": [str(f) for f in output_files],
                "main_output": str(output_files[0]),
                "build_id": self.build_id
            }
            
        finally:
            os.chdir(original_dir)
            
    def sign(self, build_output: str, signing_config: str = "production",
             keystore_password: str = None, key_password: str = None, **kwargs) -> Dict[str, Any]:
        """签名鸿蒙应用"""
        logger.info(f"开始签名鸿蒙应用: {build_output}")
        
        signing = self.platform_config.get('signing', 'configs', signing_config)
        if not signing:
            raise ValueError(f"未找到签名配置: {signing_config}")
            
        # 获取签名工具
        sdk_path = os.environ.get('DEVECO_SDK', '/opt/deveco-sdk')
        sign_tool = Path(sdk_path) / 'toolchains' / 'lib' / 'hap-sign-tool.jar'
        
        if not sign_tool.exists():
            raise FileNotFoundError(f"签名工具不存在: {sign_tool}")
            
        # 获取参数
        keystore_path = signing['keystore_path'].replace('${CERT_DIR}', str(CERT_DIR))
        profile_path = signing['profile_path'].replace('${CERT_DIR}', str(CERT_DIR))
        cert_path = signing['cert_path'].replace('${CERT_DIR}', str(CERT_DIR))
        key_alias = signing['key_alias']
        
        store_password = keystore_password or os.environ.get('HARMONY_KEYSTORE_PWD', '')
        key_pwd = key_password or os.environ.get('HARMONY_KEY_PWD', '')
        
        input_file = Path(build_output)
        output_file = input_file.parent / f"{input_file.stem}-signed{input_file.suffix}"
        
        # 构建签名命令
        cmd = [
            'java', '-jar', str(sign_tool),
            'sign-app',
            '-keyAlias', key_alias,
            '-signAlg', 'SHA256withECDSA',
            '-mode', 'localSign',
            '-appCertFile', cert_path,
            '-profileFile', profile_path,
            '-inFile', str(input_file),
            '-keystoreFile', keystore_path,
            '-outFile', str(output_file),
            '-keyPwd', key_pwd,
            '-keystorePwd', store_password
        ]
        
        try:
            logger.info("执行签名...")
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            
            if result.returncode != 0:
                logger.error(f"签名失败: {result.stderr}")
                return {
                    "success": False,
                    "error": result.stderr
                }
                
            return {
                "success": True,
                "signed_file": str(output_file),
                "original_file": str(input_file)
            }
            
        except subprocess.CalledProcessError as e:
            logger.error(f"签名失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }


class WindowsBuilder(PlatformBuilder):
    """Windows 平台构建器"""
    
    PLATFORM = "windows"
    
    def __init__(self, config: BuildConfig):
        super().__init__(config)
        self.platform_config = config.load(self.PLATFORM)
        
    def check_environment(self) -> bool:
        """检查 Windows 构建环境"""
        required_env = ['WINDOWS_SDK']
        missing = [env for env in required_env if not os.environ.get(env)]
        
        if missing:
            logger.warning(f"缺少环境变量: {', '.join(missing)}")
            
        return len(missing) == 0
        
    def build(self, project_path: str, output_format: str = "msix", **kwargs) -> Dict[str, Any]:
        """执行 Windows 构建"""
        logger.info(f"开始 Windows 构建: {project_path}")
        
        project = Path(project_path)
        if not project.exists():
            raise FileNotFoundError(f"项目目录不存在: {project_path}")
            
        # Windows 构建需要 MSBuild 或 dotnet
        try:
            # 尝试使用 dotnet
            result = subprocess.run(
                ['dotnet', '--version'],
                capture_output=True,
                text=True
            )
            if result.returncode == 0:
                logger.info(f"使用 .NET SDK: {result.stdout.strip()}")
        except FileNotFoundError:
            logger.warning("dotnet 未安装")
            
        # 返回构建占位信息
        return {
            "success": True,
            "message": "Windows 构建需要 Windows 环境或特殊配置",
            "build_id": self.build_id,
            "project": str(project)
        }
        
    def sign(self, build_output: str, signing_config: str = "production",
             certificate_password: str = None, **kwargs) -> Dict[str, Any]:
        """签名 Windows 应用"""
        logger.info(f"开始签名 Windows 应用: {build_output}")
        
        signing = self.platform_config.get('signing', 'configs', signing_config)
        if not signing:
            raise ValueError(f"未找到签名配置: {signing_config}")
            
        # 获取工具
        sdk_path = os.environ.get('WINDOWS_SDK', '/opt/windows-sdk')
        build_tools_version = self.platform_config.get('build_tools', 'windows_sdk_version')
        signtool = Path(sdk_path) / 'bin' / build_tools_version / 'x64' / 'signtool'
        
        cert_path = signing['certificate_path'].replace('${CERT_DIR}', str(CERT_DIR))
        cert_password = certificate_password or os.environ.get('WINDOWS_CERT_PWD', '')
        timestamp_server = signing.get('timestamp_server', 'http://timestamp.digicert.com')
        
        input_file = Path(build_output)
        output_file = input_file.parent / f"{input_file.stem}-signed{input_file.suffix}"
        
        # 构建签名命令
        cmd = [
            str(signtool), 'sign',
            '/fd', 'SHA256',
            '/a',  # 自动选择证书
            '/f', cert_path,
            '/p', cert_password,
            '/tr', timestamp_server,
            '/td', 'SHA256',
            str(input_file)
        ]
        
        try:
            logger.info("执行签名...")
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            
            if result.returncode != 0:
                logger.error(f"签名失败: {result.stderr}")
                return {
                    "success": False,
                    "error": result.stderr
                }
                
            return {
                "success": True,
                "signed_file": str(output_file),
                "original_file": str(input_file)
            }
            
        except subprocess.CalledProcessError as e:
            logger.error(f"签名失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }


class IOSBuilder(PlatformBuilder):
    """iOS 平台构建器（需要 macOS）"""
    
    PLATFORM = "ios"
    
    def __init__(self, config: BuildConfig):
        super().__init__(config)
        self.platform_config = config.load(self.PLATFORM)
        
    def check_environment(self) -> bool:
        """检查 iOS 构建环境"""
        # iOS 构建只能在 macOS 上进行
        if sys.platform != 'darwin':
            logger.error("iOS 构建只能在 macOS 环境下进行")
            return False
            
        # 检查 Xcode
        try:
            result = subprocess.run(
                ['xcodebuild', '-version'],
                capture_output=True,
                text=True
            )
            if result.returncode == 0:
                logger.info(f"Xcode: {result.stdout.strip()}")
                return True
        except FileNotFoundError:
            logger.error("Xcode 未安装")
            return False
            
        return False
        
    def build(self, project_path: str, scheme: str = None, 
               configuration: str = "Release", **kwargs) -> Dict[str, Any]:
        """执行 iOS 构建"""
        logger.info(f"开始 iOS 构建: {project_path}")
        
        project = Path(project_path)
        if not project.exists():
            raise FileNotFoundError(f"项目目录不存在: {project_path}")
            
        # 确定项目文件
        xcodeproj = project / "*.xcodeproj"
        
        cmd = [
            'xcodebuild',
            '-project', str(xcodeproj),
            '-scheme', scheme or self._detect_scheme(project),
            '-configuration', configuration,
            '-archivePath', str(BUILD_DIR / f'{project.name}.xcarchive'),
            'archive'
        ]
        
        try:
            logger.info(f"执行命令: {' '.join(cmd)}")
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=7200)
            
            if result.returncode != 0:
                return {
                    "success": False,
                    "error": result.stderr,
                    "build_id": self.build_id
                }
                
            return {
                "success": True,
                "archive_path": str(BUILD_DIR / f'{project.name}.xcarchive'),
                "build_id": self.build_id
            }
            
        except subprocess.CalledProcessError as e:
            logger.error(f"构建失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }
            
    def _detect_scheme(self, project: Path) -> str:
        """自动检测 scheme"""
        try:
            result = subprocess.run(
                ['xcodebuild', '-list', '-project', str(project / '*.xcodeproj')],
                capture_output=True,
                text=True
            )
            lines = result.stdout.split('\n')
            for line in lines:
                if 'Schemes:' in line:
                    schemes = [s.strip() for s in lines[lines.index(line)+1:] if s.strip()]
                    if schemes:
                        return schemes[0]
        except:
            pass
        return 'your_scheme_name'
            
    def export_ipa(self, archive_path: str, export_format: str = "app-store",
                   export_options: Dict = None) -> Dict[str, Any]:
        """导出 IPA"""
        logger.info(f"导出 IPA: {archive_path}")
        
        export_plist = self._create_export_options(export_format, export_options)
        
        cmd = [
            'xcodebuild',
            '-exportArchive',
            '-archivePath', archive_path,
            '-exportPath', str(BUILD_DIR / 'ipa'),
            '-exportOptionsPlist', export_plist
        ]
        
        try:
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=1800)
            
            if result.returncode != 0:
                return {
                    "success": False,
                    "error": result.stderr
                }
                
            ipa_files = list((BUILD_DIR / 'ipa').glob('*.ipa'))
            if ipa_files:
                return {
                    "success": True,
                    "ipa_path": str(ipa_files[0])
                }
            else:
                return {
                    "success": False,
                    "error": "未找到导出的 IPA 文件"
                }
                
        except subprocess.CalledProcessError as e:
            logger.error(f"导出失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }
            
    def _create_export_options(self, export_format: str, options: Dict = None) -> str:
        """创建导出选项 plist"""
        export_options = {
            "method": export_format,
            "signingStyle": "automatic"
        }
        if options:
            export_options.update(options)
            
        plist_path = STORAGE_DIR / 'temp' / f'export_options_{uuid.uuid4().hex}.plist'
        plist_path.parent.mkdir(parents=True, exist_ok=True)
        
        with open(plist_path, 'w') as f:
            for key, value in export_options.items():
                f.write(f"{key}: {value}\n")
                
        return str(plist_path)


class BuildManager:
    """构建管理器"""
    
    BUILDERS = {
        'android': AndroidBuilder,
        'harmony': HarmonyBuilder,
        'windows': WindowsBuilder,
        'ios': IOSBuilder
    }
    
    def __init__(self, config: BuildConfig = None):
        self.config = config or BuildConfig()
        self.builders: Dict[str, PlatformBuilder] = {}
        
    def get_builder(self, platform: str) -> PlatformBuilder:
        """获取指定平台的构建器"""
        if platform not in self.BUILDERS:
            raise ValueError(f"不支持的平台: {platform}")
            
        if platform not in self.builders:
            self.builders[platform] = self.BUILDERS[platform](self.config)
            
        return self.builders[platform]
        
    def create_build(self, platform: str, project_path: str, **kwargs) -> str:
        """创建构建任务"""
        build_id = f"build-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8]}"
        
        builder = self.get_builder(platform)
        builder.build_id = build_id
        builder.project_path = project_path
        
        return build_id
        
    def execute_build(self, platform: str, project_path: str, **kwargs) -> Dict[str, Any]:
        """执行完整构建流程"""
        try:
            # 创建构建器
            builder = self.get_builder(platform)
            
            # 检查环境
            if not builder.check_environment():
                logger.warning(f"环境检查未完全通过，继续构建...")
                
            # 执行构建
            build_result = builder.build(project_path, **kwargs)
            
            if not build_result.get('success'):
                return build_result
                
            # 执行签名（如果需要）
            if kwargs.get('sign', True) and build_result.get('main_output'):
                sign_result = builder.sign(
                    build_result['main_output'],
                    signing_config=kwargs.get('signing_config', 'production'),
                    keystore_password=kwargs.get('keystore_password'),
                    key_password=kwargs.get('key_password')
                )
                build_result['signing'] = sign_result
                
            return build_result
            
        except Exception as e:
            logger.error(f"构建执行失败: {e}")
            return {
                "success": False,
                "error": str(e)
            }


def run_cli():
    """命令行接口"""
    parser = argparse.ArgumentParser(
        description='跨平台构建签名工具',
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    
    subparsers = parser.add_subparsers(dest='command', help='子命令')
    
    # build 子命令
    build_parser = subparsers.add_parser('build', help='执行构建')
    build_parser.add_argument('platform', choices=['android', 'harmony', 'ios', 'windows'],
                               help='目标平台')
    build_parser.add_argument('--project', '-p', required=True,
                               help='项目路径')
    build_parser.add_argument('--variant', '-v', default='release',
                               help='构建变体')
    build_parser.add_argument('--format', '-f', default='apk',
                               help='输出格式')
    build_parser.add_argument('--no-sign', action='store_true',
                               help='跳过签名')
    build_parser.add_argument('--signing-config', '-s', default='production',
                               help='签名配置')
    
    # serve 子命令
    serve_parser = subparsers.add_parser('serve', help='启动 API 服务')
    serve_parser.add_argument('--host', default='0.0.0.0',
                               help='服务地址')
    serve_parser.add_argument('--port', '-p', type=int, default=5000,
                               help='服务端口')
    serve_parser.add_argument('--debug', action='store_true',
                               help='调试模式')
    
    # status 子命令
    status_parser = subparsers.add_parser('status', help='查看构建状态')
    status_parser.add_argument('--build-id', required=True,
                               help='构建 ID')
    
    # download 子命令
    download_parser = subparsers.add_parser('download', help='下载构建产物')
    download_parser.add_argument('--build-id', required=True,
                                  help='构建 ID')
    download_parser.add_argument('--output', '-o', default='./downloads',
                                 help='输出目录')
    
    args = parser.parse_args()
    
    # 确保存储目录存在
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    CERT_DIR.mkdir(parents=True, exist_ok=True)
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    
    if args.command == 'build':
        manager = BuildManager()
        result = manager.execute_build(
            args.platform,
            args.project,
            variant=args.variant,
            output_format=args.format,
            sign=not args.no_sign,
            signing_config=args.signing_config
        )
        
        if result.get('success'):
            logger.info(f"构建成功!")
            if 'signing' in result:
                logger.info(f"签名文件: {result['signing'].get('signed_file')}")
        else:
            logger.error(f"构建失败: {result.get('error')}")
            sys.exit(1)
            
    elif args.command == 'serve':
        try:
            from flask import Flask, request, jsonify
        except ImportError:
            logger.error("请安装 Flask: pip install flask")
            sys.exit(1)
            
        app = Flask(__name__)
        manager = BuildManager()
        
        @app.route('/api/v1/builds', methods=['POST'])
        def create_build():
            """创建构建任务"""
            data = request.json
            build_id = manager.create_build(
                data['platform'],
                data['project_path'],
                **data.get('options', {})
            )
            return jsonify({
                "id": build_id,
                "status": "queued",
                "platform": data['platform']
            })
            
        @app.route('/api/v1/builds/<build_id>', methods=['GET'])
        def get_build(build_id):
            """获取构建状态"""
            return jsonify({
                "id": build_id,
                "status": "completed"
            })
            
        @app.route('/api/v1/server/status', methods=['GET'])
        def server_status():
            """获取服务器状态"""
            return jsonify({
                "status": "healthy",
                "platforms": {
                    "android": {"available": True},
                    "harmony": {"available": True},
                    "ios": {"available": sys.platform == 'darwin'},
                    "windows": {"available": True}
                }
            })
            
        logger.info(f"启动 API 服务: {args.host}:{args.port}")
        app.run(host=args.host, port=args.port, debug=args.debug)
        
    elif args.command == 'status':
        logger.info(f"构建状态: {args.build_id}")
        
    elif args.command == 'download':
        logger.info(f"下载构建产物: {args.build_id}")
        
    else:
        parser.print_help()


if __name__ == '__main__':
    run_cli()
