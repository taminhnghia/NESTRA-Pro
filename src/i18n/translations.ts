import { Language } from "@/src/types/domain";

export const TRANSLATIONS: Record<
  Language,
  {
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
    };
    hero: {
      headline: string;
      subheadline: string;
      locationPlaceholder: string;
      searchBtn: string;
      aiSearchBtn: string;
      mapSearchBtn: string;
      demoNotice: string;
    };
    common: {
      month: string;
      verified: string;
      sponsored: string;
      compare: string;
      save: string;
      saved: string;
      bookViewing: string;
      estTotal: string;
      baseRent: string;
      perPerson: string;
      available: string;
      occupied: string;
      resetDemo: string;
      darkMode: string;
      lightMode: string;
    };
  }
> = {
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
    },
    hero: {
      headline: "Bạn muốn sống ở đâu?",
      subheadline:
        "Tìm căn phòng phù hợp với ngân sách, công việc và phong cách sống của bạn — minh bạch từ tiền thuê đến chi phí điện nước.",
      locationPlaceholder: "Quận, trường đại học, tuyến metro...",
      searchBtn: "Tìm kiếm",
      aiSearchBtn: "Tìm bằng AI",
      mapSearchBtn: "Mở bản đồ",
      demoNotice: "Chế độ Demo dữ liệu mẫu · Mọi thao tác được lưu cục bộ trên trình duyệt",
    },
    common: {
      month: "tháng",
      verified: "Đã xác thực",
      sponsored: "Tài trợ",
      compare: "So sánh",
      save: "Lưu",
      saved: "Đã lưu",
      bookViewing: "Đặt lịch xem",
      estTotal: "Tổng dự kiến",
      baseRent: "Giá thuê gốc",
      perPerson: "người",
      available: "Còn trống",
      occupied: "Đang thuê",
      resetDemo: "Khôi phục dữ liệu mẫu",
      darkMode: "Tối",
      lightMode: "Sáng",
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
    },
    hero: {
      headline: "Where would you like to live?",
      subheadline:
        "Find verified rooms matching your budget, commute, and lifestyle — with transparent rent and living costs.",
      locationPlaceholder: "District, university, metro station...",
      searchBtn: "Search",
      aiSearchBtn: "AI Search",
      mapSearchBtn: "Map view",
      demoNotice: "Demo mode with sample data · Changes persist locally in your browser",
    },
    common: {
      month: "mo",
      verified: "Verified",
      sponsored: "Sponsored",
      compare: "Compare",
      save: "Save",
      saved: "Saved",
      bookViewing: "Book viewing",
      estTotal: "Est. total",
      baseRent: "Base rent",
      perPerson: "person",
      available: "Available",
      occupied: "Occupied",
      resetDemo: "Reset demo data",
      darkMode: "Dark",
      lightMode: "Light",
    },
  },
};
