package migrations

import (
	"fmt"
	"timexeed/backend/internal/models"

	"gorm.io/gorm"
)

/*
 * DBマイグレーション
 *
 * テーブル構造をDBへ反映する
 */
func RunMigrations(db *gorm.DB) error {
	// 既存の年月方式は手動SQLで移行する。AutoMigrateで旧データを変更しない。
	if db.Migrator().HasTable(&models.MonthlyAllowance{}) &&
		(db.Migrator().HasColumn(&models.MonthlyAllowance{}, "target_year") || db.Migrator().HasColumn(&models.MonthlyAllowance{}, "target_month")) {
		return fmt.Errorf("monthly_allowances: apply the manual period migration before running AutoMigrate")
	}
	return db.AutoMigrate(
		&models.Department{},
		&models.User{},
		&models.UserSalaryDetail{},
		&models.AllowanceType{},
		&models.MonthlyAllowance{},
		&models.SharedDocumentDriveFolder{},
		&models.AttendanceType{},
		// comment is added manually in production before deploying the new code.
		&models.AttendanceDay{},
		&models.AttendanceTransportExpense{},
		&models.AttendanceBreak{},
		&models.MonthlyCommuterPass{},
		&models.PaidLeaveUsage{},
		&models.MonthlyAttendanceRequest{},
		&models.Notification{},
		&models.NotificationReminder{},
		&models.HolidayDate{},
		&models.ExternalStorageLink{},
		&models.ApiOperationLog{},
		&models.PersonalInformationDriveFolder{},
		&models.Expense{},
		&models.AttendanceRealtimeEvent{},
	)
}
