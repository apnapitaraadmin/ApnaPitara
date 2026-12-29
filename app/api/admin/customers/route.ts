import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";

const pageSize = 25;
const sortFields = ["created_at", "full_name", "total_orders", "last_order_at"] as const;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const params = new URL(request.url).searchParams;
  const search = (params.get("search") ?? "").trim().slice(0, 100).replace(/[%_,()]/g, " ");
  const status = params.get("status") ?? "all";
  const orderFilter = params.get("orders") ?? "all";
  const registeredFrom = params.get("registered_from") ?? "";
  const registeredTo = params.get("registered_to") ?? "";
  const firstOrderFrom = params.get("first_order_from") ?? "";
  const firstOrderTo = params.get("first_order_to") ?? "";
  const lastOrderFrom = params.get("last_order_from") ?? "";
  const lastOrderTo = params.get("last_order_to") ?? "";
  const sort = params.get("sort") ?? "created_at";
  const direction = params.get("direction") ?? "desc";
  const page = Number(params.get("page") ?? "1");

  const dates = [
    registeredFrom, registeredTo, firstOrderFrom, firstOrderTo,
    lastOrderFrom, lastOrderTo,
  ];
  if (
    !Number.isSafeInteger(page) || page < 1 || page > 100_000 ||
    (status !== "all" && !["active", "inactive"].includes(status)) ||
    !["all", "with_orders", "without_orders"].includes(orderFilter) ||
    !(sortFields as readonly string[]).includes(sort) ||
    !["asc", "desc"].includes(direction) ||
    dates.some((date) => date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))) ||
    (registeredFrom && registeredTo && registeredFrom > registeredTo) ||
    (firstOrderFrom && firstOrderTo && firstOrderFrom > firstOrderTo) ||
    (lastOrderFrom && lastOrderTo && lastOrderFrom > lastOrderTo)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Invalid customer filters.");
  }

  let orderCustomerIds: string[] | null = null;
  if (search) {
    const [orderMatches, codeMatches] = await Promise.all([
      auth.supabase.from("orders").select("customer_id").ilike("order_number", `%${search}%`).not("customer_id", "is", null),
      auth.supabase.from("customers").select("id").ilike("customer_code", `%${search}%`),
    ]);
    if (orderMatches.error || codeMatches.error) {
      console.error("Could not search customer order numbers or IDs.", {
        orders: orderMatches.error,
        customerCodes: codeMatches.error,
      });
      return apiError(500, "CUSTOMER_SEARCH_FAILED", "Could not search customers.");
    }
    orderCustomerIds = [
      ...new Set([
        ...(orderMatches.data ?? []).map((order) => order.customer_id).filter((id): id is string => Boolean(id)),
        ...(codeMatches.data ?? []).map((customer) => customer.id),
      ]),
    ];
  }

  let query = auth.supabase
    .from("admin_customer_order_stats")
    .select("*", { count: "exact" })
    .order(sort, { ascending: direction === "asc", nullsFirst: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (status !== "all") query = query.eq("status", status);
  if (orderFilter === "with_orders") query = query.gt("total_orders", 0);
  if (orderFilter === "without_orders") query = query.eq("total_orders", 0);
  if (registeredFrom) query = query.gte("created_at", `${registeredFrom}T00:00:00.000Z`);
  if (registeredTo) {
    query = query.lt("created_at", new Date(Date.parse(`${registeredTo}T00:00:00.000Z`) + 86_400_000).toISOString());
  }
  if (firstOrderFrom) query = query.gte("first_order_at", `${firstOrderFrom}T00:00:00.000Z`);
  if (firstOrderTo) {
    query = query.lt("first_order_at", new Date(Date.parse(`${firstOrderTo}T00:00:00.000Z`) + 86_400_000).toISOString());
  }
  if (lastOrderFrom) query = query.gte("last_order_at", `${lastOrderFrom}T00:00:00.000Z`);
  if (lastOrderTo) {
    query = query.lt("last_order_at", new Date(Date.parse(`${lastOrderTo}T00:00:00.000Z`) + 86_400_000).toISOString());
  }
  if (search) {
    const safeSearch = search.replace(/[()]/g, " ");
    const fields = `full_name.ilike.%${safeSearch}%,mobile_number.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%,customer_code.ilike.%${safeSearch}%`;
    query = orderCustomerIds?.length
      ? query.or(`${fields},id.in.(${orderCustomerIds.join(",")})`)
      : query.or(fields);
  }

  const { data, error, count } = await query;
  if (error) {
    console.error("Could not load customer management list.", error);
    return apiError(500, "CUSTOMER_LIST_FAILED", "Could not load customers.");
  }

  const customers = data ?? [];
  const mobileNumbers = [...new Set(customers.map((customer) => customer.mobile_number))];
  const { data: otpTracking, error: otpTrackingError } = mobileNumbers.length
    ? await auth.supabase
        .from("customer_otp_tracking")
        .select("mobile_number, otp_sent, otp_verified, otp_sent_at, verified_at")
        .in("mobile_number", mobileNumbers)
    : { data: [], error: null };

  if (otpTrackingError) {
    console.error("Could not load customer OTP tracking statuses.", otpTrackingError);
    return apiError(500, "CUSTOMER_OTP_TRACKING_FAILED", "Could not load OTP statuses.");
  }

  const trackingByMobile = new Map(
    (otpTracking ?? []).map((tracking) => [tracking.mobile_number, tracking]),
  );

  return apiSuccess({
    customers: customers.map((customer) => {
      const tracking = trackingByMobile.get(customer.mobile_number);
      return {
        ...customer,
        otp_sent: tracking?.otp_sent ?? false,
        otp_verified: tracking?.otp_verified ?? false,
        otp_sent_at: tracking?.otp_sent_at ?? null,
        verified_at: tracking?.verified_at ?? null,
      };
    }),
    total: count ?? 0,
    page,
    pageSize,
  });
}
