import { CostScenario, Language, UserRole } from "@/src/types/domain";
import { APP_RELEASE_LABEL, APP_VERSION } from "@/shared/appMeta";

export interface AppTranslations {
  nav: {
    search: string;
    map: string;
    video: string;
    roommate: string;
    services: string;
    guides: string;
    pricing: string;
    postListing: string;
    login: string;
    mainNavAria: string;
    openMenuAria: string;
    compare: string;
    saved: string;
    insights: string;
    hostPortal: string;
    tenantPortal: string;
    partnerPortal: string;
    adminPortal: string;
    ecosystem: string;
    tenants: string;
    hostsPartners: string;
    adminPrefs: string;
    savedRooms: string;
    miniSiteDemo: string;
    postRentalListing: string;
    rentalGuides: string;
    saasPricing: string;
    demoBanner: string;
    currentAccount: string;
    footerCopyright: string;
    footerMeta: string;
    switchLangAria: string;
  };
  hero: {
    eyebrowSuffix: string;
    headline: string;
    subheadline: string;
    locationPlaceholder: string;
    allCategories: string;
    categoryAria: string;
    anyBudget: string;
    maxBudgetAria: string;
    upTo3m: string;
    upTo45m: string;
    upTo6m: string;
    upTo10m: string;
    searchBtn: string;
    aiSearchBtn: string;
    mapSearchBtn: string;
    quickSuggest: string;
    demoNotice: string;
    photoAlt: string;
    photoEyebrow: string;
    proofConfirmed: string;
    proofVerified: string;
    proofCities: string;
    proofFreeViewing: string;
  };
  home: {
    categoriesTitle: string;
    categoriesSubtitle: string;
    viewAll: string;
    recentTitle: string;
    recentSubtitle: string;
    openFilters: string;
    transparencyEyebrow: string;
    transparencyTitle: string;
    transparencyDesc: string;
    compareCostBtn: string;
    viewInsightsBtn: string;
    pillar1Title: string;
    pillar1Desc: string;
    pillar2Title: string;
    pillar2Desc: string;
    pillar3Title: string;
    pillar3Desc: string;
    hostEyebrow: string;
    hostTitle: string;
    hostDesc: string;
    hostBullet1: string;
    hostBullet2: string;
    hostBullet3: string;
    hostCta: string;
    hostPricingCta: string;
    hostImgAlt: string;
    verifiedTitle: string;
    verifiedSubtitle: string;
    viewVerified: string;
    cityReady: string;
    cityListingsPrefix: string;
    cityFromPrefix: string;
    guidesTitle: string;
    allArticles: string;
    readMinutes: string;
    faqTitle: string;
  };
  common: {
    month: string;
    verified: string;
    sponsored: string;
    compare: string;
    addCompare: string;
    removeCompare: string;
    save: string;
    saved: string;
    unsave: string;
    bookViewing: string;
    estTotal: string;
    baseRent: string;
    perPerson: string;
    people: string;
    maxPeople: string;
    available: string;
    occupied: string;
    needsConfirm: string;
    unknownFees: string;
    matchScore: string;
    details: string;
    reset: string;
    resetDemo: string;
    darkMode: string;
    lightMode: string;
    toggleThemeAria: string;
    close: string;
    loading: string;
    included: string;
    unknown: string;
    backToHome: string;
    noResults: string;
    all: string;
  };
  household: {
    title: string;
    subtitle: string;
    occupants: string;
    motorbikes: string;
    cars: string;
    ev: string;
    electricity: string;
    water: string;
    monthlyTotal: string;
    moveInTotal: string;
    customScenario: string;
  };
  portal: {
    backToMarketplace: string;
    rolePrefix: string;
    quickSearch: string;
    quickSearchPlaceholder: string;
    noMatches: string;
    closeSidebarAria: string;
    openMenuAria: string;
    switchDemoAria: string;
    storageError: string;
    demoBadge: string;
    quickActions: string;
    quickActionsAria: string;
    navOverview: string;
    navMap: string;
    navUtilities: string;
    navInvoices: string;
    qaUtilities: string;
    qaInvoices: string;
    qaTransfer: string;
    qaHandover: string;
    qaCashbook: string;
    qaQR: string;
    hostSection: string;
    hostSetupTitle: string;
    tenantSection: string;
    tenantPortalName: string;
    partnerSection: string;
    partnerPortalName: string;
    adminSection: string;
    adminPortalName: string;
  };
  search: {
    title: string;
    subtitle: string;
    placeholder: string;
    sortLabel: string;
    sortDefault: string;
    sortTotalAsc: string;
    sortPerPersonAsc: string;
    sortMoveInAsc: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    sortConfirmed: string;
    allCities: string;
    allTypes: string;
    verifiedOnly: string;
    availableOnly: string;
    clearFilters: string;
    resultsSuffix: string;
    emptyTitle: string;
    emptyDesc: string;
    openMap: string;
    openAI: string;
  };
  partner: {
    kpiOrders: string;
    kpiValue: string;
    kpiCommission: string;
    colCode: string;
    colService: string;
    colCustomer: string;
    colDate: string;
    colAmount: string;
    colStatus: string;
  };
  hostNav: Record<string, string>;
  tenantNav: Record<string, string>;
  partnerNav: Record<string, string>;
  adminNav: Record<string, string>;
}

