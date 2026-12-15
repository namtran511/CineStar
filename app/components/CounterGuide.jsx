"use client";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  CheckCircle2,
  Circle,
  Clock3,
  Wallet,
  Sun,
  Boxes,
  ChartColumn,
  Settings2,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { can, duties } from "@/lib/duties";
import { localDay, midnightOf } from "@/lib/roster";
import { Form, money, work } from "./Work";
import "./counter-guide.css";

const clock = (ms) =>
  new Date(+new Date(ms) + 25200000).toISOString().slice(11, 16);
const short = (d) => d.split("-").reverse().join("/");
const tabs = [
  ["today", "Hôm nay", Sun],
  ["shift", "Ca làm việc", CalendarDays],
  ["cash", "Quỹ tiền mặt", Wallet, "sales", "finance", "shift"],
  ["stock", "Kho hàng", Boxes, "stock"],
  ["finance", "Tài chính", ReceiptText, "finance", "approve"],
  ["reports", "Báo cáo", ChartColumn, "shift", "finance", "sales"],
  ["settings", "Thiết lập", Settings2, "admin"],
];
export function GuideNav({ tab, user, go, reload }) {
  return (
    <nav className="cg-tabs" aria-label="Nghiệp vụ quầy">
      {tabs.map(
        ([key, label, Icon, ...roles]) =>
          (!roles.length || can(user, ...roles)) && (
            <button
              key={key}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => go(key)}
            >
              <Icon size={16} />
              {label}
            </button>
          ),
      )}
      <button aria-label="Cập nhật quầy" title="Cập nhật quầy" onClick={reload}>
        <RefreshCw size={16} />
      </button>
    </nav>
  );
}

export function DayCheck({ day, save, info }) {
  const yesterday = localDay(midnightOf(day, -1));
  const [chosen, choose] = useState(yesterday),
    [state, set] = useState(null);
  useEffect(() => {
    if (!chosen || chosen >= day) return;
    let live = true;
    work(null, "?checkDay=" + chosen)
      .then((x) => {
        if (live) set({ chosen, ...x });
      })
      .catch((e) => {
        if (live) set({ chosen, problems: [e.message] });
      });
    return () => {
      live = false;
    };
  }, [chosen, day, info]);
  const ready = state?.chosen === chosen && chosen && chosen < day;
  return (
    <div>
      <label>
        Ngày cần khóa
        <input
          type="date"
          value={chosen}
          max={yesterday}
          onChange={(e) => {
            choose(e.target.value);
            set(null);
          }}
        />
      </label>
      {!chosen || chosen >= day ? (
        <p>Chọn ngày đã qua. Hôm nay chỉ khóa được từ 00:00 ngày mai.</p>
      ) : !ready ? (
        <p>Đang đối soát…</p>
      ) : state.problems.length ? (
        state.problems.map((x) => (
          <p className="cg-note" key={x}>
            {x}
          </p>
        ))
      ) : (
        <Form
          title={"Đủ điều kiện khóa ngày " + short(chosen)}
          submit="Khóa sổ"
          save={save("closeDay", (v) => ({ ...v, target: chosen }))}
        >
          <label>
            Biên bản
            <input name="reason" maxLength={100} required />
          </label>
        </Form>
      )}
    </div>
  );
}

