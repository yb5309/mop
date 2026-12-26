package main

import (
	"flag"
	"fmt"
	"io/fs"
	"math"
	"runtime"
	"time"

	dist "github.com/wowsims/mop/binary_dist"
	"github.com/wowsims/mop/sim/core"
	p "github.com/wowsims/mop/sim/core/proto"
)

var benchmark = flag.Bool("benchmark", false, "Check serial and parallel combat simulations")

func init() {
	desktopCheck = func() bool {
		if !*benchmark {
			return false
		}

		msg, err := measureCombat()
		if err != nil {
			desktopError("自测失败：" + err.Error())
		} else {
			desktopInfo(msg)
		}
		return true
	}
}

func measureCombat() (string, error) {
	request, err := combatFixture(dist.FS)
	if err != nil {
		return "", err
	}
	const n = 3000
	var serial time.Duration
	var baseline float64
	for _, parallel := range []bool{false, true} {
		req := request(n)
		run := core.RunRaidSim
		if parallel {
			run = core.RunRaidSimConcurrent
		}
		start := time.Now()
		res := run(req)
		elapsed := time.Since(start)
		if res.Error != nil {
			return "", fmt.Errorf("%s", res.Error.Message)
		}
		dps := res.GetRaidMetrics().GetDps().GetAvg()
		if res.IterationsDone != n || !(dps > 0) || math.IsInf(dps, 0) {
			return "", fmt.Errorf("结果无效，完成 %d 次，DPS %.3f", res.IterationsDone, dps)
		}
		if !parallel {
			serial, baseline = elapsed, dps
			continue
		}
		if math.Abs(baseline-dps) > 1e-8*baseline {
			return "", fmt.Errorf("串行 DPS %.6f 与并行 DPS %.6f 不符", baseline, dps)
		}
		return fmt.Sprintf("狂暴战单目标 · 每组 %d 次 · 校验通过\n可用逻辑处理器 %d\n串行 %.3f 秒\n多核 %.3f 秒\n加速 %.2f 倍\n平均 DPS %.2f", n, runtime.GOMAXPROCS(0), serial.Seconds(), elapsed.Seconds(), serial.Seconds()/elapsed.Seconds(), dps), nil
	}
	return "", fmt.Errorf("未完成测试")
}

func combatFixture(files fs.FS) (func(int32) *p.RaidSimRequest, error) {
	gear, err := fs.ReadFile(files, "mop/benchmark/gear.json")
	if err != nil {
		return nil, err
	}
	apl, err := fs.ReadFile(files, "mop/benchmark/apl.json")
	if err != nil {
		return nil, err
	}
	return func(n int32) *p.RaidSimRequest {
		player := &p.Player{Class: p.Class_ClassWarrior, Race: p.Race_RaceTroll, TalentsString: "133133",
			Equipment: core.EquipmentSpecFromJsonString(string(gear)), Rotation: core.APLRotationFromJsonString(string(apl)),
			Spec: &p.Player_FuryWarrior{FuryWarrior: &p.FuryWarrior{Options: &p.FuryWarrior_Options{ClassOptions: &p.WarriorOptions{}}}}}
		return &p.RaidSimRequest{Raid: core.SinglePlayerRaidProto(player, &p.PartyBuffs{}, &p.RaidBuffs{}, &p.Debuffs{}),
			Encounter: core.MakeSingleTargetEncounter(0), SimOptions: &p.SimOptions{Iterations: n, RandomSeed: 101}}
	}, nil
}
