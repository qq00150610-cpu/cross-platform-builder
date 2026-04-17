#!/bin/bash
# 打包脚本 - 将项目打包成 zip 文件

set -e

# 项目名称
PROJECT_NAME="跨平台构建工具"
OUTPUT_FILE="${PROJECT_NAME}.zip"

# 切换到父目录（如果需要）
cd "$(dirname "$0")/.."

# 检查是否已存在 zip 文件
if [ -f "$OUTPUT_FILE" ]; then
    echo "删除旧的 zip 文件..."
    rm -f "$OUTPUT_FILE"
fi

# 创建临时目录并复制文件
echo "准备打包..."
TEMP_DIR=$(mktemp -d)
cp -r "./${PROJECT_NAME}" "${TEMP_DIR}/"

# 进入临时目录打包
cd "$TEMP_DIR"
zip -r "${PROJECT_NAME}.zip" "${PROJECT_NAME}"

# 移动到原目录
mv "${PROJECT_NAME}.zip" "../${PROJECT_NAME}/"

# 清理
rm -rf "$TEMP_DIR"

echo "打包完成: ${PROJECT_NAME}/${OUTPUT_FILE}"
ls -lh "${PROJECT_NAME}/${OUTPUT_FILE}"
