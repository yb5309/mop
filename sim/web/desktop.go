package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path"
	"runtime"
	"strings"
	"time"

	dist "github.com/wowsims/mop/binary_dist"
)

var desktop = flag.Bool("desktop", false, "Run the offline desktop UI")

// Standalone Windows builds own their window. The macOS host owns a pipe instead.
var desktopCheck func() bool
var desktopInfo = func(message string) { fmt.Println(message) }
var desktopWindow func(string)
var desktopError = func(message string) { log.Print(message) }
var reportTiming func(int32, time.Duration)

func hasBundledDesktop() bool {
	_, err := fs.Stat(dist.FS, "mop/offline.js")
	return err == nil
}

// A stable loopback origin keeps the app's saved gear across launches. Tell the
// parent only after bind succeeds, never open a different process on that port.
func serveDesktop(host string, parent io.Reader, useFS bool) {
	listener, err := net.Listen("tcp4", host)
	if err != nil {
		desktopError("无法启动本地引擎，请检查是否已打开 WoWSims。\n" + err.Error())
		return
	}
	addr := listener.Addr().String()
	var files fs.FS = dist.FS
	if useFS {
		files = os.DirFS("dist")
	}
	configureDesktop(files)
	srv := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+addr) || strings.HasPrefix(path.Clean(r.URL.Path), "/debug") {
			http.Error(w, "Forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' blob: data:; frame-ancestors 'none'")
		// Old desktop releases cached SVG placeholders for a day. Use a new
		// image URL without changing the origin that stores the user's gear.
		if strings.HasPrefix(r.URL.Path, "/mop/art/assets/") {
			r.URL.Path = strings.Replace(r.URL.Path, "/mop/art/assets/", "/mop/assets/", 1)
		}
		if strings.HasPrefix(r.URL.Path, "/mop/icons/") {
			r.URL.Path = desktopIconPath(files, r.URL.Path)
		}
		http.DefaultServeMux.ServeHTTP(w, r)
		if os.Getenv("WOWSIMS_DESKTOP_CHECK") == "1" && r.URL.Path == "/computeStats" {
			fmt.Println("STATS_READY")
		}
	})}
	if desktopWindow != nil {
		go func() {
			if err := srv.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
				desktopError(err.Error())
			}
		}()
		desktopWindow("http://" + addr + "/mop/")
		srv.Close()
		return
	}
	go func() {
		_, _ = io.Copy(io.Discard, parent)
		listener.Close()
	}()
	fmt.Printf("READY %s %d\n", addr, runtime.GOMAXPROCS(0))
	if err = srv.Serve(listener); err != nil && !errors.Is(err, net.ErrClosed) {
		log.Fatal(err)
	}
}

func desktopIconPath(files fs.FS, urlPath string) string {
	name := strings.ReplaceAll(strings.ToLower(path.Base(urlPath)), " ", "-")
	if strings.HasPrefix(name, "class_") {
		name = "classicon_" + strings.TrimPrefix(name, "class_")
	}
	if info, err := fs.Stat(files, "mop/icons/"+name); err != nil || info.IsDir() {
		name = "inv_misc_questionmark.jpg"
	}
	return "/mop/icons/" + name
}
