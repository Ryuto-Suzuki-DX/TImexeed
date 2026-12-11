import type { AttendanceType } from "@/types/admin/attendanceType";
import type { AttendanceDay } from "@/types/admin/attendanceDay";
import type { AttendanceBreak } from "@/types/admin/attendanceBreak";
import type { AttendanceTransportExpense } from "@/types/admin/attendanceTransportExpense";
import type { HolidayDate } from "@/types/admin/holidayDate";
import type { MonthlyCommuterPass } from "@/types/admin/monthlyCommuterPass";
import type {
  AttendanceBreakViewRow,
  AttendanceTransportExpenseViewRow,
  AttendanceViewRow,
  CommuterPassViewForm,
} from "@/types/admin/attendanceView";
import type {
  UpdateMonthlyAttendanceSaveBreakRequest,
  UpdateMonthlyAttendanceSaveCommuterPassRequest,
  UpdateMonthlyAttendanceSaveDayRequest,
  UpdateMonthlyAttendanceSaveRequest,
  UpdateMonthlyAttendanceSaveTransportExpenseRequest,
} from "@/types/admin/monthlyAttendanceSave";
import {
  buildDayLabel,
  buildWeekdayLabel,
  getDaysInMonth,
  shouldUseNextDay,
  toDateOnly,
  toNullableNumber,
  toNullableString,
  toRfc3339,
  toTimeText,
} from "@/utils/attendance/attendanceDate";

const ACTUAL_WORK_STATUS_NORMAL = "NORMAL";

/*
 * 管理者勤怠 Mapper
 *
 * API型と画面用型の変換をここに集約する。
 *
 * 注意：
 * ・管理者APIでは targetUserId を request に含める
 * ・管理者側では月次申請状態による編集ロックを行わない
 * ・遅刻/早退/欠勤/病欠の旧フラグは保存Requestへ送らない
 * ・予定区分は planAttendanceTypeId
 * ・実績状態は actualWorkStatus
 * ・actualAttendanceTypeId は使わない
 */

/*
 * 祝日一覧から日付ごとの祝日名Mapを作る
 */
function buildHolidayNameMap(holidayDates: HolidayDate[]): Map<string, string> {
  const holidayNameMap = new Map<string, string>();

  holidayDates.forEach((holidayDate) => {
    holidayNameMap.set(toDateOnly(holidayDate.holidayDate), holidayDate.holidayName);
  });

  return holidayNameMap;
}

/*
 * 対象月の日数分、空の画面Rowを作る
 */
export function buildBlankAttendanceViewRows(
  targetYear: number,
  targetMonth: number,
  holidayDates: HolidayDate[] = [],
): AttendanceViewRow[] {
  const daysInMonth = getDaysInMonth(targetYear, targetMonth);
  const rows: AttendanceViewRow[] = [];
  const holidayNameMap = buildHolidayNameMap(holidayDates);

  for (let day = 1; day <= daysInMonth; day += 1) {
    const monthText = String(targetMonth).padStart(2, "0");
    const dayText = String(day).padStart(2, "0");
    const workDate = `${targetYear}-${monthText}-${dayText}`;
    const holidayName = holidayNameMap.get(workDate) ?? null;

    rows.push({
      workDate,
      dayLabel: buildDayLabel(targetMonth, day),
      weekday: buildWeekdayLabel(targetYear, targetMonth, day),

      isHoliday: holidayName !== null,
      holidayName,

      attendanceDayId: null,

      planAttendanceTypeId: 0,
      actualWorkStatus: ACTUAL_WORK_STATUS_NORMAL,
      comment: "",

      commonStartTime: "",
      commonEndTime: "",

      planStartTime: "",
      planEndTime: "",

      actualStartTime: "",
      actualEndTime: "",

      scheduledWorkMinutes: "",

      lateFlag: false,
      earlyLeaveFlag: false,
      absenceFlag: false,
      sickLeaveFlag: false,

      remoteWorkAllowanceFlag: false,

      transportExpenses: [],

      breaks: [],

      isDirty: false,
    });
  }

  return rows;
}

/*
 * 日別勤怠Rowを初期値に戻す
 *
 * 注意：
 * ・API削除は呼ばない
 * ・画面stateだけを初期化する
 * ・このあと月次勤怠全体保存APIでDBへ反映する
 * ・祝日情報は画面表示用なので維持する
 */