export function Guide({
  info: i,
  user: u,
  now,
  go,
  navigate,
  save,
  data,
  tab,
}) {
  const day = localDay(now),
    prev = localDay(midnightOf(day, -1)),
    admin = u.role === "admin",
    sales = can(u, "sales"),
    manager = can(u, "shift");
  const { summary: s, cash } = i.guide;
  const open = i.till.find((x) => x.kind === "opening"),
    active = i.roster.filter(
      (r) =>
        Date.parse(r.start) <= now &&
        Date.parse(r.finish) > now &&
        !i.hours.some((h) => h.plan === r.id && h.departure),
    );
  const plan = active.find((x) => x.duty === "sales"),
    other = active.find((x) => x.duty !== "sales");

  const end = plan ? Date.parse(plan.finish) : null,
    mins = end ? Math.ceil((end - now) / 60000) : null;
  const closing = open && !admin && (!plan || mins <= 15);
  const last = i.lastClose[0],
    handover = i.handovers.find((h) => h.closure === last?.id);
  const incoming = i.handovers.filter(
    (h) => !h.accepted && h.recipient === u.id,
  );
  const needsClose = !!(cash?.moves || cash?.orders);
  const canOpen = sales && !needsClose && (admin || plan);
  const done =
    s.closed > 0 && !s.opened && !s.remaining && !needsClose && !s.unsettled;
  const [start, setStart] = useState(false);
  const [snooze, snoozeUntil] = useState(0);
  const stockKey = "counter-stock-" + u.id + "-" + day;
  const [checked, mark] = useState(() => {
    try {
      return localStorage.getItem(stockKey) === "yes";
    } catch {
      return false;
    }
  });
  const jump = (target, anchor) => () => go(target, anchor);
  const items = [];
  const task = (label, ok, action) => items.push({ label, ok, action });
  if (admin)
    task(
      "Khóa sổ " + short(prev),
      i.days.some((d) => d.day === prev),
      jump("finance", "day"),
    );
  if (done && manager) {
    task("Xác nhận lệch quỹ", !i.discrepancies.length, jump("cash", "gaps"));
    task(
      "Biên bản chờ nhận · " + s.waiting,
      !s.waiting,
      jump("shift", "handover"),
    );
    if (can(u, "finance"))
      task(
        "Duyệt phiếu chi",
        !i.expenses.some((x) => !x.approved),
        jump("finance", "expense"),
      );
    if (admin) task("Đối soát SePay", !s.unmatched, () => navigate("payments"));
  }
  if (admin && !done)
    task(
      "Lịch chiếu hôm nay",
      data.showtimes.some((x) => localDay(Date.parse(x.startTime)) === day),
      () => navigate("showtimes"),
    );
  if (manager && !done)
    task(
      s.planned + " ca đã xếp hôm nay",
      s.planned > 0,
      jump("shift", "roster"),
    );
  if (can(u, "stock"))
    task("Kiểm tra tồn kho", checked, jump("stock", "stock"));
  if (manager)
    task(
      s.opened + " quỹ đang mở · " + s.closed + " ca đã chốt",
      !!s.opened || done,
      jump("cash"),
    );
  if (!manager && sales) {
    if (!plan && !open && !done)
      task("Xem lịch phân ca", !!s.planned, jump("shift", "roster"));
    else
      task(
        open ? "Đang mở quỹ" : done ? "Đã chốt quỹ" : "Nhận ca và mở quỹ",
        !!open || done,
        canOpen ? () => setStart(true) : jump("cash"),
      );
  }
  const count = items.filter((x) => x.ok).length;
  const next = items.find((x) => !x.ok);
  const loose = i.till.reduce((sum, x) => sum + x.amount, 0);
  const amount = (kind) =>
    i.till.filter((x) => x.kind === kind).reduce((sum, x) => sum + x.amount, 0);
  const notice = (label, action, text) => (
    <button className="cg-alert" onClick={action}>
      <span>{label}</span>
      <b>{text} →</b>
    </button>
  );
  const ownShift = plan || other;
  const pending = last && !handover;
  const attendance = i.hours.find(
    (h) => h.worker === u.id && !h.departure && h.duty !== "sales",
  );
  const remaining = attendance
    ? Math.ceil((Date.parse(attendance.finish) - now) / 60000)
    : null;
  const heading = closing
    ? plan
      ? "Sắp hết ca"
      : "Ca đã hết giờ"
    : open
      ? "Quầy của bạn đang mở"
      : needsClose
        ? "Còn giao dịch chưa chốt"
        : done
          ? "Tổng kết ngày"
          : plan
            ? "Đến giờ nhận ca"
            : other
              ? "Ca " + duties[other.duty]
              : manager
                ? s.opened
                  ? "Rạp đang hoạt động"
                  : "Chuẩn bị ngày làm việc"
                : "Lịch làm việc hôm nay";
  const closeAction = jump("cash", "close");
  const guideDay =
    admin &&
    !needsClose &&
    !incoming.length &&
    !pending &&
    !done &&
    !s.opened &&
    next &&
    next !== items.at(-1);
  const primary = guideDay
    ? ["Bắt đầu ngày làm việc", next.action]
    : needsClose
      ? [closing ? "Kiểm đếm và chốt ca" : "Kết thúc ca", closeAction]
      : incoming.length
        ? ["Xem bàn giao", jump("shift", "handover")]
        : attendance
          ? ["Xem chấm công", jump("shift", "handover")]
          : pending && !plan
            ? ["Bàn giao quỹ", jump("shift", "handover")]
            : canOpen && !done
              ? ["Mở quỹ bán vé", () => setStart(true)]
              : other
                ? ["Chấm công", jump("shift", "handover")]
                : next && manager
                  ? ["Xem việc tiếp theo", next.action]
                  : ["Xem lịch làm việc", jump("shift", "roster")];
  return (
    <>
      {attendance &&
        remaining <= 15 &&
        tab !== "shift" &&
        notice(
          remaining > 0
            ? "Còn " + remaining + " phút. Chuẩn bị bàn giao công việc."
            : "Ca đã kết thúc. Hãy chấm công ra.",
          jump("shift", "handover"),
          "Kết thúc ca",
        )}
      {closing && tab !== "cash" && (!plan || snooze < now) && (
        <div className="cg-remind">
          {notice(
            plan
              ? "Còn " + mins + " phút. Hoàn tất giao dịch trước khi đếm tiền."
              : "Đã hết giờ bán. Hãy kiểm đếm và chốt quỹ.",
            closeAction,
            "Chốt ca",
          )}
          {plan && mins > 5 && (
            <button onClick={() => snoozeUntil(now + 300000)}>
              Nhắc lại sau 5 phút
            </button>
          )}
        </div>
      )}
      {tab === "stock" && (
        <button
          className="cg-check"
          onClick={() => {
            try {
              localStorage.setItem(stockKey, checked ? "no" : "yes");
            } catch {
              /* Session only */
            }
            mark(!checked);
          }}
        >
          {checked
            ? "✓ Đã kiểm tra tồn hôm nay · Bỏ đánh dấu"
            : "Đánh dấu đã kiểm tra tồn hôm nay"}
        </button>
      )}
      {tab === "today" && (
        <>
          <section className="cg-hero">
            <div>
              <small>
                <Clock3 size={15} /> {clock(now)} · {short(day)} · Giờ Việt Nam
              </small>
              <h2>{heading}</h2>
              <p>
                {ownShift
                  ? duties[ownShift.duty] +
                    " · " +
                    clock(ownShift.start) +
                    " – " +
                    clock(ownShift.finish)
                  : admin
                    ? "Xin chào " +
                      u.name +
                      ". " +
                      (done
                        ? "Đối soát hôm nay, khóa sổ sau 00:00."
                        : "Theo dõi các ca và quỹ tại rạp.")
                    : "Bạn chưa có ca đang diễn ra. Kiểm tra lịch hoặc liên hệ quản lý."}
              </p>
              <button className="cg-primary" onClick={primary[1]}>
                {primary[0]} <ChevronRight size={16} />
              </button>
              {admin && canOpen && primary[0] !== "Mở quỹ bán vé" && (
                <button onClick={() => setStart(true)}>
                  {done ? "Mở quỹ mới" : "Mở quỹ bán vé"}
                </button>
              )}
            </div>
            {items.length > 0 && (
              <aside>
                <strong>
                  {done ? "Tổng kết" : "Việc trong ngày"}{" "}
                  <span>
                    {count}/{items.length}
                  </span>
                </strong>
                {items.map(({ label, ok, action }) => (
                  <button key={label} onClick={action}>
                    {ok ? <CheckCircle2 size={16} /> : <Circle size={16} />}{" "}
                    {label}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </aside>
            )}
          </section>
          {start && canOpen && (
            <section
              className="cg-open"
              ref={(el) => {
                if (el && !el.dataset.seen) {
                  el.dataset.seen = "1";
                  el.scrollIntoView({ block: "nearest" });
                }
              }}
            >
              <Form
                title={
                  admin
                    ? "Mở quỹ quản trị"
                    : "Nhận ca " +
                      clock(plan.start) +
                      " – " +
                      clock(plan.finish)
                }
                submit="Xác nhận mở quỹ"
                save={async (...args) => {
                  await save("drawer", (v) => ({
                    ...v,
                    kind: "opening",
                    target: plan?.id || "",
                    amount: Number(v.amount),
                  }))(...args);
                  setStart(false);
                  go("today");
                }}
              >
                <label>
                  Tiền mặt thực nhận (đ)
                  <input
                    required
                    type="number"
                    name="amount"
                    min="0"
                    max="1000000000"
                  />
                </label>
                <label>
                  Ghi chú
                  <input
                    name="reason"
                    defaultValue="Nhận tiền đầu ca"
                    minLength="3"
                    required
                  />
                </label>
              </Form>
              <button onClick={() => setStart(false)}>Quay lại</button>
            </section>
          )}
          {manager &&
            s.unsettled > 0 &&
            !needsClose &&
            notice(
              "Có quỹ còn giao dịch chưa chốt. Nhắc người giữ quỹ kiểm tra.",
              jump("reports"),
              "Xem lịch sử",
            )}
          {incoming.length > 0 &&
            notice(
              incoming.length + " biên bản đang chờ bạn nhận tiền.",
              jump("shift", "handover"),
              "Đối chiếu",
            )}
          {pending &&
            notice(
              "Quỹ đã chốt " + money(last.counted) + " · Chưa lập bàn giao",
              jump("shift", "handover"),
              "Bàn giao",
            )}
          {handover && (
            <p>
              Quỹ gần nhất ·{" "}
              {handover.accepted
                ? "Đã nhận bàn giao"
                : "Đang chờ người nhận xác nhận"}
            </p>
          )}
          {i.discrepancies.length > 0 &&
            notice(
              i.discrepancies.length +
                " ca lệch quỹ · " +
                i.discrepancies[0].name +
                " · " +
                money(i.discrepancies[0].counted - i.discrepancies[0].expected),
              jump("cash", "gaps"),
              "Kiểm tra",
            )}
          {i.expenses.some((x) => !x.approved) &&
            notice(
              "Có phiếu chi chưa duyệt",
              jump("finance", "expense"),
              "Xem phiếu",
            )}
          {i.refunds.some((x) =>
            ["due", "requested", "failed", "reconcile"].includes(x.state),
          ) &&
            notice(
              "Có hồ sơ hoàn tiền cần xử lý",
              jump("finance", "expense"),
              "Xem hồ sơ",
            )}
          {i.lots.some((x) => x.days <= 7) ||
          i.stock.some((x) => x.available <= x.minimum)
            ? notice(
                "Cần kiểm tra tồn hoặc hạn dùng",
                jump("stock", "stock"),
                "Xem kho",
              )
            : null}
          {cash && (
            <div className="cg-stats">
              {[
                ["Quỹ dự kiến của tôi", cash.expected],
                ["Đầu ca", amount("opening")],
                [
                  "Vé tiền mặt · " + cash.orders + " đơn",
                  cash.expected - loose,
                ],
                ["Bán lẻ bắp nước", amount("food")],
              ].map(([label, n]) => (
                <div key={label}>
                  {label}
                  <b>{money(n)}</b>
                </div>
              ))}
            </div>
          )}
          <div className="cg-actions">
            {sales && i.selling && (
              <>
                <button className="cg-primary" onClick={() => navigate("pos")}>
                  Bán vé
                </button>
                <button onClick={jump("cash", "food")}>Bán bắp nước</button>
                <button onClick={jump("cash", "drawer")}>Thu / Nộp tiền</button>
              </>
            )}
            {can(u, "sales", "gate", "food") && (
              <button onClick={() => navigate("bookings")}>
                Đơn vé & soát vé
              </button>
            )}
            {admin && (
              <button onClick={() => navigate("payments")}>
                Đối soát SePay
              </button>
            )}
            <button onClick={jump("shift", "handover")}>
              Chấm công & bàn giao
            </button>
          </div>
        </>
      )}
    </>
  );
}
