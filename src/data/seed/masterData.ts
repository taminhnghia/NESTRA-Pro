import { PropertyCategory, SubscriptionPlan } from "@/src/types/domain";

export const PROPERTY_IMAGES = {
  hero: "/src/assets/images/hero_modern_apartment_1797771300211.jpg",
  studio: "/src/assets/images/room_studio_balcony_1797771298641.jpg",
  loft: "/src/assets/images/room_loft_mezzanine_1797771298425.jpg",
  coliving: "/src/assets/images/room_coliving_suite_1797771301057.jpg",
  duplex: "/src/assets/images/room_duplex_bright_1797771301610.jpg",
  building: "/src/assets/images/building_modern_exterior_1797771302597.jpg",
};

export const PROPERTY_CATEGORIES: PropertyCategory[] = [
  { id: "cat-1", slug: "phong-tro", nameVi: "Phòng trọ", nameEn: "Rental Room", rentUnit: "phòng/tháng", description: "Phòng trọ riêng tư, chi phí tiết kiệm", countHint: 8 },
  { id: "cat-2", slug: "studio", nameVi: "Studio", nameEn: "Studio", rentUnit: "căn/tháng", description: "Căn hộ một không gian hiện đại, đầy đủ bếp", countHint: 7 },
  { id: "cat-3", slug: "can-ho", nameVi: "Căn hộ chung cư", nameEn: "Apartment", rentUnit: "căn/tháng", description: "Căn hộ tiện nghi, bảo vệ và thang máy 24/7", countHint: 5 },
  { id: "cat-4", slug: "duplex", nameVi: "Duplex", nameEn: "Duplex", rentUnit: "căn/tháng", description: "Thiết kế thông tầng thoáng đãng cho cặp đôi", countHint: 3 },
  { id: "cat-5", slug: "co-living", nameVi: "Co-living", nameEn: "Co-living", rentUnit: "phòng/tháng", description: "Không gian sống cộng đồng, làm việc linh hoạt", countHint: 4 },
  { id: "cat-6", slug: "ky-tuc-xa", nameVi: "Ký túc xá", nameEn: "Dormitory", rentUnit: "giường/tháng", description: "Giường tầng/sleepbox sạch sẽ gần trường đại học", countHint: 3 },
  { id: "cat-7", slug: "nha-nguyen-can", nameVi: "Nhà nguyên căn", nameEn: "Whole House", rentUnit: "căn/tháng", description: "Phù hợp gia đình hoặc nhóm bạn thuê lâu dài", countHint: 2 },
  { id: "cat-8", slug: "o-ghep", nameVi: "Ở ghép", nameEn: "Roommate Share", rentUnit: "người/tháng", description: "Chia sẻ chi phí thuê cùng người phù hợp", countHint: 2 },
  { id: "cat-9", slug: "mat-bang", nameVi: "Mặt bằng", nameEn: "Retail Space", rentUnit: "m²/tháng", description: "Mặt bằng kinh doanh vị trí dễ tiếp cận", countHint: 1 },
  { id: "cat-10", slug: "van-phong", nameVi: "Văn phòng", nameEn: "Office", rentUnit: "m²/tháng", description: "Văn phòng nhỏ cho startup và đội nhóm", countHint: 1 },
];

export const AMENITY_LABELS: Record<string, string> = {
  air_conditioner: "Máy lạnh",
  balcony: "Ban công",
  window: "Cửa sổ lớn",
  mezzanine: "Gác lửng",
  kitchen: "Bếp nấu ăn",
  fridge: "Tủ lạnh",
  washing_machine: "Máy giặt",
  elevator: "Thang máy",
  pet_allowed: "Cho nuôi thú cưng",
  independent_access: "Giờ giấc tự do",
  private_wc: "WC riêng",
  security_camera: "Camera an ninh",
  motorbike_parking: "Chỗ để xe máy",
  car_parking: "Đậu ô tô",
  ev_charging: "Sạc xe điện",
  wifi: "Wifi tốc độ cao",
  furnished: "Nội thất đầy đủ",
};

