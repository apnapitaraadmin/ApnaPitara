export const returnStatuses = [
  "pending_review",
  "approved",
  "rejected",
  "pickup_pending",
  "pickup_scheduled",
  "picked_up",
  "in_transit",
  "delivered_to_seller",
  "inspection_pending",
  "inspection_completed",
  "refund_pending",
  "refund_completed",
] as const;

export const refundStatuses = [
  "not_applicable",
  "pending_approval",
  "approved",
  "processing",
  "completed",
  "failed",
  "reversed",
] as const;

export const returnReasons = [
  "Product damaged",
  "Wrong product received",
  "Different product received",
  "Product defective",
  "Size issue",
  "Colour/design mismatch",
  "Product not as described",
  "Missing item or accessories",
  "Other",
] as const;

export type ReturnRequest = {
  id: string;
  return_number: string;
  order_id: string;
  order_number: string;
  customer_id: string;
  customer_name: string;
  customer_mobile: string;
  customer_email: string | null;
  seller_id: string;
  seller_name: string;
  seller_code: string;
  product_name: string;
  sku_snapshot: string;
  colour_snapshot: string;
  size_snapshot: string;
  return_reason: string;
  customer_description: string | null;
  requested_resolution: "refund" | "exchange";
  return_status: (typeof returnStatuses)[number];
  refund_status: (typeof refundStatuses)[number];
  requested_quantity: number;
  approved_quantity: number;
  refund_amount: number;
  approved_refund_amount: number;
  requested_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  payment_method: string;
  shipping_address: string;
  pickup_address: string;
};

export type RefundRecord = {
  id: string;
  refund_number: string;
  order_id: string;
  order_number: string;
  return_request_id: string;
  customer_name: string;
  customer_id: string;
  original_payment_method: string;
  original_payment_amount: number;
  requested_refund_amount: number;
  approved_refund_amount: number;
  refund_processing_fee: number;
  final_refund_amount: number;
  refund_method: string;
  refund_status: (typeof refundStatuses)[number];
  transaction_reference: string | null;
  approved_by: string | null;
  approved_at: string | null;
  processed_by: string | null;
  processed_at: string | null;
  remarks: string | null;
  created_at: string;
};

