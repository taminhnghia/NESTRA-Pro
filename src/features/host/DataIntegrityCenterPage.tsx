import React, { useMemo, useState } from "react";
import { ShieldCheck, AlertTriangle, CheckCircle2, Database, RefreshCw } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { ReconciliationService } from "@/src/services/ReconciliationService";
import { SCHEMA_VERSION, DATA_VERSION } from "@/src/repositories/indexeddb/IndexedDBRepository";

/**
 * MEGA RELEASE 04 — Data Integrity Center (strictly read-only).
 * Displays schema/revision health, persisted Idempotency Registry summary,
 * orphan/negative-stock/duplicate checks, and cross-module reconciliation status.
 * NEVER auto-mutates financial or operational records.
 */
export function DataIntegrityCenterPage() {
  const { state, activeOrganization, storageStatus } = useApp();
  const [selectedPeriod, setSelectedPeriod] = useState(new Date().toISOString().slice(0, 7));
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "org-1";

  const report = useMemo(() => {
    const rooms = (state.rooms || []).filter((r) => r.organizationId === orgId);
    const roomIds = new Set(rooms.map((r) => r.id));
    const buildings = (state.buildings || []).filter((b) => b.organizationId === orgId);
    const buildingIds = new Set(buildings.map((b) => b.id));
    const contracts = (state.contracts || []).filter((c) => c.organizationId === orgId);
    const invoices = (state.invoices || []).filter((i) => i.organizationId === orgId);
    const products = (state.storeProducts || []).filter((p) => p.organizationId === orgId);
    const deposits = (state.deposits || []).filter((d) => d.organizationId === orgId);
    const idemp = (state.idempotencyRegistry || []).filter((r) => r.organizationId === orgId);
    const postings = (state.financialPostings || []).filter((p) => p.organizationId === orgId);

    const negativeStock = products.filter((p) => p.stockQty < 0);
    const missingContainerType = products.filter((p) => p.isReturnableContainer && !p.containerType);
    const orphanContracts = contracts.filter((c) => !roomIds.has(c.roomId));
    const orphanRooms = rooms.filter((r) => !buildingIds.has(r.buildingId));
    const overpaidInvoices = invoices.filter((i) => i.paidAmount > i.totalAmount);
    const depositMismatch = deposits.filter((d) => {
      const expected = Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0));
      return d.currentBalance !== undefined && Math.abs(d.currentBalance - expected) > 1;
    });

    const seenPostingKeys = new Set<string>();
    const duplicatePostings: string[] = [];
    for (const p of postings) {
      if (p.idempotencyKey && seenPostingKeys.has(p.idempotencyKey)) {
        duplicatePostings.push(p.id);
      } else if (p.idempotencyKey) {
        seenPostingKeys.add(p.idempotencyKey);
      }
    }

    const recon = ReconciliationService.runAll(state, orgId, selectedPeriod);

    const invalidBuildingCoords = buildings.filter(
      (b) =>
        typeof b.lat !== "number" ||
        typeof b.lng !== "number" ||
        !Number.isFinite(b.lat) ||
        !Number.isFinite(b.lng) ||
        b.lat < -90 ||
        b.lat > 90 ||
        b.lng < -180 ||
        b.lng > 180
    );
    const listings = (state.listings || []).filter((l) => l.organizationId === orgId);
    const invalidListingCoords = listings.filter(
      (l) =>
        typeof l.lat !== "number" ||
        typeof l.lng !== "number" ||
        !Number.isFinite(l.lat) ||
        !Number.isFinite(l.lng) ||
        l.lat < -90 ||
        l.lat > 90 ||
        l.lng < -180 ||
        l.lng > 180
    );
    const crossOrgListingRefs = listings.filter((l) => {
      const b = (state.buildings || []).find((x) => x.id === l.buildingId);
      return Boolean(b && b.organizationId !== l.organizationId);
    });

    const checks = [
      {
        label: "Tồn kho âm (StoreProduct)",
        count: negativeStock.length,
        detail: negativeStock.length ? negativeStock.map((p) => p.sku).join(", ") : "Không có SKU tồn âm",
      },
      {
        label: "Sản phẩm vỏ hoàn trả thiếu containerType",
        count: missingContainerType.length,
        detail: missingContainerType.length ? missingContainerType.map((p) => p.sku).join(", ") : "100% có khai báo rõ ràng",
      },
      {
        label: "Hợp đồng mồ côi (sai roomId)",
        count: orphanContracts.length,
        detail: orphanContracts.length ? orphanContracts.map((c) => c.code).join(", ") : "Toàn vẹn tham chiếu",
      },
      {
        label: "Phòng mồ côi (sai buildingId)",
        count: orphanRooms.length,
        detail: orphanRooms.length ? orphanRooms.map((r) => r.code).join(", ") : "Toàn vẹn tham chiếu",
      },
      {
        label: "Hóa đơn thu vượt tổng tiền",
        count: overpaidInvoices.length,
        detail: overpaidInvoices.length ? overpaidInvoices.map((i) => i.code).join(", ") : "Không có hóa đơn thu vượt",
      },
      {
        label: "Lệch số dư cọc khách",
        count: depositMismatch.length,
        detail: depositMismatch.length ? depositMismatch.map((d) => d.id).join(", ") : "Khớp công thức Thu − Hoàn − Khấu trừ",
      },
      {
        label: "Trùng idempotencyKey trong FinancialPosting",
        count: duplicatePostings.length,
        detail: duplicatePostings.length ? duplicatePostings.join(", ") : "Không phát hiện bút toán trùng",
      },
      {
        label: "Tọa độ tòa nhà không hợp lệ (lat/lng)",
        count: invalidBuildingCoords.length,
        detail: invalidBuildingCoords.length ? invalidBuildingCoords.map((b) => b.name).join(", ") : "100% tòa nhà có tọa độ hợp lệ",
      },
      {
        label: "Tọa độ tin đăng không hợp lệ (lat/lng)",
        count: invalidListingCoords.length,
        detail: invalidListingCoords.length ? invalidListingCoords.map((l) => l.id).join(", ") : "100% tin đăng có tọa độ hợp lệ",
      },
      {
        label: "Tin đăng tham chiếu tòa nhà khác tổ chức",
        count: crossOrgListingRefs.length,
        detail: crossOrgListingRefs.length ? crossOrgListingRefs.map((l) => l.id).join(", ") : "Toàn vẹn phân tách tổ chức",
      },
    ];

    return {
      checks,
      idemp,
      recon,
      totalIssues: checks.reduce((s, c) => s + c.count, 0),
    };
  }, [state, orgId, selectedPeriod]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">
            Kiểm soát toàn vẹn dữ liệu · Chỉ đọc (không tự sửa số liệu kế toán)
          </p>
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00A982]" />
            Trung tâm Toàn vẹn Dữ liệu (Data Integrity)
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>

      {/* Schema & Persistence KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Database className="w-4 h-4 text-[#00A982]" /> Schema / DB Version
          </div>
          <p className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
            v{state.schemaVersion || SCHEMA_VERSION} (DB {DATA_VERSION})
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <RefreshCw className="w-4 h-4 text-[#00A982]" /> Revision hiện tại
          </div>
          <p className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
            #{storageStatus.revision ?? state.revision ?? 1}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Idempotency Registry</div>
          <p className="mt-1 text-lg font-bold text-[#0F172A] dark:text-white">
            {report.idemp.length} bản ghi
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Lỗi toàn vẹn phát hiện</div>
          <p className={`mt-1 text-lg font-bold ${report.totalIssues === 0 ? "text-[#00A982]" : "text-rose-600"}`}>
            {report.totalIssues}
          </p>
        </div>
      </div>

      {/* Integrity Rules Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Kiểm tra tham chiếu, trùng lặp & bất thường
          </h2>
          <span className="text-xs text-slate-500">
            Đối soát 9 cặp: {report.recon.matchedCount} khớp · {report.recon.warningCount} cảnh báo · {report.recon.mismatchCount} lệch
          </span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {report.checks.map((c) => (
            <div key={c.label} className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#0F172A] dark:text-white">{c.label}</p>
                <p className="text-xs text-slate-500">{c.detail}</p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
                {c.count === 0 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#00A982]" />
                    <span className="text-[#007F64] dark:text-[#00A982]">OK</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <span className="text-rose-600">{c.count} lỗi</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Persisted Idempotency Registry Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Nhật ký Idempotency Registry (Transaction Engine V2)
          </h2>
        </div>
        {report.idemp.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500 text-center">
            Chưa có giao dịch V2 nào được ghi nhận trong tổ chức này.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">requestId</th>
                  <th className="text-left px-4 py-2 font-medium">Nghiệp vụ</th>
                  <th className="text-left px-4 py-2 font-medium">Fingerprint</th>
                  <th className="text-left px-4 py-2 font-medium">Rev</th>
                  <th className="text-left px-4 py-2 font-medium">Trạng thái</th>
                  <th className="text-left px-4 py-2 font-medium">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.idemp.slice(0, 20).map((r) => (
                  <tr key={r.requestId}>
                    <td className="px-4 py-2 font-mono">{r.requestId}</td>
                    <td className="px-4 py-2">{r.domain}</td>
                    <td className="px-4 py-2 font-mono text-slate-500">{r.payloadFingerprint}</td>
                    <td className="px-4 py-2">#{r.commitRevision}</td>
                    <td className="px-4 py-2 text-[#007F64] font-semibold">{r.status}</td>
                    <td className="px-4 py-2 text-slate-500">{r.createdAt.slice(0, 19).replace("T", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