export function resetAttendanceViewRow(row: AttendanceViewRow): AttendanceViewRow {
  return {
    ...row,

    attendanceDayId: null,

    planAttendanceTypeId: 0,
    actualWorkStatus: ACTUAL_WORK_STATUS_NORMAL,
    comment: "",

    commonStartTime: "",
    commonEndTime: "",

    planStartTime: "",
    planEndTime: "",

    actualStartTime: "",
    actualEndTime: "",

    scheduledWorkMinutes: "",

    lateFlag: false,
    earlyLeaveFlag: false,
    absenceFlag: false,
    sickLeaveFlag: false,

    remoteWorkAllowanceFlag: false,

    transportExpenses: [],

    breaks: [],

    isDirty: true,
  };
}

/*
 * APIの AttendanceDay を画面Rowへ反映する
 */
export function applyAttendanceDayToViewRow(
  row: AttendanceViewRow,
  attendanceDay: AttendanceDay,
): AttendanceViewRow {
  return {
    ...row,

    attendanceDayId: attendanceDay.id,

    planAttendanceTypeId: attendanceDay.planAttendanceTypeId,
    actualWorkStatus: attendanceDay.actualWorkStatus || ACTUAL_WORK_STATUS_NORMAL,
    comment: attendanceDay.comment ?? "",

    commonStartTime: toTimeText(attendanceDay.planStartAt),
    commonEndTime: toTimeText(attendanceDay.planEndAt),

    planStartTime: toTimeText(attendanceDay.planStartAt),
    planEndTime: toTimeText(attendanceDay.planEndAt),

    actualStartTime: toTimeText(attendanceDay.actualStartAt),
    actualEndTime: toTimeText(attendanceDay.actualEndAt),

    scheduledWorkMinutes:
      attendanceDay.scheduledWorkMinutes === null
        ? ""
        : formatScheduledWorkMinutes(attendanceDay.scheduledWorkMinutes),

    lateFlag: false,
    earlyLeaveFlag: false,
    absenceFlag: false,
    sickLeaveFlag: false,

    remoteWorkAllowanceFlag: attendanceDay.remoteWorkAllowanceFlag,

    isDirty: false,
  };
}

/*
 * 対象月の空Rowに、APIから取得した勤怠一覧と祝日一覧を反映する
 */
export function buildAttendanceViewRows(
  targetYear: number,
  targetMonth: number,
  attendanceDays: AttendanceDay[],
  holidayDates: HolidayDate[] = [],
): AttendanceViewRow[] {
  const blankRows = buildBlankAttendanceViewRows(targetYear, targetMonth, holidayDates);
  const attendanceDayMap = new Map<string, AttendanceDay>();

  attendanceDays.forEach((attendanceDay) => {
    attendanceDayMap.set(toDateOnly(attendanceDay.workDate), attendanceDay);
  });

  return blankRows.map((row) => {
    const attendanceDay = attendanceDayMap.get(row.workDate);

    if (!attendanceDay) {
      return row;
    }

    return applyAttendanceDayToViewRow(row, attendanceDay);
  });
}

/*
 * APIの AttendanceBreak を画面用休憩Rowへ変換する
 */
export function toAttendanceBreakViewRow(attendanceBreak: AttendanceBreak): AttendanceBreakViewRow {
  return {
    id: attendanceBreak.id,
    breakStartTime: toTimeText(attendanceBreak.breakStartAt),
    breakEndTime: toTimeText(attendanceBreak.breakEndAt),
    breakMemo: attendanceBreak.breakMemo ?? "",
    isNew: false,
    isDirty: false,
  };
}

/*
 * 新規休憩Rowを作る
 */
export function buildNewAttendanceBreakViewRow(): AttendanceBreakViewRow {
  return {
    id: null,
    breakStartTime: "",
    breakEndTime: "",
    breakMemo: "",
    isNew: true,
    isDirty: true,
  };
}

/*
 * Row一覧に休憩一覧を反映する
 */
export function attachBreaksToAttendanceViewRows(
  rows: AttendanceViewRow[],
  breakMap: Map<string, AttendanceBreak[]>,
): AttendanceViewRow[] {
  return rows.map((row) => ({
    ...row,
    breaks: (breakMap.get(row.workDate) ?? []).map(toAttendanceBreakViewRow),
  }));
}


/*
 * APIの日別交通費を画面用Rowへ変換する
 */
