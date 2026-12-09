/*
 * 管理者 月次手当
 *
 * ユーザーごと・適用期間ごとの手当明細を管理する。
 */

export type SearchMonthlyAllowancesRequest = {
  targetUserId: number | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  allowanceTypeId: number | null;
  includeDeleted: boolean;
  offset: number;
  limit: number;
};

export type MonthlyAllowanceDetailRequest = {
  monthlyAllowanceId: number;
};

export type CreateMonthlyAllowanceRequest = {
  targetUserId: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  allowanceTypeId: number;
  amount: number;
  memo: string;
};

export type UpdateMonthlyAllowanceRequest = {
  monthlyAllowanceId: number;
  targetUserId: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  allowanceTypeId: number;
  amount: number;
  memo: string;
};

export type DeleteMonthlyAllowanceRequest = {
  monthlyAllowanceId: number;
};

export type MonthlyAllowanceResponse = {
  id: number;
  userId: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  allowanceTypeId: number;
  allowanceTypeName: string;
  amount: number;
  memo: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type SearchMonthlyAllowancesResponse = {
  monthlyAllowances: MonthlyAllowanceResponse[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
};

export type MonthlyAllowanceDetailResponse = {
  monthlyAllowance: MonthlyAllowanceResponse;
};

export type CreateMonthlyAllowanceResponse = {
  monthlyAllowance: MonthlyAllowanceResponse;
};

export type UpdateMonthlyAllowanceResponse = {
  monthlyAllowance: MonthlyAllowanceResponse;
};

export type DeleteMonthlyAllowanceResponse = {
  monthlyAllowanceId: number;
};
