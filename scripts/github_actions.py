#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GitHub Actions 集成模块

提供与 GitHub Actions 的集成功能：
- 触发 workflow
- 查询构建状态
- 下载构建产物
- 管理 workflow runs
"""

import os
import json
import base64
import requests
from datetime import datetime
from typing import Dict, Any, Optional, List
from pathlib import Path

# GitHub API 配置
GITHUB_API_BASE = "https://api.github.com"
DEFAULT_HEADERS = {
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
}


class GitHubActionsClient:
    """GitHub Actions API 客户端"""
    
    def __init__(self, token: str = None, username: str = None):
        """
        初始化 GitHub Actions 客户端
        
        Args:
            token: GitHub Personal Access Token
            username: GitHub 用户名
        """
        self.token = token or os.environ.get('GITHUB_TOKEN')
        self.username = username or os.environ.get('GITHUB_USERNAME')
        
        if not self.token:
            raise ValueError("GitHub Token is required")
            
        self.headers = DEFAULT_HEADERS.copy()
        self.headers["Authorization"] = f"Bearer {self.token}"
    
    def _request(self, method: str, endpoint: str, **kwargs) -> Dict[str, Any]:
        """
        发送 HTTP 请求到 GitHub API
        
        Args:
            method: HTTP 方法 (GET, POST, PUT, DELETE, PATCH)
            endpoint: API 端点
            **kwargs: 其他 requests 参数
            
        Returns:
            响应 JSON 数据
        """
        url = f"{GITHUB_API_BASE}{endpoint}"
        
        try:
            response = requests.request(
                method=method,
                url=url,
                headers=self.headers,
                **kwargs
            )
            
            response.raise_for_status()
            
            if response.content:
                return response.json()
            return {}
            
        except requests.exceptions.HTTPError as e:
            if response.status_code == 401:
                raise PermissionError("GitHub Token 无效或已过期")
            elif response.status_code == 403:
                raise PermissionError("权限不足，请确保 Token 具有 repo 和 workflow 权限")
            elif response.status_code == 404:
                raise FileNotFoundError(f"资源不存在: {endpoint}")
            else:
                raise RuntimeError(f"GitHub API 错误: {e}\n{response.text}")
                
        except requests.exceptions.RequestException as e:
            raise RuntimeError(f"网络请求失败: {e}")
    
    def get_user(self) -> Dict[str, Any]:
        """获取当前用户信息"""
        return self._request("GET", "/user")
    
    def list_repos(self, visibility: str = "all", per_page: int = 100) -> List[Dict]:
        """
        列出用户的仓库
        
        Args:
            visibility: 可见性 (all, public, private)
            per_page: 每页数量
            
        Returns:
            仓库列表
        """
        repos = []
        page = 1
        
        while True:
            data = self._request(
                "GET", 
                f"/user/repos?visibility={visibility}&per_page={per_page}&page={page}"
            )
            
            if not data:
                break
                
            repos.extend(data)
            
            if len(data) < per_page:
                break
                
            page += 1
            
        return repos
    
    def get_repo(self, owner: str, repo: str) -> Dict[str, Any]:
        """获取仓库信息"""
        return self._request("GET", f"/repos/{owner}/{repo}")
    
    def list_workflows(self, owner: str, repo: str) -> List[Dict[str, Any]]:
        """
        列出仓库的 workflows
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            
        Returns:
            Workflow 列表
        """
        data = self._request("GET", f"/repos/{owner}/{repo}/actions/workflows")
        return data.get('workflows', [])
    
    def get_workflow(self, owner: str, repo: str, workflow_id: str) -> Dict[str, Any]:
        """
        获取 workflow 详情
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            workflow_id: Workflow ID 或文件名
        """
        return self._request("GET", f"/repos/{owner}/{repo}/actions/workflows/{workflow_id}")
    
    def trigger_workflow(
        self, 
        owner: str, 
        repo: str, 
        workflow_id: str,
        ref: str = "main",
        inputs: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """
        触发 workflow
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            workflow_id: Workflow ID 或文件名
            ref: 分支或标签
            inputs: 工作流输入参数
            
        Returns:
            Workflow run 信息
        """
        data = {
            "ref": ref
        }
        
        if inputs:
            data["inputs"] = inputs
        
        return self._request(
            "POST",
            f"/repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches",
            json=data
        )
    
    def list_runs(
        self, 
        owner: str, 
        repo: str,
        workflow_id: str = None,
        branch: str = None,
        status: str = None,
        per_page: int = 30
    ) -> List[Dict[str, Any]]:
        """
        列出 workflow runs
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            workflow_id: Workflow ID (可选)
            branch: 分支名称 (可选)
            status: 状态筛选 (可选)
            per_page: 每页数量
            
        Returns:
            Run 列表
        """
        params = f"?per_page={per_page}"
        
        if workflow_id:
            params += f"&workflow_id={workflow_id}"
        if branch:
            params += f"&branch={branch}"
        if status:
            params += f"&status={status}"
        
        data = self._request("GET", f"/repos/{owner}/{repo}/actions/runs{params}")
        return data.get('workflow_runs', [])
    
    def get_run(self, owner: str, repo: str, run_id: int) -> Dict[str, Any]:
        """
        获取 run 详情
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID
            
        Returns:
            Run 详情
        """
        return self._request("GET", f"/repos/{owner}/{repo}/actions/runs/{run_id}")
    
    def get_run_logs(self, owner: str, repo: str, run_id: int) -> bytes:
        """
        下载 run 的日志
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID
            
        Returns:
            压缩的日志数据 (bytes)
        """
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/actions/runs/{run_id}/logs"
        
        response = requests.get(
            url,
            headers=self.headers,
            allow_redirects=True
        )
        response.raise_for_status()
        
        return response.content
    
    def cancel_run(self, owner: str, repo: str, run_id: int) -> Dict[str, Any]:
        """
        取消 run
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID
        """
        return self._request(
            "POST",
            f"/repos/{owner}/{repo}/actions/runs/{run_id}/cancel"
        )
    
    def rerun_workflow(self, owner: str, repo: str, run_id: int) -> Dict[str, Any]:
        """
        重新运行 workflow
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID
        """
        return self._request(
            "POST",
            f"/repos/{owner}/{repo}/actions/runs/{run_id}/rerun"
        )
    
    def list_artifacts(
        self, 
        owner: str, 
        repo: str,
        run_id: int = None,
        per_page: int = 100
    ) -> List[Dict[str, Any]]:
        """
        列出 artifacts
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID (可选，列出特定 run 的 artifacts)
            per_page: 每页数量
            
        Returns:
            Artifact 列表
        """
        if run_id:
            endpoint = f"/repos/{owner}/{repo}/actions/runs/{run_id}/artifacts"
        else:
            endpoint = f"/repos/{owner}/{repo}/actions/artifacts"
        
        data = self._request("GET", f"{endpoint}?per_page={per_page}")
        return data.get('artifacts', [])
    
    def download_artifact(
        self, 
        owner: str, 
        repo: str, 
        artifact_id: int,
        filename: str = None
    ) -> bytes:
        """
        下载 artifact
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            artifact_id: Artifact ID
            filename: 保存文件名 (可选)
            
        Returns:
            Artifact 数据 (bytes)
        """
        # 首先获取下载 URL
        artifact = self._request("GET", f"/repos/{owner}/{repo}/actions/artifacts/{artifact_id}")
        
        download_url = artifact.get('archive_download_url')
        if not download_url:
            raise ValueError("无法获取下载链接")
        
        # 下载 artifact
        response = requests.get(
            download_url,
            headers=self.headers,
            allow_redirects=True
        )
        response.raise_for_status()
        
        return response.content
    
    def get_jobs(self, owner: str, repo: str, run_id: int) -> List[Dict[str, Any]]:
        """
        获取 run 的 jobs
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            run_id: Run ID
            
        Returns:
            Job 列表
        """
        data = self._request("GET", f"/repos/{owner}/{repo}/actions/runs/{run_id}/jobs")
        return data.get('jobs', [])


class IOSBuildWorkflow:
    """iOS 构建 Workflow 管理"""
    
    WORKFLOW_FILE = "ios-build.yml"
    WORKFLOW_NAME = "iOS Build"
    
    def __init__(self, client: GitHubActionsClient):
        self.client = client
    
    def setup_workflow(
        self,
        owner: str,
        repo: str,
        certificate_base64: str = None,
        profile_base64: str = None,
        certificate_password: str = None,
        provisioning_profile_name: str = None
    ) -> Dict[str, Any]:
        """
        设置 iOS 构建 workflow
        
        创建或更新 .github/workflows/ios-build.yml 文件
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            certificate_base64: 证书文件 Base64 编码
            profile_base64: Provisioning Profile Base64 编码
            certificate_password: 证书密码
            provisioning_profile_name: Profile 名称
        """
        workflow_content = self._generate_workflow_yaml(
            certificate_base64=certificate_base64,
            profile_base64=profile_base64,
            certificate_password=certificate_password,
            provisioning_profile_name=provisioning_profile_name
        )
        
        # 使用 Git Data API 创建文件
        import base64 as b64
        
        # 获取当前内容
        try:
            contents = self.client._request(
                "GET",
                f"/repos/{owner}/{repo}/contents/.github/workflows/{self.WORKFLOW_FILE}"
            )
            sha = contents.get('sha')
            
            # 更新文件
            data = {
                "message": "Update iOS build workflow",
                "content": b64.b64encode(workflow_content.encode()).decode(),
                "sha": sha
            }
            
            self.client._request(
                "PUT",
                f"/repos/{owner}/{repo}/contents/.github/workflows/{self.WORKFLOW_FILE}",
                json=data
            )
            
        except FileNotFoundError:
            # 创建新文件
            data = {
                "message": "Add iOS build workflow",
                "content": b64.b64encode(workflow_content.encode()).decode()
            }
            
            # 确保目录存在
            self._ensure_github_directory(owner, repo)
            
            self.client._request(
                "PUT",
                f"/repos/{owner}/{repo}/contents/.github/workflows/{self.WORKflow_FILE}",
                json=data
            )
        
        return {"status": "success", "workflow_file": self.WORKFLOW_FILE}
    
    def _generate_workflow_yaml(
        self,
        certificate_base64: str = None,
        profile_base64: str = None,
        certificate_password: str = None,
        provisioning_profile_name: str = None
    ) -> str:
        """生成 workflow YAML 内容"""
        
        workflow = f"""name: iOS Build

