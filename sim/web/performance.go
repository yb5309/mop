package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"runtime/debug"
	"strconv"
	"time"

	"github.com/wowsims/mop/sim/core"
)

const mib = 1 << 20

var cpuModel = os.Getenv("PROCESSOR_IDENTIFIER")
var systemVersion = os.Getenv("MOP_OS")

var readMemory = func() (uint64, uint64) {
	total, _ := strconv.ParseUint(os.Getenv("MOP_RAM"), 10, 64)
	return total, 0
}

type machine struct {
	Platform, CPU, Version string
	Threads                int
	RAM                    uint64
}

type performanceProfile struct {
	Machine machine
	Workers int
}

func detectMachine() (machine, uint64) {
	total, available := readMemory()
	threads := min(runtime.NumCPU(), runtime.GOMAXPROCS(0))
	if n, err := strconv.Atoi(os.Getenv("MOP_ACTIVE_CPU")); err == nil && n > 0 {
		threads = min(threads, n)
	}
	return machine{runtime.GOOS + "/" + runtime.GOARCH + " " + systemVersion, cpuModel, Version, threads, total}, available
}

// Leave space for the OS, the WebView and other applications. Available
// memory is transient so it limits this launch only, never the cache key.
func (m machine) bounds(available uint64) (int, int64) {
	budget := m.RAM / 4
	if budget == 0 {
		budget = 1024 * mib
	}
	if available > 0 {
		budget = min(budget, available/2)
	}
	budget = max(256*mib, budget)
	if limit := debug.SetMemoryLimit(-1); limit > 0 {
		budget = min(budget, uint64(limit))
	}
	return max(1, min(m.Threads, int(budget/(128*mib)))), int64(budget)
}

func cachedWorkers(file string, m machine) int {
	var profile performanceProfile
	data, err := os.ReadFile(file)
	if err != nil || json.Unmarshal(data, &profile) != nil || profile.Machine != m || profile.Workers < 1 || profile.Workers > m.Threads {
		return 0
	}
	return profile.Workers
}

func calibrate(files fs.FS, threads int) (best int) {
	// Missing or incompatible fixtures must not prevent startup.
	defer func() {
		if err := recover(); err != nil {
			log.Printf("calibration: %v", err)
			best = 0
		}
	}()
	request, err := combatFixture(files)
	if err != nil {
		return 0
	}
	n := int32(min(768, max(48, threads*24)))
	var baseline float64
	sample := func(workers int) time.Duration {
		runtime.GOMAXPROCS(workers)
		req := request(n)
		start := time.Now()
		res := core.RunRaidSimConcurrent(req)
		elapsed := time.Since(start)
		dps := res.GetRaidMetrics().GetDps().GetAvg()
		if res.GetError() != nil || res.GetIterationsDone() != n || !(dps > 0) || math.IsInf(dps, 0) || (baseline > 0 && math.Abs(dps-baseline) > baseline*1e-8) {
			return 0
		}
		baseline = dps
		return elapsed
	}
	// Warm up before timing.
	if sample(threads) == 0 {
		return 0
	}
	fastest := time.Duration(math.MaxInt64)
	previous := 0
	for _, workers := range []int{threads, (3*threads + 3) / 4, (threads + 1) / 2} {
		if workers == previous {
			continue
		}
		previous = workers
		first, second := sample(workers), sample(workers)
		if first == 0 || second == 0 {
			return 0
		}
		if first+second < fastest {
			best, fastest = workers, first+second
		}
	}
	return best
}

func configureDesktop(files fs.FS) {
	m, available := detectMachine()
	normal, _ := m.bounds(0)
	ceiling, limit := m.bounds(available)
	if os.Getenv("GOMEMLIMIT") == "" {
		debug.SetMemoryLimit(limit)
	}
	dir, err := os.UserCacheDir()
	file := ""
	if err == nil {
		file = filepath.Join(dir, "WoWSims", "MoP", "performance-v1.json")
	}
	workers := cachedWorkers(file, m)
	if workers == 0 && ceiling > 1 {
		fmt.Println("TUNING")
		workers = calibrate(files, ceiling)
		if workers > 0 && file != "" && ceiling == normal {
			data, _ := json.Marshal(performanceProfile{m, workers})
			if os.MkdirAll(filepath.Dir(file), 0700) == nil {
				if err := os.WriteFile(file, data, 0600); err != nil {
					log.Print(err)
				}
			}
		}
	}
	if workers == 0 {
		workers = ceiling
	}
	runtime.GOMAXPROCS(min(workers, ceiling))
}
