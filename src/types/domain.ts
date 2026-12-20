export type Language = "vi" | "en";

export type UserRole =
  | "guest"
  | "seeker"
  | "tenant"
  | "landlord"
  | "property_manager"
  | "accountant"
  | "maintenance"
  | "broker"
  | "service_provider"
  | "admin"
  | "super_admin";

export type OccupancyStatus =
  | "AVAILABLE"
  | "AVAILABLE_SOON"
  | "RESERVED"
  | "OCCUPIED"
  | "MAINTENANCE"
  | "INACTIVE"
  | "UNCONFIRMED";

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "RESCHEDULED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW"
  | "DECLINED";

export type ContractStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "PENDING_SIGNATURE"
  | "ACTIVE"
  | "EXPIRING_SOON"
  | "RENEWED"
  | "TERMINATED"
  | "EXPIRED"
  | "SETTLED";

export type InvoiceStatus =
  | "DRAFT"
  | "ISSUED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED"
  | "REFUNDED";

export type MaintenanceStatus =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "WAITING_PARTS"
  | "RESOLVED"
  | "CONFIRMED"
  | "CLOSED"
  | "CANCELLED";

export type FeeUnit =
  | "vnd_kwh"
  | "vnd_m3"
  | "vnd_person"
  | "vnd_room"
  | "vnd_vehicle"
  | "vnd_month"
  | "free"
  | "included"
  | "unknown";

export interface FeeRule {
  id: string;
  key:
    | "electricity"
    | "water"
    | "internet"
    | "parking"
    | "management"
    | "trash"
    | "cleaning"
    | "pet"
    | "ev_charging"
    | "other";
  label: string;
  unit: FeeUnit;
  amount: number | null; // null = unknown (never treat as 0!)
  confirmed: boolean;
}

export interface PropertyCategory {
  id: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  rentUnit: string;
  description: string;
  countHint: number;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  type: "landlord" | "company" | "agency";
  city: string;
  verified: boolean;
  planId: string;
  phonePublic: string;
  emailPublic: string;
  description: string;
  joinedAt: string;
}

export interface Building {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  city: string;
  ward: string;
  legacyArea: string;
  streetAddress: string;
  lat: number;
  lng: number;
  floors: number;
  image: string;
  nearbyLandmarks: Array<{ name: string; type: string; straightKm: number; estMinutesDemo?: number }>;
  amenities: string[];
}

export interface Room {
  id: string;
  buildingId: string;
  organizationId: string;
  code: string;
  floor: number;
  roomType: string;
  area: number;
  maxOccupants: number;
  baseRent: number;
  depositAmount: number;
  status: OccupancyStatus;
  availableFrom: string;
  lastConfirmedAt: string;
  confirmationSource: "host_one_tap" | "inspection" | "system_demo";
  currentTenantId?: string;
}

export interface Listing {
  id: string;
  slug: string;
  roomId: string;
  buildingId: string;
  organizationId: string;
  category: string;
  title: string;
  city: string;
  ward: string;
  legacyArea: string;
  publicAddress: string;
  lat: number;
  lng: number;
  baseRent: number;
  depositAmount: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  maxOccupants: number;
  availableFrom: string;
  minLeaseMonths: number;
  status: OccupancyStatus;
  lastConfirmedAt: string;
  publisherType: "owner" | "manager" | "authorized_broker";
  isVerified: boolean;
  verificationBadges: string[];
  isSponsored: boolean;
  hasVideo: boolean;
  hasTour360: boolean;
  images: string[];
  amenities: string[];
  feeRules: FeeRule[];
  description: string;
  houseRules: string[];
  rating: number | null;
  reviewCount: number;
  priceHistory: Array<{ date: string; price: number }>;
  nearbyLandmarks: Array<{ name: string; type: string; straightKm: number; estMinutesDemo?: number }>;
  publishedAt: string;
  isDemoData: true;
}

export interface Tenant {
  id: string;
  organizationId: string;
  fullName: string;
  phoneMasked: string;
  email: string;
  roomId: string;
  moveInDate: string;
  expectedMoveOutDate?: string;
  vehiclesCount: number;
  occupantsCount: number;
  status: "active" | "moving_out" | "former";
}

export interface Contract {
  id: string;
  code: string;
  organizationId: string;
  roomId: string;
  tenantId: string;
  monthlyRent: number;
  depositAmount: number;
  startDate: string;
  endDate: string;
  paymentDay: number;
  status: ContractStatus;
  version: number;
  signatureType: "demo_simulated" | "esign_provider";
  createdAt: string;
}

export interface MeterReading {
  id: string;
  organizationId: string;
  roomId: string;
  period: string; // YYYY-MM
  type: "electricity" | "water";
  previousReading: number;
  currentReading: number;
  consumption: number;
  unitPrice: number;
  amount: number;
  recordedAt: string;
  status: "pending" | "approved";
}

export interface InvoiceItem {
  label: string;
  amount: number;
  category: "rent" | "electricity" | "water" | "service" | "parking" | "discount" | "adjustment";
}

