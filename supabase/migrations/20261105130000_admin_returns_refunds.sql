CREATE TABLE IF NOT EXISTS return_policy_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_name TEXT NOT NULL DEFAULT 'default_return_policy',
  enabled BOOLEAN NOT NULL DEFAULT true,
  return_window_days INTEGER NOT NULL DEFAULT 7,
  allow_exchange BOOLEAN NOT NULL DEFAULT false,
  refund_shipping_allowed BOOLEAN NOT NULL DEFAULT false,
  restocking_fee_percentage NUMERIC(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL,
  customer_id UUID,
  customer_name_snapshot TEXT,
  customer_mobile_snapshot TEXT,
  return_reason TEXT,
  customer_description TEXT,
  requested_resolution TEXT NOT NULL DEFAULT 'refund',
  return_status TEXT NOT NULL DEFAULT 'pending_review',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id UUID NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  order_item_id UUID,
  product_id UUID,
  variant_id UUID,
  seller_id UUID,
  product_name_snapshot TEXT,
  sku_snapshot TEXT,
  colour_snapshot TEXT,
  size_snapshot TEXT,
  requested_quantity INTEGER NOT NULL DEFAULT 0,
  approved_quantity INTEGER NOT NULL DEFAULT 0,
  unit_price_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0,
  inspection_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id UUID NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  return_item_id UUID REFERENCES return_items(id) ON DELETE SET NULL,
  media_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  uploaded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id UUID NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  seller_id UUID,
  courier_partner TEXT,
  tracking_number TEXT,
  pickup_address_snapshot TEXT,
  return_destination TEXT,
  shipment_status TEXT NOT NULL DEFAULT 'pickup_pending',
  pickup_date TIMESTAMPTZ,
  expected_return_date TIMESTAMPTZ,
  actual_received_date TIMESTAMPTZ,
  return_shipping_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_item_id UUID NOT NULL REFERENCES return_items(id) ON DELETE CASCADE,
  inspection_status TEXT NOT NULL DEFAULT 'pending',
  received_quantity INTEGER NOT NULL DEFAULT 0,
  product_condition TEXT,
  packaging_condition TEXT,
  inspection_remarks TEXT,
  inspected_by TEXT,
  inspected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL,
  return_request_id UUID REFERENCES return_requests(id) ON DELETE SET NULL,
  customer_id UUID,
  requested_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  approved_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  completed_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  refund_method TEXT,
  refund_status TEXT NOT NULL DEFAULT 'pending_approval',
  transaction_reference TEXT,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  processed_by TEXT,
  processed_at TIMESTAMPTZ,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id UUID NOT NULL REFERENCES return_requests(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  remarks TEXT,
  changed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refund_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_id UUID NOT NULL REFERENCES refunds(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  transaction_reference TEXT,
  remarks TEXT,
  changed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_return_requests_order_id ON return_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_return_requests_customer_id ON return_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_return_requests_status ON return_requests(return_status);
CREATE INDEX IF NOT EXISTS idx_return_items_return_request_id ON return_items(return_request_id);
CREATE INDEX IF NOT EXISTS idx_return_media_return_request_id ON return_media(return_request_id);
CREATE INDEX IF NOT EXISTS idx_return_shipments_return_request_id ON return_shipments(return_request_id);
CREATE INDEX IF NOT EXISTS idx_refunds_order_id ON refunds(order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_return_request_id ON refunds(return_request_id);
CREATE INDEX IF NOT EXISTS idx_refund_status_history_refund_id ON refund_status_history(refund_id);
