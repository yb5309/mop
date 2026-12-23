// Read the installed client's icon files for an offline, personal build.
package main

import (
	"bufio"
	"fmt"
	"github.com/wowsims/mop/tools/db2tool/tact"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func main() {
	b, e := tact.Open("/Applications/World of Warcraft", "wow_classic")
	if e != nil {
		panic(e)
	}
	f, e := os.Open("tmp/mac/list.csv")
	if e != nil {
		panic(e)
	}
	sc := bufio.NewScanner(f)
	n := 0
	for sc.Scan() {
		id, path, ok := strings.Cut(sc.Text(), ";")
		if !ok || !strings.HasPrefix(path, "interface/icons/") || !strings.HasSuffix(path, ".blp") {
			continue
		}
		i, e := strconv.ParseUint(id, 10, 32)
		if e != nil {
			continue
		}
		data, e := b.OpenFileByFDID(uint32(i))
		if e != nil {
			continue
		}
		if e = os.WriteFile("tmp/mac/blp/"+filepath.Base(path), data, 0644); e != nil {
			panic(e)
		}
		n++
	}
	fmt.Println("local icons:", n)
}
