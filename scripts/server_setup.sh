#!/bin/bash
# =============================================================================
# 跨平台构建工具 - 服务器初始化脚本
#
# 功能：自动安装和配置各平台构建环境
# 支持：Ubuntu 20.04+ / CentOS 7+ / Debian 10+
#
# 使用方法：
#   sudo ./server_setup.sh [--platforms android|harmony|windows|all]
# =============================================================================

set -e

# 配色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查 root 权限
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要 root 权限运行"
        echo "请使用: sudo $0"
        exit 1
    fi
}

# 检测操作系统
detect_os() {
    if [[ -f /etc/os-release ]]; then
        . /etc/os-release
        OS=$ID
        VER=$VERSION_ID
    elif [[ -f /etc/centos-release ]]; then
        OS="centos"
        VER=$(cat /etc/centos-release | grep -oE '[0-9]+\.[0-9]+' | head -1)
    else
        log_error "不支持的操作系统"
        exit 1
    fi
    
    log_info "检测到操作系统: $OS $VER"
}

# 安装基础依赖
install_base_deps() {
    log_info "安装基础依赖..."
    
    if [[ "$OS" == "ubuntu" ]] || [[ "$OS" == "debian" ]]; then
        apt update
        apt install -y \
            curl \
            wget \
            git \
            unzip \
            zip \
            openjdk-17-jdk \
            python3 \
            python3-pip \
            python3-venv \
            nginx \
            certbot \
            || true
    elif [[ "$OS" == "centos" ]] || [[ "$OS" == "rhel" ]]; then
        yum install -y \
            curl \
            wget \
            git \
            unzip \
            zip \
            java-17-openjdk \
            python3 \
            python3-pip \
            nginx \
            || true
    fi
    
    log_success "基础依赖安装完成"
}

# 安装 Android 构建环境
install_android() {
    log_info "安装 Android 构建环境..."
    
    ANDROID_SDK_ROOT="/opt/android-sdk"
    
    if [[ -d "$ANDROID_SDK_ROOT" ]]; then
        log_warn "Android SDK 已安装，跳过"
        return
    fi
    
    # 创建目录
    mkdir -p "$ANDROID_SDK_ROOT/cmdline-tools"
    
    # 下载命令行工具
    cd /tmp
    wget -q "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -O cmdline-tools.zip
    
    # 解压
    unzip -q cmdline-tools.zip
    mv cmdline-tools "$ANDROID_SDK_ROOT/cmdline-tools/latest"
    
    # 设置环境变量
    cat >> /etc/profile.d/android-sdk.sh << 'EOF'
export ANDROID_SDK_ROOT="/opt/android-sdk"
export ANDROID_HOME="$ANDROID_SDK_ROOT"
export PATH="$PATH:$ANDROID_SDK_ROOT/cmdline-tools/latest/bin:$ANDROID_SDK_ROOT/platform-tools"
EOF
    
    chmod +x /etc/profile.d/android-sdk.sh
    source /etc/profile.d/android-sdk.sh
    
    # 安装 SDK 组件
    yes | sdkmanager --licenses > /dev/null 2>&1 || true
    sdkmanager --install \
        "platforms;android-34" \
        "build-tools;34.0.0" \
        "platform-tools" \
        "cmdline-tools;latest"
    
    # 安装 Gradle
    cd /tmp
    wget -q "https://services.gradle.org/distributions/gradle-8.2-bin.zip" -O gradle.zip
    unzip -q gradle.zip
    mv gradle-8.2 /opt/gradle
    ln -sf /opt/gradle/bin/gradle /usr/local/bin/gradle
    
    # 清理
    rm -rf /tmp/cmdline-tools.zip /tmp/gradle.zip /tmp/cmdline-tools
    
    log_success "Android 构建环境安装完成"
}

# 安装鸿蒙构建环境
install_harmony() {
    log_info "安装鸿蒙构建环境..."
    
    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        log_info "安装 Node.js..."
        
        # 安装 nvm
        curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
        
        # 加载 nvm
        export NVM_DIR="$HOME/.nvm"
        [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
        
        # 安装 Node.js
        nvm install 18
        nvm use 18
        nvm alias default 18
        
        # 添加到 bashrc
        cat >> ~/.bashrc << 'EOF'
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
EOF
    fi
    
    # 全局安装 Hvigor
    npm install -g @ohos/hvigor@latest --registry=https://repo.huaweicloud.com/repository/npm/
    
    # 安装 Java（如果尚未安装）
    if ! command -v java &> /dev/null; then
        if [[ "$OS" == "ubuntu" ]] || [[ "$OS" == "debian" ]]; then
            apt install -y openjdk-11-jdk
        elif [[ "$OS" == "centos" ]]; then
            yum install -y java-11-openjdk
        fi
    fi
    
    log_success "鸿蒙构建环境安装完成"
}

# 安装 Windows 构建环境
install_windows() {
    log_info "安装 Windows 构建环境..."
    
    # 注意：Windows SDK 无法在 Linux 上安装
    # 这里提供配置说明和 Wine 方案
    
    log_warn "Windows SDK 无法在 Linux 服务器上安装"
    log_info "可选方案："
    log_info "  1. 使用 Wine 运行 SignTool（部分功能）"
    log_info "  2. 配置远程 Windows 构建机器"
    log_info "  3. 使用云 Windows Server"
    
    # 安装 Wine（可选，仅用于部分工具）
    if ! command -v wine &> /dev/null; then
        if [[ "$OS" == "ubuntu" ]] || [[ "$OS" == "debian" ]]; then
            apt install -y wine64 wine32 || true
        fi
    fi
    
    log_success "Windows 构建环境配置说明已输出"
}

# 配置 Python 环境
setup_python() {
    log_info "配置 Python 环境..."
    
    # 创建虚拟环境
    cd /opt
    python3 -m venv cross-platform-builder
    
    # 激活虚拟环境并安装依赖
    source cross-platform-builder/bin/activate
    
    pip install --upgrade pip
    pip install \
        flask \
        gunicorn \
        flask-cors \
        requests \
        PyYAML \
        python-dotenv \
        redis \
        celery
    
    # 创建启动脚本
    cat > /opt/cross-platform-builder/start.sh << 'EOF'
#!/bin/bash
source /opt/cross-platform-builder/bin/activate
cd /opt/cross-platform-builder
gunicorn -w 4 -b 0.0.0.0:5000 app:app
EOF
    chmod +x /opt/cross-platform-builder/start.sh
    
    log_success "Python 环境配置完成"
}

# 配置 Nginx 反向代理
setup_nginx() {
    log_info "配置 Nginx 反向代理..."
    
    cat > /etc/nginx/sites-available/build-server << 'EOF'
server {
    listen 80;
    server_name _;
    
    client_max_body_size 500M;
    
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # 超时设置
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }
    
    location /downloads/ {
        alias /opt/cross-platform-builder/storage/builds/;
        internal;
    }
}
EOF
    
    # 启用站点
    if [[ -L /etc/nginx/sites-enabled/default ]]; then
        rm /etc/nginx/sites-enabled/default
    fi
    ln -sf /etc/nginx/sites-available/build-server /etc/nginx/sites-enabled/
    
    # 测试并重载
    nginx -t && systemctl reload nginx
    
    log_success "Nginx 配置完成"
}

