/**
 * 主应用逻辑
 * 处理页面交互和业务逻辑
 */

// ============ 全局状态 ============
const AppState = {
    currentPage: 'dashboard',
    selectedPlatform: null,
    selectedFile: null,
    buildPoller: null,
    githubPoller: null,
    buildHistory: [],
    certificates: [],
    settings: {}
};

// ============ 页面导航 ============
function showPage(pageName) {
    // 更新状态
    AppState.currentPage = pageName;
    
    // 更新导航
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.page === pageName) {
            item.classList.add('active');
        }
    });
    
    // 显示对应页面
    document.querySelectorAll('.page').forEach(page => {
        page.classList.add('hidden');
    });
    
    const targetPage = document.getElementById(`page-${pageName}`);
    if (targetPage) {
        targetPage.classList.remove('hidden');
    }
    
    // 页面特定初始化
    switch (pageName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'history':
            loadBuildHistory();
            break;
        case 'certificates':
            loadCertificates();
            break;
        case 'settings':
            loadSettings();
            break;
    }
    
    // 关闭移动端侧边栏
    document.getElementById('sidebar').classList.remove('open');
}

// ============ 主题切换 ============
function toggleTheme() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // 更新图标
    const icon = document.getElementById('theme-icon');
    if (icon) {
        icon.className = newTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// 初始化主题
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    const icon = document.getElementById('theme-icon');
    if (icon) {
        icon.className = savedTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// ============ 移动端侧边栏 ============
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('open');
}

// ============ 平台选择 ============
function selectPlatform(platform) {
    AppState.selectedPlatform = platform;
    
    // 更新 UI
    document.querySelectorAll('.platform-card').forEach(card => {
        card.classList.remove('selected');
        if (card.dataset.platform === platform) {
            card.classList.add('selected');
        }
    });
    
    // 显示/隐藏 iOS 配置
    const iosConfig = document.getElementById('ios-config');
    if (iosConfig) {
        iosConfig.classList.toggle('hidden', platform !== 'ios');
    }
    
    // 更新输出格式选项
    updateOutputFormats(platform);
    
    // 滚动到构建配置区域
    document.getElementById('ios-config')?.scrollIntoView({ behavior: 'smooth' });
}

function updateOutputFormats(platform) {
    const formatSelect = document.getElementById('output-format');
    if (!formatSelect) return;
    
    const formats = {
        android: [
            { value: 'apk', label: 'APK' },
            { value: 'aab', label: 'AAB (Android App Bundle)' }
        ],
        ios: [
            { value: 'app-store', label: 'App Store' },
            { value: 'ad-hoc', label: 'Ad Hoc' },
            { value: 'enterprise', label: 'Enterprise' },
            { value: 'development', label: 'Development' }
        ],
        harmony: [
            { value: 'hap', label: 'HAP (HarmingOS App Package)' },
            { value: 'app', label: 'APP (App Package)' }
        ],
        windows: [
            { value: 'msix', label: 'MSIX' },
            { value: 'exe', label: 'EXE' },
            { value: 'msi', label: 'MSI' }
        ]
    };
    
    const options = formats[platform] || formats.android;
    formatSelect.innerHTML = options.map(opt => 
        `<option value="${opt.value}">${opt.label}</option>`
    ).join('');
}

// ============ 文件上传 ============
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        processFile(file);
    }
}

function handleDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('drag-over');
    
    const file = event.dataTransfer.files[0];
    if (file) {
        processFile(file);
    }
}

function processFile(file) {
    // 验证文件类型
    const allowedTypes = ['.zip', '.tar.gz', '.tgz', '.7z', '.rar'];
    const extension = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!allowedTypes.includes(extension)) {
        Toast.error('不支持的文件格式，请上传 ZIP 或 TAR.GZ 文件');
        return;
    }
    
    // 验证文件大小（500MB）
    if (file.size > 500 * 1024 * 1024) {
        Toast.error('文件过大，最大支持 500MB');
        return;
    }
    
    AppState.selectedFile = file;
    
    // 显示文件预览
    const preview = document.getElementById('file-preview');
    const fileName = document.getElementById('file-name');
    const fileSize = document.getElementById('file-size');
    
    if (preview && fileName && fileSize) {
        preview.classList.remove('hidden');
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
    }
    
    Toast.success('文件已选择');
}

function removeFile() {
    AppState.selectedFile = null;
    
    const preview = document.getElementById('file-preview');
    const fileInput = document.getElementById('file-input');
    
    if (preview) preview.classList.add('hidden');
    if (fileInput) fileInput.value = '';
}

