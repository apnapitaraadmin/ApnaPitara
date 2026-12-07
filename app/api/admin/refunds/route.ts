import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { listRefunds } from "@/lib/return-admin";

const pageSize = 25;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const searchParams = new URL(request.url).searchParams;
  const search = (searchParams.get("search") ?? "").trim().slice(0, 100);
  const status = searchParams.get("status") ?? "all";
  const page = Number(searchParams.get("page") ?? "1");

  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) {
    return apiError(400, "VALIDATION_ERROR", "Invalid refund listing filters.");
  }

  const result = listRefunds({ search, status, page, pageSize });

  return apiSuccess({
    refunds: result.items,
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
  });
}