export const TRANSLATIONS: Record<Language, AppTranslations> = {
  vi: {
    nav: {
      search: "Tìm thuê",
      map: "Bản đồ",
      video: "Video",
      roommate: "Ở ghép",
      services: "Dịch vụ",
      guides: "Cẩm nang",
      pricing: "Bảng giá",
      postListing: "Đăng tin",
      login: "Đăng nhập",
      mainNavAria: "Điều hướng chính",
      openMenuAria: "Mở menu điều hướng",
      compare: "So sánh",
      saved: "Đã lưu",
      insights: "Dữ liệu giá thuê",
      hostPortal: "Cổng Chủ nhà",
      tenantPortal: "Cổng Người thuê",
      partnerPortal: "Cổng Đối tác",
      adminPortal: "Super Admin",
      ecosystem: "Hệ sinh thái",
      tenants: "Người thuê",
      hostsPartners: "Chủ nhà & Đối tác",
      adminPrefs: "Quản trị & Tùy chọn",
      savedRooms: "Phòng đã lưu",
      miniSiteDemo: "Website mini mẫu",
      postRentalListing: "Đăng tin cho thuê",
      rentalGuides: "Cẩm nang thuê nhà",
      saasPricing: "Bảng giá gói SaaS",
      demoBanner: "Chế độ Demo tương tác · Chuyển đổi nhanh vai trò trải nghiệm",
      currentAccount: "Tài khoản hiện tại:",
      footerCopyright: "Môi trường trình diễn (Dữ liệu mô phỏng, không phải tin đăng thực tế).",
      footerMeta: `Phiên bản ${APP_VERSION} (${APP_RELEASE_LABEL}) · Đơn vị: VND · Múi giờ Asia/Ho_Chi_Minh`,
      switchLangAria: "Chuyển đổi ngôn ngữ Tiếng Việt / English",
    },
    hero: {
      eyebrowSuffix: "Dữ liệu minh bạch",
      headline: "Bạn muốn sống ở đâu?",
      subheadline:
        "Tìm căn phòng phù hợp với ngân sách, công việc và phong cách sống của bạn — minh bạch từ tiền thuê đến chi phí điện nước.",
      locationPlaceholder: "Quận, trường đại học, tuyến metro...",
      allCategories: "Tất cả loại hình",
      categoryAria: "Loại hình bất động sản",
      anyBudget: "Mọi mức giá",
      maxBudgetAria: "Ngân sách tối đa",
      upTo3m: "≤ 3 triệu",
      upTo45m: "≤ 4.5 triệu",
      upTo6m: "≤ 6 triệu",
      upTo10m: "≤ 10 triệu",
      searchBtn: "Tìm kiếm",
      aiSearchBtn: "Tìm bằng AI",
      mapSearchBtn: "Mở bản đồ",
      quickSuggest: "Gợi ý nhanh:",
      demoNotice: "Chế độ Demo dữ liệu mẫu · Mọi thao tác được lưu cục bộ trên trình duyệt",
      photoAlt: "Không gian căn hộ hiện đại nhiều ánh sáng tại TP.HCM",
      photoEyebrow: "Dữ liệu Demo thực tế · Liên kết trực tiếp kho phòng",
      proofConfirmed: "Tin đang trống xác nhận dưới 7 ngày",
      proofVerified: "Bất động sản đã xác thực mẫu",
      proofCities: "Thành phố hỗ trợ danh mục địa phương",
      proofFreeViewing: "Phí đặt lịch xem phòng trực tiếp",
    },
    home: {
      categoriesTitle: "Khám phá theo loại hình",
      categoriesSubtitle: "Đa dạng đơn vị cho thuê theo phòng, căn hộ, giường hoặc diện tích.",
      viewAll: "Xem tất cả",
      recentTitle: "Phòng trống vừa xác nhận gần nhất",
      recentSubtitle: "Tin quá 7 ngày chưa xác nhận tự động bị ẩn khỏi danh sách phòng trống này.",
      openFilters: "Mở bộ lọc",
      transparencyEyebrow: "Cam kết minh bạch NESTRA",
      transparencyTitle: "Biết chính xác số tiền cần trả mỗi tháng trước khi đặt cọc",
      transparencyDesc:
        "Không còn bất ngờ vì phí điện nước hay dịch vụ ẩn. Công cụ tính tổng chi phí tự động cộng khoản cố định, ước tính điện nước theo số người và cảnh báo khoản chưa rõ.",
      compareCostBtn: "So sánh chi phí",
      viewInsightsBtn: "Xem dữ liệu giá thuê",
      pillar1Title: "Xác thực độc lập",
      pillar1Desc: "Tách biệt điểm xác thực thực tế khỏi các tin trả phí quảng cáo.",
      pillar2Title: "Phòng còn thật",
      pillar2Desc: "Chủ nhà xác nhận một chạm; phòng đã ký hợp đồng tự động ẩn khỏi danh sách trống.",
      pillar3Title: "Khám phá bằng video",
      pillar3Desc: "Xem nhanh bố cục và ánh sáng thực tế qua chuỗi Reels 9:16 trước khi đi xem.",
      hostEyebrow: "Dành cho chủ nhà & đơn vị vận hành",
      hostTitle: "Quản lý tòa nhà, điện nước, hợp đồng và công nợ trên một nền tảng duy nhất",
      hostDesc:
        "Mọi thay đổi trạng thái phòng, giá thuê hay hợp đồng trên phần mềm quản lý đều đồng bộ ngay sang Marketplace — không còn đăng tin thủ công nhiều lần.",
      hostBullet1: "Sơ đồ phòng trực quan theo tầng, xác nhận còn phòng một chạm",
      hostBullet2: "Tự động lập hóa đơn điện nước hàng loạt và tách riêng sổ tiền cọc",
      hostBullet3: "Khởi đầu miễn phí cho tối đa 10 phòng đầu tiên",
      hostCta: "Trải nghiệm Cổng Chủ nhà",
      hostPricingCta: "Xem bảng giá SaaS",
      hostImgAlt: "Tòa nhà căn hộ dịch vụ hiện đại quản lý trên NESTRA",
      verifiedTitle: "Bất động sản đã xác thực nổi bật",
      verifiedSubtitle: "Đã kiểm tra thông tin địa chỉ, hình ảnh và điều khoản chi phí mẫu.",
      viewVerified: "Xem phòng xác thực",
      cityReady: "Sẵn sàng mở rộng",
      cityListingsPrefix: "tin",
      cityFromPrefix: "từ",
      guidesTitle: "Cẩm nang thuê nhà",
      allArticles: "Tất cả bài viết",
      readMinutes: "phút đọc",
      faqTitle: "Câu hỏi thường gặp",
    },
    common: {
      month: "tháng",
      verified: "Xác thực",
      sponsored: "Tài trợ",
      compare: "So sánh",
      addCompare: "Thêm so sánh",
      removeCompare: "Bỏ so sánh",
      save: "Lưu",
      saved: "Đã lưu",
      unsave: "Bỏ lưu",
      bookViewing: "Đặt lịch xem",
      estTotal: "Tổng dự kiến",
      baseRent: "Giá thuê gốc",
      perPerson: "người",
      people: "người",
      maxPeople: "Tối đa",
      available: "Còn trống",
      occupied: "Đang thuê",
      needsConfirm: "Cần xác nhận lại",
      unknownFees: "có phí chưa rõ",
      matchScore: "Điểm phù hợp",
      details: "Chi tiết",
      reset: "Đặt lại",
      resetDemo: "Khôi phục dữ liệu mẫu",
      darkMode: "Tối",
      lightMode: "Sáng",
      toggleThemeAria: "Đổi giao diện sáng tối",
      close: "Đóng",
      loading: "Đang tải...",
      included: "Đã gồm",
      unknown: "Chưa rõ",
      backToHome: "Về trang tìm thuê",
      noResults: "Không tìm thấy kết quả phù hợp.",
      all: "Tất cả",
    },
    household: {
      title: "Hồ sơ chi phí hộ gia đình (đồng bộ toàn trang)",
      subtitle: "Mọi giá ước tính tự động tính theo đúng số người, xe và điện nước của bạn",
      occupants: "Số người",
      motorbikes: "Xe máy",
      cars: "Ô tô",
      ev: "Xe điện",
      electricity: "Điện (kWh)",
      water: "Nước (m³)",
      monthlyTotal: "Tổng dự kiến / tháng",
      moveInTotal: "Chi phí dọn vào ban đầu (cọc + tháng đầu)",
      customScenario: "Tùy chỉnh",
    },
    portal: {
      backToMarketplace: "Về trang tìm thuê",
      rolePrefix: "Vai trò",
      quickSearch: "Tìm nhanh...",
      quickSearchPlaceholder: "Tìm nhanh tính năng, trang quản lý...",
      noMatches: "Không tìm thấy mục phù hợp.",
      closeSidebarAria: "Đóng thanh bên",
      openMenuAria: "Mở menu quản trị",
      switchDemoAria: "Chuyển đổi tài khoản thử nghiệm",
      storageError: "Lỗi lưu cục bộ",
      demoBadge: "Thử nghiệm · v1.3",
      quickActions: "Thao tác nhanh",
      quickActionsAria: "Thao tác nhanh",
      navOverview: "Tổng quan",
      navMap: "Sơ đồ",
      navUtilities: "Điện nước",
      navInvoices: "Hóa đơn",
      qaUtilities: "Ghi điện nước",
      qaInvoices: "Lập hóa đơn",
      qaTransfer: "Chuyển phòng",
      qaHandover: "Biên bản bàn giao",
      qaCashbook: "Ghi sổ thu chi",
      qaQR: "Tạo mã QR",
      hostSection: "Cổng Chủ nhà",
      hostSetupTitle: "Thiết lập tổ chức",
      tenantSection: "Cổng Cư dân",
      tenantPortalName: "Cổng Cư dân",
      partnerSection: "Cổng Đối tác",
      partnerPortalName: "Đối tác & Môi giới",
      adminSection: `Quản trị · V${APP_VERSION}`,
      adminPortalName: "Bảng điều khiển quản trị cấp cao",
    },
    search: {
      title: "Tìm phòng phù hợp",
      subtitle: "Lọc theo vị trí, ngân sách và tổng chi phí ước tính thực tế",
      placeholder: "Tìm theo quận, đường, trường đại học, tiện ích...",
      sortLabel: "Sắp xếp",
      sortDefault: "Phù hợp nhất",
      sortTotalAsc: "Tổng chi phí thấp nhất",
      sortPerPersonAsc: "Chi phí/người thấp nhất",
      sortMoveInAsc: "Tiền vào ở thấp nhất",
      sortPriceAsc: "Giá thuê tăng dần",
      sortPriceDesc: "Giá thuê giảm dần",
      sortConfirmed: "Mới xác nhận nhất",
      allCities: "Mọi thành phố",
      allTypes: "Mọi loại hình",
      verifiedOnly: "Chỉ tin xác thực",
      availableOnly: "Chỉ phòng còn trống",
      clearFilters: "Xóa bộ lọc",
      resultsSuffix: "kết quả phù hợp",
      emptyTitle: "Chưa tìm thấy phòng phù hợp",
      emptyDesc: "Thử nới lỏng ngân sách hoặc xóa bớt bộ lọc để xem thêm lựa chọn.",
      openMap: "Xem bản đồ",
      openAI: "Tìm bằng AI",
    },
    partner: {
      kpiOrders: "Đơn dịch vụ đang quản lý",
      kpiValue: "Tổng giá trị đơn hàng",
      kpiCommission: "Hoa hồng dịch vụ (theo chính sách)",
      colCode: "Mã đơn",
      colService: "Dịch vụ",
      colCustomer: "Khách hàng",
      colDate: "Ngày hẹn",
      colAmount: "Giá trị",
      colStatus: "Trạng thái",
    },
    hostNav: {
      "/host/dashboard": "Tổng quan",
      "/host/smart-building": "Tòa nhà thông minh",
      "/host/properties": "Bất động sản",
      "/host/floors": "Tầng & Nhân bản",
      "/host/rooms": "Tòa nhà & Phòng",
      "/host/beds": "Giường / Ký túc xá",
      "/host/room-types": "Loại phòng mẫu",
      "/host/bulk": "Tạo phòng hàng loạt",
      "/host/occupancy": "Lịch lấp đầy",
      "/host/contracts": "Hợp đồng & Bàn giao",
      "/host/room-transfer": "Chuyển phòng",
      "/host/renewals": "Gia hạn & Phụ lục",
      "/host/handovers": "Biên bản bàn giao",
      "/host/rent-adjustments": "Điều chỉnh giá",
      "/host/deposits": "Sổ tiền cọc",
      "/host/pricing": "Bảng phí & Gói dịch vụ",
      "/host/utilities/quick-entry": "Ghi nhanh điện nước",
      "/host/invoices": "Điện nước & Hóa đơn",
      "/host/cashbook": "Sổ quỹ thu chi",
      "/host/expenses": "Chi phí vận hành",
      "/host/debt-collection": "Thu hồi công nợ",
      "/host/bookings": "Lịch xem & Khách hàng",
      "/host/maintenance": "Bảo trì",
      "/host/maintenance/calendar": "Lịch bảo trì",
      "/host/assets": "Tài sản & Nội thất",
      "/host/staff": "Nhân sự & Quyền",
      "/host/qr": "Mã QR NESTRA",
      "/host/import": "Nhập / Xuất bảng tính",
      "/host/documents": "Biểu mẫu in A4",
      "/host/rental-business": "Thuê tổng & Chủ nhà",
      "/host/brokers-commissions": "Môi giới & Hoa hồng",
      "/host/accounts-payable": "Công nợ & Đối soát",
      "/host/foundation": "Hạ tầng thiết bị thông minh",
      "/host/ai": "Trợ lý thông minh chủ nhà",
    },
    tenantNav: {
      "/tenant/dashboard": "Tổng quan",
      "/tenant/contracts": "Hợp đồng & Cọc",
      "/tenant/invoices": "Hóa đơn & Thanh toán",
      "/tenant/utilities": "Điện nước",
      "/tenant/maintenance": "Báo sự cố",
      "/tenant/expenses": "Chi phí chung",
      "/tenant/notifications": "Thông báo",
    },
    partnerNav: {
      "/partner/dashboard": "Tổng quan đối tác",
      "/partner/orders": "Đơn dịch vụ",
      "/partner/commissions": "Hoa hồng",
    },
    adminNav: {
      "/admin/dashboard": "Tổng quan hệ thống",
      "/admin/data-quality": "Chất lượng dữ liệu",
      "/admin/permissions": "Ma trận phân quyền",
      "/admin/master-data": "Dữ liệu danh mục",
      "/admin/verifications": "Kiểm duyệt xác thực",
      "/admin/reports-abuse": "Báo cáo vi phạm",
      "/admin/brand": "Nhận diện thương hiệu",
      "/admin/translations": "Quản lý ngôn ngữ",
      "/admin/service-setup": "Thiết lập dịch vụ",
      "/admin/system-health": "Tình trạng & Sao lưu",
      "/admin/audit-logs": "Nhật ký kiểm toán",
    },
  },
  en: {
    nav: {
      search: "Search",
      map: "Map",
      video: "Reels",
      roommate: "Roommates",
      services: "Services",
      guides: "Guides",
      pricing: "Pricing",
      postListing: "List room",
      login: "Sign in",
      mainNavAria: "Main navigation",
      openMenuAria: "Open navigation menu",
      compare: "Compare",
      saved: "Saved",
      insights: "Market Insights",
      hostPortal: "Host Portal",
      tenantPortal: "Tenant Portal",
      partnerPortal: "Partner Portal",
      adminPortal: "Super Admin",
      ecosystem: "Ecosystem",
      tenants: "Renters",
      hostsPartners: "Hosts & Partners",
      adminPrefs: "Admin & Preferences",
      savedRooms: "Saved rooms",
      miniSiteDemo: "Host mini-site demo",
      postRentalListing: "Post a listing",
      rentalGuides: "Rental guides",
      saasPricing: "SaaS pricing",
      demoBanner: "Interactive Demo Mode · Quick switch experience role",
      currentAccount: "Current account:",
      footerCopyright: "Demo environment (simulated data, not live rental listings).",
      footerMeta: `Version ${APP_VERSION} (${APP_RELEASE_LABEL}) · Currency: VND · Timezone Asia/Ho_Chi_Minh`,
      switchLangAria: "Switch language between Vietnamese and English",
    },
    hero: {
      eyebrowSuffix: "Transparent data",
      headline: "Where would you like to live?",
      subheadline:
        "Find verified rooms matching your budget, commute, and lifestyle — with transparent rent and living costs.",
      locationPlaceholder: "District, university, metro station...",
      allCategories: "All property types",
      categoryAria: "Property category",
      anyBudget: "Any budget",
      maxBudgetAria: "Maximum budget",
      upTo3m: "≤ 3M VND",
      upTo45m: "≤ 4.5M VND",
      upTo6m: "≤ 6M VND",
      upTo10m: "≤ 10M VND",
      searchBtn: "Search",
      aiSearchBtn: "AI Search",
      mapSearchBtn: "Map view",
      quickSuggest: "Quick picks:",
      demoNotice: "Demo mode with sample data · Changes persist locally in your browser",
      photoAlt: "Sunlit modern apartment living space in Ho Chi Minh City",
      photoEyebrow: "Live Demo Data · Connected directly to room inventory",
      proofConfirmed: "Available listings confirmed within 7 days",
      proofVerified: "Verified sample properties",
      proofCities: "Supported cities in local catalog",
      proofFreeViewing: "Fee to book an in-person viewing",
    },
    home: {
      categoriesTitle: "Explore by property type",
      categoriesSubtitle: "Flexible rental units by room, apartment, bed, or floor area.",
      viewAll: "View all",
      recentTitle: "Recently confirmed available rooms",
      recentSubtitle: "Listings unconfirmed for over 7 days are automatically hidden from this feed.",
      openFilters: "Open filters",
      transparencyEyebrow: "NESTRA Transparency Promise",
      transparencyTitle: "Know your real monthly cost before putting down a deposit",
      transparencyDesc:
        "No surprises from utility rates or hidden fees. The True Cost Calculator adds fixed charges, estimates electricity and water by household size, and flags unclear items.",
      compareCostBtn: "Compare costs",
      viewInsightsBtn: "Explore market rates",
      pillar1Title: "Independent verification",
      pillar1Desc: "Verification status is kept separate from paid sponsored placements.",
      pillar2Title: "Truly available rooms",
      pillar2Desc: "One-tap host confirmation; signed contracts automatically remove rooms from available listings.",
      pillar3Title: "Video-first discovery",
      pillar3Desc: "Preview real layouts and natural lighting in 9:16 Reels before visiting.",
      hostEyebrow: "For landlords & operators",
      hostTitle: "Manage buildings, utilities, contracts, and debt in one platform",
      hostDesc:
        "Every update to room status, pricing, or contracts syncs straight to the Marketplace — no more duplicate manual posting.",
      hostBullet1: "Visual floor-by-floor room board with one-tap availability confirmation",
      hostBullet2: "Automated batch utility billing and segregated deposit ledger",
      hostBullet3: "Start free for up to your first 10 rooms",
      hostCta: "Try Host Portal",
      hostPricingCta: "View SaaS plans",
      hostImgAlt: "Modern serviced apartment building managed on NESTRA",
      verifiedTitle: "Featured verified properties",
      verifiedSubtitle: "Checked for address details, photos, and transparent sample fee terms.",
      viewVerified: "View verified rooms",
      cityReady: "Ready to expand",
      cityListingsPrefix: "listings",
      cityFromPrefix: "from",
      guidesTitle: "Rental guides",
      allArticles: "All articles",
      readMinutes: "min read",
      faqTitle: "Frequently asked questions",
    },
    common: {
      month: "mo",
      verified: "Verified",
      sponsored: "Sponsored",
      compare: "Compare",
      addCompare: "Add to compare",
      removeCompare: "Remove from compare",
      save: "Save",
      saved: "Saved",
      unsave: "Remove saved",
      bookViewing: "Book viewing",
      estTotal: "Est. total",
      baseRent: "Base rent",
      perPerson: "person",
      people: "people",
      maxPeople: "Max",
      available: "Available",
      occupied: "Occupied",
      needsConfirm: "Needs confirmation",
      unknownFees: "unknown fees",
      matchScore: "Match score",
      details: "Details",
      reset: "Reset",
      resetDemo: "Reset demo data",
      darkMode: "Dark",
      lightMode: "Light",
      toggleThemeAria: "Toggle light or dark theme",
      close: "Close",
      loading: "Loading...",
      included: "Included",
      unknown: "Unknown",
      backToHome: "Back to Marketplace",
      noResults: "No matching results found.",
      all: "All",
    },
    household: {
      title: "Household cost profile (synced site-wide)",
      subtitle: "All estimated totals dynamically adjust to your occupants, vehicles, and utility usage",
      occupants: "Occupants",
      motorbikes: "Motorbikes",
      cars: "Cars",
      ev: "EVs",
      electricity: "Power (kWh)",
      water: "Water (m³)",
      monthlyTotal: "Est. monthly total",
      moveInTotal: "Initial move-in cost (deposit + month 1)",
      customScenario: "Custom",
    },
    portal: {
      backToMarketplace: "Back to Marketplace",
      rolePrefix: "Role",
      quickSearch: "Quick search...",
      quickSearchPlaceholder: "Jump to a feature or management page...",
      noMatches: "No matching items found.",
      closeSidebarAria: "Close sidebar",
      openMenuAria: "Open management menu",
      switchDemoAria: "Switch demo account",
      storageError: "Local storage error",
      demoBadge: "Demo · v1.3",
      quickActions: "Quick actions",
      quickActionsAria: "Quick actions",
      navOverview: "Overview",
      navMap: "Building",
      navUtilities: "Utilities",
      navInvoices: "Invoices",
      qaUtilities: "Utility entry",
      qaInvoices: "Create invoice",
      qaTransfer: "Room transfer",
      qaHandover: "Handover report",
      qaCashbook: "Cashbook entry",
      qaQR: "Generate QR",
      hostSection: "Host Portal",
      hostSetupTitle: "Organization Setup",
      tenantSection: "Resident Portal",
      tenantPortalName: "Resident Portal",
      partnerSection: "Partner Portal",
      partnerPortalName: "Partners & Brokers",
      adminSection: `Admin · V${APP_VERSION}`,
      adminPortalName: "Super Admin Console",
    },
    search: {
      title: "Find your next room",
      subtitle: "Filter by location, budget, and estimated real monthly cost",
      placeholder: "Search district, street, university, amenity...",
      sortLabel: "Sort",
      sortDefault: "Best match",
      sortTotalAsc: "Lowest monthly total",
      sortPerPersonAsc: "Lowest cost per person",
      sortMoveInAsc: "Lowest move-in cost",
      sortPriceAsc: "Rent: low to high",
      sortPriceDesc: "Rent: high to low",
      sortConfirmed: "Most recently confirmed",
      allCities: "All cities",
      allTypes: "All types",
      verifiedOnly: "Verified only",
      availableOnly: "Available only",
      clearFilters: "Clear filters",
      resultsSuffix: "matching listings",
      emptyTitle: "No matching rooms found",
      emptyDesc: "Try widening your budget or clearing some filters to see more options.",
      openMap: "Map view",
      openAI: "AI Search",
    },
    partner: {
      kpiOrders: "Managed service orders",
      kpiValue: "Total order value",
      kpiCommission: "Service commission (by policy)",
      colCode: "Order ID",
      colService: "Service",
      colCustomer: "Customer",
      colDate: "Scheduled date",
      colAmount: "Amount",
      colStatus: "Status",
    },
    hostNav: {
      "/host/dashboard": "Dashboard",
      "/host/smart-building": "Smart Building",
      "/host/properties": "Properties",
      "/host/floors": "Floors & Clone",
      "/host/rooms": "Buildings & Rooms",
      "/host/beds": "Beds / Dorms",
      "/host/room-types": "Room Types",
      "/host/bulk": "Bulk Room Creator",
      "/host/occupancy": "Occupancy Timeline",
      "/host/contracts": "Contracts & Handover",
      "/host/room-transfer": "Room Transfer",
      "/host/renewals": "Renewals & Appendix",
      "/host/handovers": "Handover Reports",
      "/host/rent-adjustments": "Rent Adjustments",
      "/host/deposits": "Deposit Ledger",
      "/host/pricing": "Fee Rules & Packages",
      "/host/utilities/quick-entry": "Quick Utility Entry",
      "/host/invoices": "Utilities & Invoices",
      "/host/cashbook": "Cashbook",
      "/host/expenses": "Operating Expenses",
      "/host/debt-collection": "Debt Collection",
      "/host/bookings": "Viewings & CRM",
      "/host/maintenance": "Maintenance",
      "/host/maintenance/calendar": "Maintenance Calendar",
      "/host/assets": "Assets & Furniture",
      "/host/staff": "Staff & Permissions",
      "/host/qr": "NESTRA QR",
      "/host/import": "Excel Import / Export",
      "/host/documents": "A4 Print Templates",
      "/host/rental-business": "Master Leases & Owners",
      "/host/brokers-commissions": "Brokers & Commissions",
      "/host/accounts-payable": "AP & Reconciliation",
      "/host/foundation": "IoT & MART Foundation",
      "/host/ai": "Host AI Assistant",
    },
    tenantNav: {
      "/tenant/dashboard": "Overview",
      "/tenant/contracts": "Contracts & Deposit",
      "/tenant/invoices": "Invoices & Payments",
      "/tenant/utilities": "Utilities",
      "/tenant/maintenance": "Maintenance Requests",
      "/tenant/expenses": "Shared Expenses",
      "/tenant/notifications": "Notifications",
    },
    partnerNav: {
      "/partner/dashboard": "Partner Overview",
      "/partner/orders": "Service Orders",
      "/partner/commissions": "Commissions",
    },
    adminNav: {
      "/admin/dashboard": "System Overview",
      "/admin/data-quality": "Data Quality",
      "/admin/permissions": "Permission Matrix",
      "/admin/master-data": "Master Data",
      "/admin/verifications": "Verifications",
      "/admin/reports-abuse": "Abuse Reports",
      "/admin/brand": "Brand Settings",
      "/admin/translations": "Language & Glossary",
      "/admin/service-setup": "Service Setup Center",
      "/admin/system-health": "Health & Backups",
      "/admin/audit-logs": "Audit Logs",
    },
  },
};

