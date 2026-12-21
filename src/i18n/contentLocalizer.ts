import type {
  FeeRule,
  GuideArticle,
  Listing,
  ReviewItem,
  RoommateProfile,
  ServiceItem,
  SubscriptionPlan,
} from "@/src/types/domain";
import type { Language } from "@/src/types/domain";
import { AMENITY_LABELS } from "@/src/data/seed/masterData";

export const CITY_LABELS_EN: Record<string, string> = {
  "TP.HCM": "Ho Chi Minh City",
  "TP. Hồ Chí Minh": "Ho Chi Minh City",
  "Hà Nội": "Hanoi",
  "Đà Nẵng": "Da Nang",
  "Cần Thơ": "Can Tho",
  "Huế": "Hue",
  "Hải Phòng": "Hai Phong",
  "Bình Dương": "Binh Duong",
  "Đồng Nai": "Dong Nai",
};

export function localizeCity(city: string, lang: Language): string {
  if (lang === "vi") return city;
  return CITY_LABELS_EN[city] || city;
}

const RENT_UNIT_EN: Record<string, string> = {
  "phòng/tháng": "room/month",
  "căn/tháng": "unit/month",
  "giường/tháng": "bed/month",
  "người/tháng": "person/month",
  "m²/tháng": "sqm/month",
  "chuyến": "trip",
  "máy": "unit",
  "lần": "visit",
  "tháng": "month",
  "lượt": "call-out",
  "ngày": "day",
  "gói": "package",
  "video": "video",
  "tour": "tour",
  "combo": "bundle",
};

export function localizeUnit(unit: string, lang: Language): string {
  if (lang === "vi") return unit;
  return RENT_UNIT_EN[unit] || unit;
}

export const AMENITY_LABELS_EN: Record<string, string> = {
  air_conditioner: "Air conditioning",
  balcony: "Balcony",
  window: "Large window",
  mezzanine: "Mezzanine loft",
  kitchen: "Private kitchen",
  fridge: "Refrigerator",
  washing_machine: "Washing machine",
  elevator: "Elevator",
  pet_allowed: "Pet friendly",
  independent_access: "Flexible hours (24/7)",
  private_wc: "Private bathroom",
  security_camera: "Security cameras",
  motorbike_parking: "Motorbike parking",
  car_parking: "Car parking",
  ev_charging: "EV charging",
  wifi: "High-speed Wi-Fi",
  furnished: "Fully furnished",
};

export function localizeAmenity(key: string, lang: Language): string {
  if (lang === "en") return AMENITY_LABELS_EN[key] || AMENITY_LABELS[key] || key;
  return AMENITY_LABELS[key] || key;
}

export const CATEGORY_DESC_EN: Record<string, string> = {
  "phong-tro": "Private, budget-friendly rental rooms",
  studio: "Modern open-plan studios with private kitchen",
  "can-ho": "Full-service apartments with elevator & 24/7 security",
  duplex: "Airy two-level duplex units ideal for couples",
  "co-living": "Community-driven living with flexible workspaces",
  "ky-tuc-xa": "Clean bunk beds & sleepboxes near universities",
  "nha-nguyen-can": "Whole houses for families or long-term groups",
  "o-ghep": "Share rent and living costs with compatible roommates",
  "mat-bang": "Accessible ground-floor retail spaces",
  "van-phong": "Compact office suites for startups and teams",
};

