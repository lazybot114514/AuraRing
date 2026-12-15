# AuraRing — 极轻量精工金属活字块效率轮盘（Windows）

**AuraRing** 是一款完全开源、免硬件绑定、整包仅 **~1.3 MB**（压缩包 **0.39 MB**）的 Windows 桌面效率轮盘工具。  
灵感融合 **Logi Options+ Actions Ring** 的双层效率工作流与 **暖白米色陶瓷 + 3D 矿物金属活字块** 工业美学，用光标原地一甩替代繁琐的快捷键与窗口切换。

---

## 核心特性

- **极致轻量，告别百兆臃肿**：基于 Windows 原生 C# Win32 宿主 + 系统内置 Edge WebView2，`AuraRing.exe` 本体仅 **33 KB**，整包 **1.3 MB**，启动即静默驻留系统托盘，零打扰。
- **点按稳停 + 长按快甩双模式**：
  - **轻点 `Alt + 左键`**：轮盘稳停在鼠标下，从容移动左键点选；
  - **按住 `Alt + 左键` 拖到目标松手**：瞬间触发动作；拖回圆心 `×`、右键、点窗外或按 `Esc` 随时取消；
  - **双层连甩 + 滚轮切盘**：推过外圈（或松手点选）展开二级弧形子轮盘（内置批判性思维「思考动作 `思`」、篇幅控制「回复长度 `长`」、「Explore AI」、「Apps」）；轮盘打开时滚动鼠标滚轮可切换不同场景层。
- **沉稳跟手的物理手感**：
  - 原生 120Hz `pointermove` + GPU `translate3d` 零 React 重渲染指针追踪；
  - **±6° 扇区角度滞回锁** + **出 `62px` / 回 `48px` 双阈值死区** + **进子环 180ms 惯性防误触锁**。
- **所见即所得自由配置台**：
  - 单击右下角托盘图标唤起设置台（关窗自动退回后台）；
  - 支持按当前前台软件自动切换专属轮盘（全局 / VS Code / Premiere Pro / Figma / 自定义应用）；
  - 支持自由定制单字印章 / Emoji / 矢量图标、提示词变量（`{{selection}}`、`{{clipboard}}`、`{{date}}`）、快捷键、启动应用、窗口置顶与全局静音；
  - 支持 `.ring.json` 一键导入/导出配置包，方便社区分享。

---

## 快速使用（Windows 10 / 11 x64）

1. 前往 **Releases** 下载 `AuraRing-Windows-x64.zip` 并解压；
2. 双击 `AuraRing.exe`，程序会静默常驻在右下角系统托盘；
3. 在任意聊天框、编辑器或网页中按 **`Alt + 鼠标左键`** 呼出轮盘；
4. 单击托盘图标打开配置工作台，右键托盘图标可开启**开机自动启动**。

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
