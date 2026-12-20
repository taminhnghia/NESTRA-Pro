import React, { useEffect, useState } from "react";
import { Package, Users, QrCode, FileSpreadsheet, FileText, Download, Upload, Printer, Ban } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { ExcelService } from "@/src/services/ExcelService";
import { QRService, QR_TYPE_LABELS_VI } from "@/src/services/QRService";
import { QRCodeType } from "@/src/types/domain";
import { formatVND } from "@/src/utils/format";

export function AssetsPage() {
  const { state, activeOrganization, addAsset, updateAssetStatus } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);
  const assets = (state.assets || []).filter((a) => a.organizationId === orgId);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Máy lạnh");
  const [roomId, setRoomId] = useState(rooms[0]?.id || "");
  const [price, setPrice] = useState(7500000);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const room = rooms.find((r) => r.id === roomId);
    addAsset({
      code: `TS-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      category,
      purchasePrice: price,
      purchaseDate: new Date().toISOString().slice(0, 10),
      organizationId: orgId,
      buildingId: room?.buildingId,
      roomId: room?.id,
      condition: "NEW",
      status: "IN_USE",
    });
    setName("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Package className="w-5 h-5 text-[#00A982]" /> Quản lý Tài sản & Nội thất (B11)
        </h2>
        <p className="text-sm text-[#64748B]">Theo dõi tài sản theo phòng, hạn bảo hành và trạng thái sửa chữa.</p>
      </div>

      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên tài sản *" required className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Loại" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
        </select>
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">Thêm tài sản</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[680px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
            <tr>
              <th className="p-3 text-left">Mã TS</th>
              <th className="p-3 text-left">Tên tài sản</th>
              <th className="p-3 text-left">Phòng</th>
              <th className="p-3 text-right">Giá mua</th>
              <th className="p-3 text-left">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {assets.map((a) => {
              const room = state.rooms.find((r) => r.id === a.roomId);
              return (
                <tr key={a.id}>
                  <td className="p-3 font-mono font-bold">{a.code}</td>
                  <td className="p-3 font-medium">{a.name}</td>
                  <td className="p-3">{room?.code || "Kho"}</td>
                  <td className="p-3 text-right font-mono">{formatVND(a.purchasePrice || 0)}</td>
                  <td className="p-3">
                    <select
                      value={a.status}
                      onChange={(e) => updateAssetStatus(a.id, e.target.value as typeof a.status)}
                      className="px-2 py-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800"
                    >
                      <option value="IN_USE">Đang dùng</option>
                      <option value="MAINTENANCE">Đang bảo trì</option>
                      <option value="IN_STOCK">Trong kho</option>
                      <option value="RETIRED">Thanh lý</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StaffPage() {
  const { state, activeOrganization, addStaffMember } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const staff = (state.staffMembers || []).filter((s) => s.organizationId === orgId);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [position, setPosition] = useState("Nhân viên vận hành");
  const [role, setRole] = useState<"property_manager" | "accountant" | "maintenance" | "receptionist">("property_manager");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    addStaffMember({
      employeeCode: `NV-${Date.now().toString().slice(-3)}`,
      organizationId: orgId,
      name: name.trim(),
      email: email.trim(),
      phoneMasked: "090***DEMO",
      position,
      role,
      assignedBuildingIds: state.buildings.filter((b) => b.organizationId === orgId).map((b) => b.id),
      startDate: new Date().toISOString().slice(0, 10),
      status: "ACTIVE",
    });
    setName("");
    setEmail("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-[#00A982]" /> Quản lý Nhân sự & Phân quyền (B12)
        </h2>
        <p className="text-sm text-[#64748B]">Chỉ quản lý nhân sự thuộc tổ chức hiện tại — không vượt ranh giới dữ liệu giữa các chủ nhà.</p>
      </div>

      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Họ tên *" required className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" required className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Chức danh" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          <option value="property_manager">Quản lý</option>
          <option value="accountant">Kế toán</option>
          <option value="maintenance">Kỹ thuật</option>
          <option value="receptionist">Lễ tân</option>
        </select>
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">Thêm nhân sự</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {staff.map((s) => (
          <div key={s.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-[#007F64]">{s.employeeCode}</span>
              <span className="font-semibold text-[#64748B]">{s.role}</span>
            </div>
            <p className="text-sm font-bold text-[#102A43] dark:text-white">{s.name}</p>
            <p className="text-[#64748B]">{s.position} · {s.email}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QRManagementPage() {
  const { state, activeOrganization, createQRCode, revokeQRCode } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const qrs = (state.qrCodes || []).filter((q) => q.organizationId === orgId);

  const [type, setType] = useState<QRCodeType>("ROOM");
  const [targetLabel, setTargetLabel] = useState("Phòng P101 — Tòa nhà Thảo Điền");
  const [targetId, setTargetId] = useState(state.rooms[0]?.id || "rm-101");
  const [svgMap, setSvgMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const q of qrs) {
        try {
          next[q.id] = await QRService.toSvgString(QRService.buildSafePayloadUrl(q));
        } catch {
          // ignore
        }
      }
      if (active) setSvgMap(next);
    })();
    return () => { active = false; };
  }, [qrs]);

  const handleDownloadPng = async (payload: string, label: string) => {
    const dataUrl = await QRService.toPngDataUrl(payload);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `nestra-qr-${label.replace(/\s+/g, "-").toLowerCase()}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <QrCode className="w-5 h-5 text-[#00A982]" /> NESTRA QR (10 loại — Local QR Engine)
        </h2>
        <p className="text-sm text-[#64748B]">Sinh mã QR thật ngay trên trình duyệt bằng token mờ (opaque token), không chứa thông tin cá nhân (CCCD/SĐT/hợp đồng) trong mã QR công khai. Phạm vi sử dụng: DEMO cục bộ.</p>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <select value={type} onChange={(e) => setType(e.target.value as QRCodeType)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          {(Object.keys(QR_TYPE_LABELS_VI) as QRCodeType[]).map((k) => (
            <option key={k} value={k}>{QR_TYPE_LABELS_VI[k]}</option>
          ))}
        </select>
        <input value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder="Mã đối tượng" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input value={targetLabel} onChange={(e) => setTargetLabel(e.target.value)} placeholder="Nhãn hiển thị" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <button onClick={() => createQRCode({ organizationId: orgId, type, targetId, targetLabel })} className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">
          Tạo mã QR mới
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {qrs.map((q) => (
          <div key={q.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-[#007F64]">{QR_TYPE_LABELS_VI[q.type]}</p>
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{q.targetLabel}</p>
                <p className="font-mono text-[10px] text-[#64748B] truncate max-w-[180px]">{q.codeToken}</p>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${!q.revoked ? "bg-[#E5F8F2] text-[#007F64]" : "bg-rose-100 text-rose-700"}`}>{q.revoked ? "REVOKED" : "ACTIVE"}</span>
            </div>
            {svgMap[q.id] && (
              <div
                className="w-36 h-36 mx-auto bg-white p-2 rounded-xl border border-[#E2E8F0]"
                dangerouslySetInnerHTML={{ __html: svgMap[q.id] }}
              />
            )}
            <div className="flex gap-2">
              <button onClick={() => handleDownloadPng(QRService.buildSafePayloadUrl(q), q.codeToken)} className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 font-semibold">
                <Download className="w-3.5 h-3.5" /> PNG
              </button>
              {!q.revoked && (
                <button onClick={() => revokeQRCode(q.id)} className="px-3 py-2 rounded-xl border border-rose-300 text-rose-600 font-semibold inline-flex items-center gap-1">
                  <Ban className="w-3.5 h-3.5" /> Thu hồi
                </button>
              )}
            </div>
          </div>
        ))}
        {qrs.length === 0 && <p className="col-span-full text-sm text-[#64748B]">Chưa có mã QR nào. Chọn loại và nhấn "Tạo mã QR mới".</p>}
      </div>
    </div>
  );
}

export function ImportExportPage() {
  const { state, activeOrganization, bulkCreateRooms, notify } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const orgRooms = state.rooms.filter((r) => r.organizationId === orgId);
  const orgBuildings = state.buildings.filter((b) => b.organizationId === orgId);
  const [validation, setValidation] = useState<ReturnType<typeof ExcelService.validateRoomImportRows> | null>(null);

  const downloadBuffer = (buf: ArrayBuffer, filename: string) => {
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTemplate = async () => {
    const buf = await ExcelService.buildTemplateWorkbookBuffer("rooms");
    downloadBuffer(buf, "NESTRA_Mau_Import_Phong.xlsx");
    notify("Đã tải file mẫu Excel XLSX.", "success");
  };

  const handleExportRooms = async () => {
    const buf = await ExcelService.exportRoomsWorkbookBuffer(orgRooms);
    downloadBuffer(buf, "NESTRA_Danh_Sach_Phong.xlsx");
    notify("Đã xuất file Excel an toàn (đã chặn Formula Injection).", "success");
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = await ExcelService.parseUploadedXlsx(buf);
      setValidation(ExcelService.validateRoomImportRows(parsed.rows, orgRooms));
    } catch {
      notify("Không thể đọc file Excel. Vui lòng dùng đúng mẫu .xlsx của NESTRA.", "error");
    }
  };

  const handleCommit = () => {
    if (!validation || validation.valid.length === 0 || !orgBuildings[0]) return;
    const now = new Date().toISOString();
    const newRooms = validation.valid.map((row, idx) => ({
      id: `rm-imp-${Date.now()}-${idx}`,
      organizationId: orgId,
      buildingId: orgBuildings[0].id,
      code: row.code,
      floor: row.floor,
      roomType: row.roomType,
      area: row.area,
      maxOccupants: row.maxOccupants,
      baseRent: row.baseRent,
      depositAmount: row.depositAmount,
      status: "AVAILABLE" as const,
      operationalStatus: "ACTIVE" as const,
      occupancyState: "VACANT" as const,
      reservationStatus: "NONE" as const,
      availableFrom: now.slice(0, 10),
      lastConfirmedAt: now,
      confirmationSource: "host_one_tap" as const,
    }));
    bulkCreateRooms(newRooms);
    setValidation(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-[#00A982]" /> Nhập / Xuất Excel XLSX thật (B10 — ExcelJS)
        </h2>
        <p className="text-sm text-[#64748B]">Tải mẫu XLSX, kiểm tra lỗi từng dòng trước khi lưu và bảo vệ chống CSV/Excel Formula Injection.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={handleTemplate} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
          <Download className="w-4 h-4" /> Tải mẫu Import (.xlsx)
        </button>
        <button onClick={handleExportRooms} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#102A43] text-white text-xs font-semibold">
          <Download className="w-4 h-4" /> Xuất danh sách phòng ({orgRooms.length})
        </button>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00A982] text-white text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" /> Chọn file XLSX để Import
          <input type="file" accept=".xlsx" className="hidden" onChange={handleUpload} />
        </label>
      </div>

      {validation && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
          <p className="font-bold">Kết quả kiểm tra: <span className="text-[#007F64]">{validation.valid.length} hợp lệ</span> · <span className="text-amber-600">{validation.duplicates.length} trùng</span> · <span className="text-rose-600">{validation.errors.length} lỗi</span></p>
          {validation.errors.length > 0 && (
            <ul className="list-disc pl-5 text-rose-600 space-y-1">
              {validation.errors.slice(0, 10).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
          {validation.valid.length > 0 && (
            <button onClick={handleCommit} className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">
              Nhập {validation.valid.length} phòng hợp lệ
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function DocumentsCenterPage() {
  const { activeOrganization } = useApp();
  const [selectedDoc, setSelectedDoc] = useState("contract");
  const docs = [
    { id: "contract", title: "Mẫu Hợp đồng Thuê nhà (A4)", desc: "Bao gồm điều khoản giá thuê, tiền cọc tách biệt, điện nước minh bạch và chữ ký hai bên." },
    { id: "handover", title: "Biên bản Bàn giao Phòng & Nội thất", desc: "Danh sách thiết bị, chỉ số điện nước và số lượng chìa khóa lúc nhận/trả phòng." },
    { id: "receipt", title: "Phiếu Thu Tiền Thuê / Tiền Cọc", desc: "Ghi nhận thanh toán có mã phiếu đối soát." },
    { id: "reminder", title: "Thông báo Nhắc Thanh toán", desc: "Nội dung lịch sự kèm bảng kê tiền thuê, điện, nước." },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#00A982]" /> Trung tâm Biểu mẫu & In A4
          </h2>
          <p className="text-sm text-[#64748B]">Xem trước và in nhanh biểu mẫu chuẩn (đính kèm nhãn DEMO).</p>
        </div>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold print:hidden">
          <Printer className="w-4 h-4" /> In / Lưu PDF (A4)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-2 print:hidden">
          {docs.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedDoc(d.id)}
              className={`w-full text-left p-4 rounded-2xl border text-xs transition-colors ${
                selectedDoc === d.id
                  ? "bg-[#E5F8F2] border-[#00A982] text-[#102A43] dark:bg-emerald-950/40 dark:text-white"
                  : "bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800"
              }`}
            >
              <p className="font-bold">{d.title}</p>
              <p className="text-[#64748B] mt-0.5">{d.desc}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 p-8 rounded-2xl bg-white text-[#0F172A] border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <p className="font-bold text-lg tracking-tight">NESTRA</p>
              <p className="text-xs text-[#64748B]">{activeOrganization?.name || "Đơn vị vận hành DEMO"}</p>
            </div>
            <span className="px-2.5 py-1 rounded border border-amber-400 text-amber-700 text-[10px] font-bold">MẪU DEMO</span>
          </div>
          <h3 className="text-center font-bold text-base uppercase">
            {docs.find((d) => d.id === selectedDoc)?.title}
          </h3>
          <p className="text-xs leading-relaxed text-[#334155]">
            Cộng hòa Xã hội Chủ nghĩa Việt Nam — Độc lập - Tự do - Hạnh phúc.<br />
            Tài liệu này được tạo từ hệ thống quản lý nhà ở thông minh NESTRA PRO V1.2 ở chế độ DEMO. Trước khi sử dụng pháp lý thực tế, vui lòng rà soát thông tin chủ nhà, khách thuê và chữ ký gốc.
          </p>
          <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
            <div><p className="font-bold">ĐẠI DIỆN BÊN A (CHỦ NHÀ)</p><p className="text-[#64748B] mt-8">(Ký và ghi rõ họ tên)</p></div>
            <div><p className="font-bold">ĐẠI DIỆN BÊN B (KHÁCH THUÊ)</p><p className="text-[#64748B] mt-8">(Ký và ghi rõ họ tên)</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