export function toAttendanceTransportExpenseViewRow(
  attendanceTransportExpense: AttendanceTransportExpense,
): AttendanceTransportExpenseViewRow {
  return {
    id: attendanceTransportExpense.id,
    sortOrder: attendanceTransportExpense.sortOrder,
    transportFrom: attendanceTransportExpense.transportFrom,
    transportTo: attendanceTransportExpense.transportTo,
    transportMethod: attendanceTransportExpense.transportMethod,
    transportAmount: String(attendanceTransportExpense.transportAmount),
    transportMemo: attendanceTransportExpense.transportMemo ?? "",
    isNew: false,
    isDirty: false,
  };
}

/*
 * 新規日別交通費Rowを作る
 */
export function buildNewAttendanceTransportExpenseViewRow(
  sortOrder: number,
): AttendanceTransportExpenseViewRow {
  return {
    id: null,
    sortOrder,
    transportFrom: "",
    transportTo: "",
    transportMethod: "",
    transportAmount: "",
    transportMemo: "",
    isNew: true,
    isDirty: true,
  };
}

/*
 * Row一覧に日別交通費一覧を反映する
 */
export function attachTransportExpensesToAttendanceViewRows(
  rows: AttendanceViewRow[],
  attendanceTransportExpenses: AttendanceTransportExpense[],
): AttendanceViewRow[] {
  const transportExpenseMap = new Map<string, AttendanceTransportExpense[]>();

  attendanceTransportExpenses.forEach((attendanceTransportExpense) => {
    const workDate = toDateOnly(attendanceTransportExpense.workDate);
    const currentItems = transportExpenseMap.get(workDate) ?? [];

    transportExpenseMap.set(workDate, [...currentItems, attendanceTransportExpense]);
  });

  return rows.map((row) => ({
    ...row,
    transportExpenses: (transportExpenseMap.get(row.workDate) ?? [])
      .sort((left, right) => {
        if (left.sortOrder !== right.sortOrder) {
          return left.sortOrder - right.sortOrder;
        }

        return left.id - right.id;
      })
      .map(toAttendanceTransportExpenseViewRow),
  }));
}

/*
 * 月次通勤定期APIレスポンスを画面Formへ変換する
 */
export function buildCommuterPassViewForms(
  monthlyCommuterPasses: MonthlyCommuterPass[],
): CommuterPassViewForm[] {
  return monthlyCommuterPasses.map((monthlyCommuterPass) => ({
    monthlyCommuterPassId: monthlyCommuterPass.id,
    commuterFrom: monthlyCommuterPass.commuterFrom ?? "",
    commuterTo: monthlyCommuterPass.commuterTo ?? "",
    commuterMethod: monthlyCommuterPass.commuterMethod ?? "",
    commuterAmount:
      monthlyCommuterPass.commuterAmount === null ||
      monthlyCommuterPass.commuterAmount === undefined
        ? ""
        : String(monthlyCommuterPass.commuterAmount),
    isNew: false,
    isDirty: false,
  }));
}

/*
 * 月次通勤定期Formを初期値に戻す
 *
 * 注意：
 * ・API削除は呼ばない
 * ・画面stateだけを初期化する
 * ・このあと月次勤怠全体保存APIでDBへ反映する
 */
export function buildNewCommuterPassViewForm(): CommuterPassViewForm {
  return {
    monthlyCommuterPassId: null,
    commuterFrom: "",
    commuterTo: "",
    commuterMethod: "",
    commuterAmount: "",
    isNew: true,
    isDirty: true,
  };
}

export function resetCommuterPassViewForms(): CommuterPassViewForm[] {
  return [];
}

/*
 * 画面用の月次通勤定期Formから月次勤怠全体保存API用Requestを作る
 */
export function buildUpdateMonthlyAttendanceSaveCommuterPassRequest(
  commuterPass: CommuterPassViewForm,
): UpdateMonthlyAttendanceSaveCommuterPassRequest {
  return {
    monthlyCommuterPassId: commuterPass.monthlyCommuterPassId,
    commuterFrom: toNullableString(commuterPass.commuterFrom),
    commuterTo: toNullableString(commuterPass.commuterTo),
    commuterMethod: toNullableString(commuterPass.commuterMethod),
    commuterAmount: toNullableNumber(commuterPass.commuterAmount),
  };
}

/*
 * 画面用休憩Rowから月次勤怠全体保存API用の休憩Requestを作る
 */