export const CITIES_MASTER = [
  { name: "TP.HCM", countLabel: "Ưu tiên dữ liệu Demo", wards: ["Phường Võ Thị Sáu", "Phường Bến Nghé", "Phường Thảo Điền", "Phường 25", "Phường Tân Phong", "Phường 12", "Phường 7"] },
  { name: "Hà Nội", countLabel: "Khu Cầu Giấy · Đống Đa", wards: ["Phường Dịch Vọng", "Phường Láng Hạ", "Phường Xuân La"] },
  { name: "Đà Nẵng", countLabel: "Khu Hải Châu · Sơn Trà", wards: ["Phường Thạch Thang", "Phường Phước Mỹ"] },
  { name: "Cần Thơ", countLabel: "Khu Ninh Kiều", wards: ["Phường Xuân Khánh", "Phường An Khánh"] },
  { name: "Huế", countLabel: "Khu trung tâm", wards: ["Phường Vĩnh Ninh"] },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: "host-free",
    audience: "host",
    name: "Miễn phí",
    monthlyPrice: 0,
    roomLimit: 10,
    features: ["Quản lý tối đa 10 phòng", "Xác nhận phòng trống một chạm", "Đăng tin miễn phí lên Marketplace", "Sổ theo dõi tiền cọc cơ bản"],
  },
  {
    id: "host-starter",
    audience: "host",
    name: "Starter",
    monthlyPrice: 79000,
    roomLimit: 30,
    features: ["Quản lý tối đa 30 phòng", "Ghi điện nước & tạo hóa đơn hàng loạt", "Nhắc lịch hợp đồng hết hạn", "Xuất báo cáo CSV"],
  },
  {
    id: "host-pro",
    audience: "host",
    name: "Professional",
    monthlyPrice: 149000,
    roomLimit: 70,
    highlight: true,
    features: ["Quản lý tối đa 70 phòng", "CRM & phễu khách hàng tiềm năng", "Trợ lý NESTRA AI viết tin & phân tích", "Website mini chủ nhà kèm QR Code"],
  },
  {
    id: "host-business",
    audience: "host",
    name: "Business",
    monthlyPrice: 299000,
    roomLimit: 150,
    features: ["Quản lý tối đa 150 phòng", "Phân quyền nhân sự theo tòa nhà", "Quản lý tài sản & lịch bảo trì định kỳ", "Kết nối webhook n8n"],
  },
  {
    id: "host-enterprise",
    audience: "host",
    name: "Enterprise",
    monthlyPrice: 599000,
    roomLimit: 300,
    features: ["Quản lý tối đa 300 phòng", "Hỗ trợ đa công ty & đa chi nhánh", "Adapter đồng bộ NEXO ERP", "Tư vấn triển khai chuyên biệt"],
  },
  {
    id: "tenant-free",
    audience: "tenant",
    name: "Cư dân Free",
    monthlyPrice: 0,
    roomLimit: null,
    features: ["Tìm kiếm & lọc chi phí thực tế", "Lưu danh sách yêu thích", "So sánh tối đa 5 phòng", "Đặt lịch xem phòng miễn phí"],
  },
  {
    id: "tenant-plus",
    audience: "tenant",
    name: "Plus",
    monthlyPrice: 29000,
    roomLimit: null,
    highlight: true,
    features: ["Cảnh báo phòng giảm giá tức thì", "Lưu không giới hạn bộ lọc tìm kiếm", "Tăng lượt kết nối ở ghép", "Ưu tiên hỗ trợ phản ánh"],
  },
  {
    id: "tenant-premium",
    audience: "tenant",
    name: "Premium",
    monthlyPrice: 59000,
    roomLimit: null,
    features: ["Trợ lý AI so sánh chi tiết hợp đồng", "Lập lộ trình xem nhiều phòng nâng cao", "Ưu đãi dịch vụ chuyển nhà & vệ sinh", "Xuất PDF hồ sơ chi phí"],
  },
];

export const PROMOTION_SERVICES = [
  { name: "Đẩy tin lên đầu", price: 10000, unit: "lần" },
  { name: "Tin nổi bật", price: 29000, unit: "ngày" },
  { name: "Gói VIP trang chủ", price: 59000, unit: "ngày" },
  { name: "Xác thực tại chỗ", price: 299000, unit: "gói" },
  { name: "Chụp ảnh chuyên nghiệp", price: 399000, unit: "gói" },
  { name: "Video Review 9:16", price: 699000, unit: "video" },
  { name: "Tour tham quan 360°", price: 999000, unit: "tour" },
  { name: "Marketing Combo", price: 1490000, unit: "combo" },
];

export const FAQS = [
  {
    q: "NESTRA có tính phí khi tôi đặt lịch xem phòng không?",
    a: "Hoàn toàn không. Bạn có thể đặt lịch xem trực tiếp hoặc xem online miễn phí trực tiếp với chủ nhà hoặc đơn vị quản lý được ủy quyền.",
  },
  {
    q: "Điểm tổng chi phí thực tế được tính như thế nào?",
    a: "NESTRA cộng tiền thuê cơ bản với các khoản phí cố định (internet, rác, gửi xe, quản lý) và ước tính điện nước theo số người. Khoản chưa có thông tin được đánh dấu 'Chưa rõ' thay vì tự mặc định 0 đ.",
  },
  {
    q: "Tin quảng cáo trả phí có làm tăng điểm xác thực không?",
    a: "Không. Nhãn 'Tài trợ' được tách biệt hoàn toàn khỏi Điểm uy tín và hệ thống xác thực thực tế (địa chỉ, hình ảnh, chủ sở hữu).",
  },
  {
    q: "Tôi có thể dùng phần mềm quản lý phòng trọ khi chưa nâng cấp gói không?",
    a: "Có. Gói Miễn phí hỗ trợ chủ nhà quản lý tối đa 10 phòng, xác nhận phòng trống một chạm và theo dõi tiền cọc cơ bản.",
  },
  {
    q: "Khi hạ gói thuê bao, dữ liệu phòng và hợp đồng có bị mất không?",
    a: "Không. NESTRA giữ nguyên toàn bộ dữ liệu hợp lệ của bạn và luôn cho phép xuất dữ liệu khi cần.",
  },
];