# 配置 Systemd 服务
setup_systemd() {
    log_info "配置 Systemd 服务..."
    
    cat > /etc/systemd/system/build-server.service << 'EOF'
[Unit]
Description=Cross Platform Build Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/cross-platform-builder
ExecStart=/opt/cross-platform-builder/start.sh
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
    
    systemctl daemon-reload
    systemctl enable build-server
    
    log_success "Systemd 服务配置完成"
}

# 创建目录结构
create_dirs() {
    log_info "创建目录结构..."
    
    mkdir -p /opt/cross-platform-builder/{config,scripts,storage/{builds,certificates,logs}}
    mkdir -p /opt/cross-platform-builder/storage/certificates/{android,harmony,ios,windows}
    
    # 设置权限
    chmod -R 755 /opt/cross-platform-builder
    chmod -R 700 /opt/cross-platform-builder/storage/certificates
    
    log_success "目录结构创建完成"
}

# 防火墙配置
setup_firewall() {
    log_info "配置防火墙..."
    
    if command -v ufw &> /dev/null; then
        ufw allow 22/tcp
        ufw allow 80/tcp
        ufw allow 443/tcp
        ufw --force enable
    elif command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-port=80/tcp
        firewall-cmd --permanent --add-port=443/tcp
        firewall-cmd --reload
    fi
    
    log_success "防火墙配置完成"
}

# 打印环境变量配置
print_env_config() {
    echo ""
    echo "=============================================="
    echo "       环境变量配置（添加到 /etc/environment）"
    echo "=============================================="
    echo ""
    echo "# Android"
    echo "export ANDROID_SDK_ROOT=/opt/android-sdk"
    echo "export ANDROID_HOME=\$ANDROID_SDK_ROOT"
    echo ""
    echo "# Gradle"
    echo "export GRADLE_HOME=/opt/gradle"
    echo "export PATH=\$PATH:\$GRADLE_HOME/bin"
    echo ""
    echo "# Java"
    echo "export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64"
    echo ""
    echo "# DevEco (鸿蒙)"
    echo "export DEVECO_SDK=/opt/deveco-sdk"
    echo "export HVIGOR_HOME=/opt/hvigor"
    echo ""
    echo "# Windows SDK (如需)"
    echo "export WINDOWS_SDK=/opt/windows-sdk"
    echo ""
    echo "=============================================="
    echo ""
}

# 主函数
main() {
    echo ""
    echo "=============================================="
    echo "     跨平台构建工具 - 服务器初始化脚本"
    echo "=============================================="
    echo ""
    
    check_root
    detect_os
    
    # 解析参数
    PLATFORMS="all"
    while [[ $# -gt 0 ]]; do
        case $1 in
            --platforms)
                PLATFORMS="$2"
                shift 2
                ;;
            *)
                shift
                ;;
        esac
    done
    
    # 安装基础依赖
    install_base_deps
    
    # 创建目录
    create_dirs
    
    # 根据平台安装
    if [[ "$PLATFORMS" == "all" ]] || [[ "$PLATFORMS" == *"android"* ]]; then
        install_android
    fi
    
    if [[ "$PLATFORMS" == "all" ]] || [[ "$PLATFORMS" == *"harmony"* ]]; then
        install_harmony
    fi
    
    if [[ "$PLATFORMS" == "all" ]] || [[ "$PLATFORMS" == *"windows"* ]]; then
        install_windows
    fi
    
    # 配置应用
    setup_python
    setup_nginx
    setup_systemd
    setup_firewall
    
    # 打印环境变量
    print_env_config
    
    echo ""
    echo "=============================================="
    echo "            初始化完成！"
    echo "=============================================="
    echo ""
    echo "下一步操作："
    echo "  1. 将项目文件复制到 /opt/cross-platform-builder"
    echo "  2. 配置签名证书到 /opt/cross-platform-builder/storage/certificates/"
    echo "  3. 启动服务: systemctl start build-server"
    echo "  4. 查看状态: systemctl status build-server"
    echo "  5. 访问 Web UI: http://your-server-ip"
    echo ""
}

# 运行
main "$@"
