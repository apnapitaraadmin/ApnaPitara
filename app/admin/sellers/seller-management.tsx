"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import {
  createSeller,
  getSuggestedSellerNumber,
  getSellerDetails,
  getSellers,
  setSellerStatus,
  updateSeller,
  type Seller,
  type SellerDetailsResult,
  type SellerStatus,
} from "./actions";

const pageSize = 10;

function isSellerStatusFilter(value: string): value is "All" | SellerStatus {
  return value === "All" || value === "Active" || value === "Inactive";
}

function isSortOrder(value: string): value is "newest" | "oldest" {
  return value === "newest" || value === "oldest";
}

type Props = {
  initialSellers: Seller[];
  initialTotal: number;
};

function isActive(status: string) {
  return status.toLowerCase() === "active";
}

function SellerForm({
  seller,
  onCancel,
  onSaved,
}: {
  seller: Seller | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [sellerCodeNumber, setSellerCodeNumber] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [suggestionStatus, setSuggestionStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [showSuggestion, setShowSuggestion] = useState(false);

  async function loadSuggestion() {
    setShowSuggestion(true);
    if (suggestionStatus !== "idle") return;

    setSuggestionStatus("loading");
    const result = await getSuggestedSellerNumber();
    if (!result.ok) {
      setSuggestionStatus("error");
      setError(result.error);
      return;
    }

    setSuggestion(result.number);
    setSuggestionStatus("ready");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = seller
        ? await updateSeller(seller.id, formData)
        : await createSeller(formData);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onSaved(result.message);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-[#30251f]">
          Seller ID
          {seller ? (
            <input
              readOnly
              value={seller.seller_code}
              className="mt-1 w-full border border-[#e5d8cf] bg-[#f9f4ef] px-3 py-2.5 text-sm text-gray-600"
            />
          ) : (
            <div className="relative mt-1 flex">
              <span
                aria-hidden="true"
                className="inline-flex items-center border border-r-0 border-[#e5d8cf] bg-[#f9f4ef] px-3 text-sm text-gray-600"
              >
                AP-SELL-
              </span>
              <input
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]{1,9}"
                maxLength={9}
                name="seller_code_number"
                value={sellerCodeNumber}
                onChange={(event) => {
                  setSellerCodeNumber(event.target.value.replace(/\D/g, ""));
                  setError("");
                }}
                onMouseEnter={() => void loadSuggestion()}
                onMouseLeave={() => setShowSuggestion(false)}
                onFocus={() => void loadSuggestion()}
                onBlur={() => setShowSuggestion(false)}
                aria-label="Seller ID number"
                aria-describedby="seller-id-help"
                className="min-w-0 flex-1 border border-[#e5d8cf] px-3 py-2.5 text-sm outline-none focus:border-[#6e263c]"
              />
              {showSuggestion && (
                <span
                  role="status"
                  className="absolute bottom-full left-0 z-10 mb-2 border border-[#e5d8cf] bg-white px-3 py-2 text-xs text-[#30251f] shadow-md"
                >
                  {suggestionStatus === "loading"
                    ? "Checking next seller ID…"
                    : suggestionStatus === "ready"
                      ? `Suggested next number: ${suggestion}`
                      : suggestionStatus === "error"
                        ? "Suggestion unavailable"
                        : "Hover to get a suggestion"}
                </span>
              )}
            </div>
          )}
        </label>
        <p id="seller-id-help" className="mt-1 text-xs text-gray-500">
          {seller
            ? "Seller ID cannot be changed after registration."
            : "Enter a unique number after AP-SELL-. Hover over this field for the next-number suggestion."}
        </p>
      </div>
      <label className="block text-sm font-medium text-[#30251f]">
        Seller name <span className="text-red-700">*</span>
        <input
          required
          minLength={2}
          maxLength={120}
          name="seller_name"
          defaultValue={seller?.seller_name ?? ""}
          autoComplete="organization"
          className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
        />
      </label>
      <label className="block text-sm font-medium text-[#30251f]">
        Email ID <span className="text-red-700">*</span>
        <input
          required
          type="email"
          maxLength={254}
          name="email"
          defaultValue={seller?.email ?? ""}
          autoComplete="email"
          className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
        />
      </label>
      <label className="block text-sm font-medium text-[#30251f]">
        Mobile number <span className="text-red-700">*</span>
        <input
          required
          type="text"
          inputMode="numeric"
          pattern="[6-9][0-9]{9}"
          maxLength={10}
          title="Enter a valid 10-digit Indian mobile number."
          name="mobile_number"
          defaultValue={seller?.mobile_number ?? ""}
          autoComplete="tel"
          onChange={(event) => {
            event.currentTarget.value = event.currentTarget.value
              .replace(/\D/g, "")
              .slice(0, 10);
          }}
          className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
        />
      </label>
      <label className="block text-sm font-medium text-[#30251f]">
        Address <span className="text-red-700">*</span>
        <textarea
          required
          minLength={5}
          maxLength={1000}
          rows={3}
          name="address"
          defaultValue={seller?.address ?? ""}
          autoComplete="street-address"
          className="mt-1 w-full resize-y border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
        />
      </label>
      <label className="block text-sm font-medium text-[#30251f]">
        Seller status <span className="text-red-700">*</span>
        <select
          required
          name="status"
          defaultValue={
            seller ? (isActive(seller.status) ? "Active" : "Inactive") : "Active"
          }
          className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 outline-none focus:border-[#6e263c]"
        >
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </label>
      {error && (
        <p role="alert" className="border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3 border-t border-[#eee3da] pt-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="border border-[#e5d8cf] px-5 py-3 text-xs font-semibold tracking-widest text-[#6e263c] hover:bg-[#f9f4ef] disabled:opacity-50"
        >
          CANCEL
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white hover:bg-[#531b2d] disabled:cursor-wait disabled:opacity-60"
        >
          {isPending ? "SAVING…" : seller ? "SAVE CHANGES" : "SAVE SELLER"}
        </button>
      </div>
    </form>
  );
}

function SellerDetails({
  result,
  loading,
}: {
  result: SellerDetailsResult | null;
  loading: boolean;
}) {
  if (loading) {
    return <p role="status" className="py-8 text-sm text-gray-600">Loading seller details…</p>;
  }

  if (!result?.ok) {
    return (
      <p role="alert" className="border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        {result?.error ?? "Seller details could not be loaded."}
      </p>
    );
  }

  const { seller, metrics } = result;
  const registrationDate = new Date(seller.created_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const metricRows: [string, number | null][] = [
    ["Total products", metrics.totalProducts],
    ["Total available stock", metrics.availableStock],
    ["Total orders", metrics.totalOrders],
    ["Total seller payable", metrics.totalPayable],
    ["Total amount paid", metrics.totalPaid],
    ["Outstanding balance", metrics.outstandingBalance],
  ];

  return (
    <div className="space-y-7">
      <section>
        <h3 className="font-serif text-lg text-[#6e263c]">Seller Information</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ["Seller ID", seller.seller_code],
            ["Seller name", seller.seller_name],
            ["Email ID", seller.email],
            ["Mobile number", seller.mobile_number],
            ["Address", seller.address],
            ["Account status", isActive(seller.status) ? "Active" : "Inactive"],
            ["Registration date", registrationDate],
          ].map(([label, value]) => (
            <div key={label} className="border border-[#eee3da] bg-[#fffdf9] p-3">
              <dt className="text-xs font-medium text-gray-500">{label}</dt>
              <dd className="mt-1 break-words text-sm text-[#30251f]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3 className="font-serif text-lg text-[#6e263c]">Associated Information</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {metricRows.map(([label, value]) => (
            <div key={label} className="border border-[#eee3da] bg-[#fffdf9] p-3">
              <dt className="text-xs font-medium text-gray-500">{label}</dt>
              <dd className="mt-1 text-sm font-semibold text-[#30251f]">
                {value === null ? "Not available in the connected schema" : value}
              </dd>
            </div>
          ))}
        </dl>
        {metricRows.some(([, value]) => value === null) && (
          <p className="mt-3 text-xs leading-5 text-gray-500">
            Unavailable values are not estimated. Apply the seller settlement
            migration to enable reconciled order and payment metrics.
          </p>
        )}
        <Link
          href={`/admin/seller-payments/${seller.id}`}
          className="mt-4 inline-flex text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          Open seller payment details
        </Link>
      </section>
    </div>
  );
}

export default function SellerManagement({
  initialSellers,
  initialTotal,
}: Props) {
  const [sellers, setSellers] = useState(initialSellers);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [status, setStatus] = useState<"All" | SellerStatus>("All");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState<"add" | "edit" | "view" | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);
  const [details, setDetails] = useState<SellerDetailsResult | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  function loadSellers(nextPage = page) {
    setError("");
    startTransition(async () => {
      const result = await getSellers({
        search: appliedSearch,
        status,
        page: nextPage,
        sort,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSellers(result.sellers);
      setTotal(result.total);
      setPage(nextPage);
    });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(search);
    setPage(1);
    setError("");
    startTransition(async () => {
      const result = await getSellers({
        search,
        status,
        page: 1,
        sort,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSellers(result.sellers);
      setTotal(result.total);
    });
  }

  function openView(seller: Seller) {
    setSelectedSeller(seller);
    setDetails(null);
    setDetailsLoading(true);
    setModal("view");
    startTransition(async () => {
      const result = await getSellerDetails(seller.id);
      setDetails(result);
      setDetailsLoading(false);
    });
  }

  function handleSaved(successMessage: string) {
    setModal(null);
    setSelectedSeller(null);
    setMessage(successMessage);
    setAppliedSearch(search);
    setPage(1);
    startTransition(async () => {
      const result = await getSellers({ search, status, page: 1, sort });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSellers(result.sellers);
      setTotal(result.total);
    });
  }

  function handleStatusChange(seller: Seller) {
    const nextStatus: SellerStatus = isActive(seller.status) ? "Inactive" : "Active";
    if (
      nextStatus === "Inactive" &&
      !window.confirm(`Deactivate ${seller.seller_name}? Their products and history will be retained.`)
    ) {
      return;
    }

    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await setSellerStatus(seller.id, nextStatus);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(result.message);
      const refreshed = await getSellers({
        search: appliedSearch,
        status,
        page,
        sort,
      });
      if (!refreshed.ok) {
        setError(refreshed.error);
        return;
      }
      setSellers(refreshed.sellers);
      setTotal(refreshed.total);
    });
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">
            ADMIN DASHBOARD
          </p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">
            Seller Management
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Register and manage seller accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedSeller(null);
            setModal("add");
          }}
          className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
        >
          + ADD SELLER
        </button>
      </div>

      {message && (
        <p role="status" className="mt-6 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <form
        onSubmit={applyFilters}
        className="mt-7 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-[minmax(12rem,1fr)_auto_auto_auto]"
      >
        <label className="sr-only" htmlFor="seller-search">Search sellers</label>
        <input
          id="seller-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, seller ID, or mobile"
          className="min-w-0 border border-[#e5d8cf] px-3 py-2.5 text-sm outline-none focus:border-[#6e263c]"
        />
        <label className="sr-only" htmlFor="seller-status-filter">Filter by status</label>
        <select
          id="seller-status-filter"
          value={status}
          onChange={(event) => {
            if (isSellerStatusFilter(event.target.value)) {
              setStatus(event.target.value);
            }
          }}
          className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6e263c]"
        >
          <option value="All">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
        <label className="sr-only" htmlFor="seller-sort">Sort by registration date</label>
        <select
          id="seller-sort"
          value={sort}
          onChange={(event) => {
            if (isSortOrder(event.target.value)) {
              setSort(event.target.value);
            }
          }}
          className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#6e263c]"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <button
          type="submit"
          disabled={isPending}
          className="border border-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c] hover:bg-[#f9f4ef] disabled:opacity-50"
        >
          SEARCH
        </button>
      </form>

      <div className="mt-5 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs uppercase tracking-wide text-[#6e263c]">
            <tr>
              <th scope="col" className="px-4 py-3">Seller ID</th>
              <th scope="col" className="px-4 py-3">Seller name</th>
              <th scope="col" className="px-4 py-3">Email ID</th>
              <th scope="col" className="px-4 py-3">Mobile number</th>
              <th scope="col" className="px-4 py-3">Address</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Created date</th>
              <th scope="col" className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sellers.map((seller) => (
              <tr key={seller.id} className="border-t border-[#eee3da] align-top">
                <td className="whitespace-nowrap px-4 py-4 font-medium text-[#6e263c]">{seller.seller_code}</td>
                <td className="px-4 py-4 font-medium">{seller.seller_name}</td>
                <td className="px-4 py-4">{seller.email}</td>
                <td className="whitespace-nowrap px-4 py-4">{seller.mobile_number}</td>
                <td className="max-w-56 px-4 py-4">
                  <span className="line-clamp-2">{seller.address}</span>
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                      isActive(seller.status)
                        ? "bg-green-50 text-green-800"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {isActive(seller.status) ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  {new Date(seller.created_at).toLocaleDateString("en-IN")}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs font-semibold text-[#6e263c]">
                    <button type="button" onClick={() => openView(seller)} className="underline underline-offset-4">
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSeller(seller);
                        setModal("edit");
                      }}
                      className="underline underline-offset-4"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleStatusChange(seller)}
                      className="underline underline-offset-4 disabled:opacity-50"
                    >
                      {isActive(seller.status) ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {sellers.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-600">
                  {isPending ? "Loading sellers…" : "No sellers match your search."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
        <p>
          {total === 0
            ? "0 sellers"
            : `Showing ${(page - 1) * pageSize + 1}–${Math.min(
                page * pageSize,
                total,
              )} of ${total} sellers`}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || isPending}
            onClick={() => loadSellers(page - 1)}
            className="border border-[#e5d8cf] px-3 py-2 text-[#6e263c] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span aria-live="polite">Page {page} of {pageCount}</span>
          <button
            type="button"
            disabled={page >= pageCount || isPending}
            onClick={() => loadSellers(page + 1)}
            className="border border-[#e5d8cf] px-3 py-2 text-[#6e263c] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#30251f]/50 px-3 py-6 sm:items-center sm:px-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="seller-modal-title"
            className="my-auto w-full max-w-2xl border border-[#eee3da] bg-white p-5 shadow-xl sm:p-7"
          >
            <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#eee3da] pb-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#8b4654]">
                  SELLER MANAGEMENT
                </p>
                <h2 id="seller-modal-title" className="mt-1 font-serif text-2xl text-[#6e263c]">
                  {modal === "view"
                    ? "Seller details"
                    : modal === "edit"
                      ? "Edit seller"
                      : "Add seller"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModal(null)}
                className="flex h-9 w-9 items-center justify-center border border-[#e5d8cf] text-lg text-[#6e263c] hover:bg-[#f9f4ef]"
              >
                ×
              </button>
            </div>
            {modal === "view" ? (
              <SellerDetails result={details} loading={detailsLoading} />
            ) : (
              <SellerForm
                key={`${modal}-${selectedSeller?.id ?? "new"}`}
                seller={modal === "edit" ? selectedSeller : null}
                onCancel={() => setModal(null)}
                onSaved={handleSaved}
              />
            )}
          </section>
        </div>
      )}
    </section>
  );
}
