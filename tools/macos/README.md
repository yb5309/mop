# WoWSims 熊猫人之谜离线版

在访达中双击仓库根目录的 `WoWSims.app`。可将整个应用移到“应用程序”文件夹。应用已在本机临时签名，适用于这台 Apple 芯片 Mac。无需额外启动服务，也不需要安装开发环境。

- 使用 ⌘1 回到职业首页，⌘[ 后退，⌘] 前进，⌘+ 和 ⌘- 调整缩放，⌘0 恢复默认缩放。
- 关闭窗口或按 ⌘Q 会结束引擎。应用只在本机监听 127.0.0.1 的 39457 端口，固定地址用于保留 WebKit 本地存储。
- 网页版和应用分别保存配置。要迁移角色，在网页中导出 JSON，再在应用中导入。
- 装备提示使用本地数据，显示物品等级、属性、重铸、宝石、附魔和套装效果。套装数据来自 Wowhead 熊猫人之谜中文装备提示（dataEnv=15，locale=4），按套装 ID 保存名称、各部件的不同难度物品 ID 和激活件数。执行 `node tools/macos/tooltip.test.mjs` 可检查全部套装映射及换装高亮。完整的在线说明和外部链接仍需网络。
- 战斗引擎根据 CPU 核心数分配模拟轮次。单次回放只有一轮，无法按轮次并行。批量模拟和属性权重使用项目自带的原生计算路径。

## 从源码构建

先按项目安装说明准备 Go、Node、protoc 和 protoc-gen-go，执行 `make dist/mop/.dirstamp`。还需要 Swift 6、macOS 命令行工具、Python 3 和 Pillow。可通过 PY 指定装有 Pillow 的 Python 解释器。首次打包需要联网下载文件索引与 Font Awesome，并从本机 /Applications/World of Warcraft 的 wow_classic 客户端读取已有的图标。仅在打包时需要这些资源，运行时全部使用应用内的副本。

在仓库根目录执行以下命令，输出到 tmp/mac/WoWSims.app。先退出正在运行的旧版本。

```sh
tools/macos/build.sh
WOWSIMS_DESKTOP_CHECK=1 tmp/mac/WoWSims.app/Contents/MacOS/WoWSims
```

自检用隐藏的 WebKit 窗口打开狂怒战士页面，原生引擎处理属性请求后输出 PASS 并退出。若 25 秒内没有收到响应，会报告超时。重建后可将生成的应用移至需要的位置。应用使用本机签名，修改包内资源后须重新签名。