export function buildUpdateMonthlyAttendanceSaveBreakRequest(
  workDate: string,
  breakRow: AttendanceBreakViewRow,
): UpdateMonthlyAttendanceSaveBreakRequest {
  const breakEndUsesNextDay = shouldUseNextDay(breakRow.breakStartTime, breakRow.breakEndTime);

  return {
    breakStartAt: toRfc3339(workDate, breakRow.breakStartTime, false) ?? "",
    breakEndAt: toRfc3339(workDate, breakRow.breakEndTime, breakEndUsesNextDay) ?? "",
    breakMemo: toNullableString(breakRow.breakMemo),
  };
}


/*
 * 画面用日別交通費Rowから月次勤怠全体保存API用Requestを作る
 */
export function buildUpdateMonthlyAttendanceSaveTransportExpenseRequest(
  transportExpenseRow: AttendanceTransportExpenseViewRow,
  index: number,
): UpdateMonthlyAttendanceSaveTransportExpenseRequest {
  const transportAmount = Number(transportExpenseRow.transportAmount);

  if (!Number.isFinite(transportAmount) || transportAmount < 0) {
    throw new Error("日別交通費の金額が正しくありません。");
  }

  return {
    attendanceTransportExpenseId: transportExpenseRow.id,
    sortOrder: index + 1,
    transportFrom: transportExpenseRow.transportFrom.trim(),
    transportTo: transportExpenseRow.transportTo.trim(),
    transportMethod: transportExpenseRow.transportMethod.trim(),
    transportAmount: Math.trunc(transportAmount),
    transportMemo: toNullableString(transportExpenseRow.transportMemo),
  };
}

/*
 * APIで保持している「分」を画面表示用の H:MM へ変換する。
 * 例：450分 → 7:30、460分 → 7:40
 */
