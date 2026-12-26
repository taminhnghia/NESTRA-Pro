-- NESTRA PRO V2.2 (SMP 12) — Migration 004: Strict Membership-Verified RLS Policies
-- Authorization relies on trusted `organization_memberships` rows + verified `auth.uid()`.
-- NEVER trusts client-supplied organization_id headers or request body fields.

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID) RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_memberships m
    WHERE m.organization_id = target_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'ACTIVE'
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.has_org_role(target_org_id UUID, allowed_roles TEXT[]) RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_memberships m
    WHERE m.organization_id = target_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'ACTIVE'
      AND m.role = ANY(allowed_roles)
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Enable RLS across every tenant-scoped table
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounting_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE broker_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE broker_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE utility_meters ENABLE ROW LEVEL SECURITY;
ALTER TABLE meter_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE smart_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE minimart_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE dead_letter_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Strict organization isolation policies (trusted membership lookup)
CREATE POLICY orgs_member_select ON organizations FOR SELECT USING (public.is_org_member(id));
CREATE POLICY memberships_self_or_owner ON organization_memberships FOR SELECT
  USING (user_id = auth.uid() OR public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));

CREATE POLICY properties_member_all ON properties USING (public.is_org_member(organization_id));
CREATE POLICY buildings_member_all ON buildings USING (public.is_org_member(organization_id));
CREATE POLICY floors_member_all ON floors USING (public.is_org_member(organization_id));
CREATE POLICY rooms_member_all ON rooms USING (public.is_org_member(organization_id));
CREATE POLICY beds_member_all ON beds USING (public.is_org_member(organization_id));
CREATE POLICY listings_member_all ON listings USING (public.is_org_member(organization_id));
CREATE POLICY tenants_member_all ON tenants USING (public.is_org_member(organization_id));
CREATE POLICY periods_member_select ON accounting_periods FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY periods_finance_write ON accounting_periods FOR ALL
  USING (public.has_org_role(organization_id, ARRAY['org_owner','accountant','platform_admin']));
CREATE POLICY contracts_member_all ON contracts USING (public.is_org_member(organization_id));
CREATE POLICY master_leases_member_all ON master_leases USING (public.is_org_member(organization_id));
CREATE POLICY deposits_member_all ON deposits USING (public.is_org_member(organization_id));
CREATE POLICY invoices_member_all ON invoices USING (public.is_org_member(organization_id));
CREATE POLICY payments_member_all ON payments USING (public.is_org_member(organization_id));
CREATE POLICY ledger_member_select ON ledger_entries FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY broker_leads_member_all ON broker_leads USING (public.is_org_member(organization_id));
CREATE POLICY broker_comm_member_all ON broker_commissions USING (public.is_org_member(organization_id));
CREATE POLICY meters_member_all ON utility_meters USING (public.is_org_member(organization_id));
CREATE POLICY readings_member_all ON meter_readings USING (public.is_org_member(organization_id));
CREATE POLICY devices_member_all ON smart_devices USING (public.is_org_member(organization_id));
CREATE POLICY minimart_member_all ON minimart_products USING (public.is_org_member(organization_id));
CREATE POLICY documents_member_all ON documents USING (public.is_org_member(organization_id));
CREATE POLICY notif_outbox_member_all ON notification_outbox USING (public.is_org_member(organization_id));
CREATE POLICY subscriptions_member_select ON org_subscriptions FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY idempotency_member_all ON idempotency_keys USING (public.is_org_member(organization_id));
CREATE POLICY outbox_member_all ON outbox_events USING (public.is_org_member(organization_id));
CREATE POLICY dlq_admin_only ON dead_letter_events FOR SELECT
  USING (public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));
CREATE POLICY audit_member_select ON audit_logs FOR SELECT
  USING (organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['org_owner','accountant','property_manager','platform_admin']));

INSERT INTO schema_migrations (version) VALUES ('004_rls_and_security_policies') ON CONFLICT (version) DO NOTHING;
