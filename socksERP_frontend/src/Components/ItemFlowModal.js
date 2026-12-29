import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "react-query";
import { ArrowDown, ArrowRight, Boxes, Clock, X } from "lucide-react";
import useAxiosInstance from "../lib/useAxiosInstance";
import { getStageUnit } from "../utils/units";

const DEFAULT_STAGES = [
  "Machine",
  "Silia",
  "Unfinished / Loose",
  "Press",
  "Finished Stock",
  "Orders",
  "Dispatched"
];

const STAGE_COLORS = {
  Machine: "#0ea5e9",
  Silia: "#8b5cf6",
  "Unfinished / Loose": "#f59e0b",
  Press: "#ec4899",
  "Finished Stock": "#10b981",
  Orders: "#6366f1",
  Dispatched: "#14b8a6"
};

const stageColor = (stage) => STAGE_COLORS[stage] || "#64748b";
const fmt = (value) => Math.round(Number(value || 0) * 100) / 100;
const unitText = (stage, quantity) => {
  const unit = getStageUnit(stage);
  return Number(quantity) === 1 ? unit.replace(/s$/, "") : unit;
};

function formatDateTime(value) {
  if (!value) return "--";
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Shows how one item moved through the production flow: what each stage holds
 * now, how much entered/left it, the paths stock took between stages and a
 * timeline of every movement. Optionally scoped to one colour & size.
 */
function ItemFlowModal({ itemId, itemName, brandName, categoryName, initialQualityId = "", onClose }) {
  const axiosInstance = useAxiosInstance();
  const [qualityId, setQualityId] = useState(initialQualityId);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const flowQuery = useQuery(["item-flow-process-flow"], () => axiosInstance.get("/api/process-flow"), {
    refetchOnWindowFocus: false
  });
  const batchesQuery = useQuery(["saved-records"], () => axiosInstance.get("/api/inventory/batches"), {
    refetchOnWindowFocus: false
  });
  const balancesQuery = useQuery(["item-flow-balances", itemId], () =>
    axiosInstance.get("/api/inventory/balances", { params: { itemId } }), { refetchOnWindowFocus: false }
  );

  const stages = useMemo(() => {
    const configured = flowQuery.data?.data?.data?.stages;
    return configured?.length ? configured : DEFAULT_STAGES;
  }, [flowQuery.data]);

  const movements = useMemo(() => {
    const batches = batchesQuery.data?.data?.data || [];
    return batches
      .flatMap((batch) =>
        (batch.entries || []).map((entry) => ({
          date: batch.createdAt,
          by: batch.createdByName,
          itemId: entry.item?._id || entry.item,
          qualityId: entry.quality?._id || entry.quality,
          qualityName: entry.quality?.name || "--",
          from: entry.fromStage || null,
          to: entry.toStage,
          quantity: Number(entry.quantity || 0),
          extra: Number(entry.extraPieces || 0),
          shortage: Number(entry.shortagePieces || 0),
          wastage: Number(entry.wastagePieces || 0),
          machine: entry.machine?.code || ""
        }))
      )
      .filter((movement) => movement.itemId === itemId);
  }, [batchesQuery.data, itemId]);

  const balances = useMemo(() => balancesQuery.data?.data?.data || [], [balancesQuery.data]);

  const qualityOptions = useMemo(() => {
    const map = new Map();
    movements.forEach((movement) => map.set(movement.qualityId, movement.qualityName));
    balances.forEach((balance) => balance.quality && map.set(balance.quality._id, balance.quality.name));
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [movements, balances]);

  const scopedMovements = useMemo(
    () => movements.filter((movement) => !qualityId || movement.qualityId === qualityId),
    [movements, qualityId]
  );
  const scopedBalances = useMemo(
    () => balances.filter((balance) => !qualityId || (balance.quality?._id || balance.quality) === qualityId),
    [balances, qualityId]
  );

  const stageStats = useMemo(() => {
    const stats = new Map(stages.map((stage) => [stage, { onHand: 0, received: 0, sent: 0 }]));
    const ensure = (stage) => {
      if (!stats.has(stage)) stats.set(stage, { onHand: 0, received: 0, sent: 0 });
      return stats.get(stage);
    };
    scopedBalances.forEach((balance) => {
      ensure(balance.stage).onHand += Number(balance.quantity || 0);
    });
    scopedMovements.forEach((movement) => {
      ensure(movement.to).received += movement.quantity;
      if (movement.from) ensure(movement.from).sent += movement.quantity;
    });
    return stats;
  }, [stages, scopedBalances, scopedMovements]);

  const paths = useMemo(() => {
    const map = new Map();
    scopedMovements.forEach((movement) => {
      const key = `${movement.from || "Entry"}→${movement.to}`;
      const path = map.get(key) || {
        from: movement.from,
        to: movement.to,
        quantity: 0,
        count: 0,
        extra: 0,
        shortage: 0,
        wastage: 0
      };
      path.quantity += movement.quantity;
      path.count += 1;
      path.extra += movement.extra;
      path.shortage += movement.shortage;
      path.wastage += movement.wastage;
      map.set(key, path);
    });
    return Array.from(map.values());
  }, [scopedMovements]);

  const maxFlow = Math.max(1, ...paths.map((path) => path.quantity));
  const isLoading = batchesQuery.isLoading || balancesQuery.isLoading;
  const activeStages = stages.filter((stage) => {
    const stat = stageStats.get(stage);
    return stat && (stat.onHand || stat.received || stat.sent);
  });
  const displayStages = activeStages.length ? activeStages : stages;

  return createPortal(
    <div
      className="overlay-enter fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="modal-pop flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-[color:var(--background)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5 sm:px-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[color:var(--accent)]/15 text-[color:var(--accent)]">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">
                Distribution flow
              </p>
              <h3 className="mt-1 text-2xl font-semibold text-[color:var(--text-strong)]">{itemName}</h3>
              <p className="mt-1 text-sm text-[color:var(--text-soft)]">
                {brandName || "--"} / {categoryName || "--"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-2xl border border-white/10 p-2.5 text-[color:var(--text-soft)] transition hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-8 overflow-y-auto px-6 py-6 sm:px-8">
          {/* Colour filter */}
          {qualityOptions.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                Color &amp; Size
              </span>
              {[{ id: "", name: "All" }, ...qualityOptions].map((option) => (
                <button
                  key={option.id || "all"}
                  type="button"
                  onClick={() => setQualityId(option.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    qualityId === option.id
                      ? "bg-[color:var(--accent)] text-[color:var(--accent-contrast)]"
                      : "border border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10"
                  }`}
                >
                  {option.name}
                </button>
              ))}
            </div>
          ) : null}

          {isLoading ? (
            <div className="rounded-[24px] border border-dashed border-white/10 px-6 py-16 text-center text-[color:var(--text-soft)]">
              Loading flow...
            </div>
          ) : !scopedMovements.length && !scopedBalances.length ? (
            <div className="rounded-[24px] border border-dashed border-white/10 px-6 py-16 text-center text-[color:var(--text-soft)]">
              No movement has been recorded for this item yet.
            </div>
          ) : (
            <>
              {/* Stage pipeline */}
              <section>
                <h4 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                  Stage by stage
                </h4>
                <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:flex-wrap lg:items-center">
                  {displayStages.map((stage, index) => {
                    const stat = stageStats.get(stage) || { onHand: 0, received: 0, sent: 0 };
                    const color = stageColor(stage);
                    return (
                      <React.Fragment key={stage}>
                        <div
                          className="min-w-[150px] flex-1 rounded-[24px] border bg-white/[0.03] p-4"
                          style={{ borderColor: `${color}66` }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                            <p className="text-sm font-semibold text-[color:var(--text-strong)]">{stage}</p>
                          </div>
                          <p className="mt-3 text-3xl font-semibold" style={{ color }}>
                            {fmt(stat.onHand)}
                          </p>
                          <p className="text-xs text-[color:var(--text-soft)]">
                            {unitText(stage, stat.onHand)} on hand
                          </p>
                          <div className="mt-3 flex justify-between border-t border-white/10 pt-2 text-xs text-[color:var(--text-soft)]">
                            <span>In {fmt(stat.received)}</span>
                            <span>Out {fmt(stat.sent)}</span>
                          </div>
                        </div>
                        {index < displayStages.length - 1 ? (
                          <>
                            <ArrowRight className="hidden h-5 w-5 flex-shrink-0 text-[color:var(--text-soft)] lg:block" />
                            <ArrowDown className="mx-auto h-5 w-5 text-[color:var(--text-soft)] lg:hidden" />
                          </>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </div>
              </section>

              {/* Distribution paths */}
              {paths.length ? (
                <section>
                  <h4 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                    Where stock moved
                  </h4>
                  <div className="space-y-3">
                    {paths.map((path) => (
                      <div
                        key={`${path.from}-${path.to}`}
                        className="rounded-[22px] border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                            <span
                              className="rounded-full px-3 py-1"
                              style={{ background: `${stageColor(path.from)}22`, color: stageColor(path.from) }}
                            >
                              {path.from || "New entry"}
                            </span>
                            <ArrowRight className="h-4 w-4 text-[color:var(--text-soft)]" />
                            <span
                              className="rounded-full px-3 py-1"
                              style={{ background: `${stageColor(path.to)}22`, color: stageColor(path.to) }}
                            >
                              {path.to}
                            </span>
                          </div>
                          <p className="text-lg font-semibold text-[color:var(--text-strong)]">
                            {fmt(path.quantity)}{" "}
                            <span className="text-sm font-medium text-[color:var(--text-soft)]">
                              {unitText(path.to, path.quantity)}
                            </span>
                          </p>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (path.quantity / maxFlow) * 100)}%`,
                              background: stageColor(path.to)
                            }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-[color:var(--text-soft)]">
                          {path.count} record{path.count === 1 ? "" : "s"}
                          {path.extra ? ` · ${path.extra} extra pcs` : ""}
                          {path.shortage ? ` · ${path.shortage} shortage pcs` : ""}
                          {path.wastage ? ` · ${path.wastage} wastage pcs` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Timeline */}
              {scopedMovements.length ? (
                <section>
                  <h4 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--text-soft)]">
                    Movement history
                  </h4>
                  <ol className="relative space-y-4 border-l border-white/10 pl-6">
                    {scopedMovements.map((movement, index) => (
                      <li key={`${movement.date}-${index}`} className="relative">
                        <span
                          className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full ring-4 ring-[color:var(--panel)]"
                          style={{ background: stageColor(movement.to) }}
                        />
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-[color:var(--text-strong)]">
                            {movement.from || "New entry"} → {movement.to}
                            {movement.machine ? ` (${movement.machine})` : ""}
                            <span className="ml-2 font-medium text-[color:var(--text-soft)]">
                              {fmt(movement.quantity)} {unitText(movement.to, movement.quantity)}
                              {qualityOptions.length > 1 ? ` · ${movement.qualityName}` : ""}
                            </span>
                          </p>
                          <p className="flex items-center gap-1 text-xs text-[color:var(--text-soft)]">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(movement.date)} · {movement.by}
                          </p>
                        </div>
                        {movement.extra || movement.shortage || movement.wastage ? (
                          <p className="mt-1 text-xs text-[color:var(--text-soft)]">
                            {[
                              movement.extra ? `${movement.extra} extra pcs` : "",
                              movement.shortage ? `${movement.shortage} shortage pcs` : "",
                              movement.wastage ? `${movement.wastage} wastage pcs` : ""
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ItemFlowModal;
