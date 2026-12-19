import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requireUserApi() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      response: NextResponse.json(
        { success: false, message: "Authentication required.", error: { code: "UNAUTHENTICATED" } },
        { status: 401 },
      ),
    } as const;
  }

  return { supabase, user: data.user } as const;
}

export async function requireAdminApi() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      response: NextResponse.json(
        { success: false, message: "Authentication required.", error: { code: "UNAUTHENTICATED" } },
        { status: 401 },
      ),
    } as const;
  }

  if (data.user.app_metadata.role !== "admin") {
    return {
      response: NextResponse.json(
        { success: false, message: "Administrator access is required.", error: { code: "FORBIDDEN" } },
        { status: 403 },
      ),
    } as const;
  }

  return { supabase, user: data.user } as const;
}

export function apiError(
  status: number,
  code: string,
  message: string,
) {
  return NextResponse.json(
    { success: false, message, error: { code } },
    { status },
  );
}

export function apiSuccess<T>(
  data: T,
  message = "Request successful.",
  status = 200,
) {
  return NextResponse.json(
    { success: true, message, data },
    { status },
  );
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}
