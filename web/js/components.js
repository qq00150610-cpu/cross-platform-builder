/**
 * UI 组件库
 * 提供可复用的 UI 组件
 */

// ============ Toast 通知 ============
const Toast = {
    show(message, type = 'info', duration = 3000) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast toast-${type} show`;
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, duration);
    },
    
    success(message) {
        this.show(message, 'success');
    },
    
    error(message) {
        this.show(message, 'error', 5000);
    },
    
    warning(message) {
        this.show(message, 'warning');
    },
    
    info(message) {
        this.show(message, 'info');
    }
};

// ============ 模态框 ============
const Modal = {
    show(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    },
    
    hide(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    },
    
    // 带回调的关闭
    hideWithCallback(modalId, callback) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
            if (callback && typeof callback === 'function') {
                callback();
            }
        }
    }
};

// 关闭模态框的全局函数
function showModal(modalId) {
    Modal.show(modalId);
}

function closeModal(modalId) {
    Modal.hide(modalId);
}

// 点击模态框外部关闭
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
        document.body.style.overflow = '';
    }
});

// ============ 平台图标 ============
const PlatformIcons = {
    android: '<i class="fab fa-android text-green-500"></i>',
    ios: '<i class="fab fa-apple text-gray-700 dark:text-gray-300"></i>',
    harmony: '<i class="fas fa-mobile-alt text-blue-500"></i>',
    windows: '<i class="fab fa-windows text-blue-600"></i>',
    
    getIcon(platform) {
        return this[platform] || '<i class="fas fa-cube text-gray-500"></i>';
    }
};

// ============ 状态徽章 ============
const StatusBadge = {
    templates: {
        success: '<span class="status-badge status-success">成功</span>',
        failed: '<span class="status-badge status-failed">失败</span>',
        pending: '<span class="status-badge status-pending">等待中</span>',
        running: '<span class="status-badge status-running">构建中</span>',
        cancelled: '<span class="status-badge bg-gray-100 text-gray-600">已取消</span>',
        in_progress: '<span class="status-badge status-running">运行中</span>',
        queued: '<span class="status-badge status-pending">排队中</span>',
        completed: '<span class="status-badge status-success">已完成</span>',
        waiting: '<span class="status-badge status-pending">等待中</span>',
    },
    
    getBadge(status) {
        return this.templates[status] || `<span class="status-badge bg-gray-100 text-gray-600">${status}</span>`;
    },
    
    // 平台状态到标准状态的映射
    mapPlatformStatus(platform, status) {
        const mapping = {
            android: {
                'BUILD_SUCCESS': 'success',
                'BUILD_FAILED': 'failed',
                'pending': 'pending',
                'running': 'running'
            },
            ios: {
                'completed': 'success',
                'action_required': 'pending',
                'cancelled': 'cancelled',
                'failure': 'failed',
                'in_progress': 'running',
                'queued': 'queued',
                'waiting': 'waiting',
                'requested': 'pending'
            },
            harmony: {
                'SUCCESS': 'success',
                'FAILED': 'failed',
                'pending': 'pending',
                'running': 'running'
            },
            windows: {
                'SUCCESS': 'success',
                'FAILED': 'failed',
                'pending': 'pending',
                'running': 'running'
            }
        };
        
        return (mapping[platform] && mapping[platform][status]) || status;
    }
};

// ============ 构建卡片 ============
const BuildCard = {
    create(build) {
        const card = document.createElement('div');
        card.className = 'card p-4 hover:border-indigo-500 transition-all cursor-pointer';
        card.onclick = () => showBuildDetail(build.id);
        
        const platformIcon = PlatformIcons.getIcon(build.platform);
        const statusBadge = StatusBadge.getBadge(build.status);
        
        card.innerHTML = `
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-3">
                    <div class="text-2xl">${platformIcon}</div>
                    <div>
                        <p class="font-medium">${build.platform.toUpperCase()} 构建</p>
                        <p class="text-xs text-gray-500">${build.id}</p>
                    </div>
                </div>
                ${statusBadge}
            </div>
            <div class="flex items-center justify-between text-sm text-gray-500">
                <span>${formatDate(build.created_at)}</span>
                <span>${build.duration || '-'}</span>
            </div>
        `;
        
        return card;
    },
    
    createRow(build) {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer';
        tr.onclick = () => showBuildDetail(build.id);
        
        tr.innerHTML = `
            <td>
                <div class="flex items-center gap-2">
                    ${PlatformIcons.getIcon(build.platform)}
                    <span class="font-mono text-sm">${build.id.substring(0, 12)}...</span>
                </div>
            </td>
            <td class="capitalize">${build.platform}</td>
            <td>${StatusBadge.getBadge(build.status)}</td>
            <td>${formatDate(build.created_at)}</td>
            <td>${build.duration || '-'}</td>
            <td>
                <div class="flex gap-2">
                    <button class="text-indigo-500 hover:text-indigo-600" onclick="event.stopPropagation(); showBuildDetail('${build.id}')">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${build.status === 'success' ? `
                        <button class="text-green-500 hover:text-green-600" onclick="event.stopPropagation(); downloadBuild('${build.id}')">
                            <i class="fas fa-download"></i>
                        </button>
                    ` : ''}
                    ${build.status === 'running' || build.status === 'pending' ? `
                        <button class="text-red-500 hover:text-red-600" onclick="event.stopPropagation(); cancelBuild('${build.id}')">
                            <i class="fas fa-stop"></i>
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        
        return tr;
    }
};

// ============ 证书卡片 ============
const CertificateCard = {
    create(cert) {
        const card = document.createElement('div');
        card.className = 'card p-6';
        
        const icon = cert.type === 'ios' ? 
            '<i class="fab fa-apple text-blue-600 text-xl"></i>' : 
            '<i class="fas fa-key text-green-600 text-xl"></i>';
        
        const statusClass = cert.status === 'valid' ? 'status-success' : 'status-failed';
        const statusText = cert.status === 'valid' ? '有效' : '已过期';
        
        card.innerHTML = `
            <div class="flex items-start justify-between mb-4">
                <div class="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    ${icon}
                </div>
                <span class="status-badge ${statusClass}">${statusText}</span>
            </div>
            <h4 class="font-semibold mb-1">${cert.name}</h4>
            <p class="text-sm text-gray-500 dark:text-gray-400 mb-3">${cert.type.toUpperCase()} ${cert.type === 'ios' ? 'P12' : 'Keystore'}</p>
            <div class="text-xs text-gray-500 space-y-1">
                <p>类型: ${cert.type === 'ios' ? 'P12' : 'JKS'}</p>
                <p>有效期: ${formatDate(cert.expires_at)}</p>
                <p>创建时间: ${formatDate(cert.created_at)}</p>
            </div>
            <div class="flex gap-2 mt-4">
                <button class="btn-secondary flex-1 text-sm py-2" onclick="downloadCert('${cert.id}')">
                    <i class="fas fa-download mr-1"></i>下载
                </button>
                <button class="btn-secondary flex-1 text-sm py-2 text-red-500" onclick="deleteCert('${cert.id}')">
                    <i class="fas fa-trash mr-1"></i>删除
                </button>
            </div>
        `;
        
        return card;
    }
};

// ============ 进度条 ============
const ProgressBar = {
    create(containerId, label = '进度') {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        container.innerHTML = `
            <div class="mb-2 flex justify-between text-sm">
                <span>${label}</span>
                <span id="${containerId}-percent">0%</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" id="${containerId}-fill" style="width: 0%"></div>
            </div>
        `;
    },
    
    update(containerId, percent) {
        const fill = document.getElementById(`${containerId}-fill`);
        const percentText = document.getElementById(`${containerId}-percent`);
        
        if (fill) fill.style.width = `${percent}%`;
        if (percentText) percentText.textContent = `${percent}%`;
    }
};

// ============ 构建日志查看器 ============
const BuildLogViewer = {
    create(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        container.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <span class="text-sm font-medium">构建日志</span>
                <button onclick="BuildLogViewer.clear('${containerId}')" class="text-sm text-gray-500 hover:text-gray-700">
                    <i class="fas fa-trash-alt mr-1"></i>清除
                </button>
            </div>
            <div class="build-log" id="${containerId}-content">
                <span class="text-gray-500">等待构建开始...</span>
            </div>
        `;
    },
    
    append(containerId, message, type = 'info') {
        const content = document.getElementById(`${containerId}-content`);
        if (!content) return;
        
        // 移除空白提示
        if (content.querySelector('.text-gray-500')) {
            content.innerHTML = '';
        }
        
        const line = document.createElement('div');
        line.className = `log-${type}`;
        
        const timestamp = new Date().toLocaleTimeString();
        line.innerHTML = `<span class="text-gray-500">[${timestamp}]</span> ${this.escapeHtml(message)}`;
        
        content.appendChild(line);
        content.scrollTop = content.scrollHeight;
    },
    
    clear(containerId) {
        const content = document.getElementById(`${containerId}-content`);
        if (content) {
            content.innerHTML = '<span class="text-gray-500">日志已清除</span>';
        }
    },
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// ============ 工具函数 ============

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '-';
    
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    // 小于1天显示相对时间
    if (diff < 86400000) {
        if (diff < 60000) return '刚刚';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    }
    
    // 否则显示日期
    return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 格式化持续时间
function formatDuration(seconds) {
    if (!seconds) return '-';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
        return `${minutes}m ${secs}s`;
    } else {
        return `${secs}s`;
    }
}

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 节流函数
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// 显示加载状态
function showLoading(element) {
    element.disabled = true;
    element.dataset.originalText = element.textContent;
    element.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>加载中...';
}

// 隐藏加载状态
function hideLoading(element) {
    element.disabled = false;
    element.textContent = element.dataset.originalText || element.textContent;
}

// 生成唯一 ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 复制到剪贴板
async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        Toast.success('已复制到剪贴板');
    } catch (err) {
        // 降级方案
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        Toast.success('已复制到剪贴板');
    }
}

// 下载文件
function downloadFile(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ============ 导出模块 ============
window.Toast = Toast;
window.Modal = Modal;
window.showModal = showModal;
window.closeModal = closeModal;
window.PlatformIcons = PlatformIcons;
window.StatusBadge = StatusBadge;
window.BuildCard = BuildCard;
window.CertificateCard = CertificateCard;
window.ProgressBar = ProgressBar;
window.BuildLogViewer = BuildLogViewer;
window.formatDate = formatDate;
window.formatFileSize = formatFileSize;
window.formatDuration = formatDuration;
window.debounce = debounce;
window.throttle = throttle;
window.showLoading = showLoading;
window.hideLoading = hideLoading;
window.generateId = generateId;
window.copyToClipboard = copyToClipboard;
window.downloadFile = downloadFile;