/** Translates Vietnamese administrative addresses into natural English when in EN mode. */
export function localizeAddress(addr: string, lang: Language): string {
  if (lang === "vi" || !addr) return addr;
  return addr
    .replace(/\bTP\. Hồ Chí Minh\b/g, "Ho Chi Minh City")
    .replace(/\bTP\.HCM\b/g, "Ho Chi Minh City")
    .replace(/\bTP\. Thủ Đức\b/g, "Thu Duc City")
    .replace(/\bHà Nội\b/g, "Hanoi")
    .replace(/\bĐà Nẵng\b/g, "Da Nang")
    .replace(/\bCần Thơ\b/g, "Can Tho")
    .replace(/\bHuế\b/g, "Hue")
    .replace(/\bPhường Võ Thị Sáu\b/g, "Vo Thi Sau Ward")
    .replace(/\bPhường Bến Nghé\b/g, "Ben Nghe Ward")
    .replace(/\bPhường Thảo Điền\b/g, "Thao Dien Ward")
    .replace(/\bPhường Tân Phong\b/g, "Tan Phong Ward")
    .replace(/\bPhường Dịch Vọng\b/g, "Dich Vong Ward")
    .replace(/\bPhường Láng Hạ\b/g, "Lang Ha Ward")
    .replace(/\bPhường Xuân La\b/g, "Xuan La Ward")
    .replace(/\bPhường Thạch Thang\b/g, "Thach Thang Ward")
    .replace(/\bPhường Phước Mỹ\b/g, "Phuoc My Ward")
    .replace(/\bPhường Xuân Khánh\b/g, "Xuan Khanh Ward")
    .replace(/\bPhường An Khánh\b/g, "An Khanh Ward")
    .replace(/\bPhường Vĩnh Ninh\b/g, "Vinh Ninh Ward")
    .replace(/\bPhường (\d+)\b/g, "Ward $1")
    .replace(/\bPhường\s+/g, "Ward ")
    .replace(/\bQuận (\d+)\b/g, "District $1")
    .replace(/\bBình Thạnh\b/g, "Binh Thanh")
    .replace(/\bGò Vấp\b/g, "Go Vap")
    .replace(/\bPhú Nhuận\b/g, "Phu Nhuan")
    .replace(/\bThảo Điền\b/g, "Thao Dien")
    .replace(/\bCầu Giấy\b/g, "Cau Giay")
    .replace(/\bĐống Đa\b/g, "Dong Da")
    .replace(/\bHải Châu\b/g, "Hai Chau")
    .replace(/\bSơn Trà\b/g, "Son Tra")
    .replace(/\bNinh Kiều\b/g, "Ninh Kieu")
    .replace(/\bTân Bình\b/g, "Tan Binh")
    .replace(/\bĐường\s+/g, "")
    .replace(/\bHẻm\s+/g, "Alley ");
}

const LISTING_I18N_EN: Record<string, { title: string; description: string }> = {
  "lst-1": {
    title: "Bright Window Room near UEH Campus A — District 3",
    description:
      "Clean private first-floor room with a window facing a leafy courtyard, flexible 24/7 access, and no live-in landlord. Ideal for UEH students or young professionals working in District 1 and District 3.",
  },
  "lst-2": {
    title: "Sunlit Balcony Studio with Private Kitchen — Vo Thi Sau",
    description:
      "Minimalist oak-furnished studio featuring a morning-sun balcony and convenient kitchenette. Secured with smart keycard entry and floor-controlled elevator access.",
  },
  "lst-3": {
    title: "Two-Level Duplex with Workspace — Available in 14 Days",
    description:
      "38 sqm duplex filled with natural light and high ceilings, suited for 2–3 working professionals looking for distinct living and sleeping zones.",
  },
  "lst-4": {
    title: "Wooden Mezzanine Room Steps from HUTECH — Binh Thanh",
    description:
      "Loft room with a 1.9 m mezzanine, sturdy timber stairs, and a study desk beside a wide window. Clean, vaccinated cats are welcome with a hygiene agreement.",
  },
  "lst-5": {
    title: "Minimalist Studio 1.6 km from Tan Cang Metro Station",
    description:
      "Quiet studio tucked inside a car-accessible alley on Nguyen Gia Tri Street, offering an easy commute to District 1 or Thu Duc City via Metro Line 1.",
  },
  "lst-6": {
    title: "1BR Serviced Apartment with Green View — Thao Dien",
    description:
      "45 sqm living space surrounded by greenery, just 600 m from Thao Dien Metro Station. Ground-floor car parking and EV charging station available.",
  },
  "lst-7": {
    title: "Premium Pet-Friendly Studio in Thao Dien",
    description:
      "Cozy layout featuring a wide desk by the glass window, ideal for remote workers (WFH) with small dogs or cats.",
  },
  "lst-8": {
    title: "Privacy-Curtain Dorm Bed — Near Van Lang Univ. Campus 3",
    description:
      "Private sleeping pod with reading lamp, power outlet, personal locker, and a quiet shared study lounge.",
  },
  "lst-9": {
    title: "Freshly Painted Room Under 3M VND — Phan Van Tri",
    description:
      "Budget-friendly option for students or office staff in Go Vap with separate electricity and water sub-meters.",
  },
  "lst-10": {
    title: "Modern Studio on Duy Tan Street — Cau Giay, Hanoi",
    description:
      "Just a 4-minute walk to the Duy Tan office hub. Fully furnished with bed, wardrobe, induction stove, and range hood.",
  },
  "lst-11": {
    title: "Airy Shared-Ready Room for 2 — Dich Vong, Hanoi",
    description:
      "Located near Cau Giay Park in a safe, educated neighborhood with wide roads and hallway security cameras.",
  },
  "lst-12": {
    title: "Breezy Balcony Studio near Dragon Bridge — Da Nang",
    description:
      "Mini-apartment in central Hai Chau, tailored for specialists and freelancers living in Da Nang.",
  },
  "lst-13": {
    title: "Full-Glass Two-Level Duplex — Quang Trung, Hai Chau",
    description:
      "Contemporary duplex with a mezzanine home-office corner overlooking the city center.",
  },
  "lst-14": {
    title: "Value Loft Room in Binh Thanh (Needs Re-confirmation)",
    description:
      "Sample listing demonstrating Live Availability: unconfirmed for over 7 days and automatically hidden from the confirmed-available feed.",
  },
};

