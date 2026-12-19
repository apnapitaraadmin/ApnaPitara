"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/admin";

const sellerColumns =
  "id,seller_code,seller_name,email,mobile_number,address,status,created_at,updated_at";
const pageSize = 10;

export type SellerStatus = "Active" | "Inactive";

export type Seller = {
  id: string;
  seller_code: string;
  seller_name: string;
  email: string;
  mobile_number: string;
  address: string;
  status: string;
  created_at: string;
  updated_at: string;
};

function isSeller(value: unknown): value is Seller {
  if (typeof value !== "object" || value === null) return false;
  const seller = value as Record<string, unknown>;

  return (
    typeof seller.id === "string" &&
    typeof seller.seller_code === "string" &&
    typeof seller.seller_name === "string" &&
    typeof seller.email === "string" &&
    typeof seller.mobile_number === "string" &&
    typeof seller.address === "string" &&
    typeof seller.status === "string" &&
    typeof seller.created_at === "string" &&
    typeof seller.updated_at === "string"
  );
}

export type SellerFilters = {
  search: string;
  status: "All" | SellerStatus;
  page: number;
  sort: "newest" | "oldest";
};

export type SellerListResult =
  | { ok: true; sellers: Seller[]; total: number }
  | { ok: false; error: string };

export type SellerActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export type SellerDetailsResult =
  | {
      ok: true;
      seller: Seller;
      metrics: {
        totalProducts: number | null;
        availableStock: number | null;
        totalOrders: number | null;
        totalPayable: number | null;
        totalPaid: number | null;
        outstandingBalance: number | null;
      };
    }
  | { ok: false; error: string };

type SellerInput = {
  seller_name: string;
  email: string;
  mobile_number: string;
  address: string;
  status: "active" | "inactive";
};

function isSellerStatus(value: unknown): value is SellerStatus {
  return value === "Active" || value === "Inactive";
}

function readSellerInput(formData: FormData):
  | { ok: true; seller: SellerInput }
  | { ok: false; error: string } {
  const seller_name = formData.get("seller_name");
  const email = formData.get("email");
  const mobile_number = formData.get("mobile_number");
  const address = formData.get("address");
  const status = formData.get("status");

  if (
    typeof seller_name !== "string" ||
    typeof email !== "string" ||
    typeof mobile_number !== "string" ||
    typeof address !== "string" ||
    !isSellerStatus(status)
  ) {
    return { ok: false, error: "Complete all seller fields with valid values." };
  }

  const normalizedSeller: SellerInput = {
    seller_name: seller_name.trim(),
    email: email.trim().toLowerCase(),
    mobile_number,
    address: address.trim(),
    status: status === "Active" ? "active" : "inactive",
  };

  if (
    normalizedSeller.seller_name.length < 2 ||
    normalizedSeller.seller_name.length > 120
  ) {
    return {
      ok: false,
      error: "Seller name must be between 2 and 120 characters.",
    };
  }

  if (
    normalizedSeller.email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedSeller.email)
  ) {
    return { ok: false, error: "Enter a valid email address." };
  }

  if (!/^[6-9]\d{9}$/.test(normalizedSeller.mobile_number)) {
    return {
      ok: false,
      error: "Enter a valid 10-digit Indian mobile number.",
    };
  }

  if (normalizedSeller.address.length < 5 || normalizedSeller.address.length > 1000) {
    return {
      ok: false,
      error: "Address must be between 5 and 1000 characters.",
    };
  }

  return { ok: true, seller: normalizedSeller };
}

function databaseErrorMessage(
  error: { code?: string; message: string; details?: string | null },
  sellerCode?: string,
) {
  if (
    error.code === "23514" &&
    `${error.message} ${error.details ?? ""}`.includes("sellers_status_check")
  ) {
    return "The database rejected the seller status. It must allow the values 'active' and 'inactive'.";
  }

  if (error.code === "23505") {
    if (
      sellerCode &&
      /seller_code|sellers_seller_code_unique_idx/i.test(
        `${error.message} ${error.details ?? ""}`,
      )
    ) {
      return `Seller ID ${sellerCode} already exists. Enter a different number.`;
    }
    return "A seller with this email address or mobile number already exists.";
  }
  return `Seller database request failed: ${error.message}`;
}

