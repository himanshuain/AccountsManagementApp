"use client";

import { useCallback, useMemo } from "react";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PAGE_SIZE, CACHE_SETTINGS } from "@/lib/constants";
import { computePaymentStatus } from "@/lib/computePaymentStatus";
import { buildLumpsumSiblingPaymentUpdates } from "@/lib/lumpsum-reconcile";
import { planLumpsumReplace, planLumpsumRemoval } from "@/lib/lumpsum-allocate";

const UDHAR_KEY = ["udhar"];
const CUSTOMERS_KEY = ["customers"];
const STATS_KEY = ["stats"];

/**
 * Hook to fetch and manage udhar records
 * @param {Object} options - Hook options
 * @param {boolean} options.fetchAll - If true, fetches all data without pagination (for home page)
 */
export function useUdhar({ fetchAll = false, enabled = true } = {}) {
  const queryClient = useQueryClient();

  const queryKey = fetchAll ? [...UDHAR_KEY, { fetchAll }] : UDHAR_KEY;

  // Fetch ALL udhar in one request (no pagination)
  const allDataQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetch(`/api/udhar?limit=0`); // limit=0 means no pagination
      if (!response.ok) {
        throw new Error("Failed to fetch udhar");
      }
      const result = await response.json();
      return result.data || [];
    },
    enabled: enabled && fetchAll,
    staleTime: CACHE_SETTINGS.STALE_TIME,
    retry: CACHE_SETTINGS.RETRY_COUNT,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  });

  // Fetch udhar with pagination using infinite query
  const paginatedQuery = useInfiniteQuery({
    queryKey: UDHAR_KEY,
    queryFn: async ({ pageParam = 1 }) => {
      const response = await fetch(`/api/udhar?page=${pageParam}&limit=${PAGE_SIZE.UDHAR}`);
      if (!response.ok) {
        throw new Error("Failed to fetch udhar");
      }
      const result = await response.json();
      return {
        data: result.data || [],
        pagination: result.pagination || { hasMore: false, page: pageParam },
      };
    },
    getNextPageParam: lastPage => {
      if (lastPage.pagination?.hasMore) {
        return lastPage.pagination.page + 1;
      }
      return undefined;
    },
    initialPageParam: 1,
    enabled: enabled && !fetchAll,
    staleTime: CACHE_SETTINGS.STALE_TIME,
    retry: CACHE_SETTINGS.RETRY_COUNT,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  });

  // Use the appropriate data source based on fetchAll option
  const {
    data,
    isLoading: loading,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = fetchAll
    ? {
        data: allDataQuery.data,
        isLoading: allDataQuery.isLoading,
        error: allDataQuery.error,
        refetch: allDataQuery.refetch,
        fetchNextPage: () => {},
        hasNextPage: false,
        isFetchingNextPage: false,
      }
    : paginatedQuery;

  // Flatten pages for paginated query, or use data directly for fetchAll
  const udharList = useMemo(() => {
    if (fetchAll) {
      return data || [];
    }
    if (!data?.pages) return [];
    return data.pages.flatMap(page => page.data);
  }, [data, fetchAll]);

  // Get total count from the first page's pagination
  const totalCount = useMemo(() => {
    if (fetchAll) {
      return udharList.length;
    }
    return data?.pages?.[0]?.pagination?.total ?? udharList.length;
  }, [data, udharList.length, fetchAll]);

  // Add udhar mutation - directly to cloud
  const addMutation = useMutation({
    mutationFn: async udharData => {
      const response = await fetch("/api/udhar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(udharData),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to add udhar");
      }
      return response.json();
    },
    onSuccess: () => {
      // Refetch all udhar queries immediately
      queryClient.refetchQueries({ queryKey: UDHAR_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  // Update udhar mutation - directly to cloud
  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }) => {
      const response = await fetch(`/api/udhar/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update udhar");
      }
      return response.json();
    },
    onSuccess: () => {
      // Refetch all udhar queries immediately
      queryClient.refetchQueries({ queryKey: UDHAR_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  // Delete udhar mutation with optimistic update
  const deleteMutation = useMutation({
    mutationFn: async id => {
      const response = await fetch(`/api/udhar/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete udhar");
      }
      return id;
    },
    onMutate: async id => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: UDHAR_KEY });
      // Snapshot the previous value
      const previousData = queryClient.getQueryData(UDHAR_KEY);
      // Optimistically remove the item
      queryClient.setQueryData(UDHAR_KEY, old => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: page.data.filter(u => u.id !== id),
          })),
        };
      });
      return { previousData };
    },
    onError: (err, id, context) => {
      // Roll back on error
      queryClient.setQueryData(UDHAR_KEY, context?.previousData);
    },
    onSettled: () => {
      // Refetch all udhar queries immediately
      queryClient.refetchQueries({ queryKey: UDHAR_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  const addUdhar = useCallback(
    async udharData => {
      try {
        const result = await addMutation.mutateAsync(udharData);
        return { success: true, data: result?.data };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
    [addMutation]
  );

  const updateUdhar = useCallback(
    async (id, updates) => {
      try {
        await updateMutation.mutateAsync({ id, updates });
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
    [updateMutation]
  );

  const deleteUdhar = useCallback(
    async id => {
      try {
        await deleteMutation.mutateAsync(id);
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
    [deleteMutation]
  );

  const recordDeposit = useCallback(
    async (
      id,
      amount,
      receiptUrls = null,
      notes = null,
      paymentDate = null,
      isReturn = false,
      lumpsum = null
    ) => {
      const udhar = udharList.find(u => u.id === id);
      if (!udhar) return { success: false, error: "Record not found" };

      const totalAmount = udhar.amount || (udhar.cashAmount || 0) + (udhar.onlineAmount || 0);
      const currentPaid = udhar.paidAmount || (udhar.paidCash || 0) + (udhar.paidOnline || 0);
      const effectiveAmount = amount;
      const newPaidAmount = currentPaid + effectiveAmount;

      // Support both single URL (string) and array of URLs
      const receipts = receiptUrls
        ? Array.isArray(receiptUrls)
          ? receiptUrls
          : [receiptUrls]
        : [];

      const paidAt = paymentDate || lumpsum?.lumpsumPaidAt || new Date().toISOString();
      const newPayment = {
        id: crypto.randomUUID(),
        amount: amount,
        date: paidAt,
        receiptUrl: receipts[0] || null, // Keep for backward compatibility
        receiptUrls: receipts, // New field for multiple receipts
        notes: notes,
        isReturn: isReturn,
        ...(lumpsum?.lumpsumId
          ? {
              lumpsumId: lumpsum.lumpsumId,
              lumpsumTotal: lumpsum.lumpsumTotal ?? null,
              lumpsumPaidAt: lumpsum.lumpsumPaidAt || paidAt,
            }
          : {}),
      };

      const updates = {
        payments: [...(udhar.payments || []), newPayment],
        paidAmount: newPaidAmount,
        paidCash: (udhar.paidCash || 0) + effectiveAmount,
        paymentStatus: computePaymentStatus(newPaidAmount, totalAmount),
      };

      return await updateUdhar(id, updates);
    },
    [udharList, updateUdhar]
  );

  const markFullPaid = useCallback(
    async (id, receiptUrls = null, paymentDate = null) => {
      const udhar = udharList.find(u => u.id === id);
      if (!udhar) return { success: false, error: "Record not found" };

      const totalAmount = udhar.amount || (udhar.cashAmount || 0) + (udhar.onlineAmount || 0);
      const currentPaid = udhar.paidAmount || (udhar.paidCash || 0) + (udhar.paidOnline || 0);
      const remainingAmount = totalAmount - currentPaid;

      // Support both single URL (string) and array of URLs
      const receipts = receiptUrls
        ? Array.isArray(receiptUrls)
          ? receiptUrls
          : [receiptUrls]
        : [];

      const payments = [...(udhar.payments || [])];
      const dateToUse = paymentDate || new Date().toISOString();
      if (remainingAmount > 0) {
        payments.push({
          id: crypto.randomUUID(),
          amount: remainingAmount,
          date: dateToUse,
          receiptUrl: receipts[0] || null, // Keep for backward compatibility
          receiptUrls: receipts, // New field for multiple receipts
          isFinalPayment: true,
        });
      }

      return await updateUdhar(id, {
        paymentStatus: "paid",
        paidAmount: totalAmount,
        paidCash: totalAmount,
        paidDate: dateToUse,
        payments: payments,
      });
    },
    [udharList, updateUdhar]
  );

  // Update a specific payment in an udhar record
  const updatePayment = useCallback(
    async (udharId, paymentId, paymentUpdates) => {
      const udhar = udharList.find(u => u.id === udharId);
      if (!udhar) return { success: false, error: "Record not found" };

      const payments = [...(udhar.payments || [])];
      const paymentIndex = payments.findIndex(p => p.id === paymentId);

      if (paymentIndex === -1) {
        return { success: false, error: "Payment not found" };
      }

      // Get the old payment amount to calculate the difference
      const oldPayment = payments[paymentIndex];
      const oldAmount = Number(oldPayment.amount) || 0;
      const newAmount = Number(paymentUpdates.amount) || oldAmount;
      const oldIsReturn = !!oldPayment.isReturn;
      const newIsReturn =
        paymentUpdates.isReturn !== undefined ? !!paymentUpdates.isReturn : oldIsReturn;

      const oldEffective = oldAmount;
      const newEffective = newAmount;
      const amountDiff = newEffective - oldEffective;

      // Update the payment
      payments[paymentIndex] = {
        ...oldPayment,
        ...paymentUpdates,
        amount: newAmount,
        isReturn: newIsReturn,
      };

      // Recalculate paid amount
      const currentPaid = udhar.paidAmount || (udhar.paidCash || 0) + (udhar.paidOnline || 0);
      const newPaidAmount = currentPaid + amountDiff;
      const totalAmount = udhar.amount || (udhar.cashAmount || 0) + (udhar.onlineAmount || 0);

      const paymentStatus = computePaymentStatus(newPaidAmount, totalAmount);

      return await updateUdhar(udharId, {
        payments: payments,
        paidAmount: newPaidAmount,
        paidCash: newPaidAmount,
        paymentStatus: paymentStatus,
        paidDate: paymentStatus === "paid" ? new Date().toISOString() : null,
      });
    },
    [udharList, updateUdhar]
  );

  // Delete a specific payment from an udhar record
  const deletePayment = useCallback(
    async (udharId, paymentId) => {
      const udhar = udharList.find(u => u.id === udharId);
      if (!udhar) return { success: false, error: "Record not found" };

      const payments = [...(udhar.payments || [])];
      const paymentIndex = payments.findIndex(p => p.id === paymentId);

      if (paymentIndex === -1) {
        return { success: false, error: "Payment not found" };
      }

      const removed = payments[paymentIndex];
      payments.splice(paymentIndex, 1);

      let nextPayments = payments;
      const lumpsumId = removed?.lumpsumId ?? null;
      if (lumpsumId) {
        const scope = udharList.map(u =>
          u.id === udharId ? { ...u, payments: nextPayments } : u
        );
        const lumpsumPatches = buildLumpsumSiblingPaymentUpdates(scope, lumpsumId, removed.id);
        const selfPatch = lumpsumPatches.find(p => p.txnId === udharId);
        if (selfPatch) nextPayments = selfPatch.payments;
      }

      const newPaidAmount = nextPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const totalAmount = udhar.amount || (udhar.cashAmount || 0) + (udhar.onlineAmount || 0);
      const paymentStatus = computePaymentStatus(newPaidAmount, totalAmount);

      const result = await updateUdhar(udharId, {
        payments: nextPayments,
        paidAmount: newPaidAmount,
        paidCash: newPaidAmount,
        paymentStatus,
        paidDate: paymentStatus === "paid" ? new Date().toISOString() : null,
      });

      if (!result?.success || !lumpsumId) {
        return result;
      }

      const scope = udharList.map(u => (u.id === udharId ? { ...u, payments: nextPayments } : u));
      const lumpsumPatches = buildLumpsumSiblingPaymentUpdates(scope, lumpsumId, removed.id);

      for (const { txnId, payments: patched } of lumpsumPatches) {
        if (txnId === udharId) continue;
        const row = udharList.find(u => u.id === txnId);
        if (!row) continue;
        const paidAmount = patched.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        const rowTotal = row.amount || (row.cashAmount || 0) + (row.onlineAmount || 0);
        const status = computePaymentStatus(paidAmount, rowTotal);
        await updateUdhar(txnId, {
          payments: patched,
          paidAmount,
          paidCash: paidAmount,
          paymentStatus: status,
          paidDate: status === "paid" ? row.paidDate || new Date().toISOString() : null,
        });
      }

      return result;
    },
    [udharList, updateUdhar]
  );

  const replaceLumpsum = useCallback(
    async ({
      lumpsumId = null,
      childPaymentIds = [],
      lumpsumTotal,
      paymentDate = null,
      notes = "",
      isReturn = false,
      receiptUrls = null,
    }) => {
      const childIds = new Set(childPaymentIds.filter(Boolean).map(String));
      const getUdharTotal = u =>
        Number(u.amount) || (Number(u.cashAmount) || 0) + (Number(u.onlineAmount) || 0);

      const { ok, error, updates } = planLumpsumReplace(udharList, {
        lumpsumId,
        childPaymentIds: childIds,
        lumpsumTotal,
        paymentDate,
        notes,
        isReturn,
        receiptUrls,
        getTotalAmount: getUdharTotal,
        getMeta: u => ({
          description: u.description || u.notes,
          date: u.date || u.createdAt,
        }),
      });

      if (!ok) {
        return { success: false, error: error || "Failed to plan lumpsum update" };
      }

      for (const patch of updates) {
        const result = await updateUdhar(patch.id, {
          payments: patch.payments,
          paidAmount: patch.paidAmount,
          paidCash: patch.paidAmount,
          paymentStatus: patch.paymentStatus,
          paidDate: patch.paidDate,
        });
        if (!result?.success) {
          return result;
        }
      }

      return { success: true };
    },
    [udharList, updateUdhar]
  );

  const removeLumpsum = useCallback(
    async ({ lumpsumId = null, childPaymentIds = [] }) => {
      const childIds = new Set(childPaymentIds.filter(Boolean).map(String));
      const getUdharTotal = u =>
        Number(u.amount) || (Number(u.cashAmount) || 0) + (Number(u.onlineAmount) || 0);

      const { ok, error, updates } = planLumpsumRemoval(udharList, {
        lumpsumId,
        childPaymentIds: childIds,
        getTotalAmount: getUdharTotal,
      });

      if (!ok) {
        return { success: false, error: error || "Failed to remove lumpsum" };
      }

      for (const patch of updates) {
        const result = await updateUdhar(patch.id, {
          payments: patch.payments,
          paidAmount: patch.paidAmount,
          paidCash: patch.paidAmount,
          paymentStatus: patch.paymentStatus,
          paidDate: patch.paidDate,
        });
        if (!result?.success) {
          return result;
        }
      }

      return { success: true, billCount: updates.length };
    },
    [udharList, updateUdhar]
  );

  const getByCustomer = useCallback(
    customerId => {
      return udharList.filter(u => u.customerId === customerId);
    },
    [udharList]
  );

  const getPending = useCallback(() => {
    return udharList.filter(u => u.paymentStatus === "pending");
  }, [udharList]);

  const getRecent = useCallback(
    (limit = 10) => {
      return [...udharList]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, limit);
    },
    [udharList]
  );

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: UDHAR_KEY });
  }, [queryClient]);

  const filterByDateRange = useCallback(
    days => {
      const now = new Date();
      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - days);

      return udharList.filter(u => {
        const date = new Date(u.date);
        return date >= startDate && date <= now;
      });
    },
    [udharList]
  );

  const sortByAmount = useCallback(
    (order = "desc") => {
      return [...udharList].sort((a, b) => {
        const amountA = a.amount || (a.cashAmount || 0) + (a.onlineAmount || 0);
        const amountB = b.amount || (b.cashAmount || 0) + (b.onlineAmount || 0);
        return order === "desc" ? amountB - amountA : amountA - amountB;
      });
    },
    [udharList]
  );

  return {
    udharList,
    loading,
    error: error?.message || null,
    addUdhar,
    updateUdhar,
    deleteUdhar,
    recordDeposit,
    markFullPaid,
    updatePayment,
    deletePayment,
    replaceLumpsum,
    removeLumpsum,
    getByCustomer,
    getPending,
    getRecent,
    filterByDateRange,
    sortByAmount,
    refresh,
    // Pagination helpers (only relevant when fetchAll=false)
    totalCount,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  };
}

export default useUdhar;