on:
  workflow_dispatch:
    inputs:
      scheme:
        description: 'Xcode Scheme'
        required: true
        default: 'YourApp'
      configuration:
        description: 'Build Configuration'
        required: true
        default: 'Release'
      export_method:
        description: 'Export Method'
        required: true
        default: 'app-store'
        type: choice
        options:
          - app-store
          - ad-hoc
          - enterprise
          - development
      certificate_password:
        description: 'Certificate Password'
        required: false
      provisioning_profile_name:
        description: 'Provisioning Profile Name'
        required: false

env:
  GITHUB_TOKEN: ${{{{ secrets.GITHUB_TOKEN }}}}
  IOS_CERTIFICATE: ${{{{ secrets.IOS_CERTIFICATE }}}}
  IOS_PROVISIONING_PROFILE: ${{{{ secrets.IOS_PROVISIONING_PROFILE }}}}
  IOS_CERTIFICATE_PASSWORD: ${{{{ secrets.IOS_CERTIFICATE_PASSWORD }}}}
  PROVISIONING_PROFILE_NAME: ${{{{ secrets.PROVISIONING_PROFILE_NAME }}}}

jobs:
  build:
    runs-on: macos-latest
    
    steps:
      - name: Checkout
        uses: actions/checkout@v4
        
      - name: Set up Xcode
        uses: maxim-lobanov/setup-xcode@v1
        with:
          xcode-version: 'latest'
          
      - name: Configure Keychain
        uses: apple-actions/import-codesign-certs@v2
        with:
          p12-file-base64: ${{{{ env.IOS_CERTIFICATE }}}}
          p12-password: ${{{{ env.IOS_CERTIFICATE_PASSWORD }}}}
          
      - name: Configure Profile
        run: |
          mkdir -p ~/Library/MobileDevice/Provisioning\ Profiles
          echo "${{{{ env.IOS_PROVISIONING_PROFILE }}}}" | base64 --decode > ~/Library/MobileDevice/Provisioning\ Profiles/${{{{ env.PROVISIONING_PROFILE_NAME }}}}.mobileprovision
          
      - name: Get Scheme
        id: scheme
        run: |
          if [ "${{{{ inputs.scheme }}}" != "" ]; then
            echo "SCHEME=${{{{ inputs.scheme }}}}" >> $GITHUB_OUTPUT
          else
            echo "SCHEME=$(xcodebuild -list -project *.xcodeproj 2>/dev/null | grep -A 1 "Schemes:" | tail -1 | tr -d ' ')" >> $GITHUB_OUTPUT
          fi
          
      - name: Build
        run: |
          xcodebuild \\
            -project *.xcodeproj \\
            -scheme ${{{{ steps.scheme.outputs.SCHEME }}}} \\
            -configuration ${{{{ inputs.configuration || 'Release' }}} \\
            -archivePath ./build/${{{{ steps.scheme.outputs.SCHEME }}}}.xcarchive \\
            archive
          
      - name: Export IPA
        run: |
          xcodebuild \\
            -exportArchive \\
            -archivePath ./build/${{{{ steps.scheme.outputs.SCHEME }}}}.xcarchive \\
            -exportOptionsPlist ExportOptions.plist \\
            -exportPath ./build/output
          
      - name: Create ExportOptions.plist
        run: |
          cat > ExportOptions.plist << EOF
          <?xml version="1.0" encoding="UTF-8"?>
          <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
          <plist version="1.0">
          <dict>
              <key>method</key>
              <string>${{{{ inputs.export_method || 'app-store' }}}</string>
              <key>signingStyle</key>
              <string>manual</string>
              <key>signingCertificate</key>
              <string>iPhone Distribution</string>
              <key>provisioningProfiles</key>
              <dict>
                  <key>com.your.bundle.id</key>
                  <string>${{{{ env.PROVISIONING_PROFILE_NAME }}}}</string>
              </dict>
          </dict>
          </plist>
          EOF
          
      - name: Upload Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ios-build-output
          path: ./build/output/*.ipa
          retention-days: 7
          
      - name: Upload Archive
        uses: actions/upload-artifact@v4
        with:
          name: ios-build-archive
          path: ./build/*.xcarchive
          retention-days: 7
"""
        return workflow
    
    def _ensure_github_directory(self, owner: str, repo: str):
        """确保 .github/workflows 目录存在"""
        import base64 as b64
        
        try:
            self.client._request(
                "GET",
                f"/repos/{owner}/{repo}/contents/.github"
            )
        except FileNotFoundError:
            # 创建 .github 目录
            data = {
                "message": "Create .github directory",
                "content": b64.b64encode(b"").decode()
            }
            self.client._request(
                "PUT",
                f"/repos/{owner}/{repo}/contents/.github",
                json=data
            )
        
        try:
            self.client._request(
                "GET",
                f"/repos/{owner}/{repo}/contents/.github/workflows"
            )
        except FileNotFoundError:
            data = {
                "message": "Create workflows directory",
                "content": b64.b64encode(b"").decode()
            }
            self.client._request(
                "PUT",
                f"/repos/{owner}/{repo}/contents/.github/workflows",
                json=data
            )
    
    def trigger_and_wait(
        self,
        owner: str,
        repo: str,
        branch: str = "main",
        scheme: str = "YourApp",
        configuration: str = "Release",
        export_method: str = "app-store",
        timeout: int = 3600,
        poll_interval: int = 30
    ) -> Dict[str, Any]:
        """
        触发构建并等待完成
        
        Args:
            owner: 仓库所有者
            repo: 仓库名称
            branch: 分支
            scheme: Xcode scheme
            configuration: 构建配置
            export_method: 导出方式
            timeout: 超时时间（秒）
            poll_interval: 轮询间隔（秒）
            
        Returns:
            构建结果
        """
        import time
        
        # 触发构建
        self.client.trigger_workflow(
            owner=owner,
            repo=repo,
            workflow_id=self.WORKFLOW_FILE,
            ref=branch,
            inputs={
                "scheme": scheme,
                "configuration": configuration,
                "export_method": export_method
            }
        )
        
        start_time = time.time()
        
        # 等待并轮询状态
        while time.time() - start_time < timeout:
            runs = self.client.list_runs(
                owner=owner,
                repo=repo,
                branch=branch,
                status="latest"
            )
            
            if runs:
                latest_run = runs[0]
                status = latest_run.get('status')
                conclusion = latest_run.get('conclusion')
                
                if status == 'completed':
                    return {
                        "run_id": latest_run.get('id'),
                        "status": status,
                        "conclusion": conclusion,
                        "html_url": latest_run.get('html_url'),
                        "created_at": latest_run.get('created_at'),
                        "updated_at": latest_run.get('updated_at')
                    }
            
            time.sleep(poll_interval)
        
        raise TimeoutError(f"构建超时（{timeout}秒）")


def validate_github_credentials(token: str) -> Dict[str, Any]:
    """
    验证 GitHub 凭据
    
    Args:
        token: GitHub Personal Access Token
        
    Returns:
        验证结果
    """
    client = GitHubActionsClient(token=token)
    
    try:
        user = client.get_user()
        return {
            "valid": True,
            "username": user.get('login'),
            "name": user.get('name'),
            "avatar_url": user.get('avatar_url'),
            "plan": user.get('plan', {}).get('name')
        }
    except Exception as e:
        return {
            "valid": False,
            "error": str(e)
        }


# CLI 入口
if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="GitHub Actions 管理工具")
    subparsers = parser.add_subparsers(dest="command", help="子命令")
    
    # 验证凭据
    validate_parser = subparsers.add_parser("validate", help="验证 GitHub 凭据")
    validate_parser.add_argument("--token", required=True, help="GitHub Token")
    
    # 触发构建
    trigger_parser = subparsers.add_parser("trigger", help="触发 workflow")
    trigger_parser.add_argument("--token", required=True, help="GitHub Token")
    trigger_parser.add_argument("--repo", required=True, help="仓库 (owner/repo)")
    trigger_parser.add_argument("--workflow", required=True, help="Workflow ID")
    trigger_parser.add_argument("--branch", default="main", help="分支")
    
    # 查询状态
    status_parser = subparsers.add_parser("status", help="查询构建状态")
    status_parser.add_argument("--token", required=True, help="GitHub Token")
    status_parser.add_argument("--repo", required=True, help="仓库 (owner/repo)")
    status_parser.add_argument("--run-id", type=int, required=True, help="Run ID")
    
    args = parser.parse_args()
    
    if args.command == "validate":
        result = validate_github_credentials(args.token)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        
    elif args.command == "trigger":
        client = GitHubActionsClient(token=args.token)
        owner, repo = args.repo.split("/")
        
        result = client.trigger_workflow(
            owner=owner,
            repo=repo,
            workflow_id=args.workflow,
            ref=args.branch
        )
        print(json.dumps(result, indent=2, ensure_ascii=False))
        
    elif args.command == "status":
        client = GitHubActionsClient(token=args.token)
        owner, repo = args.repo.split("/")
        
        result = client.get_run(owner, repo, args.run_id)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        
    else:
        parser.print_help()
