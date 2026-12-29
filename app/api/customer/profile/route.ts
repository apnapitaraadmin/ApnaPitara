import { apiError, apiSuccess, readJsonObject, requireUserApi } from "@/lib/admin-api";
import {
  isValidCustomerLocality,
  isValidCustomerName,
} from "@/lib/customer-profile-validation";

type CustomerProfileInput = {
  firstName: string;
  lastName: string;
  mobile: string;
  state: string;
  district: string;
  pincode: string;
  town: string;
  locality: string;
};

function getProfileInput(value: Record<string, unknown>): CustomerProfileInput | null {
  const fields: readonly string[] = [
    "firstName",
    "lastName",
    "mobile",
    "state",
    "district",
    "pincode",
    "town",
    "locality",
  ];
  if (Object.keys(value).some((key) => !fields.includes(key))) {
    return null;
  }

  if (
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.mobile !== "string" ||
    typeof value.state !== "string" ||
    typeof value.district !== "string" ||
    typeof value.pincode !== "string" ||
    typeof value.town !== "string" ||
    typeof value.locality !== "string"
  ) {
    return null;
  }

  if (
    !isValidCustomerName(value.firstName) ||
    !isValidCustomerName(value.lastName) ||
    !isValidCustomerLocality(value.locality)
  ) {
    return null;
  }

  const input: CustomerProfileInput = {
    firstName: value.firstName.trim(),
    lastName: value.lastName.trim(),
    mobile: value.mobile.trim(),
    state: value.state.trim(),
    district: value.district.trim(),
    pincode: value.pincode.trim(),
    town: value.town.trim(),
    locality: value.locality.trim(),
  };
  if (Object.values(input).some((field) => !field)) return null;

  if (
    !/^[0-9]{10}$/.test(input.mobile) ||
    !/^[0-9]{6}$/.test(input.pincode) ||
    input.state.length > 100 ||
    input.district.length > 100 ||
    input.town.length > 100
  ) {
    return null;
  }

  return input;
}

export async function GET() {
  const auth = await requireUserApi();
  if ("response" in auth) return auth.response;

  const { data: customer, error: customerError } = await auth.supabase
    .from("customers")
    .select("id, first_name, last_name, full_name, mobile_number")
    .eq("auth_user_id", auth.user.id)
    .maybeSingle();

  if (customerError) {
    console.error("Could not load the signed-in customer profile.", customerError);
    return apiError(500, "PROFILE_LOAD_FAILED", "Your customer profile could not be loaded.");
  }

  if (!customer) {
    return apiSuccess({ hasProfile: false, profile: null });
  }

  const { data: address, error: addressError } = await auth.supabase
    .from("customer_addresses")
    .select("street, city, district, state, pincode")
    .eq("customer_id", customer.id)
    .eq("is_default", true)
    .maybeSingle();

  if (addressError) {
    console.error("Could not load the signed-in customer's delivery address.", addressError);
    return apiError(500, "PROFILE_LOAD_FAILED", "Your customer profile could not be loaded.");
  }

  return apiSuccess({
    hasProfile: true,
    profile: {
      firstName: customer.first_name ?? customer.full_name.split(/\s+/, 2)[0] ?? "",
      lastName:
        customer.last_name ??
        customer.full_name.split(/\s+/).slice(1).join(" "),
      mobile: customer.mobile_number,
      state: address?.state ?? "",
      district: address?.district ?? "",
      pincode: address?.pincode ?? "",
      town: address?.city ?? "",
      locality: address?.street ?? "",
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireUserApi();
  if ("response" in auth) return auth.response;

  const body = await readJsonObject(request);
  const input = body ? getProfileInput(body) : null;
  if (!input) {
    return apiError(400, "VALIDATION_ERROR", "Enter all required customer details correctly.");
  }

  if (
    auth.user.phone_confirmed_at == null ||
    auth.user.phone !== `91${input.mobile}`
  ) {
    return apiError(403, "PHONE_VERIFICATION_REQUIRED", "Verify this mobile number before saving your details.");
  }

  const { data: customerId, error } = await auth.supabase.rpc(
    "complete_customer_signup",
    {
      p_first_name: input.firstName,
      p_last_name: input.lastName,
      p_mobile: input.mobile,
      p_state: input.state,
      p_district: input.district,
      p_pincode: input.pincode,
      p_town: input.town,
      p_locality: input.locality,
    },
  );

  if (error) {
    console.error("Could not save the verified customer profile.", error);
    return apiError(400, "PROFILE_SAVE_FAILED", "Your verified customer details could not be saved. Please review them and try again.");
  }

  return apiSuccess({ customerId }, "Customer profile saved.");
}