export const COST_SCENARIO_LABELS: Record<Language, Record<Exclude<CostScenario, "CUSTOM">, string>> = {
  vi: {
    ECONOMY: "Tiết kiệm",
    STANDARD: "Tiêu chuẩn",
    HIGH_USAGE: "Dùng nhiều",
  },
  en: {
    ECONOMY: "Economy",
    STANDARD: "Standard",
    HIGH_USAGE: "High usage",
  },
};

export const ROLE_LABELS_EN: Record<UserRole, string> = {
  guest: "Guest",
  seeker: "Home Seeker",
  tenant: "Tenant",
  landlord: "Landlord",
  org_owner: "Organization Owner",
  property_manager: "Property Manager",
  building_manager: "Building Manager",
  receptionist: "Receptionist",
  accountant: "Accountant",
  maintenance: "Maintenance Tech",
  sales_staff: "Sales Staff",
  broker: "Broker",
  service_provider: "Service Provider",
  verification_staff: "Verification Staff",
  customer_support: "Customer Support",
  admin: "Administrator",
  super_admin: "Super Admin",
  property_owner: "Property Owner",
  rental_operator: "Rental Operator",
  agency_owner: "Agency Owner",
  agency_manager: "Agency Manager",
  referrer: "Referral Partner",
};

export const DEMO_ACCOUNT_ROLE_LABELS_EN: Record<string, string> = {
  "acc-seeker": "Home Seeker",
  "acc-tenant": "Tenant — P101 (org-1)",
  "acc-tenant-1": "Tenant — P101 (org-1)",
  "acc-tenant-2": "Tenant — P202 (org-1)",
  "acc-tenant-3": "Tenant — GN502 (org-2)",
  "acc-tenant-4": "Tenant — AC702 (org-3)",
  "acc-tenant-5": "Tenant — SH803 (org-3)",
  "acc-tenant-unlinked": "Tenant (Unlinked)",
  "acc-landlord": "Host (Minh Anh House)",
  "acc-host": "Host (Minh Anh House)",
  "acc-multi-org": "Multi-Org Manager",
  "acc-host-new": "New Host (Onboarding)",
  "acc-partner": "Service Partner",
  "acc-admin": "Super Admin",
  "acc-owner": "Property Owner (Owner Portal)",
  "acc-operator": "Rental Operator (Sublease)",
  "acc-broker": "Independent Broker",
  "acc-agency-owner": "Agency Owner",
  "acc-accountant": "Accountant",
};

