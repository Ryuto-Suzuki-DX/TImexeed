package repositories

import (
	"errors"

	"timexeed/backend/internal/models"
	"timexeed/backend/internal/results"

	"gorm.io/gorm"
)

type AttendanceDayRepository interface {
	FindAttendanceDays(query *gorm.DB) ([]models.AttendanceDay, results.Result)
	FindAttendanceDay(query *gorm.DB) (models.AttendanceDay, results.Result)
	CreateAttendanceDay(attendanceDay models.AttendanceDay) (models.AttendanceDay, results.Result)
	SaveAttendanceDay(attendanceDay models.AttendanceDay) (models.AttendanceDay, results.Result)
}

/*
 * 従業員用勤怠Repository
 *
 * 役割：
 * ・Builderで作成されたGORMクエリを実行する
 * ・DBへのCreate / Saveを実行する
 * ・Repository内で発生したエラーはRepositoryでcode/message/detailsを作って返す
 *
 * 注意：
 * ・検索条件や業務ルールは作らない
 * ・クエリ作成はBuilderに任せる
 * ・勤怠の更新可否、月次申請状態チェックなどはServiceに任せる
 * ・AttendanceDay は申請状態を持たない
 * ・AttendanceDay は画面表示用メッセージを持たない
 */
type attendanceDayRepository struct {
	db *gorm.DB
}

/*
 * AttendanceDayRepository生成
 */
func NewAttendanceDayRepository(db *gorm.DB) AttendanceDayRepository {
	return &attendanceDayRepository{db: db}
}

/*
 * 勤怠一覧取得
 */
func (repository *attendanceDayRepository) FindAttendanceDays(query *gorm.DB) ([]models.AttendanceDay, results.Result) {
	if query == nil {
		return nil, results.InternalServerError(
			"FIND_ATTENDANCE_DAYS_QUERY_IS_NIL",
			"勤怠一覧の取得に失敗しました",
			nil,
		)
	}

	var attendanceDays []models.AttendanceDay

	if err := query.Find(&attendanceDays).Error; err != nil {
		return nil, results.InternalServerError(
			"FIND_ATTENDANCE_DAYS_FAILED",
			"勤怠一覧の取得に失敗しました",
			err.Error(),
		)
	}

	return attendanceDays, results.OK(
		nil,
		"FIND_ATTENDANCE_DAYS_SUCCESS",
		"",
		nil,
	)
}

/*
 * 勤怠1件取得
 */
func (repository *attendanceDayRepository) FindAttendanceDay(query *gorm.DB) (models.AttendanceDay, results.Result) {
	if query == nil {
		return models.AttendanceDay{}, results.InternalServerError(
			"FIND_ATTENDANCE_DAY_QUERY_IS_NIL",
			"勤怠情報の取得に失敗しました",
			nil,
		)
	}

	var attendanceDay models.AttendanceDay

	if err := query.First(&attendanceDay).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.AttendanceDay{}, results.NotFound(
				"ATTENDANCE_DAY_NOT_FOUND",
				"対象日の勤怠が見つかりません",
				nil,
			)
		}

		return models.AttendanceDay{}, results.InternalServerError(
			"FIND_ATTENDANCE_DAY_FAILED",
			"勤怠情報の取得に失敗しました",
			err.Error(),
		)
	}

	return attendanceDay, results.OK(
		nil,
		"FIND_ATTENDANCE_DAY_SUCCESS",
		"",
		nil,
	)
}

/*
 * 勤怠作成
 */
func (repository *attendanceDayRepository) CreateAttendanceDay(attendanceDay models.AttendanceDay) (models.AttendanceDay, results.Result) {
	if err := repository.db.Create(&attendanceDay).Error; err != nil {
		return models.AttendanceDay{}, results.InternalServerError(
			"CREATE_ATTENDANCE_DAY_FAILED",
			"勤怠の作成に失敗しました",
			err.Error(),
		)
	}

	return attendanceDay, results.OK(
		nil,
		"CREATE_ATTENDANCE_DAY_SUCCESS",
		"",
		nil,
	)
}

/*
 * 勤怠保存
 *
 * 更新・論理削除で使う。
 */
func (repository *attendanceDayRepository) SaveAttendanceDay(attendanceDay models.AttendanceDay) (models.AttendanceDay, results.Result) {
	if attendanceDay.ID == 0 {
		return models.AttendanceDay{}, results.InternalServerError(
			"SAVE_ATTENDANCE_DAY_EMPTY_ID",
			"勤怠情報の保存に失敗しました",
			nil,
		)
	}

	// 勤務区分をPreloadしたモデルをそのままSaveすると、関連モデルの古いIDが
	// 予定区分IDに再適用される可能性がある。関連モデルは保存対象に含めない。
	// mapを使い、ゼロ値・NULLも含め明示的にカラムを更新する。
	updates := map[string]interface{}{
		"work_date":                  attendanceDay.WorkDate,
		"plan_attendance_type_id":    attendanceDay.PlanAttendanceTypeID,
		"actual_work_status":         attendanceDay.ActualWorkStatus,
		"comment":                    attendanceDay.Comment,
		"plan_start_at":              attendanceDay.PlanStartAt,
		"plan_end_at":                attendanceDay.PlanEndAt,
		"actual_start_at":            attendanceDay.ActualStartAt,
		"actual_end_at":              attendanceDay.ActualEndAt,
		"scheduled_work_minutes":     attendanceDay.ScheduledWorkMinutes,
		"remote_work_allowance_flag": attendanceDay.RemoteWorkAllowanceFlag,
		"is_deleted":                 attendanceDay.IsDeleted,
		"deleted_at":                 attendanceDay.DeletedAt,
	}
	tx := repository.db.Model(&models.AttendanceDay{}).
		Where("id = ?", attendanceDay.ID).
		Updates(updates)
	if tx.Error != nil {
		return models.AttendanceDay{}, results.InternalServerError(
			"SAVE_ATTENDANCE_DAY_FAILED",
			"勤怠情報の保存に失敗しました",
			tx.Error.Error(),
		)
	}
	if tx.RowsAffected == 0 {
		return models.AttendanceDay{}, results.NotFound(
			"ATTENDANCE_DAY_NOT_FOUND",
			"更新対象の勤怠が見つかりません",
			nil,
		)
	}
	// DBの実値を再取得し、勤務区分の書き戻しが発生していないか検証する。
	var saved models.AttendanceDay
	if err := repository.db.First(&saved, attendanceDay.ID).Error; err != nil {
		return models.AttendanceDay{}, results.InternalServerError(
			"SAVE_ATTENDANCE_DAY_RELOAD_FAILED",
			"勤怠保存後の更新日時取得に失敗しました",
			err.Error(),
		)
	}
	if saved.PlanAttendanceTypeID != attendanceDay.PlanAttendanceTypeID {
		return models.AttendanceDay{}, results.InternalServerError(
			"SAVE_ATTENDANCE_DAY_TYPE_MISMATCH",
			"保存後の勤務区分が指定値と一致しません",
			map[string]any{"expected": attendanceDay.PlanAttendanceTypeID, "actual": saved.PlanAttendanceTypeID},
		)
	}

	return saved, results.OK(
		nil,
		"SAVE_ATTENDANCE_DAY_SUCCESS",
		"",
		nil,
	)
}
