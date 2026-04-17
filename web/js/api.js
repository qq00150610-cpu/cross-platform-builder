/**
 * API 客户端
 * 处理所有与后端的通信
 */

const API_BASE = '/api/v1';

// API 配置
const API = {
    // 构建相关
    build: {
        list: () => `${API_BASE}/builds`,
        create: () => `${API_BASE}/builds`,
        status: (id) => `${API_BASE}/builds/${id}`,
        logs: (id) => `${API_BASE}/builds/${id}/logs`,
        cancel: (id) => `${API_BASE}/builds/${id}/cancel`,
        download: (id) => `${API_BASE}/builds/${id}/download`,
    },
    
    // iOS 构建（GitHub Actions）
    ios: {
        trigger: () => `${API_BASE}/ios/trigger`,
        status: (runId) => `${API_BASE}/ios/status/${runId}`,
        download: (runId) => `${API_BASE}/ios/download/${runId}`,
    },
    
    // 证书管理
    certificates: {
        list: () => `${API_BASE}/certificates`,
        upload: () => `${API_BASE}/certificates/upload`,
        delete: (id) => `${API_BASE}/certificates/${id}`,
        download: (id) => `${API_BASE}/certificates/${id}/download`,
    },
    
    // 项目管理
    projects: {
        list: () => `${API_BASE}/projects`,
        create: () => `${API_BASE}/projects`,
        get: (id) => `${API_BASE}/projects/${id}`,
        update: (id) => `${API_BASE}/projects/${id}`,
        delete: (id) => `${API_BASE}/projects/${id}`,
    },
    
    // GitHub 集成
    github: {
        validate: () => `${API_BASE}/github/validate`,
        repos: () => `${API_BASE}/github/repos`,
        workflows: (repo) => `${API_BASE}/github/workflows?repo=${encodeURIComponent(repo)}`,
    },
    
    // 认证
    auth: {
        login: () => `${API_BASE}/auth/login`,
        logout: () => `${API_BASE}/auth/logout`,
        profile: () => `${API_BASE}/auth/profile`,
    },
    
    // 设置
    settings: {
        get: () => `${API_BASE}/settings`,
        update: () => `${API_BASE}/settings`,
        github: () => `${API_BASE}/settings/github`,
    }
};

// HTTP 请求封装
class ApiClient {
    constructor() {
        this.baseUrl = API_BASE;
        this.token = localStorage.getItem('api_token') || null;
    }
    
    // 设置认证 Token
    setToken(token) {
        this.token = token;
        localStorage.setItem('api_token', token);
    }
    
    // 清除认证 Token
    clearToken() {
        this.token = null;
        localStorage.removeItem('api_token');
    }
    
    // 通用请求方法
    async request(method, url, data = null, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        
        const config = {
            method,
            headers,
            ...options
        };
        
        if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
            if (data instanceof FormData) {
                delete headers['Content-Type'];
                config.body = data;
            } else {
                config.body = JSON.stringify(data);
            }
        }
        
        try {
            const response = await fetch(url, config);
            
            // 处理 401 未授权
            if (response.status === 401) {
                this.clearToken();
                window.location.reload();
                throw new Error('未授权，请重新登录');
            }
            
            // 解析响应
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                const result = await response.json();
                
                if (!response.ok) {
                    throw new Error(result.message || result.error || '请求失败');
                }
                
                return result;
            } else {
                if (!response.ok) {
                    throw new Error('请求失败');
                }
                return await response.text();
            }
        } catch (error) {
            console.error(`API Error [${method}] ${url}:`, error);
            throw error;
        }
    }
    
    // GET 请求
    async get(url, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const fullUrl = queryString ? `${url}?${queryString}` : url;
        return this.request('GET', fullUrl);
    }
    
    // POST 请求
    async post(url, data) {
        return this.request('POST', url, data);
    }
    
    // PUT 请求
    async put(url, data) {
        return this.request('PUT', url, data);
    }
    
    // DELETE 请求
    async delete(url) {
        return this.request('DELETE', url);
    }
    
    // 文件上传（支持进度）
    async uploadFile(url, file, additionalData = {}, onProgress = null) {
        const formData = new FormData();
        formData.append('file', file);
        
        for (const [key, value] of Object.entries(additionalData)) {
            formData.append(key, value);
        }
        
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            
            if (onProgress) {
                xhr.upload.addEventListener('progress', (e) => {
                    if (e.lengthComputable) {
                        const percent = Math.round((e.loaded / e.total) * 100);
                        onProgress(percent);
                    }
                });
            }
            
            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        resolve(JSON.parse(xhr.responseText));
                    } catch {
                        resolve(xhr.responseText);
                    }
                } else {
                    reject(new Error(xhr.responseText || '上传失败'));
                }
            });
            
            xhr.addEventListener('error', () => {
                reject(new Error('网络错误'));
            });
            
            if (this.token) {
                xhr.setRequestHeader('Authorization', `Bearer ${this.token}`);
            }
            
            xhr.open('POST', url);
            xhr.send(formData);
        });
    }
}

