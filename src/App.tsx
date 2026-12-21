import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { AppProvider } from "@/src/contexts/AppContext";
import { HouseholdProvider } from "@/src/contexts/HouseholdContext";
import { ToastContainer } from "@/src/components/common/ToastContainer";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { HomePage } from "@/src/pages/public/HomePage";
import { SearchPage } from "@/src/pages/public/SearchPage";
import { PropertyDetailPage } from "@/src/pages/public/PropertyDetailPage";
import { MapPage } from "@/src/pages/public/MapPage";
import { AISearchPage } from "@/src/pages/public/AISearchPage";
import { VideoReelsPage } from "@/src/pages/public/VideoReelsPage";
import { ComparePage, FavoritesPage } from "@/src/pages/public/CompareFavoritesPage";
import {
  RoommatesPage,
  ServicesPage,
  MarketInsightsPage,
  GuidesPage,
  PricingPage,
  HostMiniSitePage,
  CreateListingPage,
} from "@/src/pages/public/CommunityPages";
import { HostPortal } from "@/src/pages/host/HostPortal";
import { TenantPortal } from "@/src/pages/tenant/TenantPortal";
import { PartnerPortal } from "@/src/pages/partner/PartnerPortal";
import { AdminPortal } from "@/src/pages/admin/AdminPortal";
import { QRResolverPage } from "@/src/pages/public/QRResolverPage";
import { RentalSimulatorPage } from "@/src/pages/public/RentalSimulatorPage";
import { OwnerPortal } from "@/src/pages/owner/OwnerPortal";
import { BrokerPortal } from "@/src/pages/broker/BrokerPortal";
import { ServiceProviderPortal } from "@/src/pages/provider/ServiceProviderPortal";

function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
        <p className="font-mono text-4xl font-bold text-[#00A982]">404</p>
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">Không tìm thấy trang này</h1>
        <p className="text-sm text-[#64748B]">Đường dẫn có thể đã thay đổi hoặc không tồn tại.</p>
        <Link to="/" className="inline-block px-5 py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold">
          Quay về trang chủ
        </Link>
      </div>
    </PublicLayout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HouseholdProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Marketplace */}
          <Route path="/" element={<HomePage />} />
          <Route path="/tim-kiem" element={<SearchPage />} />
          <Route path="/phong-tro" element={<Navigate to="/tim-kiem?cat=phong-tro" replace />} />
          <Route path="/studio" element={<Navigate to="/tim-kiem?cat=studio" replace />} />
          <Route path="/can-ho" element={<Navigate to="/tim-kiem?cat=can-ho" replace />} />
          <Route path="/duplex" element={<Navigate to="/tim-kiem?cat=duplex" replace />} />
          <Route path="/ky-tuc-xa" element={<Navigate to="/tim-kiem?cat=ky-tuc-xa" replace />} />
          <Route path="/co-living" element={<Navigate to="/tim-kiem?cat=co-living" replace />} />
          <Route path="/nha-nguyen-can" element={<Navigate to="/tim-kiem?cat=nha-nguyen-can" replace />} />
          <Route path="/ban-do" element={<MapPage />} />
          <Route path="/phong/:slug" element={<PropertyDetailPage />} />
          <Route path="/chu-nha/:slug" element={<HostMiniSitePage />} />
          <Route path="/video" element={<VideoReelsPage />} />
          <Route path="/so-sanh" element={<ComparePage />} />
          <Route path="/da-luu" element={<FavoritesPage />} />
          <Route path="/tim-bang-ai" element={<AISearchPage />} />
          <Route path="/o-ghep" element={<RoommatesPage />} />
          <Route path="/dich-vu" element={<ServicesPage />} />
          <Route path="/bang-gia-thue" element={<MarketInsightsPage />} />
          <Route path="/cam-nang" element={<GuidesPage />} />
          <Route path="/cam-nang/:slug" element={<GuidesPage />} />
          <Route path="/bang-gia" element={<PricingPage />} />
          <Route path="/dang-tin" element={<CreateListingPage />} />

          {/* Host Portal */}
          <Route path="/host" element={<Navigate to="/host/dashboard" replace />} />
          <Route path="/host/*" element={<HostPortal />} />

          {/* Tenant Portal */}
          <Route path="/tenant" element={<Navigate to="/tenant/dashboard" replace />} />
          <Route path="/tenant/*" element={<TenantPortal />} />

          {/* Partner Portal */}
          <Route path="/partner" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="/partner/*" element={<PartnerPortal />} />

          {/* V1.3.0 Public Resolver & Simulator */}
          <Route path="/qr/:token" element={<QRResolverPage />} />
          <Route path="/tools/rental-business-simulator" element={<RentalSimulatorPage />} />

          {/* Owner Portal (Strict Owner Isolation) */}
          <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
          <Route path="/owner/*" element={<OwnerPortal />} />

          {/* Broker Portal (Mobile-first) */}
          <Route path="/broker" element={<Navigate to="/broker/dashboard" replace />} />
          <Route path="/broker/*" element={<BrokerPortal />} />

          {/* Service Provider Portal (V2.0 Phase 6) */}
          <Route path="/provider" element={<Navigate to="/provider/dashboard" replace />} />
          <Route path="/provider/*" element={<ServiceProviderPortal />} />

          {/* Admin Portal */}
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/*" element={<AdminPortal />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
      </HouseholdProvider>
    </AppProvider>
  );
}
