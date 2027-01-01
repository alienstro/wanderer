"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AdminReport, type AdminReportList, REPORT_REASON_LABELS, type ReportAction } from "@wanderer/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { Pager, usePager } from "@/components/ui/pager";

const QUERY_KEY = ["admin-reports"];
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** The actions that change the character or the creator. They ask "Are you sure?" first. */
const CONFIRM_LABEL: Partial<Record<ReportAction, string>> = { deleted: "Yes, delete", banned: "Yes, ban" };

/** The open reports for the admin. Reports about minors come first, because the API sorts them. */
export function AdminReports() {
  const pager = usePager();
  const { cursor } = pager;
  const list = useQuery({
    queryKey: [...QUERY_KEY, cursor],
    queryFn: () => apiFetch<AdminReportList>(cursor === undefined ? "/admin/reports" : `/admin/reports?${new URLSearchParams({ cursor })}`),
    placeholderData: keepPreviousData,
  });
  const empty = list.data?.reports.length === 0;
  const { page, previous } = pager;

  // When the admin resolves the last report of a page, the page is empty, so go back one page.
  useEffect(() => {
    if (empty && page > 1 && !list.isPlaceholderData) {
      previous();
    }
  }, [empty, page, previous, list.isPlaceholderData]);

  if (list.isPending) {
    return null;
  }
  if (list.isError) {
    const forbidden = list.error instanceof ApiError && list.error.status === 403;
    return <p className="m-0 text-muted">{forbidden ? "This page is for the admin." : "The reports did not load. Try again."}</p>;
  }
  if (list.data.reports.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2.5 py-16 text-center">
        <h2 className="page-title text-[52px]">No open reports</h2>
        <p className="m-0 text-lg text-soft">New reports show here.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3.5">
      {list.data.reports.map((report) => (
        <ReportRow key={report.id} report={report} />
      ))}
      <Pager label="Reports pages" pager={pager} nextCursor={list.data.nextCursor} />
    </div>
  );
}

function ReportRow({ report }: { report: AdminReport }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<ReportAction | null>(null);
  const resolve = useMutation({
    mutationFn: (action: ReportAction) =>
      apiFetch<AdminReport>(`/admin/reports/${report.id}/resolve`, { method: "POST", body: JSON.stringify({ action }) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  function act(action: ReportAction) {
    if (CONFIRM_LABEL[action] && confirm !== action) {
      setConfirm(action);
      return;
    }
    setConfirm(null);
    resolve.mutate(action);
  }

  const { character, comment } = report;
  const aboutComment = report.target === "comment";
  const label = aboutComment ? `Report about a comment on ${report.characterTitle}` : `Report about ${report.characterTitle}`;
  return (
    <article aria-label={label} className="flex flex-col gap-2.5 panel px-6 py-5.5 max-[760px]:px-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <strong className={report.reason === "minors" ? "text-error" : "text-accent"}>
          {REPORT_REASON_LABELS[report.reason]}
          {report.reason === "minors" && ", look at this first"}
        </strong>
        <span className="text-[15px] text-muted">{dateFormat.format(new Date(report.createdAt))}</span>
      </div>
      <h2 className="m-0 font-display text-[28px] leading-none font-extrabold">
        {character ? (
          <Link href={`/characters/${character.id}`} className="text-text">
            {report.characterTitle}
          </Link>
        ) : (
          report.characterTitle
        )}
      </h2>
      <p className="m-0 flex flex-wrap gap-x-2 text-[15px] text-muted">
        <span>{character ? `By @${character.creatorHandle ?? "unknown"} · ${character.status}` : "Character deleted"}</span>
        <span>Reported by {report.reporterHandle ? `@${report.reporterHandle}` : "Deleted account"}</span>
      </p>
      {aboutComment && !comment && <p className="m-0 text-[15px] text-muted">Comment deleted with the account of its author</p>}
      {comment && (
        <div className="flex flex-col gap-1 rounded-lg bg-well px-4.5 py-3.5">
          <span className="text-[15px] text-muted">
            Comment by @{comment.authorHandle ?? "unknown"}
            {comment.deleted && " · deleted"}
          </span>
          <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{comment.body}</p>
        </div>
      )}
      {report.note && <p className="m-0 max-w-[72ch] text-[17px] whitespace-pre-wrap [overflow-wrap:anywhere]">{report.note}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        <button type="button" className="pill pill-soft" disabled={resolve.isPending} onClick={() => act("none")}>
          Close
        </button>
        {character && comment && (
          <>
            {!comment.deleted && (
              <button type="button" className="pill pill-soft" disabled={resolve.isPending} onClick={() => act("hidden")}>
                Delete comment
              </button>
            )}
            <button type="button" className="pill pill-danger" disabled={resolve.isPending} onClick={() => act("banned")}>
              Ban author
            </button>
          </>
        )}
        {character && !aboutComment && (
          <>
            <button type="button" className="pill pill-soft" disabled={resolve.isPending} onClick={() => act("hidden")}>
              Hide
            </button>
            <button type="button" className="pill pill-danger" disabled={resolve.isPending} onClick={() => act("deleted")}>
              Delete
            </button>
            <button type="button" className="pill pill-danger" disabled={resolve.isPending} onClick={() => act("banned")}>
              Ban creator
            </button>
          </>
        )}
      </div>
      {confirm && (
        <div className="flex flex-wrap items-center gap-2">
          <span>Are you sure?</span>
          <button type="button" className="pill pill-danger" onClick={() => act(confirm)}>
            {CONFIRM_LABEL[confirm]}
          </button>
          <button type="button" className="pill pill-soft" onClick={() => setConfirm(null)}>
            Cancel
          </button>
        </div>
      )}
      {resolve.isError && (
        <p role="alert" className="m-0 text-[15px] text-error">
          The action failed. The list loads again.
        </p>
      )}
    </article>
  );
}