export async function getSellers(
  filters: SellerFilters,
): Promise<SellerListResult> {
  await requireAdmin();

  if (
    !filters ||
    !Number.isSafeInteger(filters.page) ||
    filters.page < 1 ||
    filters.page > 100_000 ||
    !["All", "Active", "Inactive"].includes(filters.status) ||
    !["newest", "oldest"].includes(filters.sort) ||
    typeof filters.search !== "string"
  ) {
    return { ok: false, error: "Invalid seller listing filters." };
  }

  const supabase = await createSupabaseServerClient();
  const from = (filters.page - 1) * pageSize;
  let query = supabase
    .from("sellers")
    .select(sellerColumns, { count: "exact" })
    .order("created_at", { ascending: filters.sort === "oldest" })
    .range(from, from + pageSize - 1);

  const search = filters.search
    .replace(/[^a-zA-Z0-9 @._+-]/g, "")
    .trim()
    .slice(0, 100);

  if (search) {
    query = query.or(
      `seller_name.ilike.%${search}%,seller_code.ilike.%${search}%,mobile_number.ilike.%${search}%`,
    );
  }

  if (filters.status !== "All") {
    query = query.ilike("status", filters.status);
  }

  const { data, error, count } = await query;

  if (error) {
    console.error("Could not load sellers.", error);
    return { ok: false, error: databaseErrorMessage(error) };
  }

  const rows: unknown = data;
  if (!Array.isArray(rows) || !rows.every(isSeller)) {
    console.error("Seller listing returned rows that do not match the seller schema.");
    return {
      ok: false,
      error: "Seller listing returned data in an unexpected format.",
    };
  }

  return {
    ok: true,
    sellers: rows,
    total: count ?? 0,
  };
}

export async function createSeller(formData: FormData): Promise<SellerActionResult> {
  await requireAdmin();
  const input = readSellerInput(formData);
  if (!input.ok) return input;

  const sellerCodeNumber = formData.get("seller_code_number");
  if (
    typeof sellerCodeNumber !== "string" ||
    !/^\d{1,9}$/.test(sellerCodeNumber) ||
    Number(sellerCodeNumber) < 1
  ) {
    return {
      ok: false,
      error: "Enter a seller ID number between 1 and 999999999.",
    };
  }

  const sellerCode = `AP-SELL-${String(Number(sellerCodeNumber)).padStart(3, "0")}`;
  const supabase = await createSupabaseServerClient();
  const { data: existingSeller, error: lookupError } = await supabase
    .from("sellers")
    .select("id")
    .eq("seller_code", sellerCode)
    .maybeSingle();

  if (lookupError) {
    console.error("Could not check the seller ID.", lookupError);
    return {
      ok: false,
      error: "Could not verify the seller ID. Please try again.",
    };
  }

  if (existingSeller) {
    return {
      ok: false,
      error: `Seller ID ${sellerCode} already exists. Enter a different number.`,
    };
  }

  const { error } = await supabase
    .from("sellers")
    .insert({ ...input.seller, seller_code: sellerCode });

  if (error) {
    console.error("Could not create seller.", error);
    return {
      ok: false,
      error: databaseErrorMessage(error, sellerCode),
    };
  }

  revalidatePath("/admin/sellers");
  return { ok: true, message: "Seller registered successfully." };
}

export async function getSuggestedSellerNumber(): Promise<
  { ok: true; number: string } | { ok: false; error: string }
> {
  await requireAdmin();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("sellers").select("seller_code");

  if (error) {
    console.error("Could not load seller IDs for the next-number suggestion.", error);
    return { ok: false, error: "Could not load the next seller ID suggestion." };
  }

  const highestNumber = (data ?? []).reduce((highest, seller) => {
    const match = /^(?:AP-SELL-|SEL)(\d+)$/.exec(seller.seller_code);
    if (!match) return highest;

    const number = Number(match[1]);
    return Number.isSafeInteger(number) ? Math.max(highest, number) : highest;
  }, 0);

  if (highestNumber >= 999_999_999) {
    return { ok: false, error: "No further seller ID numbers are available." };
  }

  return {
    ok: true,
    number: String(highestNumber + 1).padStart(3, "0"),
  };
}

