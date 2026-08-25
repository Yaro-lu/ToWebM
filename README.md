# ToWebM

![Platform](https://img.shields.io/badge/platform-Windows-0078D6)
![After Effects](https://img.shields.io/badge/After%20Effects-ScriptUI-9999FF)
![Codec](https://img.shields.io/badge/WebM-VP9%20Alpha-5A9E3F)
![License](https://img.shields.io/badge/license-Unlicense-green)

在 Windows 上快速生成带透明通道的 WebM（VP9 Alpha）。项目提供两种使用方式：

- **After Effects 可停靠面板**：选择当前合成，一键渲染并转换为透明 WebM。
- **拖拽 BAT**：把已经带 Alpha 的 AVI 拖到批处理文件上直接转换。

> 本项目不打包 FFmpeg。请自行安装或选择现有的 `ffmpeg.exe`。

## 文件说明

| 文件 | 用途 |
|---|---|
| [`AE插件 透明WebM导出.jsx`](./AE插件%20透明WebM导出.jsx) | After Effects ScriptUI 面板 |
| [`AVI_to_Transparent_WebM.bat`](./AVI_to_Transparent_WebM.bat) | AVI 拖拽转换工具 |
| `LICENSE` | Unlicense 许可证 |

## 功能对比

| 功能 | AE 面板 | BAT |
|---|:---:|:---:|
| 当前合成一键导出 | ✅ | — |
| 拖拽 AVI 转换 | — | ✅ |
| VP9 WebM | ✅ | ✅ |
| 保留 Alpha 透明通道 | ✅ | ✅ |
| 质量档位 | CRF 20 / 28 / 34 | 固定 CRF 28 |
| 自定义保存位置 | ✅ | 与 AVI 同目录 |
| 完成后打开文件夹 | ✅ | — |
| 自动寻找 FFmpeg | ✅ | ✅ |
| 提供 FFmpeg 下载入口 | ✅ | — |

## 环境要求

- Windows 10 或更高版本
- FFmpeg，且包含 `libvpx-vp9`
- 使用 AE 面板时，需要 Adobe After Effects 和 ExtendScript / ScriptUI 支持

FFmpeg 下载：

- [FFmpeg 官方下载页](https://ffmpeg.org/download.html)
- [gyan.dev Windows builds](https://www.gyan.dev/ffmpeg/builds/)
- [Windows Essentials ZIP 直接下载](https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip)

下载并解压后，需要选择或使用：

```text
ffmpeg-版本号-essentials_build\bin\ffmpeg.exe
```

## 使用 AE 面板

### 1. 允许脚本访问文件

在 After Effects 中打开：

```text
编辑 → 首选项 → 脚本和表达式
```

启用：

```text
允许脚本写入文件和访问网络
```

### 2. 临时运行

在 AE 中选择：

```text
文件 → 脚本 → 运行脚本文件…
```

然后选择 `AE插件 透明WebM导出.jsx`。面板会以浮动窗口运行，不需要安装。

### 3. 安装为可停靠面板

把 JSX 文件复制到当前 AE 版本的面板目录：

```text
C:\Program Files\Adobe\Adobe After Effects <版本>\Support Files\Scripts\ScriptUI Panels\
```

例如 AE 2024：

```text
C:\Program Files\Adobe\Adobe After Effects 2024\Support Files\Scripts\ScriptUI Panels\
```

重启 AE，然后从“窗口”菜单打开 `AE插件 透明WebM导出`。

### 4. 导出 WebM

1. 在项目面板或时间线中选中一个合成。
2. 选择输出位置。
3. 选择质量档位：
   - 高清：CRF 20
   - 推荐：CRF 28
   - 小体积：CRF 34
4. 保持“保留透明通道”开启。
5. 点击“一键导出 WebM”。

面板的处理流程：

```text
当前合成
  → AE 渲染 RGB + Alpha 临时 AVI
  → FFmpeg 编码 VP9 Alpha WebM
  → 验证输出
  → 删除临时文件
```

面板不会携带 FFmpeg。它会尝试寻找系统中现有的 `ffmpeg.exe`；未找到时，可以手动选择或打开下载入口。

## 使用 BAT

### FFmpeg 的放置方式

任选一种：

1. 将 FFmpeg 的 `bin` 目录加入系统 `PATH`；或
2. 把 `ffmpeg.exe` 放在 `AVI_to_Transparent_WebM.bat` 同一目录。

### 转换方法

把带 Alpha 的 AVI 文件拖到：

```text
AVI_to_Transparent_WebM.bat
```

脚本会在 AVI 所在目录生成：

```text
原文件名_alpha.webm
```

BAT 使用的主要参数：

```text
-c:v libvpx-vp9
-pix_fmt yuva420p
-crf 28
-b:v 0
-auto-alt-ref 0
```

## 透明通道说明

输入内容必须本身带有真实 Alpha 通道。本项目只能保留已有透明信息，不能自动把黑色或其他纯色背景抠成透明。

在 AE 中请避免添加覆盖整个画面的背景图层，并确保中间输出模块使用：

```text
通道：RGB + Alpha
颜色：Straight (Unmatted) / 直接（无遮罩）
```

部分播放器不支持 WebM Alpha，播放时可能显示为黑色背景。这不一定表示文件丢失了透明通道，请在支持 WebM Alpha 的浏览器、软件或目标平台中确认。

## 常见问题

### 面板没有出现在“窗口”菜单

- 检查 JSX 是否放入了 `Scripts\ScriptUI Panels`。
- 确认使用的是当前 AE 版本对应的安装目录。
- 复制文件后完全重启 AE。

### 提示找不到 FFmpeg

- 点击面板中的选择按钮。
- 选择解压目录下的 `bin\ffmpeg.exe`，不要只选择 `bin` 文件夹。
- 或将 FFmpeg 的 `bin` 目录加入系统 `PATH`。

### 导出的 WebM 没有透明效果

- 确认原始 AVI 或 AE 合成确实包含透明区域。
- 确认没有背景图层覆盖画面。
- 确认 AE 输出模块为 `RGB + Alpha` 和 `Straight (Unmatted)`。
- 换一个支持 WebM Alpha 的播放器或平台检查。

### 输出边缘有黑边

通常是 Alpha 预乘方式不正确。请在 AE 输出模块中使用 `Straight (Unmatted)`，不要使用带黑色遮罩的 Premultiplied 输出。

## 建议的仓库结构

```text
ToWebM/
├─ AE插件 透明WebM导出.jsx
├─ AVI_to_Transparent_WebM.bat
├─ README.md
└─ LICENSE
```

## 许可证

本项目脚本采用 [Unlicense](./LICENSE) 发布。

FFmpeg 不包含在本仓库中，并受其自身许可证约束。Adobe After Effects 是 Adobe 的产品，本项目与 Adobe 没有隶属或官方合作关系。

