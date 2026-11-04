# 哔哩哔哩视频截图

**版本 1.0.2** · [一键安装](https://raw.githubusercontent.com/Wutpeach/userscripts/main/scripts/bilibili-screenshot/bilibili-screenshot.user.js) · [反馈问题](https://github.com/Wutpeach/userscripts/issues)

在 B 站播放器控制栏右侧、画质按钮左边增加截图按钮，将当前视频帧保存为 PNG。交互参考 Bilibili Evolved 的视频截图组件，可预览、复制、保存或批量打包。

## 安装与使用

使用桌面 Chrome / Edge 安装 Tampermonkey 后，点击上方「一键安装」并确认安装。如果浏览器未唤起安装界面，可下载 [bilibili-screenshot.user.js](bilibili-screenshot.user.js)，在 Tampermonkey 的「实用工具」中从文件导入，或在管理面板新建脚本并完整粘贴文件内容。打开或刷新 B 站视频页，等待视频加载后即可使用。

1. 点击播放器右侧画质按钮左边的相机图标，或按 `Ctrl + Alt + C` 截图。
2. 页面右上角显示截图预览，可选择「复制」「保存」或「丢弃」。复制的是 PNG 图片本身，支持粘贴到兼容的应用。
3. 连续截图后可将全部截图打包为 ZIP，或一次丢弃。保存后预览保留，可重复操作；离开页面前有未保存的预览时，浏览器会提示。

截图直接取自视频帧，尺寸等于当前播放流的实际分辨率，不包含网页叠加的弹幕、字幕、播放器控件或其他页面内容。已经烧录在视频画面中的字幕和水印属于视频本身，会保留。截图与打包在浏览器本地完成。

## 适用范围与限制

- 支持使用 B 站 BPX 播放器的视频页面，并为视频、番剧、课程、播放列表和嵌入播放器配置了匹配地址。开发时实际验证的是一个无需登录的普通视频页面；其他页面类型需以实测为准。
- 截图分辨率取决于当前播放清晰度，不代表视频上传时的最高分辨率。视频尚未加载、受保护或浏览器不允许读取画面时会显示失败提示。
- 复制功能需要浏览器支持图片剪贴板及相应权限。截图保存在当前页面内存中，刷新后不会保留。
- 保存由浏览器处理；请在浏览器下载列表确认结果。ZIP 使用 STORE 格式，图片多时会占用较多内存。
- 浏览器原生全屏时预览会移入全屏区域。快捷键在输入框内不触发，可能受浏览器或其他扩展的同一快捷键影响。
- 如果同时启用了 Bilibili Evolved 的截图功能，播放器可能出现两个截图入口。

正式版本配置了 GitHub Raw 更新地址，可在 Tampermonkey 中检查更新。

## 开发与测试

需要 Node.js 22 或更高版本及桌面 Edge。在本目录执行：

```sh
npm ci
npm run check
npm test
```

测试使用 Playwright Core 和 JSZip，默认查找 Windows 常规路径下的 Edge；可通过 `BILIBILI_SCREENSHOT_BROWSER` 指定浏览器可执行文件。测试依赖不进入用户脚本。

## 许可与致谢

本脚本采用 [MIT 许可](LICENSE)，参考项目及复用代码说明见 [ATTRIBUTIONS.md](ATTRIBUTIONS.md)。
