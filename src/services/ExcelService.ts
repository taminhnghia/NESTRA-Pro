import ExcelJS from "exceljs";
import { Room, Tenant } from "@/src/types/domain";

/** Defends exported spreadsheets against formula injection (=, +, -, @, \t, \r) */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export type ExcelTemplateKey =
  | "rooms"
  | "tenants"
  | "electricity"
  | "water"
  | "assets"
  | "expenses";

const TEMPLATE_SCHEMAS: Record<
  ExcelTemplateKey,
  { title: string; columns: string[]; sample: Array<string | number>; instructions: string }
> = {
  rooms: {
    title: "Mau_Nhap_Phong_NESTRA",
    columns: ["MaPhong", "Tang", "DienTich_m2", "LoaiPhong", "GiaThue_VND", "TienCoc_VND", "SoNguoiToiDa"],
    sample: ["101", 1, 25, "studio", 4500000, 4500000, 2],
    instructions: "Nhập mã phòng duy nhất trong tòa nhà. Không dùng công thức Excel trong cột dữ liệu.",
  },
  tenants: {
    title: "Mau_Nhap_KhachThue_NESTRA",
    columns: ["HoTen", "SDT_Che", "Email", "MaPhong", "NgayVao_YYYYMMDD", "SoNguoi", "SoXeMay"],
    sample: ["Nguyễn Văn A", "0901***123", "tenant@example.vn", "101", "2026-12-01", 2, 1],
    instructions: "MaPhong phải khớp mã phòng đã tồn tại trong tòa nhà.",
  },
  electricity: {
    title: "Mau_Nhap_ChiSoDien_NESTRA",
    columns: ["MaPhong", "Ky_YYYYMM", "ChiSoCu", "ChiSoMoi", "DonGia_VND"],
    sample: ["101", "2026-12", 1200, 1310, 3800],
    instructions: "ChiSoMoi phải lớn hơn hoặc bằng ChiSoCu (trừ trường hợp thay công tơ).",
  },
  water: {
    title: "Mau_Nhap_ChiSoNuoc_NESTRA",
    columns: ["MaPhong", "Ky_YYYYMM", "ChiSoCu", "ChiSoMoi", "DonGia_VND"],
    sample: ["101", "2026-12", 40, 46, 20000],
    instructions: "Nhập đúng kỳ YYYY-MM để tránh ghi trùng.",
  },
  assets: {
    title: "Mau_Nhap_TaiSan_NESTRA",
    columns: ["MaTaiSan", "TenTaiSan", "DanhMuc", "MaPhong", "GiaMua_VND", "TinhTrang"],
    sample: ["TS-001", "Máy lạnh Inverter 1HP", "Máy lạnh", "101", 7500000, "GOOD"],
    instructions: "TinhTrang hợp lệ: NEW, GOOD, NORMAL, DAMAGED, MISSING.",
  },
  expenses: {
    title: "Mau_Nhap_ChiPhi_NESTRA",
    columns: ["Ngay_YYYYMMDD", "DanhMuc", "MoTa", "SoTien_VND", "PhanLoai"],
    sample: ["2026-12-15", "maintenance", "Sửa máy bơm nước", 850000, "OPEX"],
    instructions: "PhanLoai: OPEX (vận hành) hoặc CAPEX (đầu tư tài sản).",
  },
};