// 创建全局 API 客户端实例
const api = new ApiClient();

// ============ API 调用封装 ============

// 构建 API
const BuildAPI = {
    // 获取构建列表
    async list(params = {}) {
        return api.get(API.build.list(), params);
    },
    
    // 创建构建任务
    async create(data) {
        return api.post(API.build.create(), data);
    },
    
    // 获取构建状态
    async status(id) {
        return api.get(API.build.status(id));
    },
    
    // 获取构建日志
    async logs(id) {
        return api.get(API.build.logs(id));
    },
    
    // 取消构建
    async cancel(id) {
        return api.post(API.build.cancel(id), {});
    },
    
    // 下载构建产物
    async download(id) {
        const url = API.build.download(id);
        if (this.token) {
            return `${url}?token=${this.token}`;
        }
        return url;
    }
};

// iOS 构建 API（GitHub Actions）
const IOSBuildAPI = {
    // 触发 GitHub Actions 构建
    async trigger(data) {
        return api.post(API.ios.trigger(), data);
    },
    
    // 获取构建状态
    async status(runId) {
        return api.get(API.ios.status(runId));
    },
    
    // 下载构建产物
    async download(runId) {
        const url = API.ios.download(runId);
        if (this.token) {
            return `${url}?token=${this.token}`;
        }
        return url;
    }
};

// 证书 API
const CertificateAPI = {
    // 获取证书列表
    async list() {
        return api.get(API.certificates.list());
    },
    
    // 上传证书
    async upload(file, metadata) {
        return api.uploadFile(API.certificates.upload(), file, metadata);
    },
    
    // 删除证书
    async delete(id) {
        return api.delete(API.certificates.delete(id));
    },
    
    // 下载证书
    async download(id) {
        const url = API.certificates.download(id);
        if (this.token) {
            return `${url}?token=${this.token}`;
        }
        return url;
    }
};

// GitHub API
const GitHubAPI = {
    // 验证 GitHub 连接
    async validate(credentials) {
        return api.post(API.github.validate(), credentials);
    },
    
    // 获取仓库列表
    async getRepos() {
        return api.get(API.github.repos());
    },
    
    // 获取工作流列表
    async getWorkflows(repo) {
        return api.get(API.github.workflows(repo));
    }
};

// 设置 API
const SettingsAPI = {
    // 获取设置
    async get() {
        return api.get(API.settings.get());
    },
    
    // 更新设置
    async update(settings) {
        return api.put(API.settings.update(), settings);
    },
    
    // 保存 GitHub 设置
    async saveGitHub(githubSettings) {
        return api.post(API.settings.github(), githubSettings);
    }
};

// 轮询构建状态
class BuildStatusPoller {
    constructor(callback, interval = 3000) {
        this.callback = callback;
        this.interval = interval;
        this.timer = null;
        this.buildId = null;
    }
    
    start(buildId) {
        this.buildId = buildId;
        this.poll();
    }
    
    poll() {
        this.timer = setTimeout(async () => {
            try {
                const status = await BuildAPI.status(this.buildId);
                this.callback(status);
                
                // 如果还在运行，继续轮询
                if (status.status === 'running' || status.status === 'pending') {
                    this.poll();
                }
            } catch (error) {
                console.error('轮询错误:', error);
            }
        }, this.interval);
    }
    
    stop() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}

// 轮询 GitHub Actions 状态
class GitHubActionsPoller {
    constructor(callback, interval = 10000) {
        this.callback = callback;
        this.interval = interval;
        this.timer = null;
        this.runId = null;
    }
    
    start(runId) {
        this.runId = runId;
        this.poll();
    }
    
    poll() {
        this.timer = setTimeout(async () => {
            try {
                const status = await IOSBuildAPI.status(this.runId);
                this.callback(status);
                
                // 如果还在运行，继续轮询
                if (status.status === 'in_progress' || status.status === 'queued' || status.status === 'waiting') {
                    this.poll();
                }
            } catch (error) {
                console.error('轮询错误:', error);
            }
        }, this.interval);
    }
    
    stop() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}

// 导出模块
window.API = API;
window.ApiClient = ApiClient;
window.api = api;
window.BuildAPI = BuildAPI;
window.IOSBuildAPI = IOSBuildAPI;
window.CertificateAPI = CertificateAPI;
window.GitHubAPI = GitHubAPI;
window.SettingsAPI = SettingsAPI;
window.BuildStatusPoller = BuildStatusPoller;
window.GitHubActionsPoller = GitHubActionsPoller;