export async function updateSeller(
  sellerId: string,
  formData: FormData,
): Promise<SellerActionResult> {
  await requireAdmin();

  if (typeof sellerId !== "string" || sellerId.length === 0) {
    return { ok: false, error: "A valid seller ID is required." };
  }

  const input = readSellerInput(formData);
  if (!input.ok) return input;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("sellers")
    .update({ ...input.seller, updated_at: new Date().toISOString() })
    .eq("id", sellerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not update seller.", error);
    return { ok: false, error: databaseErrorMessage(error) };
  }

  if (!data) {
    return { ok: false, error: "Seller not found or access was denied." };
  }

  revalidatePath("/admin/sellers");
  return { ok: true, message: "Seller details updated successfully." };
}

export async function setSellerStatus(
  sellerId: string,
  status: SellerStatus,
): Promise<SellerActionResult> {
  await requireAdmin();

  if (
    typeof sellerId !== "string" ||
    sellerId.length === 0 ||
    !isSellerStatus(status)
  ) {
    return { ok: false, error: "A valid seller and status are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("sellers")
    .update({
      status: status === "Active" ? "active" : "inactive",
      updated_at: new Date().toISOString(),
    })
    .eq("id", sellerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not change seller status.", error);
    return { ok: false, error: databaseErrorMessage(error) };
  }

  if (!data) {
    return { ok: false, error: "Seller not found or access was denied." };
  }

  revalidatePath("/admin/sellers");
  return {
    ok: true,
    message: `Seller ${status === "Active" ? "activated" : "deactivated"} successfully.`,
  };
}

export async function getSellerDetails(
  sellerId: string,
): Promise<SellerDetailsResult> {
  await requireAdmin();

  if (typeof sellerId !== "string" || sellerId.length === 0) {
    return { ok: false, error: "A valid seller ID is required." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: sellerData, error } = await supabase
    .from("sellers")
    .select(sellerColumns)
    .eq("id", sellerId)
    .maybeSingle();

  if (error) {
    console.error("Could not load seller details.", error);
    return { ok: false, error: databaseErrorMessage(error) };
  }

  if (!sellerData) {
    return { ok: false, error: "Seller not found or access was denied." };
  }

  if (!isSeller(sellerData)) {
    console.error("Seller details returned data that does not match the seller schema.");
    return {
      ok: false,
      error: "Seller details returned data in an unexpected format.",
    };
  }

  const seller = sellerData;
  const { count: totalProducts, error: productsError } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", seller.id);

  if (productsError) {
    console.error("Could not load seller product count.", productsError);
  }

  const { data: paymentSummary, error: paymentSummaryError } = await supabase
    .from("admin_seller_payment_summaries")
    .select("total_orders,total_payable,total_paid,outstanding_balance")
    .eq("seller_id", seller.id)
    .maybeSingle();
  if (paymentSummaryError) {
    console.error("Could not load seller settlement metrics.", paymentSummaryError);
  }

  return {
    ok: true,
    seller,
    metrics: {
      totalProducts: productsError ? null : totalProducts ?? 0,
      availableStock: null,
      totalOrders: paymentSummaryError || !paymentSummary ? null : Number(paymentSummary.total_orders),
      totalPayable: paymentSummaryError || !paymentSummary ? null : Number(paymentSummary.total_payable),
      totalPaid: paymentSummaryError || !paymentSummary ? null : Number(paymentSummary.total_paid),
      outstandingBalance: paymentSummaryError || !paymentSummary ? null : Number(paymentSummary.outstanding_balance),
    },
  };
}

export async function getActiveSellers(): Promise<
  { ok: true; sellers: Pick<Seller, "id" | "seller_code" | "seller_name">[] } |
  { ok: false; error: string }
> {
  await requireAdmin();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("sellers")
    .select("id,seller_code,seller_name")
    .ilike("status", "active")
    .order("seller_name");

  if (error) {
    console.error("Could not load active sellers.", error);
    return { ok: false, error: databaseErrorMessage(error) };
  }

  return { ok: true, sellers: data ?? [] };
}