export const ExcelService = {
  getTemplateList() {
    return Object.entries(TEMPLATE_SCHEMAS).map(([key, v]) => ({
      key: key as ExcelTemplateKey,
      title: v.title,
      columns: v.columns,
    }));
  },

  async buildTemplateWorkbookBuffer(key: ExcelTemplateKey): Promise<ArrayBuffer> {
    const schema = TEMPLATE_SCHEMAS[key];
    const wb = new ExcelJS.Workbook();
    wb.creator = "NESTRA PRO V1.2";

    const info = wb.addWorksheet("HuongDan");
    info.addRow(["NESTRA PRO V1.2 — MẪU NHẬP LIỆU EXCEL"]);
    info.addRow(["Danh mục", schema.title]);
    info.addRow(["Hướng dẫn", schema.instructions]);

    const data = wb.addWorksheet("DuLieu");
    data.addRow(schema.columns);
    data.addRow(schema.sample.map((v) => (typeof v === "number" ? v : sanitizeSpreadsheetCell(v))));
    data.getRow(1).font = { bold: true };

    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  },

  async exportRoomsWorkbookBuffer(rooms: Room[]): Promise<ArrayBuffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = "NESTRA PRO V1.2";
    const ws = wb.addWorksheet("DanhSachPhong");
    ws.addRow(["MaPhong", "Tang", "DienTich_m2", "LoaiPhong", "GiaThue_VND", "TienCoc_VND", "TrangThai"]);
    ws.getRow(1).font = { bold: true };
    rooms.forEach((r) => {
      ws.addRow([
        sanitizeSpreadsheetCell(r.code),
        r.floor,
        r.area,
        sanitizeSpreadsheetCell(r.roomType),
        r.baseRent,
        r.depositAmount,
        sanitizeSpreadsheetCell(r.status),
      ]);
    });
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  },

  async exportTenantsWorkbookBuffer(tenants: Tenant[]): Promise<ArrayBuffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = "NESTRA PRO V1.2";
    const ws = wb.addWorksheet("KhachThue");
    ws.addRow(["HoTen", "SDT_Che", "Email", "MaPhong", "SoNguoi", "TrangThai"]);
    ws.getRow(1).font = { bold: true };
    tenants.forEach((t) => {
      ws.addRow([
        sanitizeSpreadsheetCell(t.fullName),
        sanitizeSpreadsheetCell(t.phoneMasked),
        sanitizeSpreadsheetCell(t.email),
        sanitizeSpreadsheetCell(t.roomId),
        t.occupantsCount,
        sanitizeSpreadsheetCell(t.status),
      ]);
    });
    return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
  },

  async parseUploadedXlsx(buffer: ArrayBuffer): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.getWorksheet("DuLieu") || wb.worksheets[0];
    if (!sheet) return { headers: [], rows: [] };

    const headers: string[] = [];
    const headerRow = sheet.getRow(1);
    headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      headers[colNumber - 1] = String(cell.value ?? "").trim();
    });

    const rows: Record<string, string>[] = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const obj: Record<string, string> = {};
      let hasValue = false;
      headers.forEach((h, idx) => {
        const val = row.getCell(idx + 1).value;
        const text = val === null || val === undefined ? "" : String(val).trim();
        if (text) hasValue = true;
        obj[h] = text;
      });
      if (hasValue) rows.push(obj);
    });

    return { headers: headers.filter(Boolean), rows };
  },

  /** Validates room import rows and detects duplicates against existing rooms */
  validateRoomImportRows(rows: Record<string, string>[], existingRooms: Room[]) {
    const existingCodes = new Set(existingRooms.map((r) => r.code.toUpperCase()));
    const valid: Array<{ code: string; floor: number; area: number; roomType: string; baseRent: number; depositAmount: number; maxOccupants: number }> = [];
    const errors: string[] = [];
    const duplicates: string[] = [];
    const seenInFile = new Set<string>();

    rows.forEach((row, idx) => {
      const code = (row.MaPhong || "").trim();
      const floor = Number(row.Tang);
      const area = Number(row.DienTich_m2 || 25);
      const baseRent = Number(row.GiaThue_VND);
      const depositAmount = Number(row.TienCoc_VND || baseRent);
      const maxOccupants = Number(row.SoNguoiToiDa || 2);

      if (!code) {
        errors.push(`Dòng ${idx + 2}: Thiếu mã phòng (MaPhong).`);
        return;
      }
      if (!Number.isFinite(floor) || floor < 0) {
        errors.push(`Dòng ${idx + 2} (${code}): Tầng không hợp lệ.`);
        return;
      }
      if (!Number.isFinite(baseRent) || baseRent <= 0) {
        errors.push(`Dòng ${idx + 2} (${code}): Giá thuê phải lớn hơn 0.`);
        return;
      }
      const upper = code.toUpperCase();
      if (existingCodes.has(upper) || seenInFile.has(upper)) {
        duplicates.push(code);
        return;
      }
      seenInFile.add(upper);
      valid.push({
        code,
        floor,
        area: Number.isFinite(area) && area > 0 ? area : 25,
        roomType: (row.LoaiPhong || "studio").trim(),
        baseRent: Math.round(baseRent),
        depositAmount: Number.isFinite(depositAmount) && depositAmount >= 0 ? Math.round(depositAmount) : Math.round(baseRent),
        maxOccupants: Number.isFinite(maxOccupants) && maxOccupants > 0 ? maxOccupants : 2,
      });
    });

    return { valid, duplicates, errors };
  },
};
