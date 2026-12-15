package services

import (
	"sort"
	"strings"
	"timexeed/backend/internal/modules/admin/repositories"
	"timexeed/backend/internal/modules/admin/types"
	"timexeed/backend/internal/results"
	"unicode"
)

// Use the selected department IDs rather than only employees appearing in the workbook.
func (service *monthlyAttendanceSummaryExportService) exportDepartmentSuffix(request types.ExportMonthlyAttendanceSummaryCsvRequest, users []repositories.MonthlyAttendanceSummaryExportUserRecord) (string, results.Result) {
	names := map[uint]string{}
	ids := []uint{}
	unassigned := false
	if request.TargetType == types.MonthlyAttendanceSummaryExportTargetTypeDepartment {
		ids = request.DepartmentIDs
		unassigned = request.IncludeUnassignedDepartment
		departments, result := service.monthlyAttendanceSummaryExportRepository.FindExportDepartments(ids)
		if result.Error {
			return "", result
		}
		for _, department := range departments {
			names[department.ID] = department.Name
		}
		for _, id := range ids {
			if _, ok := names[id]; !ok {
				return "", results.BadRequest("EXPORT_DEPARTMENT_NOT_FOUND", "選択した所属が見つかりません", map[string]any{"departmentId": id})
			}
		}
	} else {
		for _, user := range users {
			if user.DepartmentID == nil || user.DepartmentName == nil {
				unassigned = true
				continue
			}
			id := *user.DepartmentID
			if _, ok := names[id]; !ok {
				ids = append(ids, id)
			}
			names[id] = *user.DepartmentName
		}
		sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
	}
	return joinExportDepartmentNames(ids, names, unassigned), results.OK(nil, "BUILD_EXPORT_DEPARTMENT_SUFFIX_SUCCESS", "", nil)
}

func joinExportDepartmentNames(ids []uint, names map[uint]string, unassigned bool) string {
	parts := []string{}
	seen := map[string]bool{}
	for _, id := range ids {
		name := strings.TrimSpace(strings.Map(func(r rune) rune {
			if unicode.IsControl(r) || strings.ContainsRune(`<>:"/\|?*`, r) {
				return '_'
			}
			return r
		}, names[id]))
		name = strings.TrimRight(name, ". ")
		if name != "" && !seen[name] {
			parts = append(parts, name)
			seen[name] = true
		}
	}
	if unassigned && !seen["所属なし"] {
		parts = append(parts, "所属なし")
	}
	if len(parts) == 0 {
		return "所属なし"
	}
	return strings.Join(parts, "_")
}
