# Seller Management database setup

## Environment and credentials

The Next.js app reads `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the repository-root `.env.local`.
Keep real values there for local development; `.env.local` is ignored by Git.
Use the committed `.env.example` only as a list of required variable names and
safe placeholders. The optional `SUPABASE_PROJECT_REF`, `SUPABASE_REGION`,
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, and `SUPABASE_DB_URL` entries
are for future/local Supabase CLI use only; the Next.js app does not read them.
Use either the database password or a direct database URL for CLI access. Put
real CLI credentials only in the ignored `.env.local`, never in
`.env.example`, source files, or `NEXT_PUBLIC_` variables. Phone sign-in and
the four-digit SMS OTP length are Supabase Auth dashboard settings, noted in
the example file for reference.

Database migrations remain versioned SQL files in `supabase/migrations`; they
cannot be stored or run from `.env.local`. This repository's documented
workflow applies them through the Supabase SQL Editor, so the app does not
currently require database or Supabase CLI credentials in its environment.
Sign in to Supabase through its dashboard when applying migrations, and track
which migration files have been applied without copying their SQL into
environment variables.

1. Review and apply the migrations in order in the Supabase SQL Editor. They
   reuse the existing public tables; they do not create duplicate seller or
   product tables. Seller migrations configure admin-only seller access,
   unique seller/contact indexes, and the `AP-SELL-` identifier format.
2. Apply `migrations/20261103100000_admin_product_management.sql` after
   verifying the supplied table schemas. It adds unique product/SKU indexes,
   admin-only write policies, public read access for published products and
   variants, private media-bucket policies, and transaction-safe product,
   variant, and stock RPCs. It creates product codes as `PRD-000001` and
   generates variant SKUs in PostgreSQL. Apply
   `migrations/20261211164500_admin_product_variant_generated_status.sql`
   afterward to keep variant status derived from quantity in schemas where
   `product_variants.status` is a generated column.
3. Apply `migrations/20261211170000_product_varieties.sql` and
   `migrations/20261211171500_limit_product_varieties.sql` to configure the
   variety list, initially seeded with `Saree` and `Suit`. Add new variety
   names to `public.product_varieties` to make them available in the admin
   product editor and storefront filters. Then apply
   `migrations/20261230120000_public_product_varieties.sql` to allow the
   storefront to read variety names; public access is read-only. Existing
   products with other varieties remain unchanged.
4. Apply `migrations/20261211173000_product_variant_input_validation.sql` to
   enforce whole-rupee prices from 100 to 50,000, quantity up to 999, and
   optional variant sizes.
5. If a `product-media` bucket already exists, it must be private. The migration
   stops rather than making an existing public bucket private without review.
   The migration removes policies explicitly scoped to this bucket and stops
   if it finds an unscoped or permissive storage policy. Review any existing
   `storage.objects` policies before applying. The application allows images
   up to 8 MB (10 per product) and one MP4 video up to 50 MB. Uploads and
   previews require an authenticated admin.
6. Apply `migrations/20261213215000_public_published_product_media.sql` after
   the product-management migration. It allows anonymous image access only
   for image objects attached to published products; the `product-media`
   bucket remains private and draft or archived product images stay
   inaccessible.
7. Create administrator accounts through Supabase Auth. In a trusted
   administrator-only environment, set each approved user's `app_metadata`
   role to `admin`; never grant this role from user-editable metadata or a
   public sign-up flow. Have the administrator sign in again after changing the
   role so the JWT includes the updated claim.
8. Keep the Supabase publishable key in the existing public environment
   configuration. Do not put a service-role key in this application.

### Product creation reports a missing RPC

`POST /api/admin/products` returns HTTP 503 with
`PRODUCT_SETUP_INCOMPLETE` when the database cannot resolve
`public.admin_create_product(uuid, text, text, text, jsonb)`. This function is
created and granted to `authenticated` by
`migrations/20261103100000_admin_product_management.sql`; it is not part of the
provided base schema.

For the target Supabase project, verify that the existing `sellers`,
`products`, `product_variants`, `product_media`, and `stock_movements` tables
match the supplied schema. Then check the project's migration history and
apply only migrations that have not already run, in timestamp order:

1. `migrations/20261102191500_admin_seller_management.sql`
2. `migrations/20261103090000_admin_entered_seller_codes.sql`
3. `migrations/20261103100000_admin_product_management.sql`

Use the project's normal migration deployment workflow, or run the complete
contents of each pending file in the Supabase SQL Editor. Do not manually
recreate only the RPC or broaden its grants. The product migration checks the
private media bucket and storage policies; review and resolve any migration
error without making the bucket public or weakening access policies. Track
manual SQL Editor applications so the same migration is not accidentally
applied again.

If the product migration is recorded as applied but the API still reports
`PGRST202`, reload PostgREST's schema cache in the SQL Editor with:

```sql
NOTIFY pgrst, 'reload schema';
```

Retry after the cache refresh. If an administrator role was just assigned,
sign out and back in so the authenticated token contains the updated
`app_metadata.role` claim.

The admin screen is available at `/admin/products`; the authenticated API is
under `/api/admin/products`. Product codes and SKUs are generated by the
database functions, and stock edits plus their history records are committed
atomically. The storefront reads published products from
`/api/storefront/products` and uses short-lived signed URLs for their images.
Apply the published-product media migration above to let the private bucket
sign image URLs only for published products. The home page retains its sample
catalogue if the product API is unavailable.

The customer-management migration supports the supplied schema when the
`customers`, `customer_addresses`, and `customer_activity` tables already
exist, provided their columns match the supplied definitions. It adds the
admin indexes, policies, and order-statistics view without creating duplicate
tables.

Apply `migrations/20261211180542_customer_mobile_otp_profile.sql` after the
customer-management migration to support storefront customer registration and
mobile OTP login. It adds customer name/address fields, customer-only profile
reads, and a verified-phone profile RPC; it does not grant customers direct
write access to customer records. Enable phone sign-in and configure an SMS
provider in Supabase Auth. Set the SMS OTP length to six digits and its expiry
to 300 seconds to match the storefront. The OTP screen masks the mobile number,
allows a resend after 60 seconds, and limits each active OTP flow to three
resends and five failed verification attempts. These UI limits do not replace
Supabase Auth rate limits; configure those in the project for server-side
abuse protection.

Apply `migrations/20261229110000_customer_otp_tracking.sql` after the profile
migration to record the latest OTP request and verification status. The
tracking table is readable only by admins; the storefront records an OTP as
sent after Supabase accepts the request and records verification only after
Supabase confirms the authenticated phone number. The admin customer list shows
both statuses and their timestamps. These tracking fields are operational
telemetry and do not replace Supabase Auth verification.

Order seller-notification APIs upsert seller fulfilments and their item links.
Apply `migrations/20261106160000_admin_order_fulfilment_upsert_indexes.sql`
after the existing order tables are available. It adds the unique indexes
required by those upserts and stops with a clear error if duplicate rows need
to be resolved first.

Apply `migrations/20261213204600_customer_order_tracking.sql` after the customer
mobile OTP profile and seller fulfilment migrations. It adds an authenticated
tracking RPC that only returns an order linked to the signed-in customer and
their verified mobile number. It returns the order status and available seller
tracking details without exposing order address or payment records. Tracking
only works for orders already stored with a customer association. The current
storefront checkout does not yet persist orders, so orders placed through that
checkout will not appear here until order creation is integrated.

The provided schema does not define shipment-management tables, and
`migrations/20261105110000_admin_shipping_management.sql` is empty. The
standalone shipping API routes therefore are not backed by a database schema;
do not treat those endpoints as implemented until the shipment schema and
migrations are supplied.

The migration also prevents new product assignments to inactive sellers using
the existing `products.seller_id` relationship. The seller profile leaves
inventory totals unavailable where the authoritative stock schema is unknown.
Settlement totals become available after the seller-payment migration below
has been verified and applied.

## Seller payments and settlements

Before applying `migrations/20261105100000_admin_seller_payments.sql`, verify
that the live `public.sellers`, `public.orders`, and `public.order_items` tables
have the required columns and that no equivalent seller-payment tables already
exist. The migration stops if its known order relationships are missing or a
settlement table already exists. Review the migration's private
`seller-payment-proofs` bucket and storage-policy checks before applying it.

The current application has no order-creation API or seller-agreed price in its
product/order snapshots. Therefore, seller payables must be explicitly
reconciled by an administrator from a verified seller quote or invoice before
payments can be recorded. Historical orders without verified seller costs are
not automatically priced. Customer prices are shown only as context and are
never used as seller cost. Payment and allocation writes, reversals, payable
adjustments, holds, and expenses are performed by admin-checked database
functions; direct table writes are not granted. Payment proofs are stored in a
private bucket and exposed only through short-lived signed URLs.

The authenticated module is available at `/admin/seller-payments`. Its APIs are
under `/api/admin/seller-payments`, including settlement summaries, seller and
order details, payable reconciliation, payments and allocations, transaction
history, reversals, adjustments, holds, private proof uploads, expenses, and
reports. Apply the migration before using the module. Actual profit is reported
as unavailable until verified per-seller net-revenue, discount, refund, tax,
and payment-fee attribution is recorded; customer order totals are not treated
as platform revenue.
