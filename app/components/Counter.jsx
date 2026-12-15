"use client";
import {DayCheck} from "./CounterGuide";
import { useState } from "react";
import { can, duties } from "@/lib/duties";
import { Form, when, money } from "./Work";
export default function Counter({ tab,day,info: i, user: u, data, save }) {
  const [combo, setCombo] = useState(""),
    [qty, setQty] = useState(1);
  const item = data.combos.find((c) => c.id === combo);
  const total = qty * (item?.price || 0);
  const alerts = i.lots.filter((x) => x.days <= 7);
  return (
    <>
      {tab==="cash"&&can(u, "sales") && (
        <details id="cg-food">
          <summary>Bán bắp nước riêng · {i.selling ? "Đang mở quỹ" : "Chưa mở quỹ"}</summary>
          {!i.selling ? (
            <p>
              Vào Hôm nay để mở quỹ khi ca bán vé bắt đầu.
            </p>
          ) : (
            <Form
              title={"Giao tại quầy · thu " + money(total)}
              submit="Đã thu tiền mặt và giao hàng"
              save={save("retail", (v) => ({ ...v, qty: +v.qty, total }))}
            >
              <label>
                Combo
                <select required name="target" value={combo} onChange={(e) => setCombo(e.target.value)}>
                  <option value="">Chọn combo</option>
                  {data.combos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {money(c.price)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Số lượng
                <input
                  type="number"
                  name="qty"
                  min="1"
                  max="20"
                  required
                  value={qty}
                  onChange={(e) => setQty(+e.target.value)}
                />
              </label>
            </Form>
          )}
          {i.foodOrders.map((x) => (
            <p key={x.id}>
              {when(x.stamp)} · {x.name} × {x.qty} · {money(x.total)} · {x.id.slice(0, 8)}
            </p>
          ))}
        </details>
      )}
      {tab==="shift"&&<details open id="cg-handover">
        <summary>Chấm công & biên bản bàn giao</summary>
        <p>Ca bán vé tự chấm công khi mở và chốt quỹ. Ca khác chấm công tại đây.</p>
        {i.roster
          .filter((x) => x.worker === u.id && x.duty !== "sales" && !i.hours.some((h) => h.plan === x.id))
          .map((x) => (
            <Form
              key={x.id}
              title={"Nhận ca " + duties[x.duty]}
              save={save("clockIn", () => ({ target: x.id }))}
            />
          ))}
        {i.lastClose.map(
          (c) =>
            !i.handovers.some((h) => h.closure === c.id) && (
              <Form
                key={c.id}
                title={"Bàn giao quỹ đã chốt " + money(c.counted) + " · " + when(c.closed_at)}
                save={save("handover", (v) => ({ ...v, target: c.id }))}
              >
                <label>
                  Người nhận quỹ
                  <select name="recipient" required defaultValue="">
                    <option value="">Chọn người nhận</option>
                    {i.guide.recipients.map(r=><option value={r.id} key={r.id}>{r.name} · {r.nextStart?"Ca bán vé "+when(r.nextStart):r.role==="admin"?"Quản trị viên":"Nhân viên"} · {r.id.slice(-5)}</option>)}
                  </select>
                </label>
                <label>
                  Ghi chú
                  <input name="reason" maxLength={100} required />
                </label>
              </Form>
            ),
        )}
        {i.handovers.map((h) => (
          <div key={h.closure}>
            <p>
              {when(h.closed_at)} · {h.name} · {money(h.counted)} · {h.note} ·{" "}
              {h.accepted ? when(h.accepted) : "Chờ nhận"}
            </p>
            {h.recipient === u.id && !h.accepted && (
              <Form title="Xác nhận đã nhận bàn giao" save={save("accept", () => ({ target: h.closure }))} />
            )}
          </div>
        ))}
        {i.hours.map((h) => (
          <div key={h.plan}>
            <p>
              {h.name} · {duties[h.duty]} · {when(h.arrival)} → {h.departure ? when(h.departure) : "Đang làm"}
              {Date.parse(h.arrival) - Date.parse(h.start) > 60000 && " · Đến muộn"}
              {h.departure && h.departure < h.finish && " · Về sớm"}
            </p>
            {h.worker === u.id && !h.departure && h.duty !== "sales" && (
              <Form title="Kết thúc ca" save={save("clockOut", () => ({ target: h.plan }))} />
            )}
          </div>
        ))}
      </details>}
      {tab==="stock"&&can(u, "stock") && (
        <details>
          <summary>Nhà cung cấp & lô nguyên liệu · {alerts.length} lô cần kiểm tra</summary>
          <p>
            Xuất lô còn hạn theo hạn dùng gần nhất trước, sau đó dùng hàng không theo lô. Giá vốn tính theo
            giá chuẩn lúc giữ hàng.
          </p>
          <Form title="Thêm nhà cung cấp" save={save("supplier")}>
            <label>
              Tên
              <input name="name" required />
            </label>
            <label>
              Liên hệ
              <input name="contact" required />
            </label>
          </Form>
          {i.suppliers.map((x) => (
            <p key={x.id}>
              {x.name} · {x.contact}
            </p>
          ))}
          <Form
            title="Nhập lô và cập nhật đơn giá chuẩn"
            save={save("lot", (v) => ({ ...v, qty: +v.qty, cost: +v.cost }))}
          >
            <label>
              Nhà cung cấp
              <select name="supplier" required>
                {i.suppliers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nguyên liệu
              <select name="target" required>
                {i.stock.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.id} · {x.unit}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mã lô
              <input name="label" required />
            </label>
            <label>
              Dùng đến
              <input name="expiry" type="date" required />
            </label>
            <label>
              Số lượng
              <input name="qty" type="number" min={1} required />
            </label>
            <label>
              Đơn giá
              <input name="cost" type="number" min={0} required />
            </label>
          </Form>
          {i.lots.map((x) => (
            <div key={x.id}>
              <p>
                {x.days < 0 ? "Hết hạn · " : x.days <= 7 ? "Sắp hết hạn · " : ""}
                {x.expiry} · {x.item} · {x.name} · {x.label} · Còn {x.remaining}/{x.qty} · {money(x.cost)}
              </p>
              {x.days < 0 && (
                <Form
                  title="Ghi nhận hủy lô hết hạn"
                  save={save("dispose", () => ({
                    qty: x.remaining,
                    target: x.id,
                    reason: "Hết hạn " + x.label,
                  }))}
                />
              )}
            </div>
          ))}
        </details>
      )}
      {["finance","reports"].includes(tab)&&can(u, "finance") && (
        <details open id="cg-day">
          <summary>{tab==="finance"?"Khóa sổ cuối ngày":"Lịch sử khóa sổ"}</summary>
          <p>
            Chỉ khóa ngày đã qua theo giờ Việt Nam. Chốt quỹ, duyệt chi, xử lý lệch quỹ và đối soát chuyển
            khoản trước. Bản chốt lưu nguyên số liệu tại thời điểm khóa.
          </p>
          {tab==="finance"&&u.role==="admin"&&<DayCheck key={day} day={day} info={i} save={save}/>}
          {i.days.map((x) => {
            const d = JSON.parse(x.summary);
            return (
              <p key={x.day}>
                {x.day} · {x.note} · Thu {money(d.received)} · Hoàn {money(d.returned)} · Giá vốn{" "}
                {money(d.cost)} · Chi phí {money(d.expenses)} · Ước tính{" "}
                {money(d.received - d.returned - d.cost - d.expenses)} · Chờ hoàn {money(d.pending)} ·{" "}
                {d.gaps} đơn thiếu giá vốn
              </p>
            );
          })}
        </details>
      )}
      {tab==="reports"&&can(u, "shift") && (
        <details open>
          <summary>Hiệu suất trong 30 ngày</summary>
          {i.performance.map((x, n) => (
            <p key={n}>
              {x.name} · {x.orders} đơn vé · {x.entries} lượt soát · Bán lẻ {money(x.retail)}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