const sampleReturnData: ReturnRequest[] = [
  {
    id: "5f2462b7-2bf9-4ac6-a532-6d0d7f9dd4c9",
    return_number: "RTN-1001",
    order_id: "01d2a4f1-91ab-4d76-b8d8-d08cf6a86275",
    order_number: "AP-1001",
    customer_id: "4ae3f134-7218-4bd5-84bd-0366f9f2a6f1",
    customer_name: "Aarav Sharma",
    customer_mobile: "9876543210",
    customer_email: "aarav@example.com",
    seller_id: "405f8cda-bd0d-4bbd-8366-7e3ccf10321b",
    seller_name: "Prakash Textiles",
    seller_code: "PT-100",
    product_name: "Cotton Kurta",
    sku_snapshot: "KUR-RED-M-001",
    colour_snapshot: "Red",
    size_snapshot: "M",
    return_reason: "Product defective",
    customer_description: "The stitching came loose in the first wash.",
    requested_resolution: "refund",
    return_status: "inspection_pending",
    refund_status: "pending_approval",
    requested_quantity: 1,
    approved_quantity: 1,
    refund_amount: 1899,
    approved_refund_amount: 1899,
    requested_at: "2026-11-02T08:45:00.000Z",
    reviewed_by: "admin@apnapitara.com",
    reviewed_at: "2026-11-02T09:15:00.000Z",
    rejection_reason: null,
    payment_method: "UPI",
    shipping_address: "Flat 12, Green Park, New Delhi",
    pickup_address: "Prakash Textiles Warehouse, Jaipur",
  },
  {
    id: "6c12cf91-d4d0-4b18-9f8d-33c90d55d7de",
    return_number: "RTN-1002",
    order_id: "06b29eec-0eb1-4a14-a68e-1e4a18cf4f8d",
    order_number: "AP-1002",
    customer_id: "de1197aa-7f84-4f10-8b50-bf84d7d740d1",
    customer_name: "Khushi Verma",
    customer_mobile: "9811122233",
    customer_email: "khushi@example.com",
    seller_id: "d7bff212-c12d-4e53-bd5b-5d98d2de3066",
    seller_name: "Urban Craft Hub",
    seller_code: "UCH-204",
    product_name: "Printed Saree",
    sku_snapshot: "SAREE-GOLD-890",
    colour_snapshot: "Gold",
    size_snapshot: "Free size",
    return_reason: "Wrong product received",
    customer_description: "The product delivered was a blue saree instead of the ordered gold one.",
    requested_resolution: "refund",
    return_status: "approved",
    refund_status: "approved",
    requested_quantity: 1,
    approved_quantity: 1,
    refund_amount: 2599,
    approved_refund_amount: 2599,
    requested_at: "2026-11-03T13:10:00.000Z",
    reviewed_by: "admin@apnapitara.com",
    reviewed_at: "2026-11-03T14:30:00.000Z",
    rejection_reason: null,
    payment_method: "Card",
    shipping_address: "23A, Sector 15, Gurugram",
    pickup_address: "Urban Craft Hub, Bhiwadi",
  },
  {
    id: "7de3f325-81de-4764-9cb2-8944af14d89d",
    return_number: "RTN-1003",
    order_id: "3ff7d49b-97a4-4d4c-a6ca-7c655b31f13a",
    order_number: "AP-1003",
    customer_id: "41f95a89-8c13-4d58-82a8-0cc58565dcb7",
    customer_name: "Rohit Mehta",
    customer_mobile: "9988776655",
    customer_email: "rohit@example.com",
    seller_id: "b4bb22b7-94a7-4fdb-a77d-1d44c7d5f6f2",
    seller_name: "Bharat Home Essentials",
    seller_code: "BHE-440",
    product_name: "Ceramic Dinner Set",
    sku_snapshot: "DSET-CER-4P",
    colour_snapshot: "Off-white",
    size_snapshot: "4-piece",
    return_reason: "Missing item or accessories",
    customer_description: "The serving tray was missing from the dinner set.",
    requested_resolution: "refund",
    return_status: "rejected",
    refund_status: "not_applicable",
    requested_quantity: 1,
    approved_quantity: 0,
    refund_amount: 0,
    approved_refund_amount: 0,
    requested_at: "2026-11-04T10:20:00.000Z",
    reviewed_by: "admin@apnapitara.com",
    reviewed_at: "2026-11-04T11:40:00.000Z",
    rejection_reason: "Insufficient supporting evidence.",
    payment_method: "Wallet",
    shipping_address: "A-19, Saket, New Delhi",
    pickup_address: "Bharat Home Essentials, Ghaziabad",
  },
];

const sampleRefundData: RefundRecord[] = [
  {
    id: "1dfee102-722f-4244-8abf-f59f7fb2ee8d",
    refund_number: "RFND-1001",
    order_id: "01d2a4f1-91ab-4d76-b8d8-d08cf6a86275",
    order_number: "AP-1001",
    return_request_id: "5f2462b7-2bf9-4ac6-a532-6d0d7f9dd4c9",
    customer_name: "Aarav Sharma",
    customer_id: "4ae3f134-7218-4bd5-84bd-0366f9f2a6f1",
    original_payment_method: "UPI",
    original_payment_amount: 1899,
    requested_refund_amount: 1899,
    approved_refund_amount: 1899,
    refund_processing_fee: 0,
    final_refund_amount: 1899,
    refund_method: "UPI",
    refund_status: "approved",
    transaction_reference: "UPI-REF-20261102-1899",
    approved_by: "admin@apnapitara.com",
    approved_at: "2026-11-03T09:30:00.000Z",
    processed_by: "admin@apnapitara.com",
    processed_at: null,
    remarks: "Manual merchant UPI refund initiated after quality inspection.",
    created_at: "2026-11-03T09:30:00.000Z",
  },
  {
    id: "1ddfcb10-3d8b-4b61-a9b0-4e0c8be98d87",
    refund_number: "RFND-1002",
    order_id: "06b29eec-0eb1-4a14-a68e-1e4a18cf4f8d",
    order_number: "AP-1002",
    return_request_id: "6c12cf91-d4d0-4b18-9f8d-33c90d55d7de",
    customer_name: "Khushi Verma",
    customer_id: "de1197aa-7f84-4f10-8b50-bf84d7d740d1",
    original_payment_method: "Card",
    original_payment_amount: 2599,
    requested_refund_amount: 2599,
    approved_refund_amount: 2599,
    refund_processing_fee: 25,
    final_refund_amount: 2574,
    refund_method: "Card",
    refund_status: "completed",
    transaction_reference: "CARD-REF-905774",
    approved_by: "admin@apnapitara.com",
    approved_at: "2026-11-04T12:15:00.000Z",
    processed_by: "admin@apnapitara.com",
    processed_at: "2026-11-04T12:35:00.000Z",
    remarks: "Refund completed after payment gateway confirmation.",
    created_at: "2026-11-04T12:15:00.000Z",
  },
];

