<#
.SYNOPSIS
    Meeting Recording App - 一键启动脚本
.DESCRIPTION
    自动完成：克隆仓库、安装依赖、后台启动、防白屏轮询检测、打开浏览器
.PARAMETER None
    无参数，直接运行即可
.EXAMPLE
    .\start-meeting-app.ps1
.NOTES
    作者: Auto-generated
    日期: 2026-06-23
#>

#Requires -Version 5.1

# ============================================================
# 全局错误处理：遇到错误时终止脚本
# ============================================================
$ErrorActionPreference = "Stop"

# ============================================================
# 配置区域 - 可根据需要修改以下参数
# ============================================================

# Git 仓库地址
$GitRepoUrl = "https://gitee.com/Emily_0410/meeting-recording-app.git"

# 项目文件夹名称（克隆后的目录名）
$ProjectFolderName = "meeting-recording-app"

# 当前脚本所在目录
$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

# 智能判断项目路径：
#   - 如果脚本放在 meeting-recording-app 目录内，则 ScriptRoot 就是项目目录
#   - 如果脚本放在项目父目录，则需要拼接 ProjectFolderName
if ((Split-Path -Leaf $ScriptRoot) -eq $ProjectFolderName) {
    # 脚本在项目目录内，ScriptRoot 就是项目路径
    $ProjectPath = $ScriptRoot
}
else {
    # 脚本在项目目录外，拼接项目文件夹名
    $ProjectPath = Join-Path $ScriptRoot $ProjectFolderName
}

# 前端客户端目录（Expo 项目所在位置）
$ClientDir = Join-Path $ProjectPath "client"

# 开发服务器地址和端口（Expo Web 默认端口可能变化，这里尝试多个）
$DevServerUrls = @(
    "http://localhost:8081",
    "http://localhost:8082",
    "http://localhost:19000",
    "http://localhost:19006"
)

# 轮询间隔（秒）：每隔多少秒检测一次服务是否就绪
$PollIntervalSeconds = 2

# 最大等待超时时间（秒）：超过此时间仍未就绪则输出警告
$MaxWaitSeconds = 60

# ============================================================
# 辅助函数定义
# ============================================================

function Write-Step {
    <#
    .SYNOPSIS
        输出带颜色的步骤标题
    #>
    param([string]$Message, [string]$Color = "Cyan")
    Write-Host ""
    Write-Host ("=" * 60) -ForegroundColor $Color
    Write-Host "  $Message" -ForegroundColor $Color
    Write-Host ("=" * 60) -ForegroundColor $Color
    Write-Host ""
}

function Write-Info {
    <#
    .SYNOPSIS
        输出信息提示
    #>
    param([string]$Message)
    Write-Host "  [INFO] $Message" -ForegroundColor Gray
}

function Write-Success {
    <#
    .SYNOPSIS
        输出成功提示
    #>
    param([string]$Message)
    Write-Host "  [OK] $Message" -ForegroundColor Green
}

function Write-Warn {
    <#
    .SYNOPSIS
        输出警告提示
    #>
    param([string]$Message)
    Write-Host "  [WARN] $Message" -ForegroundColor Yellow
}

function Write-Error-Msg {
    <#
    .SYNOPSIS
        输出错误提示
    #>
    param([string]$Message)
    Write-Host "  [ERROR] $Message" -ForegroundColor Red
}

function Test-CommandExists {
    <#
    .SYNOPSIS
        检测某个命令行工具是否可用
    #>
    param([string]$Command)
    $exists = Get-Command $Command -ErrorAction SilentlyContinue
    return ($null -ne $exists)
}

function Invoke-CommandWithRetry {
    <#
    .SYNOPSIS
        带重试的命令执行器，用于应对网络不稳定等情况
    .PARAMETER Command
        要执行的命令（ScriptBlock）
    .PARAMETER Description
        命令描述（用于日志输出）
    .PARAMETER MaxRetries
        最大重试次数
    #>
    param(
        [scriptblock]$Command,
        [string]$Description,
        [int]$MaxRetries = 2
    )
    $retry = 0
    while ($retry -le $MaxRetries) {
        try {
            if ($retry -gt 0) {
                Write-Warn "$Description - 重试第 $retry 次..."
            }
            & $Command
            return $true
        }
        catch {
            $retry++
            if ($retry -le $MaxRetries) {
                Write-Warn "$Description 失败: $($_.Exception.Message)"
                Start-Sleep -Seconds 3
            }
            else {
                throw
            }
        }
    }
    return $false
}

