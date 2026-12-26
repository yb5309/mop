package main

import "golang.org/x/sys/unix"

func init() {
	cpuModel, _ = unix.Sysctl("machdep.cpu.brand_string")
}
