package models

import "time"

/*
 * 〇 月次手当
 *
 * ユーザーごと・適用期間ごとの手当明細を管理する。
 * 適用期間の開始日・終了日を含む。終了日なしは無期限。
 */
type MonthlyAllowance struct {
	ID              uint       `gorm:"primaryKey" json:"id"`
	UserID          uint       `gorm:"not null;index" json:"userId"`
	EffectiveFrom   time.Time  `gorm:"type:date;not null;index" json:"effectiveFrom"`
	EffectiveTo     *time.Time `gorm:"type:date;index" json:"effectiveTo"`
	AllowanceTypeID uint       `gorm:"not null;index" json:"allowanceTypeId"`
	Amount          int        `gorm:"not null;default:0" json:"amount"`
	Memo            string     `gorm:"type:text" json:"memo"`
	IsDeleted       bool       `gorm:"not null;default:false;index" json:"isDeleted"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`
	DeletedAt       *time.Time `json:"deletedAt"`
}
