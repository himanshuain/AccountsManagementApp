/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useRouter, useParams, useSearchParams, usePathname } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  MoreVertical,
  Send,
  Plus,
  Copy,
  ExternalLink,
  Check,
  Pencil,
  Trash2,
  X,
  Receipt,
  Image as ImageIcon,
  Calendar,
  FileText,
  CreditCard,
  Wallet,
  Clock,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Images,
  FileDown,
  Expand,
  Search,
  Loader2,
  ChevronRight,
  ArrowUpWideNarrow,
  ArrowDownWideNarrow,
  Undo2,
} from "lucide-react";
import { format, parseISO, isSameDay } from "date-fns";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { SwipeCarousel } from "@/components/ui/swipe-carousel";
import { DragCloseDrawer } from "@/components/ui/drag-close-drawer";

import { useSuppliers } from "@/hooks/useSuppliers";
import { useCustomers } from "@/hooks/useCustomers";
import { useTransactions } from "@/hooks/useTransactions";
import { useUdhar } from "@/hooks/useUdhar";
import { usePreventBodyScroll } from "@/hooks/usePreventBodyScroll";
import { useProfileScrollChrome } from "@/hooks/useProfileScrollChrome";
import { useProfilePageUi } from "@/hooks/useProfilePageUi";
import { usePersonProfile } from "@/hooks/usePersonProfile";
import { profileOverlayBlocksBackground } from "@/lib/profileOverlayGate";
import useOnlineStatus from "@/hooks/useOnlineStatus";
import { recordMatchesBillSearch } from "@/lib/record-search";
import { PersonAvatar } from "@/components/gpay/PersonAvatar";
import { PersonProfileSkeleton } from "@/components/gpay/GPaySkeletons";
import { TransactionForm } from "@/components/TransactionForm";
import { UdharForm } from "@/components/UdharForm";
import { SupplierForm } from "@/components/SupplierForm";
import { CustomerForm } from "@/components/CustomerForm";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import {
  PhotoGalleryViewer as ImageGalleryViewer,
  PhotoViewer as ImageViewer,
} from "@/components/PhotoViewer";
import { LumpsumPaymentDrawer, EditLumpsumPaymentDrawer } from "@/components/gpay/LumpsumPaymentDrawer";
import { ChatInputBar } from "@/components/gpay/ChatInputBar";
import { resolveImageUrl, getImageUrls, isDataUrl } from "@/lib/image-url";
import { exportSupplierTransactionsPDF } from "@/lib/export";
import { cn, getPreferredScrollBehavior } from "@/lib/utils";
import { getLocalDate, formatDateWithRelative, parseFlexibleDate } from "@/lib/date-utils";
import {
  groupPaymentLedgerEntries,
  filterPaymentLedgerGroups,
  countPaymentLedgerEntries,
  isLumpsumPayment,
  getPaymentDisplayNote,
  computePaymentDuesForBill,
  lookupPaymentDue,
  isLatestPaymentOnBill,
} from "@/lib/payment-ledger";
import { findStaleLumpsumPatches } from "@/lib/lumpsum-reconcile";
import { computePaymentStatus } from "@/lib/computePaymentStatus";
import { DateWithRelative } from "@/components/gpay/DateWithRelative";
import { Separator } from "@/components/ui/separator";
import { PaymentFormModal, EditPaymentModal } from "@/components/person";
import { UnavailableImageText } from "@/components/UnavailableImageText";

function LoadingImg({
  src,
  alt,
  className,
  onClick,
  loading = "eager",
  fallbackSrc,
  onUnavailable,
}) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setActiveSrc(src);
    setLoaded(false);
    setErrored(false);
  }, [src]);

  const handleError = () => {
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setErrored(true);
    onUnavailable?.();
  };

  if (errored) {
    return <UnavailableImageText label={alt || "Photo"} className="text-[10px]" hint={null} />;
  }

  return (
    <>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      )}
      <img
        src={activeSrc}
        alt={alt}
        className={cn(className, "transition-opacity", loaded ? "opacity-100" : "opacity-0")}
        loading={loading}
        onLoad={() => setLoaded(true)}
        onError={handleError}
        onClick={onClick}
      />
    </>
  );
}