const dashboardCounts = {
  totalReturnRequests: sampleReturnData.length,
  pendingReview: sampleReturnData.filter((item) => item.return_status === "pending_review").length,
  approvedReturns: sampleReturnData.filter((item) => item.return_status === "approved").length,
  rejectedReturns: sampleReturnData.filter((item) => item.return_status === "rejected").length,
  pickupPending: sampleReturnData.filter((item) => item.return_status === "pickup_pending").length,
  inTransit: sampleReturnData.filter((item) => item.return_status === "in_transit").length,
  inspectionPending: sampleReturnData.filter((item) => item.return_status === "inspection_pending").length,
  refundPending: sampleReturnData.filter((item) => item.refund_status === "pending_approval").length,
  refundCompleted: sampleReturnData.filter((item) => item.refund_status === "completed").length,
};

export function getReturnDashboard() {
  return dashboardCounts;
}

export function listReturnRequests(params: {
  search?: string;
  status?: string;
  refundStatus?: string;
  sellerId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const search = params.search?.trim().toLowerCase() ?? "";
  const status = params.status ?? "all";
  const refundStatus = params.refundStatus ?? "all";
  const sellerId = params.sellerId ?? "";
  const from = params.from ?? "";
  const to = params.to ?? "";
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 25);

  const filtered = sampleReturnData.filter((item) => {
    const matchesSearch = !search || [
      item.return_number,
      item.order_number,
      item.customer_name,
      item.customer_mobile,
      item.product_name,
    ].some((value) => value.toLowerCase().includes(search));
    const matchesStatus = status === "all" || item.return_status === status;
    const matchesRefundStatus = refundStatus === "all" || item.refund_status === refundStatus;
    const matchesSeller = !sellerId || item.seller_id === sellerId;
    const matchesFrom = !from || item.requested_at >= from;
    const matchesTo = !to || item.requested_at <= `${to}T23:59:59.999Z`;
    return matchesSearch && matchesStatus && matchesRefundStatus && matchesSeller && matchesFrom && matchesTo;
  });

  const sorted = [...filtered].sort(
    (a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime(),
  );
  const total = sorted.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  return { items: sorted.slice(start, end), total, page, pageSize };
}

export function getReturnRequestById(returnId: string) {
  return sampleReturnData.find((item) => item.id === returnId || item.return_number === returnId) ?? null;
}

export function createReturnRequest(input: {
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string | null;
  sellerId: string;
  sellerName: string;
  sellerCode: string;
  productName: string;
  sku: string;
  colour: string;
  size: string;
  returnReason: string;
  customerDescription?: string | null;
  requestedQuantity: number;
  requestedResolution?: "refund" | "exchange";
  paymentMethod?: string;
  shippingAddress?: string;
  pickupAddress?: string;
}) {
  const nextId = `return-${Date.now().toString(36)}`;
  const returnItem: ReturnRequest = {
    id: nextId,
    return_number: `RTN-${Math.floor(1000 + Math.random() * 9000)}`,
    order_id: input.orderId,
    order_number: input.orderNumber,
    customer_id: input.customerId,
    customer_name: input.customerName,
    customer_mobile: input.customerMobile,
    customer_email: input.customerEmail ?? null,
    seller_id: input.sellerId,
    seller_name: input.sellerName,
    seller_code: input.sellerCode,
    product_name: input.productName,
    sku_snapshot: input.sku,
    colour_snapshot: input.colour,
    size_snapshot: input.size,
    return_reason: input.returnReason,
    customer_description: input.customerDescription ?? null,
    requested_resolution: input.requestedResolution ?? "refund",
    return_status: "pending_review",
    refund_status: "not_applicable",
    requested_quantity: input.requestedQuantity,
    approved_quantity: 0,
    refund_amount: 0,
    approved_refund_amount: 0,
    requested_at: new Date().toISOString(),
    reviewed_by: null,
    reviewed_at: null,
    rejection_reason: null,
    payment_method: input.paymentMethod ?? "UPI",
    shipping_address: input.shippingAddress ?? "",
    pickup_address: input.pickupAddress ?? "",
  };

  sampleReturnData.unshift(returnItem);
  return returnItem;
}

export function updateReturnStatus(returnId: string, input: {
  return_status?: string;
  refund_status?: string;
  approved_quantity?: number;
  approved_refund_amount?: number;
  rejection_reason?: string | null;
  remarks?: string | null;
}) {
  const existing = getReturnRequestById(returnId);
  if (!existing) return null;

  const updated = {
    ...existing,
    return_status: (input.return_status ?? existing.return_status) as ReturnRequest["return_status"],
    refund_status: (input.refund_status ?? existing.refund_status) as ReturnRequest["refund_status"],
    approved_quantity: input.approved_quantity ?? existing.approved_quantity,
    approved_refund_amount: input.approved_refund_amount ?? existing.approved_refund_amount,
    rejection_reason: input.rejection_reason ?? existing.rejection_reason,
  };

  const index = sampleReturnData.findIndex((item) => item.id === existing.id);
  sampleReturnData[index] = updated;

  if (updated.refund_status !== "not_applicable" && updated.approved_refund_amount > 0) {
    const existingRefund = sampleRefundData.find((item) => item.return_request_id === existing.id);
    if (!existingRefund) {
      sampleRefundData.unshift({
        id: `refund-${Date.now().toString(36)}`,
        refund_number: `RFND-${Math.floor(1000 + Math.random() * 9000)}`,
        order_id: existing.order_id,
        order_number: existing.order_number,
        return_request_id: existing.id,
        customer_name: existing.customer_name,
        customer_id: existing.customer_id,
        original_payment_method: existing.payment_method,
        original_payment_amount: existing.refund_amount || existing.approved_refund_amount,
        requested_refund_amount: existing.refund_amount,
        approved_refund_amount: existing.approved_refund_amount || existing.refund_amount,
        refund_processing_fee: 0,
        final_refund_amount: existing.approved_refund_amount || existing.refund_amount,
        refund_method: existing.payment_method,
        refund_status: updated.refund_status === "pending_approval" ? "pending_approval" : "approved",
        transaction_reference: null,
        approved_by: "admin@apnapitara.com",
        approved_at: new Date().toISOString(),
        processed_by: null,
        processed_at: null,
        remarks: input.remarks ?? "Refund record created.",
        created_at: new Date().toISOString(),
      });
    }
  }

  return updated;
}

export function listRefunds(params: { search?: string; status?: string; page?: number; pageSize?: number }) {
  const search = params.search?.trim().toLowerCase() ?? "";
  const status = params.status ?? "all";
  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 25);

  const filtered = sampleRefundData.filter((item) => {
    const matchesSearch = !search || [item.refund_number, item.order_number, item.customer_name, item.transaction_reference ?? ""].some((value) => value.toLowerCase().includes(search));
    const matchesStatus = status === "all" || item.refund_status === status;
    return matchesSearch && matchesStatus;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return { items: filtered.slice(start, start + pageSize), total, page, pageSize };
}

export function getRefundById(refundId: string) {
  return sampleRefundData.find((item) => item.id === refundId || item.refund_number === refundId) ?? null;
}

export function updateRefundStatus(refundId: string, input: { refund_status?: string; transaction_reference?: string | null; remarks?: string | null }) {
  const existing = getRefundById(refundId);
  if (!existing) return null;

  const updated = {
    ...existing,
    refund_status: (input.refund_status ?? existing.refund_status) as RefundRecord["refund_status"],
    transaction_reference: input.transaction_reference ?? existing.transaction_reference,
    remarks: input.remarks ?? existing.remarks,
    processed_at: input.refund_status === "completed" ? new Date().toISOString() : existing.processed_at,
  };

  const index = sampleRefundData.findIndex((item) => item.id === existing.id);
  sampleRefundData[index] = updated;

  const returnRequest = getReturnRequestById(existing.return_request_id);
  if (returnRequest) {
    returnRequest.refund_status = updated.refund_status;
  }

  return updated;
}
