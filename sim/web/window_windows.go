//go:build windows && win_desktop

package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"time"
	"unsafe"

	webview "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

type timing struct {
	iterations int32
	elapsed    time.Duration
}

var timings = make(chan timing, 1)

func init() {
	*desktop = true
	readMemory = windowsMemory
	systemVersion = fmt.Sprint(windows.RtlGetVersion().BuildNumber)
	desktopWindow = runWindow
	desktopInfo = func(message string) {
		windows.MessageBox(0, windows.StringToUTF16Ptr(message), windows.StringToUTF16Ptr("WoWSims · 性能自测"), windows.MB_ICONINFORMATION)
	}
	desktopError = func(message string) {
		windows.MessageBox(0, windows.StringToUTF16Ptr(message), windows.StringToUTF16Ptr("WoWSims · 熊猫人之谜"), windows.MB_ICONERROR)
	}
	reportTiming = func(n int32, elapsed time.Duration) {
		select {
		case timings <- timing{n, elapsed}:
		default:
		}
	}
}

// The original .syso names its icon group "ID". WebView2's IconId option
// only takes numeric resources, so load both window sizes by name.
func setWindowIcons(hwnd uintptr, user32 *windows.LazyDLL) {
	var module windows.Handle
	if err := windows.GetModuleHandleEx(0, nil, &module); err != nil {
		return
	}
	const (
		wmSetIcon = 0x0080
		imageIcon = 1
		lrShared  = 0x8000
	)
	load := user32.NewProc("LoadImageW")
	send := user32.NewProc("SendMessageW")
	size := user32.NewProc("GetSystemMetrics")
	name := windows.StringToUTF16Ptr("ID")
	// ICON_SMALL uses SM_CXSMICON, ICON_BIG uses SM_CXICON.
	for kind, metric := range []uintptr{49, 11} {
		width, _, _ := size.Call(metric)
		height, _, _ := size.Call(metric + 1)
		icon, _, _ := load.Call(uintptr(module), uintptr(unsafe.Pointer(name)), imageIcon, width, height, lrShared)
		if icon != 0 {
			send.Call(hwnd, wmSetIcon, uintptr(kind), icon)
		}
	}
}

func runWindow(url string) {
	version, err := webviewloader.GetInstalledVersion()
	if err != nil || version == "" {
		desktopError("无法加载 Microsoft Edge WebView2。请安装或修复 WebView2 Evergreen Runtime (x64) 后重新打开。")
		return
	}
	data, err := os.UserCacheDir()
	if err != nil {
		desktopError(err.Error())
		return
	}
	profile := filepath.Join(data, "WoWSims", "MoP", "WebView2")
	if err := os.MkdirAll(profile, 0700); err != nil {
		desktopError(err.Error())
		return
	}
	user32 := windows.NewLazySystemDLL("user32.dll")
	user32.NewProc("SetProcessDpiAwarenessContext").Call(^uintptr(3))
	size := user32.NewProc("GetSystemMetrics")
	width, _, _ := size.Call(0)
	height, _, _ := size.Call(1)
	title := fmt.Sprintf("WoWSims · 熊猫人之谜    |    本地引擎 · %d 线程", runtime.GOMAXPROCS(0))
	view := webview.NewWithOptions(webview.WebViewOptions{
		DataPath: profile, AutoFocus: true,
		WindowOptions: webview.WindowOptions{Title: title, Center: true, Width: uint(width * 9 / 10), Height: uint(height * 9 / 10)},
	})
	if view == nil {
		desktopError("无法创建 WebView2 窗口，请修复 WebView2 运行时。")
		return
	}
	defer view.Destroy()
	setWindowIcons(uintptr(view.Window()), user32)
	done := make(chan struct{})
	defer close(done)
	go func() {
		for {
			select {
			case <-done:
				return
			case t := <-timings:
				line := fmt.Sprintf("%s    |    %d 次模拟 · %.3f 秒", title, t.iterations, t.elapsed.Seconds())
				view.Dispatch(func() { view.SetTitle(line) })
			}
		}
	}()
	view.Init(`document.addEventListener("keydown", e => {
  if (e.ctrlKey && e.key === "1") {e.preventDefault(); location.assign("/mop/");}
  if (e.altKey && e.key === "ArrowLeft") {e.preventDefault(); history.back();}
 });`)
	view.Navigate(url)
	view.Run()
}

// MEMORYSTATUSEX, including the five remaining DWORDLONG fields.
func windowsMemory() (uint64, uint64) {
	var m struct {
		Length, Load     uint32
		Total, Available uint64
		Reserved         [5]uint64
	}
	m.Length = uint32(unsafe.Sizeof(m))
	ok, _, _ := windows.NewLazySystemDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx").Call(uintptr(unsafe.Pointer(&m)))
	if ok == 0 {
		return 0, 0
	}
	return m.Total, m.Available
}
