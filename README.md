# AuraRing — 极轻量暖白陶瓷精工金属块效率轮盘（Windows）

**AuraRing** 是一款完全开源、免硬件绑定、整包仅 **~1.3 MB**（便携压缩包 **0.4 MB**）的 Windows 桌面效率轮盘工具。  
采用 **暖白米色温润陶瓷 + 3D 矿物金属活字块** 工业美学，用光标原地一甩替代繁琐的快捷键与窗口切换。

<p align="center">
  <img src="./docs/screenshots/live-wheel.png" alt="AuraRing 实时浮层轮盘效果" width="100%" />
</p>

---

## 界面预览

### 1. 所见即所得自由配置工作台
支持按当前前台软件自动切换专属轮盘（全局 / VS Code / Premiere Pro / Figma / 自定义应用），自由定制单字印章、Emoji、矢量图标、多滚轮场景层与 `.ring.json` 配置包导入导出。

<p align="center">
  <img src="./docs/screenshots/studio.png" alt="AuraRing 自由配置工作台" width="100%" />
</p>

### 2. 二级弧形子轮盘（内置批判性思维「思考动作 `思`」）
支持将高频提示词或应用聚合为二级子环，推过外圈或松手展开，一甩直出「最强反驳 / 关键追问 / 重大风险 / 证据缺口 / 财务影响 / 关键假设 / 董事长视角 / 一句话表达」。

<p align="center">
  <img src="./docs/screenshots/subring.png" alt="AuraRing 二级弧形子轮盘" width="100%" />
</p>

---

## 核心特性

- **极致轻量，告别百兆臃肿**：基于 Windows 原生 C# Win32 宿主 + 系统内置 Edge WebView2，`AuraRing.exe` 本体仅 **33 KB**，整包 **1.3 MB**，双击启动静默常驻右下角系统托盘，零弹窗打扰。
- **点按稳停 + 长按快甩双模式**：
  - **轻点 `Alt + 左键`**：轮盘稳停在鼠标下，从容移动左键点选；
  - **按住 `Alt + 左键` 拖到目标松手**：瞬间触发动作；拖回圆心 `×`、右键、点窗外或按 `Esc` 随时取消；
  - **双层连甩 + 滚轮切盘**：推过外圈或松手展开二级弧形子环；轮盘打开时滚动鼠标滚轮可无缝切换不同场景盘。
- **沉稳跟手的物理手感**：
  - 原生 120Hz `pointermove` + GPU `translate3d` 零 React 重渲染指针追踪；
  - **±6° 扇区角度滞回锁** + **出 `62px` / 回 `48px` 双阈值安全区** + **进子环 180ms 惯性防误触锁**。
- **丰富的原生动作支持**：
  - 提示词自动抓取选区/剪贴板（`{{selection}}`、`{{clipboard}}`、`{{date}}`）并无焦点回填；
  - 支持发送组合快捷键、启动本地应用/目录/网页、当前窗口置顶、分屏、全局静音与锁屏。

---

## 快速使用（Windows 10 / 11 x64）

1. 前往 [Releases](https://github.com/lazybot114514/AuraRing/releases) 下载 `AuraRing-Windows-x64.zip` 并解压；
2. 双击 `AuraRing.exe`，程序会静默常驻在右下角系统托盘；
3. 在任意聊天框、编辑器或网页中按 **`Alt + 鼠标左键`** 呼出轮盘；
4. 单击托盘图标打开配置工作台，右键托盘图标可一键开启**开机自动启动**。

---

## 本地开发与一键打包 `.exe`

环境要求：Windows 10/11（自带 .NET Framework 4.8 与 Edge WebView2 运行时）+ Node.js 18+。

```powershell
# 1. 安装前端依赖
npm install

# 2. 浏览器本地开发预览
npm run dev

# 3. 一键编译并打包独立版 AuraRing.exe 与便携 ZIP（自动拉取 WebView2 SDK）
powershell -ExecutionPolicy Bypass -File .\native-win\build-exe.ps1
```

打包产物位于 `release\AuraRing\AuraRing.exe` 及 `release\AuraRing-Windows-x64.zip`。

---

## 开源协议

[MIT License](./LICENSE)
