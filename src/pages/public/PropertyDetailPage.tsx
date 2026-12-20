import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ShieldCheck,
  Heart,
  GitCompare,
  MapPin,
  Calendar,
  Flag,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { TrueCostCalculatorWidget } from "@/src/components/property/TrueCostCalculatorWidget";
import { SafeImage } from "@/src/components/common/SafeImage";
import { AMENITY_LABELS } from "@/src/data/seed/masterData";
import { formatVND, formatRelativeTimeVi, getStatusLabelVi, formatDateVN, hoursSince } from "@/src/utils/format";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";

export function PropertyDetailPage() {
  const { slug } = useParams();
  const { state, toggleFavorite, toggleCompare, createBooking, submitAbuseReport } = useApp();

  const enriched = slug ? MarketplaceQueryService.getPublicListingBySlug(state, slug) : null;
  const fallback = MarketplaceQueryService.getPublicListings(state)[0] || state.listings[0];
  const listing = enriched?.listing || fallback;
  const org = state.organizations.find((o) => o.id === listing.organizationId);
  const reviews = state.reviews.filter((r) => r.listingId === listing.id);
  const similar = MarketplaceQueryService.getAvailableListings(state)
    .filter((l) => l.id !== listing.id && (l.city === listing.city || l.category === listing.category))
    .slice(0, 3);

  const [activeImage, setActiveImage] = useState(0);
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [timeSlot, setTimeSlot] = useState("10:00");
  const [mode, setMode] = useState<"in_person" | "online">("in_person");
  const [note, setNote] = useState("");
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("Phòng đã hết nhưng chưa cập nhật");
  const [reportDetail, setReportDetail] = useState("");

  const isFav = state.favorites.includes(listing.id);
  const isCompared = state.compareIds.includes(listing.id);
  const isStale = hoursSince(listing.lastConfirmedAt) > 168;

  const handleBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    if (!visitorName.trim() || !visitorPhone.trim()) {
      setBookingError("Vui lòng nhập họ tên và số điện thoại liên hệ.");
      return;
    }
    const res = createBooking({
      listingId: listing.id,
      roomId: listing.roomId,
      organizationId: listing.organizationId,
      visitorName: visitorName.trim(),
      visitorPhone: visitorPhone.trim(),
      date,
      timeSlot,
      mode,
      note: note.trim(),
    });
    if (!res.ok) {
      setBookingError(res.error || "Không thể đặt lịch.");
    } else {
      setBookingSuccess(true);
      setNote("");
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between gap-4 mb-5 text-xs text-[#64748B] dark:text-slate-400">
          <div className="flex items-center gap-2 flex-wrap">
            <Link to="/tim-kiem" className="inline-flex items-center gap-1 hover:text-[#102A43] dark:hover:text-white">
              <ArrowLeft className="w-3.5 h-3.5" />
              Tìm thuê
            </Link>
            <span>/</span>
            <span>{listing.city}</span>
            <span>/</span>
            <span className="text-[#0F172A] dark:text-slate-200 font-medium line-clamp-1">{listing.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => toggleCompare(listing.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                isCompared
                  ? "border-[#00A982] text-[#007F64] bg-[#E5F8F2]"
                  : "border-[#E2E8F0] dark:border-slate-700"
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              So sánh
            </button>
            <button
              onClick={() => toggleFavorite(listing.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                isFav
                  ? "border-[#FF6846] text-[#FF6846] bg-rose-50 dark:bg-rose-950/30"
                  : "border-[#E2E8F0] dark:border-slate-700"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFav ? "fill-current" : ""}`} />
              {isFav ? "Đã lưu" : "Lưu"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Content */}
          <div className="lg:col-span-8 space-y-8">
            {/* Gallery */}
            <div className="space-y-3">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#F5F7FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-800">
                <SafeImage
                  src={listing.images[activeImage] || listing.images[0]}
                  alt={listing.title}
                  className="w-full h-full object-cover"
                />
              </div>
              {listing.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {listing.images.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      onClick={() => setActiveImage(i)}
                      className={`w-24 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${
                        activeImage === i ? "border-[#00A982]" : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <SafeImage src={img} alt={`Ảnh ${i + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Title & Live Availability */}
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] dark:text-slate-400 mb-2">
                <span className={isStale ? "text-amber-600 font-semibold" : "text-[#007F64] dark:text-emerald-400 font-semibold"}>
                  {isStale ? "Cần xác nhận lại tình trạng" : getStatusLabelVi(listing.status)}
                </span>
                <span>·</span>
                <span>Xác nhận {formatRelativeTimeVi(listing.lastConfirmedAt)}</span>
                <span>·</span>
                <span>Mã tin: {listing.id.toUpperCase()}</span>
                {listing.isSponsored && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-[#FF6846]">Tài trợ</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white leading-tight">
                {listing.title}
              </h1>
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#64748B] dark:text-slate-400">
                <MapPin className="w-4 h-4 text-[#00A982] shrink-0" />
                {listing.publicAddress}
              </p>

              {/* Key specs */}
              <div className="mt-5 py-4 border-y border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Giá thuê gốc</p>
                  <p className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(listing.baseRent)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Tiền cọc</p>
                  <p className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(listing.depositAmount)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Diện tích</p>
                  <p className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{listing.area} m²</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Số người tối đa</p>
                  <p className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{listing.maxOccupants} người</p>
                </div>
              </div>
            </div>

            {isStale && (
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <p>Tin đăng này đã quá 7 ngày chưa được chủ nhà xác nhận lại còn trống. Hãy gọi hoặc đặt câu hỏi xác minh trước khi đặt lịch đi xem.</p>
              </div>
            )}

            {/* Description & Amenities */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Mô tả không gian</h2>
              <p className="text-sm sm:text-base text-[#334155] dark:text-slate-300 leading-relaxed">
                {listing.description}
              </p>

              <h3 className="text-base font-semibold text-[#102A43] dark:text-white pt-3">Tiện nghi có sẵn</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
                {listing.amenities.map((a) => (
                  <div key={a} className="flex items-center gap-2 text-[#0F172A] dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-[#00A982] shrink-0" />
                    <span>{AMENITY_LABELS[a] || a}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* M07 True Cost Calculator */}
            <TrueCostCalculatorWidget listing={listing} />

            {/* Price History */}
            <div className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
              <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
                Lịch sử biến động giá thuê (dữ liệu nội bộ)
              </h2>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={listing.priceHistory}>
                    <XAxis dataKey="date" tickFormatter={(d) => formatDateVN(d).slice(0, 5)} tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}tr`} tick={{ fontSize: 12 }} width={48} />
                    <Tooltip formatter={(val) => [formatVND(Number(val)), "Giá thuê"]} />
                    <Area type="monotone" dataKey="price" stroke="#00A982" fill="#E5F8F2" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Nearby Landmarks */}
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
                Địa điểm lân cận (khoảng cách đường chim bay)
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Lưu ý: Chưa kết nối nhà cung cấp routing thực tế nên số km hiển thị theo đường chim bay; thời gian di chuyển được ghi rõ là tham khảo demo.
              </p>
              <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 border-y border-[#E2E8F0] dark:border-slate-800 text-sm">
                {listing.nearbyLandmarks.map((lm) => (
                  <div key={lm.name} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-[#0F172A] dark:text-white">{lm.name}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">{lm.type}</p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <p className="font-semibold text-[#102A43] dark:text-white">{lm.straightKm} km (đường chim bay)</p>
                      {lm.estMinutesDemo && (
                        <p className="text-[#64748B] dark:text-slate-400">~{lm.estMinutesDemo} phút (ước tính demo)</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* House Rules & Trust */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="text-base font-semibold text-[#102A43] dark:text-white mb-2.5">Nội quy & điều kiện thuê</h3>
                <ul className="space-y-1.5 text-sm text-[#334155] dark:text-slate-300 list-disc pl-4">
                  <li>Hợp đồng tối thiểu {listing.minLeaseMonths} tháng</li>
                  <li>Có thể chuyển vào từ: {formatDateVN(listing.availableFrom)}</li>
                  {listing.houseRules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#102A43] dark:text-white mb-2.5">Hồ sơ xác thực</h3>
                <div className="space-y-2 text-sm">
                  {listing.verificationBadges.map((b) => (
                    <div key={b} className="flex items-center gap-2 text-[#007F64] dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Reviews */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
                  Đánh giá ({reviews.length} mẫu demo)
                </h2>
              </div>
              {reviews.length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-slate-400">Chưa có đánh giá nào cho phòng này.</p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400 mb-1.5">
                        <span className="font-semibold text-[#0F172A] dark:text-white">{rev.authorName}</span>
                        <span>
                          {rev.type === "verified_tenant" ? "Đã thuê xác minh" : "Sau khi xem phòng"} · {rev.rating}/5 · {formatDateVN(rev.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[#334155] dark:text-slate-300">{rev.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sticky Booking Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="p-6 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-baseline justify-between mb-4 pb-4 border-b border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                    {formatVND(listing.baseRent)}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Giá thuê cơ bản / tháng</p>
                </div>
                <span className="text-xs font-semibold text-[#007F64] dark:text-emerald-400">
                  Miễn phí đặt lịch
                </span>
              </div>

              {listing.status === "OCCUPIED" || listing.status === "MAINTENANCE" ? (
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-[#64748B] dark:text-slate-300">
                  Phòng này hiện ở trạng thái <strong>{getStatusLabelVi(listing.status)}</strong> nên tạm ngưng nhận đặt xem mới.
                </div>
              ) : bookingSuccess ? (
                <div className="p-4 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/40 text-sm text-[#007F64] dark:text-emerald-300 space-y-2">
                  <p className="font-semibold">Đã gửi lịch xem phòng!</p>
                  <p className="text-xs">Chủ nhà sẽ xác nhận khung giờ {timeSlot} ngày {formatDateVN(date)} trong mục Lịch xem.</p>
                  <button onClick={() => setBookingSuccess(false)} className="text-xs underline font-semibold">
                    Đặt thêm khung giờ khác
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBooking} className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-[#64748B] block mb-1">Hình thức xem</label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl text-xs">
                      <button
                        type="button"
                        onClick={() => setMode("in_person")}
                        className={`py-2 rounded-lg font-medium ${mode === "in_person" ? "bg-white dark:bg-slate-700 shadow-sm text-[#102A43] dark:text-white" : "text-[#64748B]"}`}
                      >
                        Xem trực tiếp
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("online")}
                        className={`py-2 rounded-lg font-medium ${mode === "online" ? "bg-white dark:bg-slate-700 shadow-sm text-[#102A43] dark:text-white" : "text-[#64748B]"}`}
                      >
                        Video online
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-xs text-[#64748B] block mb-1">Ngày xem</span>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                        className="w-full px-2.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-[#64748B] block mb-1">Khung giờ</span>
                      <select
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="09:00">09:00</option>
                        <option value="10:00">10:00</option>
                        <option value="14:00">14:00</option>
                        <option value="15:00">15:00</option>
                        <option value="18:00">18:00</option>
                      </select>
                    </label>
                  </div>
                  <input
                    type="text"
                    placeholder="Họ và tên của bạn"
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="Số điện thoại (vd: 0900xxxxxx)"
                    value={visitorPhone}
                    onChange={(e) => setVisitorPhone(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                  <textarea
                    rows={2}
                    placeholder="Ghi chú thêm (vd: đi 2 người, nuôi mèo...)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none"
                  />
                  {bookingError && <p className="text-xs text-rose-600">{bookingError}</p>}
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    Đặt lịch xem phòng
                  </button>
                </form>
              )}

              {/* Host Profile */}
              {org && (
                <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {listing.publisherType === "owner" ? "Chính chủ" : listing.publisherType === "manager" ? "Đơn vị quản lý" : "Môi giới ủy quyền"}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <Link
                      to={`/chu-nha/${org.slug}`}
                      className="font-semibold text-sm text-[#102A43] dark:text-white hover:text-[#007F64]"
                    >
                      {org.name}
                    </Link>
                    {org.verified && (
                      <span className="text-xs text-[#007F64] font-medium inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> Đã xác minh
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">{org.phonePublic}</p>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowReportModal(true)}
              className="w-full py-2.5 text-xs text-[#64748B] hover:text-rose-600 inline-flex items-center justify-center gap-1.5"
            >
              <Flag className="w-3.5 h-3.5" />
              Báo cáo tin sai hoặc phòng đã hết
            </button>
          </aside>
        </div>

        {/* Similar Listings */}
        {similar.length > 0 && (
          <section className="mt-16 pt-10 border-t border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-xl font-bold text-[#102A43] dark:text-white mb-6">Phòng tương tự gần khu vực</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {similar.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-[#E2E8F0] dark:border-slate-700 space-y-4">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Báo cáo tin đăng</h2>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option>Phòng đã hết nhưng chưa cập nhật</option>
              <option>Giá thuê hoặc chi phí thực tế sai lệch</option>
              <option>Hình ảnh không đúng thực tế</option>
              <option>Nghi ngờ thông tin giả mạo</option>
            </select>
            <textarea
              rows={3}
              value={reportDetail}
              onChange={(e) => setReportDetail(e.target.value)}
              placeholder="Mô tả chi tiết để kiểm duyệt viên xử lý nhanh..."
              className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  submitAbuseReport(listing.id, reportReason, reportDetail);
                  setShowReportModal(false);
                  setReportDetail("");
                }}
                className="px-4 py-2 rounded-xl bg-[#FF6846] text-white text-sm font-semibold"
              >
                Gửi báo cáo
              </button>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