function ReceiptThumb({ src, alt, onClick }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <UnavailableImageText label={alt} className="self-center text-[10px]" hint={null} />;
  }

  return (
    <div
      onClick={onClick}
      className="relative h-12 w-12 cursor-pointer overflow-hidden rounded-xl border border-border bg-muted transition-opacity hover:opacity-80"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-cover mix-blend-multiply dark:mix-blend-normal"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

// Transaction Detail Modal — Carousel on top, drawer below (Instagram-style)
function TransactionDetailModal({
  txn,
  isSupplier,
  onClose,
  onEdit,
  onDelete,
  onViewImages,
  onRecordPayment,
  onDeletePayment,
  onEditPayment,
  focusPaymentId = null,
}) {
  const [showPayments, setShowPayments] = useState(true);
  const [deletingPaymentId, setDeletingPaymentId] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [highlightedPaymentId, setHighlightedPaymentId] = useState(null);
  const paymentRefs = useRef({});

  useEffect(() => {
    if (!focusPaymentId || !txn) return;

    setShowPayments(true);
    const timer = setTimeout(() => {
      const el = paymentRefs.current[focusPaymentId];
      if (el) {
        el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: "center" });
        setHighlightedPaymentId(focusPaymentId);
        setTimeout(() => setHighlightedPaymentId(null), 3000);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [focusPaymentId, txn?.id]);

  if (!txn) return null;

  const isPaid = txn.paymentStatus === "paid" || txn.status === "paid";
  const images = txn.billImages || txn.khataPhotos || [];
  const hasImages = images.length > 0;
  const payments = txn.payments || [];
  const totalAmount = Number(txn.amount) || 0;
  const paidAmount =
    Number(txn.paidAmount) || payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);

  const resolvedImages = images.map((img, i) => ({
    src: resolveImageUrl(img),
    alt: isSupplier ? "Bill photo" : "Photo",
    index: i,
  }));

  const handleDeletePayment = async paymentId => {
    setDeletingPaymentId(paymentId);
    await onDeletePayment(txn.id, paymentId);
    setDeletingPaymentId(null);
    setPaymentToDelete(null);
  };

  const getPaymentReceipts = payment => {
    if (payment.receiptUrls && payment.receiptUrls.length > 0) return payment.receiptUrls;
    if (payment.receiptUrl) return [payment.receiptUrl];
    return [];
  };

  return (
    <DragCloseDrawer
      open={!!txn}
      onOpenChange={v => !v && onClose()}
      height="h-[92dvh]"
      className="md:w-[min(96vw,88rem)]"
      contentClassName="md:overflow-hidden md:p-0"
      footer={
        <div className="grid grid-cols-2 gap-2 px-4 pt-3 md:grid-cols-3 md:px-6 md:py-3">
          {!isPaid && (
            <button
              onClick={() => onRecordPayment(txn)}
              className="btn-hero col-span-2 flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold md:col-span-1"
            >
              <CreditCard className="h-4 w-4" />
              Record Payment
            </button>
          )}
          <div className="col-span-2 grid grid-cols-2 gap-2 md:col-span-2">
            <button
              onClick={() => {
                onEdit(txn);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-muted/40 px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </button>
            <button
              onClick={() => {
                onClose();
                onDelete(txn);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      }
    >
      <div className="md:grid md:h-full md:min-h-0 md:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)] md:overflow-hidden">
        <div className="md:flex md:min-h-0 md:items-center md:justify-center md:p-5">
      {/* Image Carousel or Amount Hero */}
      {hasImages ? (
        <SwipeCarousel
          images={resolvedImages}
          onImageClick={(img, idx) => onViewImages(images, idx)}
          className="mx-4 mb-4 md:mx-0 md:mb-0 md:w-full"
          aspectRatio="aspect-[4/3]"
          showGradientEdges={false}
          autoPlay={false}
          unavailableLabel={isSupplier ? "Bill photo" : "Photo"}
        />
      ) : (
        <div className="mx-4 mb-4 flex aspect-[16/10] w-auto flex-col items-center justify-center gap-3 rounded-2xl bg-muted/50 md:mx-0 md:w-full">
          <div className="rounded-full border border-border bg-muted/60 p-5">
            <Receipt
              className={cn(
                "h-10 w-10",
                isPaid ? "text-emerald-600 dark:text-emerald-500" : "text-muted-foreground"
              )}
            />
          </div>
          <p className="font-mono text-4xl font-bold">₹{totalAmount.toLocaleString("en-IN")}</p>
          {!isPaid && paidAmount > 0 && (
            <p className="text-sm text-muted-foreground">
              ₹{remainingAmount.toLocaleString("en-IN")} pending
            </p>
          )}
          {isPaid && <p className="text-sm font-medium text-emerald-400">Fully Paid</p>}
        </div>
      )}

        </div>
        <div className="md:min-h-0 md:overflow-y-auto md:overscroll-contain md:py-4">
      {/* Amount card */}
      <div className="px-4">
        <div
          className={cn(
            "surface-panel relative mb-4",
            isPaid && "border-emerald-500/30 bg-emerald-500/15 dark:bg-emerald-500/20"
          )}
        >
          {isPaid && <PaidBillWatermark />}
          <div className="relative z-[1]">
            <div className="px-4 pb-2 pt-4 text-center">
              {isPaid ? (
                <>
                  <p className="text-[11px] font-medium text-muted-foreground">Bill amount</p>
                  <p className="mt-0.5 font-mono text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </p>
                  <span className="badge-paid mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                    Paid
                  </span>
                </>
              ) : (
                <>
                  <p className="font-mono text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                    ₹{remainingAmount.toLocaleString("en-IN")}
                  </p>
                </>
              )}
            </div>
            {(isPaid || (paidAmount > 0 && !isPaid)) && (
              <div className="flex justify-center border-t border-border/30 px-4 py-2.5 pb-3">
                <BillPaidTotalSlash paid={paidAmount} total={totalAmount} size="xs" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="space-y-4 px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <Calendar className="h-5 w-5 text-muted-foreground" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Date</p>
            <p className="font-medium">
              <DateWithRelative date={txn.date} dateFormat="dd MMMM yyyy" />
            </p>
          </div>
        </div>

        {(txn.description || txn.itemName || txn.itemDescription) && (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{isSupplier ? "Item" : "Description"}</p>
              <p className="font-medium">
                {txn.description || txn.itemName || txn.itemDescription}
              </p>
            </div>
          </div>
        )}

        {txn.notes && (
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-muted">
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Notes</p>
              <p className="text-sm font-medium">{txn.notes}</p>
            </div>
          </div>
        )}

        {txn.quantity && (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
              <span className="font-mono text-sm text-muted-foreground">#</span>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Quantity</p>
              <p className="font-medium">{txn.quantity}</p>
            </div>
          </div>
        )}

        {/* Payment Timeline */}
        <div className="border-t border-border pt-4">
          <button
            onClick={() => setShowPayments(!showPayments)}
            className="flex w-full items-center justify-between text-sm font-medium"
          >
            <span className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Payment History ({payments.length})
            </span>
            {showPayments ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showPayments && (
            <div className="mt-3 space-y-2">
              {payments.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No payments recorded yet
                </p>
              ) : (
                [...payments]
                  .sort((a, b) => new Date(b.date) - new Date(a.date))
                  .map((payment, idx) => {
                    const receipts = getPaymentReceipts(payment);
                    const hasReceipts = receipts.length > 0;
                    const paidN = Number(payment.amount) || 0;
                    const duesMap = computePaymentDuesForBill(totalAmount, payments);
                    const paymentOrigIdx = payments.findIndex(
                      (p, pi) =>
                        p === payment ||
                        (payment.id != null && p.id != null && String(p.id) === String(payment.id)) ||
                        pi === idx
                    );
                    const { dueBefore, dueAfter } = lookupPaymentDue(
                      duesMap,
                      payment,
                      paymentOrigIdx >= 0 ? paymentOrigIdx : idx
                    );
                    const leftAfter = Math.max(0, dueAfter);
                    const dueWhenPaid = Math.max(0, dueBefore);
                    const isLatest = isLatestPaymentOnBill(payment, payments);

                    return (
                      <div
                        key={payment.id || idx}
                        ref={el => {
                          const refKey = payment.id || `idx-${idx}`;
                          if (el) paymentRefs.current[refKey] = el;
                          else delete paymentRefs.current[refKey];
                        }}
                        className={cn(
                          "group rounded-xl bg-muted/50 p-3 transition-shadow duration-300",
                          highlightedPaymentId === (payment.id || `idx-${idx}`) &&
                            "ring-2 ring-primary ring-offset-2 ring-offset-background"
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="flex w-3 shrink-0 flex-col items-center pt-1.5">
                            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                            {idx < payments.length - 1 && (
                              <div className="mt-1 min-h-[40px] w-0.5 flex-1 bg-emerald-500/30" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {payment.isReturn && (
                                    <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                      GR
                                    </span>
                                  )}
                                  {isLumpsumPayment(payment) && (
                                    <span className="rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                                      Lumpsum
                                    </span>
                                  )}
                                  {payment.isReturn ? (
                                    <p className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400">
                                      ₹{paidN.toLocaleString("en-IN")}
                                    </p>
                                  ) : (
                                    <LedgerPaidBillAmounts
                                      paid={paidN}
                                      dueBefore={dueWhenPaid}
                                      dueAfter={leftAfter}
                                      denominator="dueBefore"
                                      size="sm"
                                      align="left"
                                    />
                                  )}
                                </div>
                                {!payment.isReturn && leftAfter > 0 && (
                                  <p className="text-[10px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
                                    Remaining ₹{leftAfter.toLocaleString("en-IN")}
                                  </p>
                                )}
                                {isLumpsumPayment(payment) &&
                                  payment.lumpsumTotal != null &&
                                  Number(payment.lumpsumTotal) !== Number(payment.amount) && (
                                    <p className="text-[10px] text-muted-foreground">
                                      Part of ₹
                                      {Number(payment.lumpsumTotal).toLocaleString("en-IN")} lumpsum
                                    </p>
                                  )}
                                {getPaymentDisplayNote(payment.notes) && (
                                  <p className="break-words text-xs text-muted-foreground">
                                    {getPaymentDisplayNote(payment.notes)}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                                {isLatest && (
                                  <LatestPaymentBadge className="shrink-0 py-px text-[9px]" />
                                )}
                                <p className="text-xs text-muted-foreground">
                                  <DateWithRelative date={payment.date} dateFormat="dd MMM yyyy" />
                                </p>
                              </div>
                            </div>

                            {hasReceipts && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {receipts.map((receipt, rIdx) => (
                                  <ReceiptThumb
                                    key={rIdx}
                                    src={resolveImageUrl(receipt)}
                                    alt={`Receipt ${rIdx + 1}`}
                                    onClick={() => onViewImages(receipts, rIdx)}
                                  />
                                ))}
                                <span className="text-[10px] text-muted-foreground">
                                  {receipts.length} receipt{receipts.length > 1 ? "s" : ""}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditPayment?.(payment)}
                                className="flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs transition-colors hover:bg-accent"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setPaymentToDelete(payment)}
                                className="flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-xs text-destructive transition-colors hover:bg-destructive/20"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>

                            {paymentToDelete?.id === payment.id && (
                              <div className="animate-slide-up rounded-xl border border-destructive/20 bg-destructive/10 p-3">
                                <p className="mb-2 text-sm font-medium text-destructive">
                                  Delete payment of ₹
                                  {(Number(payment.amount) || 0).toLocaleString("en-IN")}?
                                </p>
                                <p className="mb-3 text-xs text-muted-foreground">
                                  This action cannot be undone.
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setPaymentToDelete(null)}
                                    className="flex-1 rounded-lg bg-muted px-3 py-2 text-sm font-medium"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePayment(payment.id)}
                                    disabled={deletingPaymentId === payment.id}
                                    className="flex-1 rounded-lg bg-destructive px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                                  >
                                    {deletingPaymentId === payment.id ? "Deleting..." : "Delete"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}
        </div>
      </div>
        </div>
      </div>
    </DragCloseDrawer>
  );
}

/** @param {'oldest' | 'newest'} order */
function sortTransactionsChronologically(list, order = "oldest") {
  const cmp = (a, b) => {
    const dateDiff = new Date(a.date) - new Date(b.date);
    if (dateDiff !== 0) return dateDiff;
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  };
  const sorted = [...list].sort(cmp);
  return order === "newest" ? sorted.reverse() : sorted;
}

/** Tiled + stamp watermark for fully paid bills (list card, drawer). */
function PaidBillWatermark({ stampClassName, compact = false }) {
  const stampSize = compact ? "h-11 w-11" : "h-[4.75rem] w-[4.75rem]";
  const stampText = compact ? "text-[6px] tracking-[0.12em]" : "text-[7px] tracking-[0.14em]";
  const stampInset = compact ? "inset-[4px]" : "inset-[6px]";

  return (
    <>
      <div
        className="paid-bill-cleared-pattern pointer-events-none absolute inset-0 rounded-[inherit]"
        aria-hidden
      />
      <div
        className={cn(
          "pointer-events-none absolute z-0",
          compact
            ? "right-2 top-1/2 -translate-y-1/2"
            : "bottom-2 right-2 sm:bottom-auto sm:right-3 sm:top-1/2 sm:-translate-y-1/2",
          stampClassName
        )}
        aria-hidden
      >
        <div className={cn("relative flex items-center justify-center rotate-[-12deg]", stampSize)}>
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-600/35 dark:border-emerald-400/30" />
          <div
            className={cn(
              "absolute rounded-full border border-emerald-600/20 dark:border-emerald-400/18",
              stampInset
            )}
          />
          <span
            className={cn(
              "max-w-[2.75rem] text-center font-bold uppercase leading-[1.2] text-emerald-700/45 dark:text-emerald-300/40",
              stampText
            )}
          >
            Bill
            <br />
            Cleared
          </span>
        </div>
      </div>
    </>
  );
}

/** Payment slice / bill pending (denominator = due after default, due before for lumpsum rows). */
function LedgerPaidBillAmounts({
  paid,
  dueAfter,
  dueBefore,
  denominator = "dueAfter",
  align = "right",
  size = "base",
}) {
  const paidN = Number(paid) || 0;
  const afterN = Math.max(0, Number(dueAfter) || 0);
  const beforeN = Math.max(0, Number(dueBefore) || 0);
  const slashN =
    denominator === "dueBefore"
      ? beforeN > 0
        ? beforeN
        : afterN
      : afterN > 0
        ? afterN
        : 0;
  const sizeClass = size === "sm" ? "text-sm" : "text-base";

  return (
    <p
      className={cn(
        "font-mono font-bold tabular-nums leading-snug",
        sizeClass,
        align === "right" ? "text-right" : ""
      )}
    >
      <span className="text-emerald-600 dark:text-emerald-400">
        ₹{paidN.toLocaleString("en-IN")}
      </span>
      {slashN > 0 && (
        <>
          <span className="mx-1 font-normal text-muted-foreground/40">/</span>
          <span className="font-semibold text-foreground">₹{slashN.toLocaleString("en-IN")}</span>
        </>
      )}
    </p>
  );
}

function LatestPaymentBadge({ className }) {
  return (
    <span
      className={cn(
        "rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300",
        className
      )}
    >
      Latest payment
    </span>
  );
}

/** Paid so far / bill total — green paid, bold total. */
function BillPaidTotalSlash({ paid, total, className, size = "sm", isReturn = false }) {
  const paidN = Number(paid) || 0;
  const totalN = Number(total) || 0;
  const sizeClass = size === "xs" ? "text-xs" : "text-sm";
  const labelClass = "text-[11px] font-medium text-muted-foreground";

  return (
    <p className={cn("font-mono tabular-nums leading-snug", sizeClass, className)}>
      <span
        className={cn(
          "font-semibold",
          isReturn ? "text-blue-600 dark:text-blue-400" : "text-emerald-600 dark:text-emerald-400"
        )}
      >
        ₹{paidN.toLocaleString("en-IN")}
      </span>
      <span className={cn("ml-1 font-sans", labelClass)}>paid</span>
      <span className="mx-1.5 font-normal text-muted-foreground/40">/</span>
      <span className="font-bold text-foreground">₹{totalN.toLocaleString("en-IN")}</span>
    </p>
  );
}

function getBillLabel(txn) {
  const text = txn.description || txn.itemName || txn.itemDescription || txn.notes;
  if (text) return text;
  try {
    return `Bill · ${formatDateWithRelative(txn.date, "dd MMM yyyy")}`;
  } catch {
    return "Bill";
  }
}

/** Flat payment rows for supplier profile → Payments tab */
function buildSupplierPaymentLedger(transactions) {
  const entries = [];
  for (const txn of transactions) {
    const payments = txn.payments || [];
    const billLabel = getBillLabel(txn);
    const billAmount = Number(txn.amount) || 0;
    const paidOnBill =
      Number(txn.paidAmount) || payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const billRemaining = Math.max(0, billAmount - paidOnBill);
    const duesMap = computePaymentDuesForBill(billAmount, payments);
    for (let i = 0; i < payments.length; i++) {
      const payment = payments[i];
      if (!payment?.date && payment?.amount == null) continue;
      const { dueBefore, dueAfter } = lookupPaymentDue(duesMap, payment, i);
      entries.push({
        key: `${txn.id}-${payment.id || i}`,
        payment,
        txnId: txn.id,
        billLabel,
        billAmount,
        dueBefore,
        dueAfter,
        billRemaining,
        billDate: txn.date,
      });
    }
  }
  return entries;
}

/** @param {'oldest' | 'newest'} order */
function sortPaymentLedgerChronologically(entries, order = "oldest") {
  const cmp = (a, b) => {
    const dateDiff = new Date(a.payment.date || 0) - new Date(b.payment.date || 0);
    if (dateDiff !== 0) return dateDiff;
    const billDiff = new Date(a.billDate || 0) - new Date(b.billDate || 0);
    if (billDiff !== 0) return billDiff;
    return String(a.key).localeCompare(String(b.key));
  };
  const sorted = [...entries].sort(cmp);
  return order === "newest" ? sorted.reverse() : sorted;
}

function LumpsumChildRow({ entry, onGoToBill }) {
  const amount = Number(entry.payment.amount) || 0;
  const paymentId = entry.payment?.id;
  const stillOnBill = Math.max(0, Number(entry.billRemaining) || 0);
  const dueAfter = Math.max(0, Number(entry.dueAfter) || 0);
  const billCleared = stillOnBill === 0 && dueAfter === 0 && amount > 0;

  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted/40 p-1">
      <div
        className={cn(
          "relative min-w-0 flex-1 overflow-hidden rounded-xl px-2.5 py-2",
          billCleared && "bg-emerald-500/12 dark:bg-emerald-500/15"
        )}
      >
        {billCleared && <PaidBillWatermark compact />}
        <div className="relative z-[1]">
          <p className="truncate text-xs font-medium text-foreground">{entry.billLabel}</p>
          <LedgerPaidBillAmounts
            paid={amount}
            dueAfter={entry.dueAfter}
            dueBefore={entry.dueBefore}
            denominator="dueBefore"
            align="left"
            size="sm"
          />
          {stillOnBill > 0 && (
            <p className="mt-0.5 text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
              Remaining ₹{stillOnBill.toLocaleString("en-IN")}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onGoToBill(entry.txnId, paymentId)}
        className="flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-600 transition-colors hover:bg-sky-500/15 active:scale-[0.98] dark:text-sky-400"
      >
        View bill
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function PaymentLedgerEntryCard({ entry, onGoToBill }) {
  const { payment, txnId, billLabel } = entry;
  const amount = Number(payment.amount) || 0;
  const dueBefore = Math.max(0, Number(entry.dueBefore) || 0);
  const dueAfter = Math.max(0, Number(entry.dueAfter) || 0);
  const lumpsum = isLumpsumPayment(payment);
  const displayNote = getPaymentDisplayNote(payment.notes);
  const hasMeta = payment.isReturn || displayNote || lumpsum;

  return (
    <div className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-sm dark:shadow-none dark:ring-1 dark:ring-white/[0.06]">
      <div
        className={cn(
          "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          lumpsum ? "bg-rose-500/12" : "bg-emerald-500/15"
        )}
      >
        {lumpsum ? (
          <Wallet className="h-5 w-5 text-rose-600 dark:text-rose-400" strokeWidth={1.75} />
        ) : (
          <CreditCard
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
            strokeWidth={1.75}
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-snug text-foreground">
              <DateWithRelative
                date={payment.date}
                dateFormat="dd MMM yyyy"
                timeFormat="h:mm a"
                timeFrom={payment.date}
              />
            </p>
            {billLabel && (
              <p className="mt-1 truncate text-xs font-medium text-foreground/90">{billLabel}</p>
            )}
          </div>
          <div className="shrink-0 text-right">
            {payment.isReturn ? (
              <p className="font-mono text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
                ₹{amount.toLocaleString("en-IN")}
              </p>
            ) : (
              <LedgerPaidBillAmounts
                paid={amount}
                dueAfter={dueAfter}
                dueBefore={dueBefore}
                denominator="dueBefore"
                align="right"
                size="sm"
              />
            )}
            {dueAfter > 0 && !payment.isReturn && (
              <p className="mt-0.5 text-[10px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
                Remaining ₹{dueAfter.toLocaleString("en-IN")}
              </p>
            )}
          </div>
        </div>

        <div className={cn("flex items-center justify-between gap-2", hasMeta ? "mt-2.5" : "mt-2")}>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {lumpsum && (
              <span className="rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                Lumpsum
              </span>
            )}
            {payment.isReturn && (
              <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                Goods return
              </span>
            )}
            {displayNote && (
              <span className="line-clamp-1 text-[10px] text-muted-foreground">{displayNote}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onGoToBill(txnId, payment.id)}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-600 transition-colors hover:bg-sky-500/15 active:scale-[0.98] dark:text-sky-400"
          >
            View bill
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}

function LumpsumPaymentGroupCard({ group, expanded, onToggle, onGoToBill, onUndoLumpsum, onEditLumpsum }) {
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const billCount = group.children.length;
  const allocatedTotal = group.children.reduce(
    (sum, e) => sum + (Number(e.payment.amount) || 0),
    0
  );
  const metaLumpsumTotal = group.lumpsumTotal ?? allocatedTotal;
  const lumpsumPaidShown = allocatedTotal;
  const lumpsumUnapplied = Math.max(0, metaLumpsumTotal - allocatedTotal);
  const billsPendingAtPayment = group.children.reduce(
    (sum, e) => sum + Math.max(0, Number(e.dueBefore) || 0),
    0
  );
  const billsStillPending = group.children.reduce((sum, e) => {
    const pending = Number(e.billRemaining);
    return sum + (Number.isFinite(pending) ? pending : 0);
  }, 0);
  const groupPayment = group.children[0]?.payment;
  const isReturn = !!groupPayment?.isReturn;
  const displayNote = getPaymentDisplayNote(groupPayment?.notes);

  const handleUndoClick = async e => {
    e.stopPropagation();
    if (!confirmUndo) {
      setConfirmUndo(true);
      return;
    }
    setIsUndoing(true);
    try {
      await onUndoLumpsum(group.children);
      setConfirmUndo(false);
    } catch {
      /* toast handled by parent */
    } finally {
      setIsUndoing(false);
    }
  };

  const confirmUndoBlock = confirmUndo ? (
    <div className="border-t border-destructive/20 bg-destructive/5 px-3.5 py-3">
      <p className="text-sm font-medium text-destructive">
        Undo lumpsum of ₹{lumpsumPaidShown.toLocaleString("en-IN")}?
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Removes payments from {billCount} bill{billCount !== 1 ? "s" : ""}. Pending amounts will
        be restored.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setConfirmUndo(false)}
          disabled={isUndoing}
          className="flex-1 rounded-lg bg-muted px-3 py-2 text-sm font-medium disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleUndoClick}
          disabled={isUndoing}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-destructive px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {isUndoing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Undoing...
            </>
          ) : (
            <>
              <Undo2 className="h-3.5 w-3.5" />
              Confirm undo
            </>
          )}
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "relative rounded-2xl border shadow-sm transition-colors",
        expanded
          ? "border-rose-500/20 bg-muted/40 ring-1 ring-rose-500/10 dark:border-rose-400/15 dark:bg-muted/30 dark:ring-rose-400/10"
          : "border-border bg-card dark:shadow-none dark:ring-1 dark:ring-white/[0.06]"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-start gap-3 p-3.5 text-left transition-colors active:scale-[0.995]",
          expanded ? "bg-muted/25 dark:bg-muted/20" : "hover:bg-accent/40"
        )}
      >
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/12">
          <Wallet className="h-5 w-5 text-rose-600 dark:text-rose-400" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
              <span className="shrink-0 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                Lumpsum
              </span>
              <span className="shrink-0 rounded-full bg-muted/80 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                {billCount} bill{billCount !== 1 ? "s" : ""}
              </span>
              {isReturn && (
                <span className="shrink-0 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                  Goods return
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-start gap-1">
              <div className="flex flex-col items-end gap-0.5">
                <BillPaidTotalSlash
                  paid={lumpsumPaidShown}
                  total={billsPendingAtPayment > 0 ? billsPendingAtPayment : allocatedTotal}
                  className="text-right"
                  isReturn={isReturn}
                />
                {(billsStillPending > 0 || lumpsumUnapplied > 0) && (
                  <p className="max-w-[11.5rem] text-right text-[10px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
                    {billsStillPending > 0 && (
                      <span>
                        Remaining ₹{billsStillPending.toLocaleString("en-IN")} on these bills
                      </span>
                    )}
                    {billsStillPending > 0 && lumpsumUnapplied > 0 && (
                      <span className="text-muted-foreground/70"> · </span>
                    )}
                    {lumpsumUnapplied > 0 && (
                      <span className="text-muted-foreground">
                        ₹{lumpsumUnapplied.toLocaleString("en-IN")} unapplied
                      </span>
                    )}
                  </p>
                )}
              </div>
              <ChevronDown
                className={cn(
                  "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  expanded && "rotate-180"
                )}
                strokeWidth={2}
              />
            </div>
          </div>
          <p className="mt-2 text-sm font-semibold leading-snug text-foreground">
            <DateWithRelative
              date={group.date}
              dateFormat="dd MMM yyyy"
              timeFormat="h:mm a"
              timeFrom={group.date}
            />
          </p>
          {displayNote && (
            <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">{displayNote}</p>
          )}
        </div>
      </button>

      {!confirmUndo && (onEditLumpsum || onUndoLumpsum) && (
        <div className="flex flex-wrap items-center gap-2 pb-3.5 pl-[4.125rem] pr-3.5 pt-0">
          {onEditLumpsum && (
            <button
              type="button"
              onClick={() => onEditLumpsum(group)}
              className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent"
            >
              <Pencil className="h-3 w-3" strokeWidth={2} />
              Edit
            </button>
          )}
          {onUndoLumpsum && (
            <button
              type="button"
              onClick={() => setConfirmUndo(true)}
              className="flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/20"
            >
              <Undo2 className="h-3 w-3" strokeWidth={2} />
              Undo
            </button>
          )}
        </div>
      )}

      {confirmUndoBlock}

      {expanded && (
        <div className="space-y-2 overflow-hidden border-t border-border/50 bg-muted/50 px-3 py-3 dark:bg-muted/40">
          {group.children.map(entry => (
            <LumpsumChildRow key={entry.key} entry={entry} onGoToBill={onGoToBill} />
          ))}
        </div>
      )}
    </div>
  );
}

function SupplierPaymentLedger({ groups, onGoToBill, onUndoLumpsum, onEditLumpsum }) {
  const [expandedLumpsum, setExpandedLumpsum] = useState(() => new Set());

  const toggleLumpsum = useCallback(groupKey => {
    setExpandedLumpsum(prev => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }, []);

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <CreditCard className="mb-4 h-12 w-12 text-muted-foreground/50" />
        <p className="text-muted-foreground">No payments recorded yet</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground/70">
          Payments you record on a bill will show up here
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-8">
      {groups.map(group => {
        if (group.type === "single") {
          return (
            <PaymentLedgerEntryCard
              key={group.entry.key}
              entry={group.entry}
              onGoToBill={onGoToBill}
            />
          );
        }
        return (
          <LumpsumPaymentGroupCard
            key={group.groupKey}
            group={group}
            expanded={expandedLumpsum.has(group.groupKey)}
            onToggle={() => toggleLumpsum(group.groupKey)}
            onGoToBill={onGoToBill}
            onUndoLumpsum={onUndoLumpsum}
            onEditLumpsum={onEditLumpsum}
          />
        );
      })}
    </div>
  );
}

// Transaction Bubble Component with Pay Button
const TransactionBubble = React.forwardRef(function TransactionBubble(
  { txn, isSupplier, onTap, onPay, onViewImages, isPaid, isHighlighted },
  ref
) {
  const images = isSupplier
    ? txn.billImages || []
    : [...(txn.khataPhotos || []), ...(txn.billImages || [])];
  const hasImages = images.length > 0;
  const totalAmount = Number(txn.amount) || 0;
  const paidAmount =
    Number(txn.paidAmount) ||
    (txn.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const hasPartialPayment = paidAmount > 0 && !isPaid;

  const firstImageRef = images[0];
  const thumbUrls = firstImageRef
    ? getImageUrls(firstImageRef, { width: 240, height: 240, quality: 75 })
    : null;
  const thumbFallback = firstImageRef ? resolveImageUrl(firstImageRef) : "";
  const thumbSrc = thumbUrls?.thumbnail || thumbUrls?.medium || thumbUrls?.src || thumbFallback;

  const [thumbUnavailable, setThumbUnavailable] = useState(false);

  useEffect(() => {
    setThumbUnavailable(false);
  }, [firstImageRef, thumbSrc]);

  const photoWord = isSupplier ? "bill" : "photo";
  const photoWordPlural = isSupplier ? "bills" : "photos";
  const photoLabel = isSupplier ? "Bill photo" : "Photo";
  const userNotes = typeof txn.notes === "string" ? txn.notes.trim() : "";
  const createdAt = txn.createdAt ? parseFlexibleDate(txn.createdAt) : null;
  const timeLabel = createdAt ? format(createdAt, "h:mm a") : null;

  const statusLabel = isPaid
    ? "Paid"
    : hasPartialPayment
      ? "Partial pending"
      : isSupplier
        ? "Pending"
        : "Outstanding";

  const statusClass = isPaid ? "badge-paid" : hasPartialPayment ? "badge-partial" : "badge-pending";

  const displayAmount = isPaid ? totalAmount : remainingAmount;
  const showThumbColumn = hasImages && !!thumbSrc && !thumbUnavailable;
  const showInCardPhotoUnavailable = hasImages && (!thumbSrc || thumbUnavailable);
  return (
    <div
      ref={ref}
      className={cn(
        "w-full transition-shadow duration-300",
        isHighlighted && "rounded-2xl ring-2 ring-primary/60 ring-offset-2 ring-offset-background"
      )}
    >
      <div className={cn("flex items-start", showThumbColumn && "gap-3.5")}>
        {showThumbColumn && (
          <div className="relative h-[104px] w-[84px] shrink-0">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onViewImages(images, 0);
              }}
              className="relative block h-full w-full overflow-hidden rounded-xl border border-border bg-muted/50 text-left outline-none transition-opacity hover:opacity-95 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LoadingImg
                src={thumbSrc}
                fallbackSrc={thumbFallback !== thumbSrc ? thumbFallback : undefined}
                alt={photoLabel}
                loading="lazy"
                className={cn(
                  "h-full w-full object-cover",
                  isSupplier && "mix-blend-multiply dark:mix-blend-normal"
                )}
                onUnavailable={() => setThumbUnavailable(true)}
              />
              {images.length > 1 && (
                <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
                  +{images.length - 1}
                </span>
              )}
            </button>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div
            role="button"
            tabIndex={0}
            onClick={() => onTap(txn)}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTap(txn);
              }
            }}
            className={cn(
              "relative flex w-full flex-col overflow-hidden cursor-pointer rounded-2xl border p-4 text-left shadow-sm transition-colors",
              showThumbColumn && "min-h-[104px]",
              "active:scale-[0.995]",
              isPaid
                ? "border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-500/20 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/25"
                : "border-border bg-card hover:bg-muted/30"
            )}
          >
            {isPaid && <PaidBillWatermark />}

            <div className="relative z-[1] flex w-full flex-col">
              <div className="flex w-full items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <p
                    className={cn(
                      "font-mono text-xl font-semibold tabular-nums tracking-tight",
                      isPaid ? "text-money-positive" : "text-money-pending"
                    )}
                  >
                    ₹{displayAmount.toLocaleString("en-IN")}
                  </p>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                      statusClass
                    )}
                  >
                    {isPaid && <Check className="h-3 w-3" />}
                    {statusLabel}
                  </span>
                </div>
                {timeLabel ? (
                  <span className="shrink-0 pt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {timeLabel}
                  </span>
                ) : null}
              </div>

              {!isPaid && hasPartialPayment && (
                <BillPaidTotalSlash
                  className="mt-1.5"
                  paid={paidAmount}
                  total={totalAmount}
                  size="xs"
                />
              )}

              {(userNotes || hasImages || showInCardPhotoUnavailable) && (
                <div className={cn("pt-3", (hasImages || showInCardPhotoUnavailable) && "mt-auto")}>
                  {userNotes ? (
                    <p className="line-clamp-2 text-xs leading-relaxed text-foreground/80">
                      {userNotes}
                    </p>
                  ) : null}

                  {showInCardPhotoUnavailable && (
                    <UnavailableImageText label={photoLabel} className="text-[11px]" hint={null} />
                  )}

                  {hasImages && !showInCardPhotoUnavailable && (
                    <div
                      className={cn(
                        "flex items-center justify-between gap-2",
                        userNotes ? "mt-2 border-t border-border/35 pt-2" : ""
                      )}
                    >
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onViewImages(images, 0);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-muted/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Images className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        {images.length}{" "}
                        {images.length > 1 ? photoWordPlural : photoWord}
                      </button>
                    </div>
                  )}

                  {hasImages && showInCardPhotoUnavailable && images.length > 1 && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground/80">
                      {images.length} {photoWordPlural} on record
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {!isPaid && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onPay(txn);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 active:scale-[0.99]"
            >
              <CreditCard className="h-4 w-4 opacity-80" />
              {isSupplier ? "Pay" : "Receive"} ₹{remainingAmount.toLocaleString("en-IN")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

const SUPPLIER_PROFILE_TAB_KEY = "gpay-supplier-profile-tab";

function getStoredSupplierProfileTab(supplierId) {
  if (typeof window === "undefined") return "bills";
  try {
    const tab = sessionStorage.getItem(`${SUPPLIER_PROFILE_TAB_KEY}:${supplierId}`);
    return tab === "payments" ? "payments" : "bills";
  } catch {
    return "bills";
  }
}

function resolveSupplierProfileTab(searchParams, supplierId) {
  const fromUrl = searchParams.get("tab");
  if (fromUrl === "payments" || fromUrl === "bills") return fromUrl;
  return getStoredSupplierProfileTab(String(supplierId));
}

export default function PersonChatPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();
  const isOnline = useOnlineStatus();
  const { type, id } = params;
  const highlightTxnId = searchParams.get("txnId");
  const editTxnId = searchParams.get("editTxn");

  const scrollRef = useRef(null);
  const txnRefs = useRef({});
  const { ui, dispatch, overlayGateState, resetOverlays } = useProfilePageUi();
  const {
    showMenu,
    showProfile,
    editFormOpen,
    transactionFormOpen,
    udharFormOpen,
    deleteDialogOpen,
    deleteTransactionDialog,
    transactionToDelete,
    editingTransaction,
    draftInitialData,
    quickCaptureData,
    selectedTransaction,
    focusPaymentId,
    imageViewerOpen,
    viewerImages,
    viewerIndex,
    paymentFormOpen,
    paymentTransaction,
    profileImageViewerOpen,
    editingPayment,
    editingPaymentTxn,
  } = ui;

  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [highlightedTxn, setHighlightedTxn] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmittingPaymentEdit, setIsSubmittingPaymentEdit] = useState(false);
  const [editingLumpsumGroup, setEditingLumpsumGroup] = useState(null);
  const [isSubmittingLumpsumEdit, setIsSubmittingLumpsumEdit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [profileTab, setProfileTabState] = useState("bills");
  const [billsSortOrder, setBillsSortOrder] = useState("newest");
  const [chatInputValue, setChatInputValue] = useState("");
  const searchInputRef = useRef(null);

  const blocksBackground = profileOverlayBlocksBackground({
    ...overlayGateState,
    isDeleting,
  });

  usePreventBodyScroll(blocksBackground);

  const isSupplier = type === "supplier";

  const setProfileTab = useCallback(
    tab => {
      setProfileTabState(tab);
      if (!isSupplier) return;
      try {
        sessionStorage.setItem(`${SUPPLIER_PROFILE_TAB_KEY}:${id}`, tab);
      } catch {
        /* ignore */
      }
      const next = new URLSearchParams(searchParams.toString());
      if (tab === "bills") next.delete("tab");
      else next.set("tab", tab);
      const q = next.toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [id, isSupplier, pathname, router, searchParams]
  );

  useEffect(() => {
    if (!isSupplier) {
      setProfileTabState("bills");
      return;
    }
    setProfileTabState(resolveSupplierProfileTab(searchParams, id));
  }, [id, isSupplier, searchParams]);

  const profileRouteKey = `${type}/${id}`;

  // Data hooks - fetchAll: true ensures we load all transactions for accurate filtering
  const {
    suppliers,
    loading: suppliersLoading,
    updateSupplier,
    deleteSupplier,
  } = useSuppliers({
    enabled: isSupplier,
  });
  const {
    customers,
    loading: customersLoading,
    updateCustomer,
    deleteCustomer,
  } = useCustomers({
    enabled: !isSupplier,
  });
  const {
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    recordPayment: recordTransactionPayment,
    markFullPaid: markTransactionFullPaid,
    updatePayment: updateTransactionPayment,
    deletePayment: deleteTransactionPayment,
    replaceLumpsum: replaceTransactionLumpsum,
    removeLumpsum: removeTransactionLumpsum,
  } = useTransactions(null, { fetchAll: true });
  const {
    udharList,
    addUdhar,
    updateUdhar,
    deleteUdhar,
    recordDeposit: recordUdharPayment,
    markFullPaid: markUdharFullPaid,
    updatePayment: updateUdharPayment,
    deletePayment: deleteUdharPayment,
    replaceLumpsum: replaceUdharLumpsum,
    removeLumpsum: removeUdharLumpsum,
  } = useUdhar({ fetchAll: true });

  const listLoading = isSupplier ? suppliersLoading : customersLoading;

  const {
    person,
    loading: personLoading,
    notFound,
    error: personError,
  } = usePersonProfile(type, id, {
    suppliers,
    customers,
    listLoading,
  });

  const {
    headerRef,
    footerRef,
    summaryChromeRef,
    scrollRef: bindProfileScrollRef,
    showChrome,
  } = useProfileScrollChrome(scrollRef, {
    enabled: !blocksBackground && !personLoading && !isDeleting && Boolean(person),
    layoutKey: profileRouteKey,
  });

  // Get transactions for this person (sorted oldest first for chat view)
  // For same-date transactions, sort by createdAt timestamp (newest at bottom)
  const personTransactions = useMemo(() => {
    const sortByDateAndTime = (a, b) => {
      // First sort by date
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      const dateDiff = dateA - dateB;

      if (dateDiff !== 0) return dateDiff;

      // For same date, sort by createdAt timestamp (oldest first, newest at bottom)
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeA - timeB;
    };

    if (isSupplier) {
      return transactions.filter(t => t.supplierId === id).sort(sortByDateAndTime);
    }
    return udharList.filter(u => u.customerId === id).sort(sortByDateAndTime);
  }, [isSupplier, transactions, udharList, id]);

  // Filter transactions based on search query
  const filteredTransactions = useMemo(() => {
    if (!searchQuery.trim()) return personTransactions;

    const query = searchQuery.toLowerCase();
    return personTransactions.filter(txn => {
      if (recordMatchesBillSearch(txn, searchQuery)) return true;

      const dateStr = format(parseISO(txn.date), "dd MMM yyyy").toLowerCase();
      if (dateStr.includes(query)) return true;

      return false;
    });
  }, [personTransactions, searchQuery]);

  const sortedFilteredTransactions = useMemo(
    () => sortTransactionsChronologically(filteredTransactions, billsSortOrder),
    [filteredTransactions, billsSortOrder]
  );

  // Calculate totals - including partial payments
  const totals = useMemo(() => {
    const total = personTransactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    // Calculate paid amount including partial payments
    const paid = personTransactions.reduce((sum, t) => {
      if (t.paymentStatus === "paid" || t.status === "paid") {
        return sum + (Number(t.amount) || 0);
      }
      // Sum up partial payments if available
      const paidAmount =
        Number(t.paidAmount) ||
        (t.payments || []).reduce((pSum, p) => pSum + (Number(p.amount) || 0), 0);
      return sum + paidAmount;
    }, 0);

    const pending = Math.max(0, total - paid);
    const progress = total > 0 ? (paid / total) * 100 : 0;

    return { total, paid, pending, progress };
  }, [personTransactions]);

  // Pending items sorted earliest first (for lumpsum payment)
  const pendingItems = useMemo(() => {
    return personTransactions
      .filter(t => (t.paymentStatus || t.status) !== "paid")
      .map(t => {
        const amount = Number(t.amount) || 0;
        const paid =
          Number(t.paidAmount) ||
          (t.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        return {
          id: t.id,
          description: t.itemName || t.description || t.itemDescription || t.notes,
          billImages: isSupplier
            ? t.billImages || []
            : [...(t.khataPhotos || []), ...(t.billImages || [])],
          totalAmount: amount,
          paidAmount: paid,
          pendingAmount: Math.max(0, amount - paid),
          date: t.date || t.createdAt,
        };
      })
      .filter(t => t.pendingAmount > 0)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [personTransactions]);

  // Group transactions by date for chat view (oldest first, newest at bottom)
  const groupedByDate = useMemo(() => {
    const groups = [];
    let currentDate = null;

    sortedFilteredTransactions.forEach(txn => {
      const txnDate = parseISO(txn.date);

      if (!currentDate || !isSameDay(currentDate, txnDate)) {
        currentDate = txnDate;
        groups.push({
          date: txnDate,
          transactions: [txn],
        });
      } else {
        groups[groups.length - 1].transactions.push(txn);
      }
    });

    return groups;
  }, [sortedFilteredTransactions]);

  const supplierPaymentLedger = useMemo(() => {
    if (!isSupplier) return [];
    return buildSupplierPaymentLedger(personTransactions);
  }, [isSupplier, personTransactions]);

  const sortedPaymentLedger = useMemo(
    () => sortPaymentLedgerChronologically(supplierPaymentLedger, billsSortOrder),
    [supplierPaymentLedger, billsSortOrder]
  );

  const groupedPaymentLedger = useMemo(
    () => groupPaymentLedgerEntries(sortedPaymentLedger),
    [sortedPaymentLedger]
  );

  const filteredPaymentLedger = useMemo(() => {
    const formatLedgerDate = (date, fmt) => format(parseISO(date), fmt);
    return filterPaymentLedgerGroups(groupedPaymentLedger, searchQuery, formatLedgerDate);
  }, [groupedPaymentLedger, searchQuery]);

  const filteredPaymentCount = useMemo(
    () => countPaymentLedgerEntries(filteredPaymentLedger),
    [filteredPaymentLedger]
  );

  const showListSort = isSupplier
    ? profileTab === "payments"
      ? supplierPaymentLedger.length > 0
      : personTransactions.length > 0
    : personTransactions.length > 0;

  useEffect(() => {
    if (!searchOpen) return;
    const id = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [searchOpen]);

  useEffect(() => {
    if (!composeOpen) return;
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => setComposeOpen(false);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [composeOpen]);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
  }, []);

  const scrollToTransaction = useCallback(
    txnId => {
      setProfileTab("bills");
      setSearchQuery("");
      dispatch({ type: "CLOSE_TXN_DETAIL" });
      setTimeout(() => {
        txnRefs.current[txnId]?.scrollIntoView({
          behavior: getPreferredScrollBehavior(),
          block: "center",
        });
        setHighlightedTxn(txnId);
        setTimeout(() => setHighlightedTxn(null), 3000);
      }, 150);
    },
    [dispatch, setProfileTab]
  );

  const openBillDrawerAtPayment = useCallback(
    (txnId, paymentId) => {
      const txn = personTransactions.find(t => t.id === txnId);
      if (!txn) {
        toast.error("Bill not found");
        return;
      }
      dispatch({ type: "SET_FOCUS_PAYMENT_ID", payload: paymentId || null });
      dispatch({ type: "OPEN_TXN_DETAIL", payload: txn });
    },
    [personTransactions, dispatch]
  );

  // Track if we've already processed the highlight to prevent re-triggering on refresh
  const highlightProcessedRef = useRef(false);
  const editTxnProcessedRef = useRef(false);

  useEffect(() => {
    resetOverlays();
    highlightProcessedRef.current = false;
    editTxnProcessedRef.current = false;
  }, [profileRouteKey, resetOverlays]);

  // Scroll to highlighted transaction or bottom on load
  useEffect(() => {
    if (highlightTxnId && txnRefs.current[highlightTxnId] && !highlightProcessedRef.current) {
      // Mark as processed to prevent re-triggering
      highlightProcessedRef.current = true;

      // Scroll to the highlighted transaction
      setTimeout(() => {
        txnRefs.current[highlightTxnId]?.scrollIntoView({
          behavior: getPreferredScrollBehavior(),
          block: "center",
        });
        setHighlightedTxn(highlightTxnId);

        // Clear the URL param to prevent re-triggering on refresh
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete("txnId");
        window.history.replaceState({}, "", newUrl.pathname);

        // Clear highlight after animation
        setTimeout(() => setHighlightedTxn(null), 3000);
      }, 300);
    } else if (scrollRef.current && !highlightTxnId && personTransactions.length > 0) {
      // Both sort modes put the "start" of the list at the top (newest or oldest).
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = 0;
        }
      }, 100);
    }
  }, [personTransactions.length, highlightTxnId, billsSortOrder]);

  // Open edit form when linked from broken-bills repair flow (?editTxn=)
  useEffect(() => {
    if (!editTxnId || editTxnProcessedRef.current || personTransactions.length === 0) return;

    const txn = personTransactions.find(t => t.id === editTxnId);
    if (!txn) return;

    editTxnProcessedRef.current = true;
    if (isSupplier) {
      dispatch({ type: "OPEN_TRANSACTION_FORM", payload: { editing: txn } });
    } else {
      dispatch({ type: "OPEN_UDHAR_FORM", payload: { editing: txn } });
    }
    toast.info("Add bill photos again and save to restore this transaction.");

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete("editTxn");
    window.history.replaceState({}, "", newUrl.pathname + newUrl.search);
  }, [editTxnId, personTransactions, isSupplier, dispatch]);

  // Keep selectedTransaction in sync with updated data from personTransactions
  useEffect(() => {
    if (selectedTransaction) {
      const updatedTxn = personTransactions.find(t => t.id === selectedTransaction.id);
      if (updatedTxn) {
        // Create a simple hash of receipts to compare
        const getPaymentsFingerprint = txn => {
          const payments = txn.payments || [];
          return payments
            .map(p => {
              const receipts = p.receiptUrls || (p.receiptUrl ? [p.receiptUrl] : []);
              return `${p.id}:${p.amount}:${p.date || ""}:${receipts.length}:${receipts.join(",")}`;
            })
            .join("|");
        };

        const paymentChanged =
          updatedTxn.paidAmount !== selectedTransaction.paidAmount ||
          updatedTxn.paymentStatus !== selectedTransaction.paymentStatus ||
          updatedTxn.status !== selectedTransaction.status ||
          getPaymentsFingerprint(updatedTxn) !== getPaymentsFingerprint(selectedTransaction);

        if (paymentChanged) {
          dispatch({ type: "UPDATE_SELECTED_TRANSACTION", payload: { ...updatedTxn } });
        }
      }
    }
  }, [personTransactions, selectedTransaction, dispatch]);

  const lumpsumRepairRef = useRef(false);
  useEffect(() => {
    if (!isSupplier || lumpsumRepairRef.current || personTransactions.length === 0) return;

    const patches = findStaleLumpsumPatches(personTransactions);
    if (patches.length === 0) return;

    lumpsumRepairRef.current = true;

    (async () => {
      for (const { txnId, payments } of patches) {
        const txn = personTransactions.find(t => t.id === txnId);
        if (!txn) continue;
        const paidAmount = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
        const status = computePaymentStatus(paidAmount, Number(txn.amount) || 0);
        await updateTransaction(txnId, {
          payments,
          paidAmount,
          paymentStatus: status,
          paidDate: status === "paid" ? txn.paidDate || new Date().toISOString() : null,
        });
      }
    })();
  }, [isSupplier, personTransactions, updateTransaction]);

  // Handle phone call
  const handleCall = useCallback(() => {
    if (person?.phone) {
      window.location.href = `tel:${person.phone}`;
    }
  }, [person?.phone]);

  // Handle UPI payment
  const handleUpiPay = useCallback(() => {
    if (person?.upiId) {
      const amount = totals.pending > 0 ? totals.pending : "";
      const upiUrl = `upi://pay?pa=${person.upiId}&pn=${encodeURIComponent(person.companyName || person.name)}&am=${amount}&cu=INR`;
      window.location.href = upiUrl;
    }
  }, [person, totals.pending]);

  // Copy UPI ID
  const handleCopyUpi = useCallback(async () => {
    if (person?.upiId) {
      await navigator.clipboard.writeText(person.upiId);
      setCopiedUpi(true);
      toast.success("UPI ID copied");
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  }, [person?.upiId]);

  // Track if we just added a transaction
  const justAddedRef = useRef(false);

  // Scroll once after the list reflects an added udhar. Avoid overlapping
  // fallback timers, which could make the list jump.
  useEffect(() => {
    if (!justAddedRef.current || personTransactions.length === 0) return;
    justAddedRef.current = false;

    const frame = requestAnimationFrame(() => {
      if (!scrollRef.current) return;
      const top = billsSortOrder === "newest" ? 0 : scrollRef.current.scrollHeight;
      scrollRef.current.scrollTo({ top, behavior: getPreferredScrollBehavior() });
    });

    return () => cancelAnimationFrame(frame);
  }, [personTransactions.length, billsSortOrder]);

  const scrollToNewTransaction = useCallback(() => {
    requestAnimationFrame(() => {
      if (!scrollRef.current) return;
      const top = billsSortOrder === "newest" ? 0 : scrollRef.current.scrollHeight;
      scrollRef.current.scrollTo({ top, behavior: getPreferredScrollBehavior() });
    });
  }, [billsSortOrder]);

  // Handle add transaction
  const handleAddTransaction = async data => {
    const result = await addTransaction({ ...data, supplierId: id });
    if (result.success) {
      toast.success("Transaction added");
      dispatch({ type: "SET_TRANSACTION_FORM_OPEN", payload: { open: false } });
      scrollToNewTransaction();
    } else {
      justAddedRef.current = false;
      toast.error(result.error || "Failed to add");
    }
  };

  // Handle add udhar
  const handleAddUdhar = async data => {
    justAddedRef.current = true;
    const result = await addUdhar({ ...data, customerId: id });
    if (result.success) {
      toast.success("Udhar added");
      dispatch({ type: "SET_UDHAR_FORM_OPEN", payload: { open: false } });
    } else {
      justAddedRef.current = false;
      toast.error(result.error || "Failed to add");
    }
  };

  // Handle edit person
  const handleEditPerson = async data => {
    const updateFn = isSupplier ? updateSupplier : updateCustomer;
    const result = await updateFn(id, data);
    if (result.success) {
      toast.success("Updated successfully");
      dispatch({ type: "SET_EDIT_FORM_OPEN", payload: false });
    } else {
      toast.error(result.error || "Failed to update");
    }
  };

  // Handle delete person
  const handleDeletePerson = async () => {
    setIsDeleting(true); // Set before delete to prevent "not found" flash
    const deleteFn = isSupplier ? deleteSupplier : deleteCustomer;
    const result = await deleteFn(id);
    if (result.success) {
      toast.success("Deleted successfully");
      router.push("/");
    } else {
      setIsDeleting(false);
      toast.error(result.error || "Failed to delete");
    }
  };

  // Handle delete transaction
  const handleDeleteTransaction = async () => {
    if (!transactionToDelete) return;

    const deleteFn = isSupplier ? deleteTransaction : deleteUdhar;
    const result = await deleteFn(transactionToDelete.id);

    if (result.success) {
      toast.success("Transaction deleted");
      dispatch({ type: "SET_DELETE_TRANSACTION_DIALOG", payload: false });
      dispatch({ type: "SET_TRANSACTION_TO_DELETE", payload: null });
    } else {
      toast.error(result.error || "Failed to delete");
    }
  };

  // Handle transaction edit
  const handleEditTransaction = txn => {
    if (isSupplier) {
      dispatch({ type: "OPEN_TRANSACTION_FORM", payload: { editing: txn } });
    } else {
      dispatch({ type: "OPEN_UDHAR_FORM", payload: { editing: txn } });
    }
  };

  // Handle view images
  const handleViewImages = (images, startIndex = 0) => {
    dispatch({
      type: "OPEN_IMAGE_VIEWER",
      payload: { images, startIndex },
    });
  };

  // Handle opening payment form
  const handleOpenPaymentForm = useCallback(
    txn => {
      dispatch({ type: "OPEN_PAYMENT", payload: txn });
    },
    [dispatch]
  );

  // Handle lumpsum payment across multiple bills
  const handleLumpsumPay = useCallback(
    async payments => {
      for (const payment of payments) {
        const lumpsum = payment.lumpsumId
          ? {
              lumpsumId: payment.lumpsumId,
              lumpsumTotal: payment.lumpsumTotal,
              lumpsumPaidAt: payment.lumpsumPaidAt,
            }
          : null;
        let result;
        if (isSupplier) {
          result = await recordTransactionPayment(
            payment.id,
            payment.amount,
            payment.receiptUrls,
            payment.lumpsumPaidAt || null,
            payment.notes,
            payment.isReturn ?? false,
            lumpsum
          );
        } else {
          result = await recordUdharPayment(
            payment.id,
            payment.amount,
            payment.receiptUrls,
            payment.notes,
            payment.lumpsumPaidAt || null,
            payment.isReturn ?? false,
            lumpsum
          );
        }
        if (!result?.success) {
          toast.error(`Failed to record payment for one of the bills`);
          throw new Error(result?.error || "Payment failed");
        }
      }
    },
    [isSupplier, recordTransactionPayment, recordUdharPayment]
  );

  // Handle recording a payment
  const handleRecordPayment = useCallback(
    async (
      amount,
      date,
      isFullPayment = false,
      receiptImages = [],
      notes = "",
      isReturn = false
    ) => {
      if (!paymentTransaction) return;

      setIsSubmittingPayment(true);
      try {
        let result;
        // Pass receipt images as receiptUrls array
        const receiptUrl = receiptImages.length > 0 ? receiptImages : null;

        if (isSupplier) {
          if (isFullPayment) {
            result = await markTransactionFullPaid(paymentTransaction.id, receiptUrl, date);
          } else {
            result = await recordTransactionPayment(
              paymentTransaction.id,
              amount,
              receiptUrl,
              date,
              notes,
              isReturn
            );
          }
        } else {
          if (isFullPayment) {
            result = await markUdharFullPaid(paymentTransaction.id, receiptUrl, date);
          } else {
            result = await recordUdharPayment(
              paymentTransaction.id,
              amount,
              receiptUrl,
              notes,
              date,
              isReturn
            );
          }
        }

        if (result.success) {
          toast.success(isFullPayment ? "Marked as fully paid" : "Payment recorded");
          dispatch({ type: "CLOSE_PAYMENT" });
          // Keep the detail dialog open - data will refresh from React Query
        } else {
          toast.error(result.error || "Failed to record payment");
        }
      } catch (err) {
        toast.error("Failed to record payment");
      } finally {
        setIsSubmittingPayment(false);
      }
    },
    [
      paymentTransaction,
      isSupplier,
      recordTransactionPayment,
      markTransactionFullPaid,
      recordUdharPayment,
      markUdharFullPaid,
      dispatch,
    ]
  );

  // Handle deleting a payment
  const handleDeletePayment = useCallback(
    async (txnId, paymentId) => {
      try {
        const deleteFn = isSupplier ? deleteTransactionPayment : deleteUdharPayment;
        const result = await deleteFn(txnId, paymentId);

        if (result.success) {
          toast.success("Payment deleted");
        } else {
          toast.error(result.error || "Failed to delete payment");
        }
        return result;
      } catch (err) {
        toast.error("Failed to delete payment");
        return { success: false, error: err.message };
      }
    },
    [isSupplier, deleteTransactionPayment, deleteUdharPayment]
  );

  const handleUndoLumpsumPayment = useCallback(
    async children => {
      const lumpsumId = children[0]?.payment?.lumpsumId ?? null;
      const childPaymentIds = children.map(c => c.payment?.id).filter(Boolean);
      if (!lumpsumId && childPaymentIds.length === 0) {
        toast.error("Cannot undo: lumpsum record is incomplete");
        throw new Error("Incomplete lumpsum");
      }

      const removeFn = isSupplier ? removeTransactionLumpsum : removeUdharLumpsum;
      const result = await removeFn({ lumpsumId, childPaymentIds });
      if (!result?.success) {
        toast.error(result?.error || "Failed to undo lumpsum");
        throw new Error(result?.error || "Undo failed");
      }

      const billCount = result.billCount ?? children.length;
      toast.success(`Undid lumpsum across ${billCount} bill${billCount !== 1 ? "s" : ""}`);
    },
    [isSupplier, removeTransactionLumpsum, removeUdharLumpsum]
  );

  const handleSaveLumpsumEdit = useCallback(
    async payload => {
      setIsSubmittingLumpsumEdit(true);
      try {
        const replaceFn = isSupplier ? replaceTransactionLumpsum : replaceUdharLumpsum;
        const result = await replaceFn(payload);
        if (result?.success) {
          toast.success("Lumpsum updated");
          setEditingLumpsumGroup(null);
        } else {
          toast.error(result?.error || "Failed to update lumpsum");
        }
      } catch {
        toast.error("Failed to update lumpsum");
      } finally {
        setIsSubmittingLumpsumEdit(false);
      }
    },
    [isSupplier, replaceTransactionLumpsum, replaceUdharLumpsum]
  );

  // Handle opening payment edit modal
  const handleOpenEditPayment = useCallback(
    (payment, txn) => {
      dispatch({ type: "OPEN_EDIT_PAYMENT", payload: { payment, txn } });
    },
    [dispatch]
  );

  // Handle saving edited payment
  const handleSavePaymentEdit = useCallback(
    async paymentUpdates => {
      if (!editingPayment || !editingPaymentTxn) return;

      const txnId = editingPaymentTxn.id;
      setIsSubmittingPaymentEdit(true);
      try {
        const updateFn = isSupplier ? updateTransactionPayment : updateUdharPayment;
        const result = await updateFn(txnId, editingPayment.id, paymentUpdates);

        if (result.success) {
          toast.success("Payment updated");
          dispatch({ type: "CLOSE_EDIT_PAYMENT" });

          // Wait a bit for the data to refresh, then update selectedTransaction
          setTimeout(() => {
            // Find the updated transaction from the refreshed list
            const freshTransactions = isSupplier ? transactions : udharList;
            const updatedTxn = freshTransactions.find(t => t.id === txnId);
            if (updatedTxn && selectedTransaction?.id === txnId) {
              dispatch({ type: "UPDATE_SELECTED_TRANSACTION", payload: { ...updatedTxn } });
            }
          }, 500);
        } else {
          toast.error(result.error || "Failed to update payment");
        }
      } catch (err) {
        toast.error("Failed to update payment");
      } finally {
        setIsSubmittingPaymentEdit(false);
      }
    },
    [
      editingPayment,
      editingPaymentTxn,
      isSupplier,
      updateTransactionPayment,
      updateUdharPayment,
      selectedTransaction,
      transactions,
      udharList,
      dispatch,
    ]
  );

  // Check loading and not found states
  const isLoading = personLoading;

  // Show loading skeleton while data is being fetched or during deletion
  if (isLoading || isDeleting) {
    return <PersonProfileSkeleton isSupplier={isSupplier} />;
  }

  if (personError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-muted-foreground">Failed to load person.</p>
        <p className="text-sm text-muted-foreground">{personError}</p>
        <div className="flex gap-2">
          <button
            onClick={() => router.back()}
            className="rounded-lg border border-border px-4 py-2 font-medium"
          >
            Go Back
          </button>
          <button
            onClick={() => router.push("/")}
            className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground"
          >
            Go to Home
          </button>
        </div>
      </div>
    );
  }

  // Only show "not found" when resolution finished and entity truly missing
  if (notFound || !person) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Person not found</p>
        <button
          onClick={() => router.push("/")}
          className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground"
        >
          Go to Home
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] min-h-0 flex-col overflow-hidden">
      {/* Header */}
      <header
        ref={headerRef}
        className="header-glass fixed top-0 left-0 right-0 z-chrome border-b border-border"
      >
        {/* Top row — person chrome, or search mode */}
        <div className="flex items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => (searchOpen ? closeSearch() : router.back())}
            className="-ml-1 shrink-0 rounded-full p-2 transition-colors hover:bg-accent"
            aria-label={searchOpen ? "Close search" : "Go back"}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          {searchOpen ? (
            <>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onFocus={showChrome}
                  className="h-10 w-full rounded-xl border-0 bg-muted pl-8 pr-3 text-base outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <button
                type="button"
                onClick={closeSearch}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Close search"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <div
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 transition-transform active:scale-[0.98]"
                onClick={() => dispatch({ type: "SET_SHOW_PROFILE", payload: true })}
              >
                <PersonAvatar
                  name={person.companyName || person.name}
                  image={person.profilePicture}
                  size="lg"
                  className="avatar-hero ring-2 ring-primary/20"
                />
                <div className="flex min-w-0 flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading text-lg break-words">
                      {person.companyName || person.name}
                    </p>
                    <span className="badge-role flex-shrink-0">
                      {isSupplier ? "Supplier" : "Customer"}
                    </span>
                  </div>
                  {person.phone && (
                    <p className="font-mono text-xs text-muted-foreground">{person.phone}</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(true);
                    showChrome();
                  }}
                  className="rounded-full p-2.5 transition-colors hover:bg-accent"
                  aria-label="Search"
                >
                  <Search className="h-5 w-5" strokeWidth={1.5} />
                </button>

                {person.phone && (
                  <button
                    type="button"
                    onClick={handleCall}
                    className="rounded-full bg-emerald-500/10 p-2.5 text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
                  >
                    <Phone className="h-5 w-5" />
                  </button>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "SET_SHOW_MENU", payload: !showMenu })}
                    className="rounded-full p-2.5 transition-colors hover:bg-accent"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>

                  {showMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-drawer"
                        onClick={() => dispatch({ type: "SET_SHOW_MENU", payload: false })}
                      />
                      <div className="absolute right-0 top-full z-popover mt-1 w-56 overflow-hidden rounded-xl border border-border bg-card py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            dispatch({ type: "SET_SHOW_MENU", payload: false });
                            dispatch({ type: "SET_EDIT_FORM_OPEN", payload: true });
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </button>
                        {showListSort && (
                          <button
                            type="button"
                            onClick={() => {
                              dispatch({ type: "SET_SHOW_MENU", payload: false });
                              setBillsSortOrder(prev => (prev === "newest" ? "oldest" : "newest"));
                            }}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent"
                          >
                            {billsSortOrder === "newest" ? (
                              <ArrowUpWideNarrow className="h-4 w-4 shrink-0" />
                            ) : (
                              <ArrowDownWideNarrow className="h-4 w-4 shrink-0" />
                            )}
                            {billsSortOrder === "newest"
                              ? "Sort by old first"
                              : "Sort by new first"}
                          </button>
                        )}
                        {isSupplier && personTransactions.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              dispatch({ type: "SET_SHOW_MENU", payload: false });
                              try {
                                exportSupplierTransactionsPDF(person, personTransactions);
                                toast.success("PDF exported");
                              } catch (err) {
                                toast.error("Failed to export PDF");
                              }
                            }}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent"
                          >
                            <FileDown className="h-4 w-4" />
                            Download PDF report
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            dispatch({ type: "SET_SHOW_MENU", payload: false });
                            dispatch({ type: "SET_DELETE_DIALOG_OPEN", payload: true });
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-destructive transition-colors hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {searchOpen && searchQuery && (
          <p className="px-4 pb-1.5 text-[10px] text-muted-foreground">
            {isSupplier && profileTab === "payments"
              ? `${filteredPaymentCount} of ${supplierPaymentLedger.length} payments`
              : `${filteredTransactions.length} of ${personTransactions.length} results`}
          </p>
        )}

        {/* Supplier profile tabs */}
        {isSupplier && (
          <div className="px-4 pb-1.5">
            <div className="flex rounded-lg bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setProfileTab("bills")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors",
                  profileTab === "bills"
                    ? "bg-blue-50 text-blue-800 shadow-sm ring-1 ring-inset ring-blue-200/80 dark:bg-blue-400/15 dark:text-blue-200 dark:ring-blue-300/20"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Receipt className="h-3.5 w-3.5" />
                Bills
              </button>
              <button
                type="button"
                onClick={() => setProfileTab("payments")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors",
                  profileTab === "payments"
                    ? "bg-blue-50 text-blue-800 shadow-sm ring-1 ring-inset ring-blue-200/80 dark:bg-blue-400/15 dark:text-blue-200 dark:ring-blue-300/20"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <CreditCard className="h-3.5 w-3.5" />
                Payments
                {supplierPaymentLedger.length > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1 py-px text-[9px] font-semibold tabular-nums",
                      profileTab === "payments"
                        ? "bg-blue-100 text-blue-800 dark:bg-blue-300/15 dark:text-blue-200"
                        : "bg-muted-foreground/15 text-muted-foreground"
                    )}
                  >
                    {supplierPaymentLedger.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Summary — stays visible while scrolling */}
        <div ref={summaryChromeRef}>
          <div className="px-4 pb-2.5 pt-0.5">
            <div
              className={cn(
                "overflow-hidden rounded-xl border px-3 py-2 shadow-sm",
                totals.pending <= 0 && totals.total > 0
                  ? "border-emerald-500/25 bg-emerald-500/10"
                  : "border-border bg-card"
              )}
            >
              {totals.pending > 0 ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    {pendingItems.length > 0 ? (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {pendingItems.length} pending{" "}
                        {isSupplier
                          ? `bill${pendingItems.length === 1 ? "" : "s"}`
                          : `udhar${pendingItems.length === 1 ? "" : "s"}`}
                      </span>
                    ) : (
                      <span />
                    )}
                    <p className="font-mono text-base font-bold tabular-nums tracking-tight text-money-pending">
                      ₹{totals.pending.toLocaleString("en-IN")}
                      <span className="ml-1 text-[10px] font-medium normal-case tracking-normal text-muted-foreground">
                        pending
                      </span>
                    </p>
                  </div>

                  {totals.total > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        Paid{" "}
                        <span className="font-mono font-semibold tabular-nums text-money-positive">
                          ₹{totals.paid.toLocaleString("en-IN")}
                        </span>
                      </span>
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full w-full origin-left rounded-full bg-emerald-600 transition-transform duration-500 dark:bg-emerald-500"
                          style={{
                            transform: `scaleX(${Math.min(Math.max(totals.progress, 0), 100) / 100})`,
                          }}
                        />
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        Total{" "}
                        <span className="font-mono font-semibold tabular-nums text-foreground">
                          ₹{totals.total.toLocaleString("en-IN")}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              ) : totals.total > 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <p className="text-sm font-semibold text-foreground">All cleared</p>
                  </div>
                  <p className="font-mono text-sm font-semibold tabular-nums text-money-positive">
                    ₹{totals.paid.toLocaleString("en-IN")}
                  </p>
                </div>
              ) : (
                <p className="py-0.5 text-center text-xs text-muted-foreground">
                  No {isSupplier ? "bills" : "udhar"} yet
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Bills list or payment ledger */}
      <div
        ref={bindProfileScrollRef}
        className="min-h-0 flex-1 space-y-8 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4"
      >
        {isSupplier && profileTab === "payments" ? (
          searchQuery && filteredPaymentCount === 0 ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Search className="mb-4 h-12 w-12 text-muted-foreground/50" />
              <p className="mb-2 text-muted-foreground">No payments found</p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-sm font-medium text-primary"
              >
                Clear search
              </button>
            </div>
          ) : (
            <SupplierPaymentLedger
              groups={filteredPaymentLedger}
              onGoToBill={openBillDrawerAtPayment}
              onUndoLumpsum={handleUndoLumpsumPayment}
              onEditLumpsum={setEditingLumpsumGroup}
            />
          )
        ) : groupedByDate.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-20">
            {searchQuery ? (
              <>
                <Search className="mb-4 h-12 w-12 text-muted-foreground/50" />
                <p className="mb-2 text-muted-foreground">No transactions found</p>
                <p className="mb-4 text-sm text-muted-foreground/70">Try a different search term</p>
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-sm font-medium text-primary"
                >
                  Clear search
                </button>
              </>
            ) : (
              <>
                <p className="mb-4 text-muted-foreground">No transactions yet</p>
                <button
                  onClick={() => {
                    if (isSupplier) {
                      dispatch({ type: "OPEN_TRANSACTION_FORM", payload: {} });
                    } else {
                      dispatch({ type: "OPEN_UDHAR_FORM", payload: {} });
                    }
                  }}
                  className="btn-hero"
                >
                  + Add {isSupplier ? "Transaction" : "Udhar"}
                </button>
              </>
            )}
          </div>
        ) : (
          groupedByDate.map((group, groupIndex) => (
            <div key={groupIndex} className={cn("date-group-card", groupIndex === 0 && "mt-2")}>
              <div className="date-group-card__header">
                <span className="date-chip-profile">
                  <DateWithRelative
                    date={group.date}
                    dateFormat="dd MMM yyyy"
                    className="font-bold tracking-tight text-foreground"
                    timeRelativeClassName="text-[11px] font-semibold text-muted-foreground"
                  />
                </span>
              </div>

              <div className="date-group-card__body">
                {group.transactions.map(txn => {
                  const isPaid = txn.paymentStatus === "paid" || txn.status === "paid";

                  return (
                    <TransactionBubble
                      key={txn.id}
                      ref={el => {
                        txnRefs.current[txn.id] = el;
                      }}
                      txn={txn}
                      isSupplier={isSupplier}
                      isPaid={isPaid}
                      isHighlighted={highlightedTxn === txn.id}
                      onTap={txn => {
                        dispatch({ type: "SET_FOCUS_PAYMENT_ID", payload: null });
                        dispatch({ type: "OPEN_TXN_DETAIL", payload: txn });
                      }}
                      onPay={handleOpenPaymentForm}
                      onViewImages={handleViewImages}
                    />
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Local blur near the bottom compose — tap dismisses */}
      <AnimatePresence>
        {composeOpen && (
          <motion.button
            key="compose-scrim"
            type="button"
            aria-label="Dismiss compose"
            className="fixed inset-x-0 bottom-0 z-sticky h-[min(42dvh,22rem)] bg-gradient-to-t from-background/80 via-background/45 to-transparent backdrop-blur-[6px] dark:from-black/55 dark:via-black/30 dark:to-transparent [mask-image:linear-gradient(to_top,black_55%,transparent)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={() => setComposeOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Compose: +/× stays in one bottom-right slot; panel opens under it. */}
      <div
        ref={footerRef}
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-chrome"
      >
        <div className="flex flex-col gap-2 px-4 pb-[calc(1.25rem_+_env(safe-area-inset-bottom,0px))] pt-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (composeOpen) {
                  setComposeOpen(false);
                  return;
                }
                setComposeOpen(true);
                showChrome();
              }}
              disabled={!isOnline}
              aria-label={
                composeOpen ? "Close" : isSupplier ? "Add transaction" : "Add udhar"
              }
              aria-expanded={composeOpen}
              className={cn(
                "pointer-events-auto relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-lg",
                "transition-[transform,background-color,box-shadow,color] duration-200",
                "active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                composeOpen
                  ? "bg-muted text-foreground hover:bg-accent"
                  : "bg-primary text-primary-foreground hover:scale-110 dark:shadow-[0_0_12px_hsl(var(--primary)/0.25),0_4px_16px_rgba(0,0,0,0.4)]"
              )}
            >
              <AnimatePresence mode="wait" initial={false}>
                {composeOpen ? (
                  <motion.span
                    key="compose-close"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, filter: "blur(4px)", rotate: -45, scale: 0.85 }}
                    animate={{ opacity: 1, filter: "blur(0px)", rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, filter: "blur(4px)", rotate: 45, scale: 0.85 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <X className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="compose-add"
                    className="absolute inset-0 flex items-center justify-center"
                    initial={{ opacity: 0, filter: "blur(4px)", rotate: 45, scale: 0.85 }}
                    animate={{ opacity: 1, filter: "blur(0px)", rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, filter: "blur(4px)", rotate: -45, scale: 0.85 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <Plus className="h-6 w-6" strokeWidth={1.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>

          <AnimatePresence initial={false}>
            {composeOpen && (
              <motion.div
                key="compose-panel"
                className="pointer-events-auto w-full origin-top overflow-hidden"
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.85 }}
              >
                <ChatInputBar
                  className="!static w-full !px-0 !pt-0 !pb-0"
                  placeholder="Enter amount..."
                  inputValue={chatInputValue}
                  onInputChange={setChatInputValue}
                  submitLabel={isSupplier ? "Add transaction" : "Add udhar"}
                  onSubmit={(value, attachments) => {
                    if (!isOnline) {
                      toast.error("Cannot add while offline");
                      return;
                    }

                    const amount =
                      !isNaN(Number(value)) && value.trim() !== "" ? Number(value) : "";
                    const notes = isNaN(Number(value)) || value.trim() === "" ? value : "";
                    const files = attachments.map(item => item.file).filter(Boolean);

                    setChatInputValue("");
                    setComposeOpen(false);

                    const payload = {
                      draft: { amount, notes },
                      quickCapture: {
                        ...(isSupplier ? { supplierId: id } : { customerId: id }),
                        images: files,
                      },
                    };
                    if (isSupplier) {
                      dispatch({ type: "OPEN_TRANSACTION_FORM", payload });
                    } else {
                      dispatch({ type: "OPEN_UDHAR_FORM", payload });
                    }
                  }}
                  disabled={!isOnline}
                >
                  {person.upiId && (
                    <button
                      type="button"
                      onClick={handleUpiPay}
                      className="flex items-center gap-1.5 rounded-xl bg-muted px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Pay
                    </button>
                  )}

                  {isSupplier ? (
                    <LumpsumPaymentDrawer
                      type="supplier"
                      totalPending={totals.pending}
                      pendingItems={pendingItems}
                      onPayBills={handleLumpsumPay}
                      disabled={!isOnline}
                    />
                  ) : (
                    <LumpsumPaymentDrawer
                      type="customer"
                      totalPending={totals.pending}
                      pendingItems={pendingItems}
                      onPayBills={handleLumpsumPay}
                      disabled={!isOnline}
                    />
                  )}
                </ChatInputBar>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Transaction Detail Modal */}
      {selectedTransaction && (
        <TransactionDetailModal
          txn={selectedTransaction}
          isSupplier={isSupplier}
          focusPaymentId={focusPaymentId}
          onClose={() => dispatch({ type: "CLOSE_TXN_DETAIL" })}
          onEdit={handleEditTransaction}
          onDelete={txn => {
            dispatch({ type: "SET_TRANSACTION_TO_DELETE", payload: txn });
            dispatch({ type: "SET_DELETE_TRANSACTION_DIALOG", payload: true });
          }}
          onViewImages={handleViewImages}
          onRecordPayment={handleOpenPaymentForm}
          onEditPayment={payment => handleOpenEditPayment(payment, selectedTransaction)}
          onDeletePayment={handleDeletePayment}
        />
      )}

      {/* Payment Form Modal */}
      {paymentFormOpen && paymentTransaction && (
        <PaymentFormModal
          txn={paymentTransaction}
          onClose={() => dispatch({ type: "CLOSE_PAYMENT" })}
          onSubmit={handleRecordPayment}
          isSubmitting={isSubmittingPayment}
        />
      )}

      {/* Edit Payment Modal */}
      {editingPayment && editingPaymentTxn && (
        <EditPaymentModal
          payment={editingPayment}
          txn={editingPaymentTxn}
          onClose={() => dispatch({ type: "CLOSE_EDIT_PAYMENT" })}
          onSave={handleSavePaymentEdit}
          isSubmitting={isSubmittingPaymentEdit}
        />
      )}

      <EditLumpsumPaymentDrawer
        open={!!editingLumpsumGroup}
        onOpenChange={open => {
          if (!open) setEditingLumpsumGroup(null);
        }}
        group={editingLumpsumGroup}
        type={isSupplier ? "supplier" : "customer"}
        records={personTransactions}
        onSave={handleSaveLumpsumEdit}
        isSubmitting={isSubmittingLumpsumEdit}
      />

      {/* Profile Sheet */}
      {showProfile && (
        <div
          className="fixed inset-0 z-dialog bg-black/60"
          onClick={() => dispatch({ type: "SET_SHOW_PROFILE", payload: false })}
        >
          <div
            className="animate-slide-up absolute bottom-0 left-0 right-0 max-h-[80dvh] overflow-y-auto overflow-x-hidden overscroll-contain rounded-t-3xl bg-card"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center py-3">
              <div className="sheet-handle" />
            </div>

            {/* Avatar & Name */}
            <div className="flex flex-col items-center py-6">
              <div
                className={cn(
                  "group relative cursor-pointer",
                  person.profilePicture && "transition-opacity hover:opacity-90"
                )}
                onClick={() => {
                  if (person.profilePicture) {
                    dispatch({ type: "SET_PROFILE_IMAGE_VIEWER_OPEN", payload: true });
                  }
                }}
              >
                <PersonAvatar
                  name={person.companyName || person.name}
                  image={person.profilePicture}
                  size="xl"
                  className="avatar-hero"
                />
                {person.profilePicture && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 transition-colors group-hover:bg-black/30">
                    <Expand className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                )}
              </div>
              <h2 className="mt-4 font-heading text-2xl">{person.companyName || person.name}</h2>
              {person.name && person.companyName && (
                <p className="text-sm text-muted-foreground">{person.name}</p>
              )}
              {/* Type badge */}
              <span
                className={cn(
                  "mt-2 rounded-full px-3 py-1 text-xs font-medium",
                  isSupplier ? "badge-supplier" : "badge-customer"
                )}
              >
                {isSupplier ? "Supplier" : "Customer"}
              </span>
            </div>

            {/* Contact Info */}
            <div className="pb-safe space-y-3 px-4">
              {/* Phone */}
              {person.phone && (
                <div className="flex items-center justify-between rounded-xl bg-muted p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Phone number</p>
                    <p className="font-mono">{person.phone}</p>
                  </div>
                  <button
                    onClick={handleCall}
                    className="rounded-full bg-primary/20 p-2 text-primary"
                  >
                    <Phone className="h-5 w-5" />
                  </button>
                </div>
              )}

              {/* UPI ID */}
              {person.upiId && (
                <div className="flex items-center justify-between rounded-xl bg-muted p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">UPI ID</p>
                    <p className="font-mono text-sm">{person.upiId}</p>
                  </div>
                  <button
                    onClick={handleCopyUpi}
                    className="rounded-full bg-primary/20 p-2 text-primary"
                  >
                    {copiedUpi ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
                  </button>
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-3 pt-4">
                {person.upiId && (
                  <button
                    onClick={handleUpiPay}
                    className="btn-hero flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="h-5 w-5" />
                    Pay via UPI
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Forms */}
      {isSupplier ? (
        <>
          <SupplierForm
            open={editFormOpen}
            onOpenChange={open => dispatch({ type: "SET_EDIT_FORM_OPEN", payload: open })}
            onSubmit={handleEditPerson}
            initialData={person}
            title="Edit Supplier"
          />
          <TransactionForm
            open={transactionFormOpen}
            onOpenChange={open =>
              dispatch({ type: "SET_TRANSACTION_FORM_OPEN", payload: { open } })
            }
            onSubmit={
              editingTransaction?.id
                ? data =>
                    updateTransaction(editingTransaction.id, data).then(r => {
                      if (r.success) {
                        toast.success("Updated");
                        dispatch({ type: "SET_TRANSACTION_FORM_OPEN", payload: { open: false } });
                      }
                      return r;
                    })
                : handleAddTransaction
            }
            suppliers={suppliers}
            defaultSupplierId={id}
            defaultSupplierName={person?.companyName || person?.name}
            initialData={editingTransaction || draftInitialData}
            quickCaptureData={quickCaptureData}
            title="Add Transaction"
            drawerClassName="md:w-[min(96vw,64rem)]"
            overlayClassName={selectedTransaction ? "bg-black/20" : undefined}
          />
        </>
      ) : (
        <>
          <CustomerForm
            open={editFormOpen}
            onOpenChange={open => dispatch({ type: "SET_EDIT_FORM_OPEN", payload: open })}
            onSubmit={handleEditPerson}
            initialData={person}
            title="Edit Customer"
          />
          <UdharForm
            open={udharFormOpen}
            onOpenChange={open => dispatch({ type: "SET_UDHAR_FORM_OPEN", payload: { open } })}
            onSubmit={
              editingTransaction?.id
                ? data =>
                    updateUdhar(editingTransaction.id, data).then(r => {
                      if (r.success) {
                        toast.success("Updated");
                        dispatch({ type: "SET_UDHAR_FORM_OPEN", payload: { open: false } });
                      }
                      return r;
                    })
                : handleAddUdhar
            }
            customers={customers}
            defaultCustomerId={id}
            defaultCustomerName={person?.name}
            initialData={editingTransaction || draftInitialData}
            quickCaptureData={quickCaptureData}
            title="Add Udhar"
            drawerClassName="md:w-[min(96vw,64rem)]"
            overlayClassName={selectedTransaction ? "bg-black/20" : undefined}
          />
        </>
      )}

      {/* Delete Person Confirmation */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={open => dispatch({ type: "SET_DELETE_DIALOG_OPEN", payload: open })}
        onConfirm={handleDeletePerson}
        title={`Delete ${isSupplier ? "Supplier" : "Customer"}`}
        description={`Are you sure you want to delete "${person.companyName || person.name}"? This will also delete all associated transactions.`}
      />

      {/* Delete Transaction Confirmation */}
      <DeleteConfirmDialog
        open={deleteTransactionDialog}
        onOpenChange={open => dispatch({ type: "SET_DELETE_TRANSACTION_DIALOG", payload: open })}
        onConfirm={handleDeleteTransaction}
        title="Delete Transaction"
        description={
          transactionToDelete
            ? `Delete transaction of ₹${Number(transactionToDelete.amount).toLocaleString("en-IN")}?`
            : ""
        }
      />

      {/* Image Viewer */}
      <ImageGalleryViewer
        open={imageViewerOpen}
        onOpenChange={open => dispatch({ type: "SET_IMAGE_VIEWER_OPEN", payload: open })}
        images={viewerImages}
        imageRefs={viewerImages}
        initialIndex={viewerIndex}
      />

      {/* Profile Image Viewer */}
      {person?.profilePicture && (
        <ImageViewer
          src={resolveImageUrl(person.profilePicture)}
          alt={person.companyName || person.name}
          open={profileImageViewerOpen}
          onOpenChange={open => dispatch({ type: "SET_PROFILE_IMAGE_VIEWER_OPEN", payload: open })}
        />
      )}
    </div>
  );
}