# ============================================================
# 主流程开始
# ============================================================

Write-Host ""
Write-Host "  __  __      _   _               ___              _   _             " -ForegroundColor Cyan
Write-Host " |  \/  | ___| |_| |_ ___ _ __   / _ \ _   _  ___| |_(_) ___  _ __  " -ForegroundColor Cyan
Write-Host " | |\/| |/ _ \ __| __/ _ \ '_ \ | | | | | | |/ __| __| |/ _ \| '_ \ " -ForegroundColor Cyan
Write-Host " | |  | |  __/ |_| ||  __/ | | || |_| | |_| | (__| |_| | (_) | | | |" -ForegroundColor Cyan
Write-Host " |_|  |_|\___|\__|\__\___|_| |_| \___/ \__,_|\___|\__|_|\___/|_| |_|" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Meeting Recording App - 一键启动脚本" -ForegroundColor Yellow
Write-Host "  仓库: $GitRepoUrl" -ForegroundColor DarkGray
Write-Host ""

# ============================================================
# 步骤1: 检查项目文件夹是否已存在，不存在则克隆
# ============================================================
Write-Step "步骤 1/4: 检查项目仓库" "Cyan"

# 检查项目目录是否已存在（至少包含 client 子目录才算有效项目）
$ProjectExists = (Test-Path $ProjectPath) -and (Test-Path (Join-Path $ProjectPath "client"))

if ($ProjectExists) {
    Write-Success "项目目录已存在: $ProjectPath"
    Write-Info "跳过 git clone，直接使用现有代码。"
    Write-Info "如需重新克隆，请先手动删除该目录。"
}
else {
    Write-Info "项目目录不存在，正在克隆仓库..."

    # 检查 git 是否可用
    if (-not (Test-CommandExists "git")) {
        Write-Error-Msg "未检测到 git 命令！请先安装 Git for Windows。"
        Write-Error-Msg "下载地址: https://git-scm.com/download/win"
        exit 1
    }

    # 确定克隆目标目录
    # 如果脚本在项目目录内，克隆到脚本的父目录
    if ((Split-Path -Leaf $ScriptRoot) -eq $ProjectFolderName) {
        $CloneTarget = Split-Path -Parent $ScriptRoot
    }
    else {
        $CloneTarget = $ScriptRoot
    }

    # 执行 git clone
    try {
        Write-Info "执行: git clone $GitRepoUrl"
        Push-Location $CloneTarget
        git clone $GitRepoUrl
        Pop-Location
        Write-Success "仓库克隆成功！"
    }
    catch {
        Pop-Location
        Write-Error-Msg "仓库克隆失败: $($_.Exception.Message)"
        Write-Error-Msg "请检查网络连接或仓库地址是否正确。"
        exit 1
    }
}

# 进入项目目录
Set-Location $ProjectPath
Write-Info "当前工作目录: $(Get-Location)"

# ============================================================
# 步骤2: 分析项目类型并安装依赖
# ============================================================
Write-Step "步骤 2/4: 分析项目类型 & 安装依赖" "Cyan"

# 分析项目类型的逻辑：
# - 如果 client/ 目录下有 package.json，说明是 Node.js/Expo 前端项目
# - 如果有 requirements.txt 或 setup.py，说明是 Python 项目
# - 本项目是 Expo + Express.js monorepo，使用 pnpm 管理

$IsNodeProject = $false
$IsPythonProject = $false

# 检查 Node.js 项目特征
if (Test-Path (Join-Path $ClientDir "package.json")) {
    $IsNodeProject = $true
    Write-Info "检测到 Node.js / Expo 项目（client/package.json 存在）"
}

# 检查 Python 项目特征
if ((Test-Path (Join-Path $ProjectPath "requirements.txt")) -or
    (Test-Path (Join-Path $ProjectPath "setup.py"))) {
    $IsPythonProject = $true
    Write-Info "检测到 Python 项目（requirements.txt 或 setup.py 存在）"
}

