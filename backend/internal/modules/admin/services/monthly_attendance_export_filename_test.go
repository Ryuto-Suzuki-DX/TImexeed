package services

import "testing"

func TestJoinExportDepartmentNames(t *testing.T) {
	names := map[uint]string{1: "opzt", 2: "DATAXEED", 3: "新所属/大阪"}
	cases := []struct {
		ids        []uint
		unassigned bool
		want       string
	}{
		{[]uint{1}, false, "opzt"},
		{[]uint{2}, false, "DATAXEED"},
		{[]uint{1, 2, 1}, false, "opzt_DATAXEED"},
		{[]uint{1, 2, 3}, false, "opzt_DATAXEED_新所属_大阪"},
		{[]uint{1}, true, "opzt_所属なし"},
		{nil, true, "所属なし"},
	}
	for _, c := range cases {
		if got := joinExportDepartmentNames(c.ids, names, c.unassigned); got != c.want {
			t.Errorf("got %q, want %q", got, c.want)
		}
	}
}
