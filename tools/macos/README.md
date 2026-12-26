# 本地战斗模拟器（非官方桌面修改版）

支持 macOS 14 及以上 Intel 和 Apple 芯片，Windows 11 x64 需要系统 WebView2 运行时。两端使用 127.0.0.1:39457，只能同时启动一个实例。关闭窗口会结束引擎。使用 ⌘1 或 Ctrl+1 回到首页。跨系统迁移角色时使用界面导出和导入 JSON。

## 首次运行

启动时读取本机系统、处理器、可用线程和物理内存，Windows 还检查当时的可用内存。使用固定种子的狂怒战士单目标场景预热，比较线程上限的 100%、75%、50%（向上取整、去重），每组两次，校验轮数和 DPS 后选总耗时最短的一组。只有一个可用线程时跳过。标题栏显示选定线程数。单轮战斗无法拆分，批量配装及重铸共享并行预算。Windows 的独立自测命令按运行时可用并发测量，可能与应用选定的线程数不同。

默认 Go 内存软上限取物理内存的四分之一，Windows 同时参考可用内存的一半。未知容量时按 1 GiB 预算，最低 256 MiB，每个并发按 128 MiB 估算。软上限不包含 WebView，不能保证进程峰值。保留外部设置的 GOMEMLIMIT 和 GOMAXPROCS 限制。机器繁忙、节能或过热会影响测速，测速结果只代表该场景。

缓存只保存在本机。系统版本、架构、CPU 标识、可用线程数、总内存或引擎版本变化会触发重测。读取失败会重新测量，测速失败会回退到资源预算允许的并发数。临时内存紧张时限制当次并发。关闭应用后删除以下文件即可手动重测，不影响角色。

- Mac 端为 `~/Library/Caches/WoWSims/MoP/performance-v1.json`
- Windows 端为 `%LOCALAPPDATA%\WoWSims\MoP\performance-v1.json`

## 构建和自检

先按项目说明配置 Go、Node、protoc 和 protoc-gen-go，准备数据库并执行 `make dist/mop/.dirstamp`。还需 Swift 6、macOS 命令行工具、Python 3。首次准备 Font Awesome 和图标索引时需要联网。若 tmp/mac/icons 没有图标缓存，构建脚本从 /Applications/World of Warcraft 的 wow_classic 客户端读取图标，并使用带 Pillow 的 Python 解释器转换（可用 PY 指定）。由仓库根目录运行，构建前关闭测试版。

```sh
tools/macos/build.sh
WOWSIMS_DESKTOP_CHECK=1 tmp/mac/desktop/WoWSims.app/Contents/MacOS/WoWSims
python3 tools/windows/build.py
```

Mac 隐藏窗口自检会加载狂怒战士并等待原生属性接口返回 PASS。Mac 构建仅做临时签名，公开分发前还需要处理 Developer ID 签名与公证。旧的 build-mini.sh 也生成同一通用版。Windows 交叉编译复用上述桌面资源，输出到 tmp/windows，需在 Windows 上另行验证。

## 分发前核对

桌面版内置本地图标、职业背景、字体、中文装备和套装提示。打包时检查两个数据库中的图标引用，并核对背景、字体与提示数据。运行时使用独立图片路径绕过旧版文字色块缓存，不改变角色存储地址。可运行 `node tools/macos/tooltip.test.mjs` 检查套装提示。首页提供上游链接和 NOTICES.txt。

开源协议不覆盖所有第三方内容。尚需核实图标、背景、字体、数据库及其编译进引擎的副本、中文名称和翻译、套装映射、游戏相关商标及商品宣传的许可范围，保存许可和来源记录。原始套装和物品提示包含来自 Wowhead 的数据。没有明确商业分发依据的内容应先替换或取得授权。参阅 [上游许可](../../LICENSE) 和 [暴雪商标使用条款](https://www.blizzard.com/en-us/legal/574308ba-d8db-44e9-bc64-76173f84a57e/blizzard-entertainment-logo-and-trademark-guidelines)。
