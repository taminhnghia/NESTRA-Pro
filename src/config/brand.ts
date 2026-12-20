export interface BrandEcosystemItem {
  id: string;
  name: string;
  labelVi: string;
  path: string;
}

export interface BrandConfig {
  brandName: string;
  brandShortName: string;
  productNameEn: string;
  productNameVi: string;
  brandTaglineVi: string;
  brandTaglineEn: string;
  brandDescription: string;
  companyName: string;
  domain: string;
  hotline: string;
  supportEmail: string;
  businessAddress: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  socialLinks: {
    facebook: string;
    zalo: string;
    youtube: string;
    tiktok: string;
  };
  defaultCurrency: "VND";
  defaultTimezone: string;
  ecosystem: BrandEcosystemItem[];
}

export const NESTRA_ECOSYSTEM: BrandEcosystemItem[] = [
  { id: "home", name: "NESTRA Home", labelVi: "Tìm thuê nhà ở", path: "/" },
  { id: "ai", name: "NESTRA AI", labelVi: "Trợ lý AI thông minh", path: "/tim-bang-ai" },
  { id: "host", name: "NESTRA Host", labelVi: "Quản lý cho thuê", path: "/host/dashboard" },
  { id: "living", name: "NESTRA Living", labelVi: "Cổng cư dân", path: "/tenant/dashboard" },
  { id: "maps", name: "NESTRA Maps", labelVi: "Bản đồ thông minh", path: "/ban-do" },
  { id: "match", name: "NESTRA Match", labelVi: "Ghép người ở cùng", path: "/o-ghep" },
  { id: "verify", name: "NESTRA Verify", labelVi: "Xác thực minh bạch", path: "/admin/verifications" },
  { id: "reels", name: "NESTRA Reels", labelVi: "Khám phá video", path: "/video" },
  { id: "insights", name: "NESTRA Insights", labelVi: "Dữ liệu giá thuê", path: "/bang-gia-thue" },
  { id: "services", name: "NESTRA Services", labelVi: "Dịch vụ sinh hoạt", path: "/dich-vu" },
  { id: "partner", name: "NESTRA Partner", labelVi: "Đối tác & môi giới", path: "/partner/dashboard" },
  { id: "business", name: "NESTRA Business", labelVi: "Gói giải pháp SaaS", path: "/bang-gia" },
];

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  brandName: "NESTRA",
  brandShortName: "NESTRA",
  productNameEn: "NESTRA – Smart Rental & Living Platform",
  productNameVi: "Nền tảng tìm thuê và quản lý nhà ở thông minh",
  brandTaglineVi: "Tổ ấm thông minh. Cuộc sống tốt hơn.",
  brandTaglineEn: "Smarter Homes. Better Living.",
  brandDescription:
    "Nền tảng tìm thuê và quản lý nhà ở thông minh tích hợp AI, bản đồ, công cụ tính tổng chi phí thực tế và phần mềm vận hành tòa nhà tại Việt Nam.",
  companyName: "NESTRA PropTech (Môi trường Demo)",
  domain: "nestra.vn",
  hotline: "1900 000 000 (DEMO)",
  supportEmail: "hotro@nestra-demo.vn",
  businessAddress: "Quận 1, TP. Hồ Chí Minh (Dữ liệu mô phỏng)",
  primaryColor: "#102A43",
  secondaryColor: "#00A982",
  accentColor: "#FF6846",
  socialLinks: {
    facebook: "https://facebook.com",
    zalo: "https://zalo.me",
    youtube: "https://youtube.com",
    tiktok: "https://tiktok.com",
  },
  defaultCurrency: "VND",
  defaultTimezone: "Asia/Ho_Chi_Minh",
  ecosystem: NESTRA_ECOSYSTEM,
};
