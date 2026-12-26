import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { AppProvider } from "@/src/contexts/AppContext";
import { HouseholdProvider } from "@/src/contexts/HouseholdContext";
import { ToastContainer } from "@/src/components/common/ToastContainer";
import { ErrorBoundary } from "@/src/components/common/ErrorBoundary";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { PageSkeleton, RouteProgressBar, ScrollToTop } from "@/src/components/common/Motion";
import { HomePage } from "@/src/pages/public/HomePage";

// Lazy-loaded secondary public routes (keeps initial bundle lean and fast)
const SearchPage = lazy(() => import("@/src/pages/public/SearchPage").then((m) => ({ default: m.SearchPage })));
const PropertyDetailPage = lazy(() => import("@/src/pages/public/PropertyDetailPage").then((m) => ({ default: m.PropertyDetailPage })));
const MapPage = lazy(() => import("@/src/pages/public/MapPage").then((m) => ({ default: m.MapPage })));
const AISearchPage = lazy(() => import("@/src/pages/public/AISearchPage").then((m) => ({ default: m.AISearchPage })));
const VideoReelsPage = lazy(() => import("@/src/pages/public/VideoReelsPage").then((m) => ({ default: m.VideoReelsPage })));
const ComparePage = lazy(() => import("@/src/pages/public/CompareFavoritesPage").then((m) => ({ default: m.ComparePage })));
const FavoritesPage = lazy(() => import("@/src/pages/public/CompareFavoritesPage").then((m) => ({ default: m.FavoritesPage })));
const RoommatesPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.RoommatesPage })));
const ServicesPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.ServicesPage })));
const MarketInsightsPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.MarketInsightsPage })));
const GuidesPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.GuidesPage })));
const PricingPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.PricingPage })));
const HostMiniSitePage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.HostMiniSitePage })));
const CreateListingPage = lazy(() => import("@/src/pages/public/CommunityPages").then((m) => ({ default: m.CreateListingPage })));
const QRResolverPage = lazy(() => import("@/src/pages/public/QRResolverPage").then((m) => ({ default: m.QRResolverPage })));
const RentalSimulatorPage = lazy(() => import("@/src/pages/public/RentalSimulatorPage").then((m) => ({ default: m.RentalSimulatorPage })));
const DemoCenterPage = lazy(() => import("@/src/pages/public/DemoCenterPage").then((m) => ({ default: m.DemoCenterPage })));
const AuthPage = lazy(() => import("@/src/pages/public/AuthPage").then((m) => ({ default: m.AuthPage })));

// Lazy-loaded portals (splits heavy charts, ExcelJS & enterprise modules per role)
const HostPortal = lazy(() => import("@/src/pages/host/HostPortal").then((m) => ({ default: m.HostPortal })));
const TenantPortal = lazy(() => import("@/src/pages/tenant/TenantPortal").then((m) => ({ default: m.TenantPortal })));
const PartnerPortal = lazy(() => import("@/src/pages/partner/PartnerPortal").then((m) => ({ default: m.PartnerPortal })));
const OwnerPortal = lazy(() => import("@/src/pages/owner/OwnerPortal").then((m) => ({ default: m.OwnerPortal })));
const BrokerPortal = lazy(() => import("@/src/pages/broker/BrokerPortal").then((m) => ({ default: m.BrokerPortal })));
const ServiceProviderPortal = lazy(() => import("@/src/pages/provider/ServiceProviderPortal").then((m) => ({ default: m.ServiceProviderPortal })));
const AdminPortal = lazy(() => import("@/src/pages/admin/AdminPortal").then((m) => ({ default: m.AdminPortal })));

function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4 animate-fade-up">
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
          <ScrollToTop />
          <RouteProgressBar />
          <ErrorBoundary>
          <Suspense fallback={<PageSkeleton />}>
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
              <Route path="/demo" element={<DemoCenterPage />} />
              <Route path="/auth" element={<AuthPage />} />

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
          </Suspense>
          </ErrorBoundary>
          <ToastContainer />
        </BrowserRouter>
      </HouseholdProvider>
    </AppProvider>
  );
}