export const DEMO_ACCOUNT_ROLE_LABELS_VI: Record<string, string> = {
  "acc-seeker": "Người tìm nhà",
  "acc-tenant": "Người thuê — P101 (org-1)",
  "acc-tenant-1": "Người thuê — P101 (org-1)",
  "acc-tenant-2": "Người thuê — P202 (org-1)",
  "acc-tenant-3": "Người thuê — GN502 (org-2)",
  "acc-tenant-4": "Người thuê — AC702 (org-3)",
  "acc-tenant-5": "Người thuê — SH803 (org-3)",
  "acc-tenant-unlinked": "Người thuê (Chưa gắn hợp đồng)",
  "acc-landlord": "Chủ nhà (Minh Anh House)",
  "acc-host": "Chủ nhà (Minh Anh House)",
  "acc-multi-org": "Quản lý đa tổ chức",
  "acc-host-new": "Chủ nhà mới (Khởi tạo)",
  "acc-partner": "Đối tác & Môi giới",
  "acc-admin": "Quản trị cấp cao",
  "acc-owner": "Chủ sở hữu bất động sản (Cổng chủ sở hữu)",
  "acc-operator": "Đơn vị vận hành (Thuê - cho thuê lại)",
  "acc-broker": "Môi giới độc lập",
  "acc-agency-owner": "Chủ sàn môi giới",
  "acc-accountant": "Kế toán",
};

export function getDemoAccountRoleLabel(accountId: string, fallbackVi: string, lang: Language): string {
  if (lang === "en") return DEMO_ACCOUNT_ROLE_LABELS_EN[accountId] || fallbackVi;
  return DEMO_ACCOUNT_ROLE_LABELS_VI[accountId] || fallbackVi;
}