# 根据项目类型安装依赖
if ($IsNodeProject) {
    # 确定包管理器
    # 本项目 README 明确要求使用 pnpm，优先检测 pnpm
    $PackageManager = "npm"  # 默认

    if (Test-CommandExists "pnpm") {
        $PackageManager = "pnpm"
        Write-Info "检测到 pnpm，将使用 pnpm 安装依赖。"
    }
    elseif (Test-CommandExists "yarn") {
        $PackageManager = "yarn"
        Write-Info "检测到 yarn，将使用 yarn 安装依赖。"
    }
    else {
        Write-Info "使用 npm 安装依赖。"
    }

    # 安装 client 目录下的依赖（核心前端依赖）
    Write-Info "正在安装客户端依赖（$ClientDir）..."
    Write-Info "这可能需要 1-2 分钟，请耐心等待..."

    try {
        Push-Location $ClientDir
        switch ($PackageManager) {
            "pnpm" {
                Invoke-CommandWithRetry -Command { pnpm install } -Description "pnpm install"
            }
            "yarn" {
                Invoke-CommandWithRetry -Command { yarn install } -Description "yarn install"
            }
            default {
                Invoke-CommandWithRetry -Command { npm install } -Description "npm install"
            }
        }
        Pop-Location
        Write-Success "客户端依赖安装完成！"
    }
    catch {
        Pop-Location
        Write-Error-Msg "依赖安装失败: $($_.Exception.Message)"
        Write-Error-Msg "请手动在 $ClientDir 目录下执行 $PackageManager install"
        exit 1
    }
}

if ($IsPythonProject) {
    # 安装 Python 依赖（本项目可能不需要，但保持灵活性）
    Write-Info "安装 Python 依赖..."
    try {
        pip install -r (Join-Path $ProjectPath "requirements.txt")
        Write-Success "Python 依赖安装完成！"
    }
    catch {
        Write-Warn "Python 依赖安装失败: $($_.Exception.Message)"
        Write-Warn "如果项目不需要 Python 依赖，请忽略此警告。"
    }
}

# ============================================================
# 步骤3: 后台启动开发服务器
# ============================================================
Write-Step "步骤 3/4: 启动开发服务器" "Cyan"

Write-Info "正在后台启动 Expo Web 开发服务器..."
Write-Info "启动命令: npx expo start --web --clear"

# 使用 Start-Process 在独立的最小化 cmd 窗口中启动 Expo
# 这样可以避免阻塞当前脚本，同时 Expo 服务在后台持续运行
$StartArgs = "/c", "cd /d `"$ClientDir`" && npx expo start --web --clear"
$ExpoProcess = Start-Process cmd `
    -ArgumentList $StartArgs `
    -PassThru `
    -WindowStyle Minimized

Write-Success "Expo 已在后台启动（进程 ID: $($ExpoProcess.Id)）"
Write-Info "编译需要一定时间，接下来将进行轮询检测..."

# ============================================================
# 步骤4: 防白屏轮询检测 + 自动打开浏览器
# ============================================================
Write-Step "步骤 4/4: 防白屏检测 & 打开浏览器" "Cyan"

<#
    防白屏机制说明：
    1. 项目启动后（如 npx expo start），服务需要编译时间，此时浏览器访问会看到白屏
    2. 本脚本不会立刻打开浏览器，而是通过 HTTP 轮询检测服务是否真正就绪
    3. 轮询逻辑：
       - 每隔 $PollIntervalSeconds 秒向本地服务器地址发送 HTTP GET 请求
       - 如果返回 HTTP 200，说明服务已就绪，立即打开浏览器
       - 如果返回非 200 或其他错误，继续等待
    4. 超时保护：
       - 设置 $MaxWaitSeconds 秒的最大等待时间
       - 超时后输出警告信息，并尝试打开浏览器（用户可手动刷新）
    5. 多端口检测：
       - Expo 可能使用 8081/8082/19000/19006 等端口
       - 脚本会依次尝试这些端口，找到第一个响应的即视为服务就绪
#>

Write-Info "开始轮询检测开发服务器状态..."
Write-Info "轮询间隔: ${PollIntervalSeconds}秒 | 超时时间: ${MaxWaitSeconds}秒"
Write-Info "将依次检测以下地址: $($DevServerUrls -join ', ')"

$ElapsedSeconds = 0
$ServiceReady = $false
$ActiveUrl = ""

