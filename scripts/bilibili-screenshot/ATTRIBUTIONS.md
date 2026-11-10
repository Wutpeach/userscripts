# 来源与许可

- 截图入口、预览和保存交互参考 [Bilibili Evolved 视频截图组件](https://github.com/the1812/Bilibili-Evolved/tree/master/registry/lib/components/video/player/screenshot)。本脚本独立实现，未复制该组件源码；该项目的许可和发布条件见其 [LICENCE.md](https://github.com/the1812/Bilibili-Evolved/blob/master/LICENCE.md)。本脚本的问题由本仓库处理。
- ZIP STORE 写入逻辑改编自本仓库的[懂车帝 360° 图片助手](../dongchedi-360/dongchedi-360.user.js)，版权属于 dongchedi-360 contributors，采用 [MIT 许可](../dongchedi-360/LICENSE)。该版权和许可文本同时保留在可独立安装的脚本中。
- 相机图标改编自 [Lucide 0.468.0 camera](https://github.com/lucide-icons/lucide/blob/0.468.0/icons/camera.svg)，左右三角形改编自同版本的 [play](https://github.com/lucide-icons/lucide/blob/0.468.0/icons/play.svg)，均采用 [ISC 许可](assets/lucide/LICENSE)。图标从描边改为填充，相机调整镜头留白，左三角形镜像；原始 SVG 与许可文本保存在 `assets/lucide/`，许可文本也包含在安装脚本中。
- [Playwright Core 1.58.2](https://github.com/microsoft/playwright) 和 [JSZip 3.10.1](https://github.com/Stuk/jszip) 仅用于开发测试，不会随用户脚本运行；完整依赖见 package-lock.json。