export function localizeListingTitle(listing: Pick<Listing, "id" | "title">, lang: Language): string {
  if (lang === "vi") return listing.title;
  return LISTING_I18N_EN[listing.id]?.title || listing.title;
}

export function localizeListingDescription(listing: Pick<Listing, "id" | "description">, lang: Language): string {
  if (lang === "vi") return listing.description;
  return LISTING_I18N_EN[listing.id]?.description || listing.description;
}

const BADGE_EN: Record<string, string> = {
  "Xác thực SĐT": "Phone verified",
  "Xác thực địa chỉ": "Address verified",
  "Hình ảnh thực tế": "Real photos verified",
  "Quyền cho thuê": "Lease rights verified",
};

export function localizeVerificationBadge(badge: string, lang: Language): string {
  if (lang === "vi") return badge;
  return BADGE_EN[badge] || badge;
}

const HOUSE_RULE_EN: Record<string, string> = {
  "Thanh toán tiền thuê trước ngày 05 hàng tháng": "Rent is due before the 5th of each month",
  "Giữ yên lặng khu vực chung sau 22:30": "Quiet hours in common areas after 22:30",
  "Khai báo tạm trú đầy đủ theo quy định": "Temporary residence registration required by law",
  "Không sử dụng thiết bị cháy nổ trong phòng": "No flammable or explosive appliances allowed",
};

export function localizeHouseRule(rule: string, lang: Language): string {
  if (lang === "vi") return rule;
  return HOUSE_RULE_EN[rule] || rule;
}

const LANDMARK_TYPE_EN: Record<string, string> = {
  "Trường đại học": "University",
  "Đại học": "University",
  "Ga Metro": "Metro station",
  "Siêu thị": "Supermarket",
  "Trung tâm thương mại": "Shopping mall",
  "Bệnh viện": "Hospital",
  "Công viên": "Park",
  "Khu văn phòng": "Office hub",
  "Cầu / Địa danh": "Landmark",
  "Địa danh": "Landmark",
};

export function localizeLandmarkType(type: string, lang: Language): string {
  if (lang === "vi") return type;
  return LANDMARK_TYPE_EN[type] || type;
}

const REVIEW_EN: Record<string, { author: string; text: string }> = {
  "rev-1": {
    author: "Minh Thu (DEMO)",
    text: "The room is spotless and matches the photos. Monthly utility readings are transparent and repairs are handled quickly.",
  },
  "rev-2": {
    author: "Quoc Khanh (DEMO)",
    text: "Lovely sunlit balcony and quiet alley. Just note parking feels slightly pricey if you keep two motorbikes.",
  },
  "rev-3": {
    author: "Hoang Yen (DEMO)",
    text: "Spacious mezzanine and genuinely cat-friendly. Only a few minutes from HUTECH.",
  },
};

