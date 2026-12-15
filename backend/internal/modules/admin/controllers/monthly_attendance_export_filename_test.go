package controllers

import (
	"mime"
	"testing"
)

func TestMonthlyAttendanceExportContentDisposition(t *testing.T) {
	for _, name := range []string{"202612_給与詳細_opzt.xlsx", "202612_勤務表_opzt_DATAXEED.xlsx", "202612_勤務表_新 所属.xlsx", "monthly_attendance_summary_2026_12.csv", "202612_給与詳細_opzt.csv", "202612_給与詳細_DATAXEED.csv", "202612_給与詳細_opzt_DATAXEED.csv", "202612_給与詳細_新 所属.csv"} {
		header := monthlyAttendanceExportContentDisposition(name)
		kind, params, err := mime.ParseMediaType(header)
		if err != nil || kind != "attachment" || params["filename"] != name {
			t.Errorf("%q: header=%q, params=%v, err=%v", name, header, params, err)
		}
	}
}
