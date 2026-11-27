import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import useAuthFetch from "../../components/hooks/useAuthFetch";
import { CheckCircle2, Clock3, HandHeart, Package, XCircle } from "lucide-react";
import type { IndividualDonationProps, IndividualDonationStatus, PagedResponse } from "../../interface/interfaces";

const PAGE_SIZE = 20;

// The same statuses read from the donor's side: what happens next with *their* items
const DONOR_STATUS: Record<IndividualDonationStatus, { label: string; hint: string; tone: string; icon: React.ReactNode }> = {
  Pending_acceptance: {
    label: "Waiting for the organizer",
    hint: "The organizer hasn't reviewed your pledge yet.",
    tone: "bg-amber-50 text-amber-800",
    icon: <Clock3 size={14} aria-hidden />,
  },
  Promised_Accepted: {
    label: "Accepted",
    hint: "The organizer accepted your pledge. Deliver the items as arranged.",
    tone: "bg-blue-50 text-[#1A73E8]",
    icon: <CheckCircle2 size={14} aria-hidden />,
  },
  Promise_Fulfilled: {
    label: "Delivered",
    hint: "The organizer confirmed they received your items. Thank you!",
    tone: "bg-green-50 text-green-700",
    icon: <CheckCircle2 size={14} aria-hidden />,
  },
  Promise_Rejected: {
    label: "Not needed",
    hint: "The organizer didn't need these items, so there's nothing to deliver.",
    tone: "bg-gray-100 text-[#676879]",
    icon: <XCircle size={14} aria-hidden />,
  },
};

const errorMessage = (error: unknown) => {
  const data = axios.isAxiosError(error) ? (error.response?.data as { message?: unknown } | undefined) : undefined;
  if (typeof data?.message === "string") return data.message;
  return "We couldn't load your pledges right now. Please try again later.";
};

/**
 * What the signed-in volunteer has pledged to other people's initiatives (GET /volunteer/donations).
 * Not /individual/donations: that one lists pledges made TO the caller's initiatives.
 * Read-only: only the initiative's organizer can change a pledge's status.
 */
export const MyPledgesList = () => {
  const { API } = useAuthFetch("volunteer");
  const api = useMemo(() => API(), [API]);
  const [pledges, setPledges] = useState<IndividualDonationProps[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (pageNum = 0) => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<PagedResponse<IndividualDonationProps>>("/donations", { params: { pageNum, pageSize: PAGE_SIZE } });
      if (!Array.isArray(response.data?.content)) throw new Error("unexpected response");
      setPledges(response.data.content);
      setPage(response.data.page?.number ?? pageNum);
      setTotalPages(response.data.page?.totalPages ?? 0);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void load(0); }, [load]);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Your pledges</h2>
          <p className="mt-1 text-sm text-[#676879]">Items and services you've offered to other people's initiatives, and where each one stands.</p>
        </div>
        <button type="button" onClick={() => void load(page)} disabled={loading} className="text-sm font-semibold text-[#1A73E8] hover:underline disabled:opacity-50">
          Refresh
        </button>
      </div>

      {error && <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p role="status" className="border border-[#DDE3E8] bg-white px-6 py-10 text-center text-sm text-[#676879]">Loading your pledges…</p>
      ) : pledges.length === 0 && !error ? (
        <div className="border border-dashed border-[#C3C6D4] bg-white px-6 py-12 text-center">
          <HandHeart className="mx-auto text-[#34A853]" size={30} aria-hidden />
          <h3 className="mt-4 text-lg font-semibold">You haven't pledged anything yet</h3>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#676879]">When you apply to an initiative and offer items or services, your pledges show up here so you can follow them.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {pledges.map((pledge) => {
            const status = DONOR_STATUS[pledge.status];
            return (
              <li key={pledge.id} className="border border-[#DDE3E8] bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF4E5] text-[#B86705]" aria-hidden="true"><Package size={18} /></span>
                    <div>
                      <h3 className="font-semibold">{pledge.itemName || "Pledged item"} <span className="font-normal text-[#676879]">× {pledge.quantityDonated}</span></h3>
                      <p className="mt-1 text-sm text-[#676879]">For {pledge.initiative?.title ?? "an initiative"}</p>
                      {status && <p className="mt-1 text-xs text-[#8A8D98]">{status.hint}</p>}
                    </div>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-medium ${status?.tone ?? "bg-gray-100 text-[#676879]"}`}>
                    {status?.icon}{status?.label ?? pledge.status}
                  </span>
                </div>
              </li>
            );
          })}
          {totalPages > 1 && (
            <li className="flex items-center justify-between border border-[#DDE3E8] bg-white px-4 py-3 text-sm">
              <button type="button" onClick={() => void load(page - 1)} disabled={loading || page === 0} className="font-semibold text-[#1A73E8] disabled:opacity-50">Previous</button>
              <span>Page {page + 1} of {totalPages}</span>
              <button type="button" onClick={() => void load(page + 1)} disabled={loading || page + 1 >= totalPages} className="font-semibold text-[#1A73E8] disabled:opacity-50">Next</button>
            </li>
          )}
        </ul>
      )}
    </>
  );
};