// 拖拽事件监听
document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    if (dropZone) {
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.currentTarget.classList.add('drag-over');
        });
        
        dropZone.addEventListener('dragleave', (e) => {
            e.currentTarget.classList.remove('drag-over');
        });
        
        dropZone.addEventListener('drop', handleDrop);
    }
});

// ============ 构建操作 ============
async function startBuild() {
    if (!AppState.selectedPlatform) {
        Toast.warning('请先选择平台');
        return;
    }
    
    if (!AppState.selectedFile) {
        Toast.warning('请上传源码文件');
        return;
    }
    
    const buildMethod = document.getElementById('build-method')?.value || 'local';
    
    // 获取构建配置
    const config = {
        platform: AppState.selectedPlatform,
        variant: document.getElementById('build-variant')?.value || 'release',
        output_format: document.getElementById('output-format')?.value || 'apk',
        signing_config: document.getElementById('signing-config')?.value || null
    };
    
    // iOS 专用配置
    if (AppState.selectedPlatform === 'ios') {
        config.ios = {
            scheme: document.getElementById('ios-scheme')?.value,
            cert_type: document.getElementById('ios-cert-type')?.value
        };
    }
    
    try {
        if (buildMethod === 'github') {
            // GitHub Actions 构建
            await startGitHubBuild(config);
        } else {
            // 本地构建
            await startLocalBuild(config);
        }
    } catch (error) {
        Toast.error(error.message || '启动构建失败');
    }
}

async function startLocalBuild(config) {
    const btn = document.querySelector('[onclick="startBuild()"]');
    showLoading(btn);
    
    try {
        // 上传文件
        Toast.info('正在上传文件...');
        
        // 创建构建任务
        const result = await BuildAPI.create({
            ...config,
            file_name: AppState.selectedFile.name
        });
        
        Toast.success('构建任务已创建');
        
        // 开始轮询状态
        AppState.buildPoller = new BuildStatusPoller((status) => {
            updateBuildProgress(status);
        });
        AppState.buildPoller.start(result.build_id);
        
        // 显示构建详情
        showBuildDetail(result.build_id);
        
    } catch (error) {
        Toast.error(error.message || '创建构建任务失败');
    } finally {
        hideLoading(btn);
    }
}

async function startGitHubBuild(config) {
    const repo = document.getElementById('github-repo')?.value;
    const branch = document.getElementById('github-branch')?.value || 'main';
    
    if (!repo) {
        Toast.warning('请输入 GitHub 仓库地址');
        return;
    }
    
    const btn = document.querySelector('[onclick="startBuild()"]');
    showLoading(btn);
    
    try {
        Toast.info('正在触发 GitHub Actions...');
        
        const result = await IOSBuildAPI.trigger({
            repo: repo,
            branch: branch,
            platform: config.platform,
            ...config
        });
        
        Toast.success('GitHub Actions 构建已触发');
        
        // 开始轮询状态
        AppState.githubPoller = new GitHubActionsPoller((status) => {
            updateGitHubProgress(status);
        });
        AppState.githubPoller.start(result.run_id);
        
        // 显示构建详情
        showGitHubBuildDetail(result.run_id);
        
    } catch (error) {
        Toast.error(error.message || '触发构建失败');
    } finally {
        hideLoading(btn);
    }
}

function updateBuildProgress(status) {
    // 更新构建历史中的状态
    const historyList = document.getElementById('build-history-list');
    if (historyList) {
        const item = historyList.querySelector(`[data-build-id="${status.build_id}"]`);
        if (item) {
            const statusCell = item.querySelector('.status-cell');
            if (statusCell) {
                statusCell.innerHTML = StatusBadge.getBadge(status.status);
            }
        }
    }
    
    // 完成后停止轮询
    if (status.status === 'success' || status.status === 'failed' || status.status === 'cancelled') {
        if (AppState.buildPoller) {
            AppState.buildPoller.stop();
            AppState.buildPoller = null;
        }
        
        // 刷新统计
        loadDashboard();
        
        Toast.info(status.status === 'success' ? '构建成功！' : '构建失败');
    }
}

function updateGitHubProgress(status) {
    // 更新 UI
    // ...
    
    // 完成后停止轮询
    if (status.conclusion !== 'in_progress' && status.conclusion !== 'queued') {
        if (AppState.githubPoller) {
            AppState.githubPoller.stop();
            AppState.githubPoller = null;
        }
        
        Toast.info(status.conclusion === 'success' ? '构建成功！' : '构建失败');
    }
}

