@echo off
chcp 65001 >nul
echo ╔═══════════════════════════════════════════════════════════╗
echo ║                                                           ║
echo ║   🌿 露水凝结与蒸发模拟系统启动脚本                       ║
echo ║                                                           ║
echo ╚═══════════════════════════════════════════════════════════╝
echo.

echo [1/3] 检查依赖...
if not exist "node_modules" (
    echo   → 正在安装依赖...
    call npm install 2>nul
    if errorlevel 1 (
        echo   → 尝试使用yarn...
        call yarn install 2>nul
    )
) else (
    echo   → 依赖已安装
)

echo.
echo [2/3] 启动服务器...
echo   → 服务器将在 http://localhost:3000 启动
echo   → 按 Ctrl+C 停止服务器
echo.

node server.js

pause