export function localizeReview(rev: ReviewItem, lang: Language): { authorName: string; text: string } {
  if (lang === "vi") return { authorName: rev.authorName, text: rev.text };
  const mapped = REVIEW_EN[rev.id];
  return mapped ? { authorName: mapped.author, text: mapped.text } : { authorName: rev.authorName, text: rev.text };
}

const GUIDE_EN: Record<string, { category: string; title: string; excerpt: string; content: string[] }> = {
  "gd-1": {
    category: "Renting Tips",
    title: "12-Point Checklist Before Putting Down a Rental Deposit",
    excerpt: "From water pressure and utility billing to deposit refund terms — avoid unexpected costs before you sign.",
    content: [
      "Always confirm the full monthly cost—including rent, electricity, water, parking, Wi-Fi, and trash fees—before transferring a holding deposit.",
      "Inspect afternoon natural light, street noise, cellular reception, and bathroom water pressure in person.",
      "Photograph meter readings, wall condition, AC unit, and plumbing fixtures, and record them in a mutually signed handover sheet.",
    ],
  },
  "gd-2": {
    category: "Finance",
    title: "How to Calculate True Monthly Rental Costs for Professionals",
    excerpt: "Why a 3.8M VND advertised room can easily cost 4.9M VND/month—and how to budget accurately.",
    content: [
      "Beyond base rent, commonly overlooked costs include AC electricity in hot months, per-person water charges, parking, and management fees.",
      "Sharing with a roommate or picking a well-ventilated shaded balcony can reduce per-person costs by 25–35%.",
    ],
  },
  "gd-3": {
    category: "Neighborhoods",
    title: "Best Rental Areas Near UEH, HUTECH, and Van Lang University",
    excerpt: "Compare typical rents, commute times, and live room availability across major university clusters.",
    content: [
      "Vo Thi Sau (District 3) and Nguyen Gia Tri (Binh Thanh) offer convenient commutes—just double-check curfew rules before booking.",
      "For tighter budgets under 3M VND/month, Go Vap and modern dorm pods near Van Lang University offer great value.",
    ],
  },
};

export function localizeGuide(g: GuideArticle, lang: Language): GuideArticle {
  if (lang === "vi") return g;
  const mapped = GUIDE_EN[g.id];
  if (!mapped) return g;
  return { ...g, ...mapped };
}

export const FAQS_EN = [
  {
    q: "Does NESTRA charge a fee when I book a room viewing?",
    a: "Never. You can schedule an in-person or online video viewing for free directly with the landlord or authorized property manager.",
  },
  {
    q: "How is the estimated true monthly cost calculated?",
    a: "NESTRA adds base rent to fixed recurring fees (internet, trash, parking, management) and estimates electricity and water by household size. Missing items are marked 'Unknown' rather than silently assumed to be 0 VND.",
  },
  {
    q: "Do sponsored ads boost a listing's verification score?",
    a: "No. 'Sponsored' labels are strictly separated from trust scores and on-site verification (address, photos, and ownership rights).",
  },
  {
    q: "Can I use the landlord management tools without upgrading?",
    a: "Yes. The Free plan lets hosts manage up to 10 rooms, confirm availability in one tap, and maintain a basic deposit ledger.",
  },
  {
    q: "Will I lose room or contract data if I downgrade my plan?",
    a: "No. NESTRA keeps all of your valid records intact and allows exporting your data whenever you need.",
  },
];