# 主轮询循环
do {
    # 每次轮询前等待指定间隔
    Start-Sleep -Seconds $PollIntervalSeconds
    $ElapsedSeconds += $PollIntervalSeconds

    # 尝试所有可能的服务器地址
    foreach ($TestUrl in $DevServerUrls) {
        try {
            # 发送 HTTP GET 请求到目标地址
            # 参数说明：
            #   -UseBasicParsing: 使用基础解析器，避免依赖 IE 引擎，速度更快且更稳定
            #   -TimeoutSec 2: 单次请求超时时间设为 2 秒，防止某个地址长时间无响应拖慢检测
            #   -SkipHttpErrorCheck: 不因非 200 状态码抛异常，由我们手动判断状态码
            $Response = Invoke-WebRequest `
                -Uri $TestUrl `
                -UseBasicParsing `
                -TimeoutSec 2 `
                -SkipHttpErrorCheck

            # 如果返回 HTTP 200，说明服务已完全就绪，可以安全打开浏览器
            if ($Response.StatusCode -eq 200) {
                $ServiceReady = $true
                $ActiveUrl = $TestUrl
                Write-Success "服务已就绪！"
                Write-Success "  地址: $ActiveUrl"
                Write-Success "  状态码: $($Response.StatusCode)"
                Write-Success "  耗时: ${ElapsedSeconds}秒"
                # 找到可用地址后立即跳出内层循环
                break
            }
            else {
                # 服务器响应了但返回非 200 状态码（如 500 内部错误等）
                Write-Warn "$TestUrl 返回状态码 $($Response.StatusCode)，继续等待..."
            }
        }
        catch {
            # 请求完全失败的情况：
            #   - 连接被拒绝（服务未启动）
            #   - DNS 解析失败
            #   - 网络超时
            # 这些情况都说明服务尚未就绪，继续等待即可
            # 不输出日志以避免刷屏，仅每隔 10 秒输出一次状态
        }

        # 如果已经找到可用服务，跳出外层循环
        if ($ServiceReady) { break }
    }

    # 每隔约 10 秒输出一次等待状态，避免终端过于安静
    if (-not $ServiceReady -and ($ElapsedSeconds % 10 -lt $PollIntervalSeconds)) {
        Write-Info "仍在等待服务就绪...（已等待 ${ElapsedSeconds}秒）"
    }

} while (-not $ServiceReady -and $ElapsedSeconds -lt $MaxWaitSeconds)

Write-Host ""

# ============================================================
# 根据检测结果决定下一步操作
# ============================================================

if ($ServiceReady) {
    # 情况1: 服务已就绪，自动在默认浏览器中打开
    Write-Success "开发服务器已完全就绪，正在打开浏览器..."
    Start-Process $ActiveUrl
    Write-Success "浏览器已打开！请开始编辑和调试。"
}
else {
    # 情况2: 超时警告 - 服务在 60 秒内未能就绪
    Write-Error-Msg "=============================================="
    Write-Error-Msg "  警告：服务启动超时！"
    Write-Error-Msg "=============================================="
    Write-Error-Msg "已等待 ${MaxWaitSeconds}秒，仍未检测到服务就绪。"
    Write-Warn ""
    Write-Warn "可能的原因："
    Write-Warn "  1. 端口被占用 - 请检查是否有其他程序占用了 8081/8082 端口"
    Write-Warn "  2. 依赖未完整安装 - 请尝试手动运行: cd client && pnpm install"
    Write-Warn "  3. 编译过程出现错误 - 请查看 Expo 后台窗口的输出日志"
    Write-Warn "  4. 首次编译较慢 - 如果项目较大，首次编译可能需要超过 60 秒"
    Write-Warn ""
    Write-Warn "建议操作："
    Write-Warn "  1. 查看后台 Expo 窗口的输出信息"
    Write-Warn "  2. 手动在 $ClientDir 执行: npx expo start --web --clear"
    Write-Warn "  3. 如有错误，根据错误信息修复后重新运行本脚本"
    Write-Warn ""

    # 即使超时也尝试打开浏览器，用户可手动刷新
    Write-Info "正在尝试打开浏览器（页面可能显示空白，请手动刷新）..."
    Start-Process $DevServerUrls[0]
    Write-Warn "如果页面为空白，请等待编译完成后再手动刷新浏览器。"
}

# ============================================================
# 完成
# ============================================================

Write-Host ""
Write-Host ("=" * 60) -ForegroundColor Green
Write-Host "  脚本执行完毕！" -ForegroundColor Green
Write-Host ("=" * 60) -ForegroundColor Green
Write-Host ""
Write-Info "Expo 开发服务器仍在后台运行（窗口已最小化）。"
Write-Info "关闭方式: 找到最小化的 Expo 命令行窗口，按 Ctrl+C 停止。"
Write-Info "重新启动: 直接运行本脚本即可（.\start-meeting-app.ps1）。"
Write-Host ""