// ============ 构建历史 ============
async function loadBuildHistory() {
    const listElement = document.getElementById('build-history-list');
    if (!listElement) return;
    
    try {
        const data = await BuildAPI.list({
            platform: document.getElementById('filter-platform')?.value || undefined,
            status: document.getElementById('filter-status')?.value || undefined,
            days: document.getElementById('filter-time')?.value || 30
        });
        
        AppState.buildHistory = data.builds || [];
        
        if (AppState.buildHistory.length === 0) {
            listElement.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-gray-500 py-8">
                        暂无构建记录
                    </td>
                </tr>
            `;
            return;
        }
        
        listElement.innerHTML = AppState.buildHistory
            .map(build => BuildCard.createRow(build).outerHTML)
            .join('');
            
    } catch (error) {
        console.error('加载构建历史失败:', error);
        // 显示演示数据
        listElement.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-gray-500 py-8">
                    暂无构建记录（或后端服务未运行）
                </td>
            </tr>
        `;
    }
}

function refreshHistory() {
    loadBuildHistory();
    Toast.success('已刷新');
}

// ============ 仪表板 ============
async function loadDashboard() {
    try {
        // 获取统计数据
        const data = await BuildAPI.list({ days: 30 });
        const builds = data.builds || [];
        
        // 更新统计卡片
        document.getElementById('total-builds').textContent = builds.length;
        
        const successBuilds = builds.filter(b => b.status === 'success' || b.status === 'completed').length;
        document.getElementById('success-builds').textContent = successBuilds;
        
        const pendingBuilds = builds.filter(b => b.status === 'pending' || b.status === 'running' || b.status === 'in_progress').length;
        document.getElementById('pending-builds').textContent = pendingBuilds;
        
        // 更新最近构建
        updateRecentBuilds(builds.slice(0, 5));
        
    } catch (error) {
        console.error('加载仪表板失败:', error);
        // 使用演示数据
        document.getElementById('total-builds').textContent = '0';
        document.getElementById('success-builds').textContent = '0';
        document.getElementById('pending-builds').textContent = '0';
    }
    
    // 加载证书统计
    loadCertificateStats();
}

function updateRecentBuilds(builds) {
    const container = document.getElementById('recent-builds');
    if (!container) return;
    
    if (builds.length === 0) {
        container.innerHTML = '<p class="text-gray-500 dark:text-gray-400 text-sm">暂无构建记录</p>';
        return;
    }
    
    container.innerHTML = builds.map(build => `
        <div class="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors" onclick="showBuildDetail('${build.id}')">
            <div class="flex items-center gap-3">
                <div class="text-xl">${PlatformIcons.getIcon(build.platform)}</div>
                <div>
                    <p class="font-medium text-sm">${build.platform.toUpperCase()} 构建</p>
                    <p class="text-xs text-gray-500">${build.id.substring(0, 8)}...</p>
                </div>
            </div>
            ${StatusBadge.getBadge(build.status)}
        </div>
    `).join('');
}

async function loadCertificateStats() {
    try {
        const data = await CertificateAPI.list();
        const certs = data.certificates || [];
        document.getElementById('total-certs').textContent = certs.length;
    } catch (error) {
        document.getElementById('total-certs').textContent = '0';
    }
}

// ============ 构建详情 ============
async function showBuildDetail(buildId) {
    Modal.show('build-detail-modal');
    
    const content = document.getElementById('build-detail-content');
    content.innerHTML = `
        <div class="flex items-center justify-center py-8">
            <i class="fas fa-spinner fa-spin text-2xl text-indigo-500"></i>
        </div>
    `;
    
    try {
        const build = await BuildAPI.status(buildId);
        const logs = await BuildAPI.logs(buildId);
        
        content.innerHTML = `
            <div class="space-y-6">
                <!-- 基本信息 -->
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <p class="text-sm text-gray-500">构建 ID</p>
                        <p class="font-mono">${build.id}</p>
                    </div>
                    <div>
                        <p class="text-sm text-gray-500">状态</p>
                        ${StatusBadge.getBadge(build.status)}
                    </div>
                    <div>
                        <p class="text-sm text-gray-500">平台</p>
                        <p class="capitalize">${build.platform}</p>
                    </div>
                    <div>
                        <p class="text-sm text-gray-500">耗时</p>
                        <p>${build.duration || '-'}</p>
                    </div>
                    <div>
                        <p class="text-sm text-gray-500">开始时间</p>
                        <p>${formatDate(build.created_at)}</p>
                    </div>
                    <div>
                        <p class="text-sm text-gray-500">完成时间</p>
                        <p>${build.completed_at ? formatDate(build.completed_at) : '-'}</p>
                    </div>
                </div>
                
                <!-- 进度条 -->
                ${build.status === 'running' || build.status === 'pending' ? `
                    <div>
                        <div class="flex justify-between text-sm mb-2">
                            <span>构建进度</span>
                            <span id="build-progress-percent">0%</span>
                        </div>
                        <div class="progress-bar">
                            <div class="progress-fill" id="build-progress-fill" style="width: 0%"></div>
                        </div>
                    </div>
                ` : ''}
                
                <!-- 构建日志 -->
                <div>
                    <div class="flex items-center justify-between mb-2">
                        <span class="font-medium">构建日志</span>
                        <button onclick="copyBuildLogs('${buildId}')" class="text-sm text-indigo-500 hover:text-indigo-600">
                            <i class="fas fa-copy mr-1"></i>复制日志
                        </button>
                    </div>
                    <div class="build-log" id="build-log-content">
                        ${logs || '暂无日志'}
                    </div>
                </div>
                
                <!-- 操作按钮 -->
                <div class="flex gap-4">
                    ${build.status === 'success' ? `
                        <button onclick="downloadBuild('${buildId}')" class="btn-primary flex items-center gap-2">
                            <i class="fas fa-download"></i>
                            下载产物
                        </button>
                    ` : ''}
                    ${build.status === 'running' || build.status === 'pending' ? `
                        <button onclick="cancelBuild('${buildId}')" class="btn-secondary text-red-500">
                            <i class="fas fa-stop mr-2"></i>取消构建
                        </button>
                    ` : ''}
                    <button onclick="rebuildBuild('${buildId}')" class="btn-secondary">
                        <i class="fas fa-redo mr-2"></i>重新构建
                    </button>
                </div>
            </div>
        `;
        
        // 开始轮询状态
        if (build.status === 'running' || build.status === 'pending') {
            AppState.buildPoller = new BuildStatusPoller((status) => {
                updateBuildDetailProgress(status);
            });
            AppState.buildPoller.start(buildId);
        }
        
    } catch (error) {
        content.innerHTML = `
            <div class="text-center py-8">
                <i class="fas fa-exclamation-triangle text-4xl text-yellow-500 mb-4"></i>
                <p class="text-gray-500">无法加载构建详情</p>
                <p class="text-sm text-gray-400 mt-2">${error.message}</p>
            </div>
        `;
    }
}

function updateBuildDetailProgress(status) {
    const percentEl = document.getElementById('build-progress-percent');
    const fillEl = document.getElementById('build-progress-fill');
    const statusBadgeEl = document.querySelector('#build-detail-content .status-badge');
    
    if (percentEl && fillEl) {
        // 根据状态计算进度
        const progressMap = {
            'pending': 0,
            'preparing': 10,
            'downloading': 20,
            'building': 50,
            'signing': 80,
            'uploading': 90,
            'completed': 100,
            'success': 100,
            'failed': 0,
            'cancelled': 0
        };
        
        const progress = progressMap[status.status] || 0;
        percentEl.textContent = `${progress}%`;
        fillEl.style.width = `${progress}%`;
    }
    
    if (statusBadgeEl && status.status) {
        statusBadgeEl.outerHTML = StatusBadge.getBadge(status.status);
    }
    
    // 完成后停止轮询
    if (['success', 'failed', 'cancelled'].includes(status.status)) {
        if (AppState.buildPoller) {
            AppState.buildPoller.stop();
            AppState.buildPoller = null;
        }
    }
}

function showGitHubBuildDetail(runId) {
    Modal.show('build-detail-modal');
    
    const content = document.getElementById('build-detail-content');
    content.innerHTML = `
        <div class="space-y-6">
            <div class="flex items-center justify-between">
                <h4 class="text-lg font-semibold">GitHub Actions 构建</h4>
                <span class="status-badge status-running">运行中</span>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <p class="text-sm text-gray-500">Run ID</p>
                    <p class="font-mono">${runId}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500">仓库</p>
                    <p id="gh-repo-name">-</p>
                </div>
            </div>
            
            <div class="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div class="flex items-center gap-3">
                    <i class="fas fa-circle-notch fa-spin text-indigo-500"></i>
                    <span>GitHub Actions 构建进行中...</span>
                </div>
                <a href="#" id="gh-workflow-link" target="_blank" class="text-indigo-500 hover:underline text-sm">
                    在 GitHub 查看 <i class="fas fa-external-link-alt ml-1"></i>
                </a>
            </div>
            
            <div>
                <button onclick="closeModal('build-detail-modal')" class="btn-secondary">
                    关闭
                </button>
            </div>
        </div>
    `;
}

async function cancelBuild(buildId) {
    if (!confirm('确定要取消这个构建任务吗？')) return;
    
    try {
        await BuildAPI.cancel(buildId);
        Toast.success('构建已取消');
        
        if (AppState.buildPoller) {
            AppState.buildPoller.stop();
            AppState.buildPoller = null;
        }
        
        closeModal('build-detail-modal');
        loadBuildHistory();
        
    } catch (error) {
        Toast.error(error.message || '取消构建失败');
    }
}

async function downloadBuild(buildId) {
    try {
        const url = await BuildAPI.download(buildId);
        downloadFile(url, `build-${buildId}.zip`);
    } catch (error) {
        Toast.error('下载失败');
    }
}

function rebuildBuild(buildId) {
    closeModal('build-detail-modal');
    
    // 重新选择之前的配置并开始构建
    Toast.info('正在准备重新构建...');
}

async function copyBuildLogs(buildId) {
    try {
        const logs = await BuildAPI.logs(buildId);
        await copyToClipboard(logs);
    } catch (error) {
        Toast.error('复制失败');
    }
}

// ============ 证书管理 ============
async function loadCertificates() {
    const container = document.getElementById('certificates-list');
    if (!container) return;
    
    try {
        const data = await CertificateAPI.list();
        AppState.certificates = data.certificates || [];
        
        if (AppState.certificates.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-8">
                    <i class="fas fa-key text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">暂无证书</p>
                    <button onclick="showModal('upload-cert-modal')" class="btn-primary mt-4">
                        上传第一个证书
                    </button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = AppState.certificates
            .map(cert => CertificateCard.create(cert).outerHTML)
            .join('');
            
    } catch (error) {
        console.error('加载证书失败:', error);
    }
}

function filterCerts(type) {
    // 更新按钮样式
    document.querySelectorAll('[onclick^="filterCerts"]').forEach(btn => {
        btn.className = btn.className.replace('bg-indigo-500 text-white', 'bg-gray-100 dark:bg-gray-800');
    });
    event.target.className = 'px-4 py-2 rounded-lg bg-indigo-500 text-white';
    
    // 过滤证书
    const container = document.getElementById('certificates-list');
    if (!container) return;
    
    const filteredCerts = type === 'all' ? 
        AppState.certificates : 
        AppState.certificates.filter(c => c.type === type);
    
    if (filteredCerts.length === 0) {
        container.innerHTML = `
            <div class="col-span-full text-center py-8">
                <p class="text-gray-500">没有找到匹配的证书</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredCerts
        .map(cert => CertificateCard.create(cert).outerHTML)
        .join('');
}

async function uploadCertificate() {
    const name = document.getElementById('cert-name')?.value;
    const type = document.getElementById('cert-type')?.value;
    const file = document.getElementById('cert-file')?.files[0];
    const password = document.getElementById('cert-password')?.value;
    
    if (!name || !file) {
        Toast.warning('请填写证书名称并选择文件');
        return;
    }
    
    try {
        const metadata = { name, type, password };
        await CertificateAPI.upload(file, metadata);
        
        Toast.success('证书上传成功');
        closeModal('upload-cert-modal');
        loadCertificates();
        
        // 清空表单
        document.getElementById('cert-name').value = '';
        document.getElementById('cert-file').value = '';
        document.getElementById('cert-password').value = '';
        
    } catch (error) {
        Toast.error(error.message || '上传失败');
    }
}

async function deleteCert(certId) {
    if (!confirm('确定要删除这个证书吗？此操作不可恢复。')) return;
    
    try {
        await CertificateAPI.delete(certId);
        Toast.success('证书已删除');
        loadCertificates();
    } catch (error) {
        Toast.error(error.message || '删除失败');
    }
}

async function downloadCert(certId) {
    try {
        const url = await CertificateAPI.download(certId);
        downloadFile(url, `certificate-${certId}`);
    } catch (error) {
        Toast.error('下载失败');
    }
}

// 证书类型切换
document.addEventListener('DOMContentLoaded', () => {
    const certType = document.getElementById('cert-type');
    if (certType) {
        certType.addEventListener('change', (e) => {
            const iosFields = document.getElementById('ios-cert-fields');
            if (iosFields) {
                iosFields.classList.toggle('hidden', e.target.value !== 'ios');
            }
        });
    }
});

// ============ 设置 ============
async function loadSettings() {
    try {
        const data = await SettingsAPI.get();
        AppState.settings = data;
        
        // 填充表单
        if (data.github) {
            document.getElementById('github-username').value = data.github.username || '';
            // 不显示 token
            if (data.github.configured) {
                document.getElementById('github-connected-indicator').className = 'w-3 h-3 rounded-full bg-green-500';
                document.getElementById('github-status').textContent = '已连接';
            }
        }
        
        if (data.server) {
            document.getElementById('server-host').value = data.server.host || 'localhost';
            document.getElementById('server-port').value = data.server.port || 5000;
            document.getElementById('storage-path').value = data.server.storage_path || './storage';
        }
        
    } catch (error) {
        console.error('加载设置失败:', error);
    }
}

async function saveGitHubSettings() {
    const username = document.getElementById('github-username')?.value;
    const token = document.getElementById('github-token')?.value;
    
    if (!username || !token) {
        Toast.warning('请填写完整的 GitHub 配置');
        return;
    }
    
    const btn = event.target;
    showLoading(btn);
    
    try {
        await SettingsAPI.saveGitHub({ username, token });
        
        document.getElementById('github-connected-indicator').className = 'w-3 h-3 rounded-full bg-green-500';
        document.getElementById('github-status').textContent = '已连接';
        
        Toast.success('GitHub 配置已保存并验证');
        
    } catch (error) {
        Toast.error(error.message || '保存失败');
        document.getElementById('github-connected-indicator').className = 'w-3 h-3 rounded-full bg-red-500';
    } finally {
        hideLoading(btn);
    }
}

async function saveServerSettings() {
    const settings = {
        host: document.getElementById('server-host')?.value,
        port: parseInt(document.getElementById('server-port')?.value),
        storage_path: document.getElementById('storage-path')?.value,
        api_key: document.getElementById('api-key')?.value
    };
    
    try {
        await SettingsAPI.update(settings);
        Toast.success('服务器配置已保存');
    } catch (error) {
        Toast.error(error.message || '保存失败');
    }
}

function toggleTokenVisibility() {
    const input = document.getElementById('github-token');
    const icon = document.getElementById('token-visibility-icon');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fas fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fas fa-eye';
    }
}

function openGitHubTokenGuide() {
    Modal.show('github-guide-modal');
}

// ============ 构建方式切换 ============
document.addEventListener('DOMContentLoaded', () => {
    const buildMethod = document.getElementById('build-method');
    if (buildMethod) {
        buildMethod.addEventListener('change', (e) => {
            const githubConfig = document.getElementById('github-config');
            if (githubConfig) {
                githubConfig.classList.toggle('hidden', e.target.value !== 'github');
            }
        });
    }
});

// ============ 初始化 ============
document.addEventListener('DOMContentLoaded', () => {
    // 初始化主题
    initTheme();
    
    // 加载仪表板数据
    loadDashboard();
    
    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
        // ESC 关闭模态框
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(modal => {
                modal.classList.remove('active');
            });
            document.body.style.overflow = '';
        }
        
        // Ctrl/Cmd + K 打开快速跳转
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            showPage('build');
        }
    });
});

// ============ 导出 ============
window.showPage = showPage;
window.toggleTheme = toggleTheme;
window.toggleSidebar = toggleSidebar;
window.selectPlatform = selectPlatform;
window.handleFileSelect = handleFileSelect;
window.removeFile = removeFile;
window.startBuild = startBuild;
window.loadBuildHistory = loadBuildHistory;
window.refreshHistory = refreshHistory;
window.showBuildDetail = showBuildDetail;
window.showGitHubBuildDetail = showGitHubBuildDetail;
window.cancelBuild = cancelBuild;
window.downloadBuild = downloadBuild;
window.rebuildBuild = rebuildBuild;
window.copyBuildLogs = copyBuildLogs;
window.loadCertificates = loadCertificates;
window.filterCerts = filterCerts;
window.uploadCertificate = uploadCertificate;
window.deleteCert = deleteCert;
window.downloadCert = downloadCert;
window.loadSettings = loadSettings;
window.saveGitHubSettings = saveGitHubSettings;
window.saveServerSettings = saveServerSettings;
window.toggleTokenVisibility = toggleTokenVisibility;
window.openGitHubTokenGuide = openGitHubTokenGuide;