const SERVICE_EN: Record<string, { category: string; title: string; description: string; priceUnit: string }> = {
  "svc-1": {
    category: "Moving",
    title: "Full-Service Room Move (500kg Truck)",
    description: "Includes protective wrapping, stair carry assistance, and basic furniture setup.",
    priceUnit: "trip",
  },
  "svc-2": {
    category: "AC Cleaning",
    title: "AC Deep Clean & Refrigerant Check",
    description: "Punctual certified technicians with a 30-day leak-free warranty.",
    priceUnit: "unit",
  },
  "svc-3": {
    category: "Home Cleaning",
    title: "Move-In / Move-Out Deep Cleaning",
    description: "Kitchen, bathroom, glass, and floor sanitation using gentle eco-friendly solutions.",
    priceUnit: "visit",
  },
  "svc-4": {
    category: "Internet Setup",
    title: "High-Speed Fiber Wi-Fi Installation",
    description: "Free setup fee on 6–12 month plans.",
    priceUnit: "month",
  },
  "svc-5": {
    category: "Furniture Rental",
    title: "Desk & Ergonomic Chair Bundle",
    description: "Ideal for remote workers renting unfurnished studios.",
    priceUnit: "month",
  },
  "svc-6": {
    category: "Plumbing & Electrical",
    title: "Emergency Inspection & Repair",
    description: "Replace outlets, faucets, and lighting fixtures within 2 hours.",
    priceUnit: "call-out",
  },
};

export function localizeService(s: ServiceItem, lang: Language): ServiceItem {
  if (lang === "vi") return s;
  const mapped = SERVICE_EN[s.id];
  const areas = s.areas.map((a) => localizeCity(a, lang));
  return mapped ? { ...s, ...mapped, areas } : { ...s, areas };
}

const ROOMMATE_EN: Record<
  string,
  { schedule: string; cleanliness: string; bio: string }
> = {
  "rmt-1": {
    schedule: "Early riser",
    cleanliness: "Very tidy",
    bio: "3rd-year UEH student who enjoys a quiet space and transparent utility splitting.",
  },
  "rmt-2": {
    schedule: "Flexible",
    cleanliness: "Tidy",
    bio: "Hybrid graphic designer looking to share a bright 2-bedroom apartment.",
  },
  "rmt-3": {
    schedule: "Early riser",
    cleanliness: "Very tidy",
    bio: "Marketing specialist living with one fully vaccinated cat.",
  },
  "rmt-4": {
    schedule: "Night owl",
    cleanliness: "Tidy",
    bio: "Software engineer working near Duy Tan; easy-going and respects personal space.",
  },
};

export function localizeRoommate(
  r: RoommateProfile,
  lang: Language
): Omit<RoommateProfile, "schedule" | "cleanliness"> & { schedule: string; cleanliness: string } {
  if (lang === "vi") return r;
  const mapped = ROOMMATE_EN[r.id];
  return {
    ...r,
    city: localizeCity(r.city, lang),
    preferredAreas: r.preferredAreas.map((a: string) => localizeAddress(a, lang)),
    ...(mapped || {}),
  };
}

const PLAN_EN: Record<string, { name: string; features: string[] }> = {
  "host-free": {
    name: "Free",
    features: [
      "Manage up to 10 rooms",
      "One-tap availability confirmation",
      "Free marketplace listings",
      "Basic deposit tracking ledger",
    ],
  },
  "host-starter": {
    name: "Starter",
    features: [
      "Manage up to 30 rooms",
      "Utility readings & batch invoicing",
      "Contract expiration reminders",
      "CSV report exports",
    ],
  },
  "host-pro": {
    name: "Professional",
    features: [
      "Manage up to 70 rooms",
      "CRM & lead pipeline tracking",
      "NESTRA AI listing & ops assistant",
      "Mini host site with QR code",
    ],
  },
  "host-business": {
    name: "Business",
    features: [
      "Manage up to 150 rooms",
      "Per-building staff permissions",
      "Asset inventory & maintenance calendar",
      "n8n webhook integration",
    ],
  },
  "host-enterprise": {
    name: "Enterprise",
    features: [
      "Manage up to 300 rooms",
      "Multi-company & multi-branch support",
      "NEXO ERP sync adapter",
      "Dedicated onboarding guidance",
    ],
  },
  "tenant-free": {
    name: "Tenant Free",
    features: [
      "True monthly cost search & filters",
      "Save favorite listings",
      "Compare up to 5 rooms",
      "Free room viewing bookings",
    ],
  },
  "tenant-plus": {
    name: "Plus",
    features: [
      "Instant price-drop alerts",
      "Unlimited saved search filters",
      "Expanded roommate connections",
      "Priority issue support",
    ],
  },
  "tenant-premium": {
    name: "Premium",
    features: [
      "AI side-by-side contract comparison",
      "Smart multi-room viewing route",
      "Discounts on moving & cleaning",
      "Exportable PDF cost breakdown",
    ],
  },
};