export interface Invoice {
  id: string;
  code: string;
  organizationId: string;
  roomId: string;
  tenantId: string;
  contractId: string;
  period: string; // YYYY-MM
  dueDate: string;
  items: InvoiceItem[];
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  issuedAt: string;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  organizationId: string;
  amount: number;
  method: "cash" | "bank_transfer" | "qr_demo" | "gateway_demo";
  paidAt: string;
  reference: string;
  idempotencyKey: string;
  note?: string;
}

export interface DepositRecord {
  id: string;
  organizationId: string;
  roomId: string;
  tenantId: string;
  requiredAmount: number;
  receivedAmount: number;
  refundedAmount: number;
  deductionAmount: number;
  deductionReason?: string;
  status: "held" | "partially_refunded" | "refunded" | "pending";
  receivedAt: string;
}

export interface Booking {
  id: string;
  listingId: string;
  roomId: string;
  organizationId: string;
  visitorName: string;
  visitorPhone: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  mode: "in_person" | "online";
  note: string;
  status: BookingStatus;
  createdAt: string;
}

export interface MaintenanceTicket {
  id: string;
  code: string;
  organizationId: string;
  roomId: string;
  reporterName: string;
  category: "Điện" | "Nước" | "Máy lạnh" | "Nội thất" | "An ninh" | "Khác";
  priority: "low" | "medium" | "high";
  title: string;
  description: string;
  assignedTo: string;
  estimatedCost: number;
  actualCost: number;
  status: MaintenanceStatus;
  createdAt: string;
}

export interface Lead {
  id: string;
  organizationId: string;
  fullName: string;
  contact: string;
  source: "Marketplace" | "Facebook" | "Zalo" | "Referral" | "Website" | "Direct Call";
  budgetMax: number;
  preferredArea: string;
  stage: "NEW" | "CONTACTED" | "QUALIFIED" | "VIEWING_BOOKED" | "NEGOTIATING" | "WON" | "LOST";
  assignedStaff: string;
  note: string;
  createdAt: string;
}

export interface RoommateProfile {
  id: string;
  nickname: string;
  city: string;
  preferredAreas: string[];
  budgetMax: number;
  moveInDate: string;
  schedule: "Dậy sớm" | "Linh hoạt" | "Làm việc muộn";
  cleanliness: "Rất gọn gàng" | "Gọn gàng" | "Thoải mái";
  cooking: boolean;
  smoking: boolean;
  petFriendly: boolean;
  wfh: boolean;
  bio: string;
  seekingType: "find_roommate" | "find_room";
  liked?: boolean;
  matched?: boolean;
}

export interface ServiceItem {
  id: string;
  category: string;
  providerName: string;
  title: string;
  priceFrom: number;
  priceUnit: string;
  areas: string[];
  description: string;
  verified: boolean;
}

export interface GuideArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  content: string[];
  readMinutes: number;
  publishedAt: string;
  image: string;
}

export interface ReviewItem {
  id: string;
  listingId: string;
  authorName: string;
  type: "verified_tenant" | "after_viewing";
  rating: number;
  text: string;
  createdAt: string;
  isDemoData: true;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: "booking" | "invoice" | "maintenance" | "availability" | "contract" | "system";
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface SubscriptionPlan {
  id: string;
  audience: "host" | "tenant";
  name: string;
  monthlyPrice: number;
  roomLimit: number | null;
  highlight?: boolean;
  features: string[];
}

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  organizationId?: string;
  tenantId?: string;
  defaultPath: string;
  description: string;
}

export interface AppStateData {
  organizations: Organization[];
  buildings: Building[];
  rooms: Room[];
  listings: Listing[];
  tenants: Tenant[];
  contracts: Contract[];
  meterReadings: MeterReading[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  deposits: DepositRecord[];
  bookings: Booking[];
  maintenanceTickets: MaintenanceTicket[];
  leads: Lead[];
  roommates: RoommateProfile[];
  services: ServiceItem[];
  guides: GuideArticle[];
  reviews: ReviewItem[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  favorites: string[];
  compareIds: string[];
  tourPlanIds: string[];
  savedSearches: Array<{ id: string; label: string; query: string; createdAt: string }>;
  activePlanByOrg: Record<string, string>;
  brandConfig: import("@/src/config/brand").BrandConfig;
  featureFlags: Record<import("@/src/config/featureFlags").FeatureFlagKey, boolean>;
  serviceOrders: Array<{ id: string; serviceId: string; title: string; customerName: string; scheduledDate: string; status: string; amount: number }>;
  sharedExpenses: Array<{ id: string; title: string; amount: number; paidBy: string; splitCount: number; date: string; settled: boolean }>;
  verificationRequests: Array<{ id: string; listingId: string; title: string; type: string; status: "PENDING" | "VERIFIED" | "REJECTED"; submittedAt: string }>;
  abuseReports: Array<{ id: string; listingId: string; reason: string; detail: string; status: "OPEN" | "RESOLVED"; createdAt: string }>;
}
