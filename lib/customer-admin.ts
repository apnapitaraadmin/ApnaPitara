import type { SupabaseClient } from "@supabase/supabase-js";

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function validMobile(value: string) {
  return /^\+?[0-9]{10,15}$/.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function recordCustomerActivity(
  supabase: SupabaseClient,
  input: {
    customer_id: string;
    event_type: string;
    description: string;
    actor_id: string;
    details?: Record<string, unknown>;
  },
) {
  const { error } = await supabase.from("customer_activity").insert({
    customer_id: input.customer_id,
    event_type: input.event_type,
    description: input.description,
    actor_id: input.actor_id,
    actor_type: "admin",
    details: input.details ?? {},
  });
  if (error) {
    console.error("Could not record customer activity.", error);
    return false;
  }
  return true;
}

export const addressTypes = ["home", "office", "other"] as const;

export function parseAddressInput(value: unknown, partial = false) {
  if (!isRecord(value)) return null;
  const allowedFields = [
    "address_type", "recipient_name", "mobile_number", "house_number",
    "street", "landmark", "city", "district", "state", "pincode", "is_default",
  ];
  if (Object.keys(value).some((key) => !allowedFields.includes(key))) return null;
  const result: Record<string, string | boolean | null> = {};
  const requiredTextFields = [
    "recipient_name", "mobile_number", "street", "city", "state", "pincode",
  ];
  if (!partial && requiredTextFields.some((key) => value[key] === undefined)) return null;

  for (const field of requiredTextFields) {
    if (value[field] === undefined) continue;
    if (typeof value[field] !== "string") return null;
    const text = value[field].trim();
    if (!text || text.length > (field === "street" ? 240 : field === "pincode" ? 6 : 160)) return null;
    if (field === "mobile_number") {
      if (!/^\+?[0-9\s()-]{10,20}$/.test(text)) return null;
      const digits = text.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) return null;
      result[field] = digits;
    } else if (field === "pincode") {
      if (!/^[0-9]{6}$/.test(text)) return null;
      result[field] = text;
    } else {
      result[field] = text;
    }
  }
  for (const field of ["house_number", "district"]) {
    if (value[field] === undefined) {
      if (!partial) result[field] = null;
      continue;
    }
    if (value[field] !== null && typeof value[field] !== "string") return null;
    const text = typeof value[field] === "string" ? value[field].trim() : "";
    const maxLength = field === "house_number" ? 160 : 120;
    if (text.length > maxLength) return null;
    result[field] = text || null;
  }
  if (value.address_type !== undefined) {
    if (typeof value.address_type !== "string" ||
      !(addressTypes as readonly string[]).includes(value.address_type)) return null;
    result.address_type = value.address_type;
  } else if (!partial) {
    result.address_type = "home";
  }
  if (value.landmark !== undefined) {
    if (value.landmark !== null && (typeof value.landmark !== "string" || value.landmark.length > 240)) return null;
    result.landmark = typeof value.landmark === "string" ? value.landmark.trim() || null : null;
  } else if (!partial) {
    result.landmark = null;
  }
  if (value.is_default !== undefined) {
    if (typeof value.is_default !== "boolean") return null;
    result.is_default = value.is_default;
  } else if (!partial) {
    result.is_default = false;
  }
  return result;
}