export function localizePlan(plan: SubscriptionPlan, lang: Language): SubscriptionPlan {
  if (lang === "vi") return plan;
  const mapped = PLAN_EN[plan.id];
  return mapped ? { ...plan, ...mapped } : plan;
}

const PROMO_SERVICE_EN: Record<string, { name: string; unit: string }> = {
  "Đẩy tin lên đầu": { name: "Top Listing Boost", unit: "boost" },
  "Tin nổi bật": { name: "Featured Listing", unit: "day" },
  "Gói VIP trang chủ": { name: "Homepage VIP Spotlight", unit: "day" },
  "Xác thực tại chỗ": { name: "On-Site Verification", unit: "package" },
  "Chụp ảnh chuyên nghiệp": { name: "Professional Photography", unit: "package" },
  "Video Review 9:16": { name: "9:16 Video Walkthrough", unit: "video" },
  "Tour tham quan 360°": { name: "360° Virtual Tour", unit: "tour" },
  "Marketing Combo": { name: "Marketing Bundle", unit: "bundle" },
};

export function localizePromoService(
  item: { name: string; price: number; unit: string },
  lang: Language
): { name: string; price: number; unit: string } {
  if (lang === "vi") return item;
  const mapped = PROMO_SERVICE_EN[item.name];
  return mapped ? { ...item, ...mapped } : item;
}

/** Localizes True Cost Calculator breakdown labels & notes into pure EN / pure VI. */
export function localizeCalcLine(
  label: string,
  note: string,
  lang: Language
): { label: string; note: string } {
  if (lang === "vi") return { label, note };
  const labelMap: Record<string, string> = {
    "Tiền thuê cơ bản": "Base rent",
    "Tiền điện": "Electricity",
    "Điện sinh hoạt": "Electricity",
    "Tiền nước": "Water",
    "Nước sinh hoạt": "Water",
    "Internet / Wifi": "Internet / Wi-Fi",
    "Internet": "Internet",
    "Gửi xe máy": "Motorbike parking",
    "Gửi xe": "Parking",
    "Phí gửi xe": "Parking fee",
    "Phí quản lý": "Management fee",
    "Phí quản lý & rác": "Management & trash fee",
    "Phí rác": "Trash fee",
    "Rác sinh hoạt": "Trash fee",
    "Phí dịch vụ": "Service fee",
    "Phí thú cưng": "Pet fee",
    "Nuôi thú cưng": "Pet fee",
    "Gửi ô tô": "Car parking",
    "Sạc xe điện": "EV charging",
  };
  let enLabel = labelMap[label] || label;
  if (enLabel === label) {
    enLabel = label
      .replace(/^Điện\b/i, "Electricity")
      .replace(/^Nước\b/i, "Water")
      .replace(/^Phí quản lý\b/i, "Management fee")
      .replace(/^Phí dịch vụ\b/i, "Service fee")
      .replace(/^Phí rác\b/i, "Trash fee")
      .replace(/^Gửi xe\b/i, "Parking")
      .replace(/^Phí thú cưng\b/i, "Pet fee");
  }
  const enNote = note
    .replace(/Cố định hàng tháng/g, "Fixed monthly")
    .replace(/Chưa có dữ liệu — cần hỏi chủ nhà \(không coi là miễn phí\)/g, "Not provided — confirm with landlord (not assumed free)")
    .replace(/Đã bao gồm trong giá thuê/g, "Included in base rent")
    .replace(/Miễn phí/g, "Free")
    .replace(/Cố định \/ phòng/g, "Fixed per room")
    .replace(/Cố định \/ tháng/g, "Fixed monthly")
    .replace(/Theo đầu người/g, "Per occupant")
    .replace(/Theo số xe/g, "Per vehicle")
    .replace(/Theo công tơ/g, "Meter-based")
    .replace(/Theo bậc thang/g, "Tiered usage")
    .replace(/người/g, "person(s)")
    .replace(/xe/g, "vehicle(s)")
    .replace(/đ\/kWh/g, "VND/kWh")
    .replace(/đ\/m³/g, "VND/m³")
    .replace(/đ\/tháng/g, "VND/month")
    .replace(/đ\/người/g, "VND/person")
    .replace(/đ\/xe/g, "VND/vehicle")
    .replace(/đ/g, " VND");
  return { label: enLabel, note: enNote };
}

