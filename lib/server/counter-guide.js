import { can } from "../duties.js";
import { localDay, midnightOf } from "../roster.js";
import { ledgerSummary } from "./ledger.js";

export async function dayChecks(db, day) {
  const start = new Date(midnightOf(day)).toISOString();
  const end = new Date(midnightOf(day, 1)).toISOString();
  const result = await db
    .prepare(
      `SELECT unapproved,unmatched,missing,
    EXISTS(SELECT 1 FROM daily_closes WHERE day=?) locked,
    EXISTS(SELECT 1 FROM till WHERE closure IS NULL AND stamp<?) drawer,
    EXISTS(SELECT 1 FROM bookings WHERE shift_id IS NULL AND payment_method='cash'
      AND seller_id IS NOT NULL AND total>0 AND paid_at<?) orders,
    (SELECT count(*) FROM cash_closures c WHERE expected!=counted AND date(closed_at,'+7 hours')=?
      AND NOT EXISTS(SELECT 1 FROM signoffs WHERE closure=c.id)) gaps
    FROM (${ledgerSummary})`,
    )
    .bind(day, end, end, day, start, end)
    .first();
  const problems = [];
  if (result.locked) problems.push("Ngày này đã khóa sổ.");
  if (result.drawer || result.orders)
    problems.push("Còn quỹ hoặc đơn tiền mặt chưa chốt đến hết ngày này.");
  if (result.gaps) problems.push(result.gaps + " ca lệch quỹ chưa xác nhận.");
  if (result.unapproved)
    problems.push(result.unapproved + " phiếu chi chưa duyệt.");
  if (result.unmatched)
    problems.push("Còn tiền vào chưa đối soát trong Thanh toán SePay.");
  if (result.missing)
    problems.push(
      "Có đơn đã trả tiền thiếu thời điểm thanh toán. Cần kiểm tra dữ liệu.",
    );
  return problems;
}

export async function guideInfo(user, list) {
  const manager = can(user, "shift"),
    sales = can(user, "sales"),
    day = localDay();
  const from = new Date(midnightOf(day)).toISOString(),
    to = new Date(midnightOf(day, 1)).toISOString();
  const summary = (
    await list(
      `SELECT
    (SELECT count(*) FROM roster WHERE (? OR worker=?) AND start<? AND finish>?) planned,
    (SELECT count(*) FROM till WHERE (? OR worker=?) AND kind='opening' AND closure IS NULL) opened,
    (SELECT count(*) FROM cash_closures WHERE (? OR seller_id=?) AND closed_at>=? AND closed_at<?) closed,
    (SELECT count(*) FROM roster WHERE (? OR worker=?) AND start<? AND finish>?
      AND NOT EXISTS(SELECT 1 FROM attendance WHERE plan=roster.id AND departure IS NOT NULL)) remaining`,
      +manager,
      user.id,
      to,
      from,
      +manager,
      user.id,
      +manager,
      user.id,
      from,
      to,
      +manager,
      user.id,
      to,
      new Date().toISOString(),
    )
  )[0];
  if (manager) {
    const [pending] = await list(
      `SELECT
    EXISTS(SELECT 1 FROM till t WHERE closure IS NULL AND NOT EXISTS(SELECT 1 FROM till o WHERE o.worker=t.worker AND o.kind='opening' AND o.closure IS NULL)) unsettled,
    (SELECT count(*) FROM handovers h JOIN cash_closures c ON c.id=h.closure WHERE c.closed_at>=? AND c.closed_at<? AND h.accepted IS NULL) waiting`,
      from,
      to,
    );
    Object.assign(summary, pending);
    if (
      user.role === "admin" &&
      summary.closed &&
      !summary.opened &&
      !summary.remaining
    ) {
      summary.unmatched = (
        await list(`SELECT unmatched FROM (${ledgerSummary})`, from, to)
      )[0].unmatched;
    }
  }
  const cash = can(user, "sales", "shift", "finance")
    ? (
        await list(
          "SELECT expected,orders,moves FROM drawer WHERE id=?",
          user.id,
        )
      )[0]
    : null;
  const recipients = sales
    ? await list(
        `SELECT u.id,u.name,u.role,min(r.start) nextStart
    FROM users u LEFT JOIN roster r ON r.worker=u.id AND r.duty='sales' AND r.finish>? AND r.start<?
    WHERE u.id!=? AND u.deleted_at IS NULL AND u.role IN ('staff','admin')
    GROUP BY u.id ORDER BY nextStart IS NULL,nextStart,u.name`,
        new Date().toISOString(),
        new Date(midnightOf(day, 2)).toISOString(),
        user.id,
      )
    : [];
  return { summary, cash, recipients };
}
