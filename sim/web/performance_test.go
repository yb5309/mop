package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"runtime/debug"
	"testing"
	"testing/fstest"

	"github.com/wowsims/mop/sim/core"
)

func TestDesktopBounds(t *testing.T) {
	defer debug.SetMemoryLimit(debug.SetMemoryLimit(1 << 60))
	m := machine{Threads: 32, RAM: 8 * 1024 * mib}
	if n, b := m.bounds(0); n != 16 || b != 2048*mib {
		t.Fatal(n, b)
	}
	if n, b := m.bounds(1024 * mib); n != 4 || b != 512*mib {
		t.Fatal(n, b)
	}
	m.Threads = 1
	if n, _ := m.bounds(0); n != 1 {
		t.Fatal(n)
	}
	debug.SetMemoryLimit(64 * mib)
	if n, b := m.bounds(0); n != 1 || b != 64*mib {
		t.Fatal(n, b)
	}
}

func TestDesktopCache(t *testing.T) {
	file := filepath.Join(t.TempDir(), "profile")
	m := machine{CPU: "a", Threads: 8, RAM: 8 * 1024 * mib}
	for _, n := range []int{-1, 0, 6, 9} {
		data, _ := json.Marshal(performanceProfile{m, n})
		if err := os.WriteFile(file, data, 0600); err != nil {
			t.Fatal(err)
		}
		if got := cachedWorkers(file, m); (n == 6 && got != 6) || (n != 6 && got != 0) {
			t.Fatal(n, got)
		}
		changed := m
		changed.CPU = "b"
		if cachedWorkers(file, changed) != 0 {
			t.Fatal("wrong machine")
		}
	}
	if err := os.WriteFile(file, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if cachedWorkers(file, m) != 0 {
		t.Fatal("broken cache")
	}
}

func TestDesktopIconPath(t *testing.T) {
	files := fstest.MapFS{"mop/icons/classicon_warrior.jpg": {}, "mop/icons/inv_misc_key_06.jpg": {}}
	for url, want := range map[string]string{
		"/mop/icons/art/large/INV_MISC_KEY_06.jpg": "inv_misc_key_06.jpg",
		"/mop/icons/art/medium/class_warrior.jpg":  "classicon_warrior.jpg",
		"/mop/icons/missing.jpg":                   "inv_misc_questionmark.jpg",
	} {
		if got := desktopIconPath(files, url); got != "/mop/icons/"+want {
			t.Errorf("%s: got %s", url, got)
		}
	}
}

func TestDesktopCalibration(t *testing.T) {
	defer runtime.GOMAXPROCS(runtime.GOMAXPROCS(0))
	files := fstest.MapFS{}
	if calibrate(files, 2) != 0 {
		t.Fatal("missing fixture")
	}
	if !core.WITH_DB {
		t.Skip("combat fixture requires -tags with_db")
	}
	for name, path := range map[string]string{"gear": "gear_sets/p5_fury_tg.gear.json", "apl": "apls/default.apl.json"} {
		data, err := os.ReadFile("../../ui/specs/warrior/fury/" + path)
		if err != nil {
			t.Fatal(err)
		}
		files["mop/benchmark/"+name+".json"] = &fstest.MapFile{Data: data}
	}
	if n := calibrate(files, 2); n < 1 || n > 2 {
		t.Fatal(n)
	}
}