/** Localizes service order titles/customer notes on Partner Portal. */
export function localizeServiceOrderTitle(title: string, lang: Language): string {
  if (lang === "vi") return title;
  const map: Record<string, string> = {
    "Vệ sinh & kiểm tra gas máy lạnh": "AC Deep Clean & Refrigerant Check",
    "Chuyển phòng trọn gói xe tải 500kg": "Full-Service Room Move (500kg Truck)",
    "Dọn dẹp phòng trước khi nhận / trả": "Move-In / Move-Out Deep Cleaning",
    "Lắp đặt wifi cáp quang tốc độ cao": "High-Speed Fiber Wi-Fi Installation",
    "Combo bàn làm việc & ghế công thái học": "Desk & Ergonomic Chair Bundle",
    "Kiểm tra & sửa chữa sự cố khẩn cấp": "Emergency Inspection & Repair",
  };
  return map[title] || title;
}

/** Localizes common toast notifications emitted from AppContext without breaking tests. */
export function localizeToastMessage(text: string, lang: Language): string {
  if (lang === "vi") return text;
  const exact: Record<string, string> = {
    "Đã thêm vào danh sách yêu thích.": "Added to saved rooms.",
    "Đã bỏ khỏi danh sách yêu thích.": "Removed from saved rooms.",
    "Đã thêm vào danh sách so sánh.": "Added to comparison.",
    "Đã bỏ khỏi danh sách so sánh.": "Removed from comparison.",
    "Chỉ so sánh tối đa 5 phòng cùng lúc.": "You can compare up to 5 rooms at a time.",
    "Đã cập nhật nhận diện thương hiệu.": "Brand settings updated.",
    "Đã khôi phục dữ liệu mẫu.": "Demo data restored.",
    "Đã gửi báo cáo vi phạm cho kiểm duyệt viên.": "Abuse report submitted for review.",
    "Đã phê duyệt yêu cầu xác thực.": "Verification request approved.",
    "Đã từ chối yêu cầu xác thực.": "Verification request rejected.",
    "Đã đánh dấu xử lý báo cáo vi phạm.": "Abuse report marked resolved.",
    "Đã lưu dữ liệu danh mục.": "Master data item saved.",
    "Đã nhập bản sao lưu JSON thành công.": "JSON backup imported successfully.",
    "Đã tải xuống bản sao lưu JSON.": "Downloaded JSON backup file.",
    "Đã lưu cấu hình thương hiệu.": "Brand configuration saved.",
    "Đã tạo đơn dịch vụ mẫu thành công.": "Sample service order created.",
    "Đã đăng tin mẫu mới.": "New sample listing published.",
    "Đã chuyển gói dịch vụ.": "Subscription plan updated.",
    "Đã gửi yêu cầu kết nối ở ghép.": "Roommate connection request sent.",
  };
  if (exact[text]) return exact[text];
  return text
    .replace(/^Đã thêm vào danh sách yêu thích/, "Added to saved rooms")
    .replace(/^Đã cập nhật/, "Updated")
    .replace(/^Đã lưu/, "Saved")
    .replace(/^Đã tạo/, "Created")
    .replace(/^Đã xóa/, "Deleted")
    .replace(/^Không thể/, "Unable to");
}

export function localizeFeeRuleLabel(rule: Pick<FeeRule, "label">, lang: Language): string {
  return localizeCalcLine(rule.label, "", lang).label;
}
