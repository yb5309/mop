"""Cross-compile a self-contained native Win11 build from a prepared offline UI."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[2]
os.chdir(root)
resources = Path(sys.argv[1]).resolve()
ui = resources / "dist/mop"
assert (ui / "offline.js").exists() and (ui / "net_worker.js").exists()
assert len(list(ui.glob("*/*/index.html"))) == 34
assert not (ui / "lib.wasm.gz").exists()
out = root / "tmp/windows"
out.mkdir(parents=True, exist_ok=True)
name = "WoWSims-MoP-Win11-x64"
target = dict(os.environ, GOOS="windows", GOARCH="amd64", GOAMD64="v3", CGO_ENABLED="0")

def dependency(module):
    return Path(subprocess.check_output(["go", "list", "-m", "-f", "{{.Dir}}", module], text=True).strip())

# Stage only the web entry point in a temporary package. Leave binary_dist,
# normal CLI builds and the user's installed Mac application untouched.
with tempfile.TemporaryDirectory(dir=out) as directory:
    stage = Path(directory)
    assets = stage / "bundle"
    shutil.copytree(ui, assets / "mop", ignore=shutil.ignore_patterns(".DS_Store"))
    shutil.copyfile("sim/web/dist.go.tmpl", assets / "dist.go")
    # Always use the current shared renderer and translations, even with an older Mac bundle.
    shutil.copyfile("tools/macos/offline.js", assets / "mop/offline.js")
    shutil.copyfile("assets/locales/zh/sets.json", assets / "mop/assets/locales/zh/sets.json")
    shutil.copyfile("assets/locales/zh/details.json", assets / "mop/assets/locales/zh/details.json")
    bench = assets / "mop/benchmark"
    bench.mkdir(exist_ok=True)
    fury = root / "ui/specs/warrior/fury"
    shutil.copyfile(fury / "gear_sets/p5_fury_tg.gear.json", bench / "gear.json")
    shutil.copyfile(fury / "apls/default.apl.json", bench / "apl.json")
    for file in Path("sim/web").glob("*.go"):
        if not file.name.endswith("_test.go"):
            (stage / file.name).write_text(file.read_text().replace(
                'github.com/wowsims/mop/binary_dist',
                'github.com/wowsims/mop/' + assets.relative_to(root).as_posix()))
    shutil.copyfile("assets/favicon_io/icon-windows_amd64.syso", stage / "icon_windows_amd64.syso")
    webview = dependency("github.com/jchv/go-webview2")
    notices = [Path("LICENSE"),resources/"FontAwesome-LICENSE.txt",webview/"LICENSE",
               webview/"webviewloader/sdk/LICENSE.txt",dependency("github.com/jchv/go-winloader")/"LICENSE.md"]
    text = "\n\n".join(f.read_text() for f in notices)
    (assets / "mop/NOTICES.txt").write_text(text)
    pkg = "./" + stage.relative_to(root).as_posix()
    subprocess.run(["go", "vet", "-tags=win_desktop,with_db", pkg], env=target, check=True)
    subprocess.run(["go","build","-trimpath","-tags=win_desktop,with_db",
                    "-ldflags=-s -w -H=windowsgui -X main.Version=Win11-x64",
                    "-o",str(out/(name+".exe")),pkg],env=target,check=True)
    if "--test-host" in sys.argv:
        subprocess.run(["go","build","-trimpath","-tags=win_desktop,with_db","-o",str(out/"test-host"),pkg],check=True)
    with zipfile.ZipFile(root/(name+".zip"),"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
        archive.writestr("性能自测.cmd", '@echo off\r\necho Running 3000 serial and 3000 parallel simulations...\r\nstart "" /wait "%~dp0' + name + '.exe" -benchmark\r\n')
        archive.write(out/(name+".exe"),name+".exe")
        archive.writestr("使用说明.txt",Path("tools/windows/使用说明.txt").read_text().replace("\n","\r\n").encode("utf-8-sig"))
        archive.writestr("NOTICES.txt",text)