function formatScheduledWorkMinutes(minutes: number): string {
  const safeMinutes = Math.max(0, Math.trunc(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const remainderMinutes = safeMinutes % 60;

  return `${hours}:${String(remainderMinutes).padStart(2, "0")}`;
}

/*
 * 画面入力の H:MM をAPI送信用の分へ変換する。
 * 例：7:30 → 450分、7:40 → 460分
 *
 * 小数時間（7.5など）は受け付けず、H:MM に統一する。
 */
function toScheduledWorkMinutes(value: string): number | null {
  const trimmedValue = value.trim();

  if (trimmedValue === "") {
    return null;
  }

  const matched = /^(\d+):([0-5]\d)$/.exec(trimmedValue);
  if (!matched) {
    throw new Error('所定労働時間は「7:40」のように時間:分で入力してください。');
  }

  const hours = Number(matched[1]);
  const minutes = Number(matched[2]);

  if (!Number.isInteger(hours) || hours < 0 || hours > 23) {
    throw new Error('所定労働時間は「7:40」のように時間:分で入力してください。');
  }

  return hours * 60 + minutes;
}

/*
 * 画面Rowから月次勤怠全体保存API用の日別勤怠Requestを作る
 */
export function buildUpdateMonthlyAttendanceSaveDayRequest(
  row: AttendanceViewRow,
  selectedPlanType: AttendanceType | null,
): UpdateMonthlyAttendanceSaveDayRequest {
  const breaks = row.breaks.map((breakRow) =>
    buildUpdateMonthlyAttendanceSaveBreakRequest(row.workDate, breakRow),
  );
  const transportExpenses = row.transportExpenses.map((transportExpenseRow, index) =>
    buildUpdateMonthlyAttendanceSaveTransportExpenseRequest(transportExpenseRow, index),
  );

  /*
   * リセット行
   *
   * 注意：
   * ・削除APIは呼ばない
   * ・画面stateを初期値に戻した行を、月次勤怠全体保存APIへ送る
   * ・バックエンド側で planAttendanceTypeId=0 を初期値戻しとして扱う想定
   */
  if (row.planAttendanceTypeId === 0) {
    return {
      workDate: row.workDate,

      planAttendanceTypeId: 0,
      actualWorkStatus: null,
      comment: "",

      commonStartAt: null,
      commonEndAt: null,

      planStartAt: null,
      planEndAt: null,

      actualStartAt: null,
      actualEndAt: null,

      scheduledWorkMinutes: null,

      remoteWorkAllowanceFlag: false,

      transportExpenses: [],

      breaks: [],
    };
  }

  if (!selectedPlanType) {
    throw new Error(`${row.dayLabel} の予定区分を選択してください。`);
  }

  /*
   * 休日だけは予定にも実績にも時間を保存しない。
   * 実績状態は NORMAL として送る。
   */
  if (selectedPlanType.code === "HOLIDAY") {
    return {
      workDate: row.workDate,

      planAttendanceTypeId: row.planAttendanceTypeId,
      actualWorkStatus: ACTUAL_WORK_STATUS_NORMAL,
      comment: row.comment,

      commonStartAt: null,
      commonEndAt: null,

      planStartAt: null,
      planEndAt: null,

      actualStartAt: null,
      actualEndAt: null,

      scheduledWorkMinutes: null,

      remoteWorkAllowanceFlag: false,

      transportExpenses: [],

      breaks: [],
    };
  }

  /*
   * 有給・特別休暇・休職など、予定と実績を同期する区分。
   *
   * 開始/終了ではなく派遣先所定労働時間で扱うため、
   * commonStartAt / commonEndAt は送らない。
   */
  if (selectedPlanType.syncPlanActual) {
    return {
      workDate: row.workDate,

      planAttendanceTypeId: row.planAttendanceTypeId,
      actualWorkStatus: ACTUAL_WORK_STATUS_NORMAL,
      comment: row.comment,

      commonStartAt: null,
      commonEndAt: null,

      planStartAt: null,
      planEndAt: null,

      actualStartAt: null,
      actualEndAt: null,

      scheduledWorkMinutes: toScheduledWorkMinutes(row.scheduledWorkMinutes),

      remoteWorkAllowanceFlag: row.remoteWorkAllowanceFlag,

      transportExpenses,

      breaks: [],
    };
  }

  /*
   * 通常勤務など、予定時間と実績時間を分ける区分。
   *
   * 実績状態が未指定の場合は NORMAL を送る。
   * 遅刻/早退/欠勤/病欠の旧フラグは送らない。
   */
  const planEndUsesNextDay = shouldUseNextDay(row.planStartTime, row.planEndTime);
  const isPreEmployment = selectedPlanType.code === "PRE_EMPLOYMENT";
  const actualEndUsesNextDay = shouldUseNextDay(row.actualStartTime, row.actualEndTime);

  return {
    workDate: row.workDate,

    planAttendanceTypeId: row.planAttendanceTypeId,
    actualWorkStatus: isPreEmployment ? ACTUAL_WORK_STATUS_NORMAL : row.actualWorkStatus || ACTUAL_WORK_STATUS_NORMAL,
    comment: row.comment,

    commonStartAt: null,
    commonEndAt: null,

    planStartAt: toRfc3339(row.workDate, row.planStartTime, false),
    planEndAt: toRfc3339(row.workDate, row.planEndTime, planEndUsesNextDay),

    actualStartAt: isPreEmployment ? null : toRfc3339(row.workDate, row.actualStartTime, false),
    actualEndAt: isPreEmployment ? null : toRfc3339(row.workDate, row.actualEndTime, actualEndUsesNextDay),

    scheduledWorkMinutes: toScheduledWorkMinutes(row.scheduledWorkMinutes),

    remoteWorkAllowanceFlag: isPreEmployment ? false : row.remoteWorkAllowanceFlag,

    transportExpenses: isPreEmployment ? [] : transportExpenses,

    breaks: isPreEmployment ? [] : breaks,
  };
}

/*
 * 月次勤怠画面のstateから月次勤怠全体保存API用Requestを作る
 */
export function buildUpdateMonthlyAttendanceSaveRequest(
  targetUserId: number,
  targetYear: number,
  targetMonth: number,
  commuterPasses: CommuterPassViewForm[],
  attendanceRows: AttendanceViewRow[],
  attendanceTypes: AttendanceType[],
): UpdateMonthlyAttendanceSaveRequest {
  const attendanceDays = attendanceRows.map((row) => {
    const selectedPlanType =
      attendanceTypes.find((attendanceType) => attendanceType.id === row.planAttendanceTypeId) ?? null;

    return buildUpdateMonthlyAttendanceSaveDayRequest(row, selectedPlanType);
  });

  return {
    targetUserId,
    targetYear,
    targetMonth,
    commuterPasses: commuterPasses.map(
      buildUpdateMonthlyAttendanceSaveCommuterPassRequest,
    ),
    attendanceDays,
  };
}
