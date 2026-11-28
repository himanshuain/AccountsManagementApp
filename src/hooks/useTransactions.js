"use client";

import { useCallback, useMemo } from "react";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PAGE_SIZE, CACHE_SETTINGS } from "@/lib/constants";
import { computePaymentStatus } from "@/lib/computePaymentStatus";
import { buildLumpsumSiblingPaymentUpdates } from "@/lib/lumpsum-reconcile";
import { planLumpsumReplace, planLumpsumRemoval } from "@/lib/lumpsum-allocate";

const TRANSACTIONS_KEY = ["transactions"];
const STATS_KEY = ["stats"];


/**
 * Hook to fetch and manage transactions
 * @param {string|null} supplierId - Filter by supplier ID
 * @param {Object} options - Hook options
 * @param {boolean} options.fetchAll - If true, fetches all data without pagination (for home page)
 */
export function useTransactions(supplierId = null, { fetchAll = false, enabled = true } = {}) {
  const queryClient = useQueryClient();

  const baseQueryKey = supplierId ? [...TRANSACTIONS_KEY, { supplierId }] : TRANSACTIONS_KEY;
  const queryKey = fetchAll ? [...baseQueryKey, { fetchAll }] : baseQueryKey;

  // Fetch ALL transactions in one request (no pagination)
  const allDataQuery = useQuery({
    queryKey,
    queryFn: async () => {
      let url = `/api/transactions?limit=0`; // limit=0 means no pagination
      if (supplierId) {
        url += `&supplierId=${supplierId}`;
      }
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Failed to fetch transactions");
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

  // Fetch transactions with pagination using infinite query
  const paginatedQuery = useInfiniteQuery({
    queryKey: baseQueryKey,
    queryFn: async ({ pageParam = 1 }) => {
      let url = `/api/transactions?page=${pageParam}&limit=${PAGE_SIZE.TRANSACTIONS}`;
      if (supplierId) {
        url += `&supplierId=${supplierId}`;
      }
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Failed to fetch transactions");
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
  const transactions = useMemo(() => {
    if (fetchAll) {
      return data || [];
    }
    if (!data?.pages) return [];
    return data.pages.flatMap(page => page.data);
  }, [data, fetchAll]);

  // Get total count from the first page's pagination
  const totalCount = useMemo(() => {
    return data?.pages?.[0]?.pagination?.total ?? transactions.length;
  }, [data, transactions.length]);

  // Add transaction mutation with optimistic update
  const addMutation = useMutation({
    mutationFn: async transactionData => {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(transactionData),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to add transaction");
      }
      return response.json();
    },
    onMutate: async newTransaction => {
      await queryClient.cancelQueries({ queryKey: TRANSACTIONS_KEY });
      const previousData = queryClient.getQueryData(queryKey);
      const optimisticTransaction = {
        ...newTransaction,
        id: `temp-${Date.now()}`,
        paymentStatus: newTransaction.paymentStatus || "pending",
        paidAmount: 0,
        payments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      queryClient.setQueryData(queryKey, old => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page, idx) =>
            idx === 0 ? { ...page, data: [optimisticTransaction, ...page.data] } : page
          ),
        };
      });
      return { previousData };
    },
    onError: (err, newTransaction, context) => {
      queryClient.setQueryData(queryKey, context?.previousData);
    },
    onSettled: (_data, _err, variables) => {
      queryClient.refetchQueries({ queryKey: TRANSACTIONS_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  // Update transaction mutation with optimistic update
  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }) => {
      const response = await fetch(`/api/transactions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update transaction");
      }
      return response.json();
    },
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: TRANSACTIONS_KEY });
      const previousData = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: page.data.map(t =>
              t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
            ),
          })),
        };
      });
      return { previousData };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(queryKey, context?.previousData);
    },
    onSettled: (_data, _err, variables) => {
      queryClient.refetchQueries({ queryKey: TRANSACTIONS_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  // Delete transaction mutation with optimistic update
  const deleteMutation = useMutation({
    mutationFn: async id => {
      const response = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete transaction");
      }
      return id;
    },
    onMutate: async id => {
      // Cancel all transaction queries to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: TRANSACTIONS_KEY });

      // Snapshot the previous values for both base and specific queries
      const previousBaseData = queryClient.getQueryData(TRANSACTIONS_KEY);
      const previousSpecificData = supplierId ? queryClient.getQueryData(queryKey) : null;

      // Helper function to remove item from pages
      const removeFromPages = old => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            data: page.data.filter(t => t.id !== id),
          })),
        };
      };

      // Update the base query (used by history page)
      queryClient.setQueryData(TRANSACTIONS_KEY, removeFromPages);

      // Also update the supplier-specific query if applicable
      if (supplierId) {
        queryClient.setQueryData(queryKey, removeFromPages);
      }

      return { previousBaseData, previousSpecificData };
    },
    onError: (err, id, context) => {
      // Roll back both queries on error
      queryClient.setQueryData(TRANSACTIONS_KEY, context?.previousBaseData);
      if (supplierId && context?.previousSpecificData) {
        queryClient.setQueryData(queryKey, context?.previousSpecificData);
      }
    },
    onSettled: () => {
      // Refetch all transaction queries immediately
      queryClient.refetchQueries({ queryKey: TRANSACTIONS_KEY, type: "all" });
      queryClient.invalidateQueries({ queryKey: STATS_KEY });
    },
  });

  const addTransaction = useCallback(
    async transactionData => {
      try {
        const result = await addMutation.mutateAsync(transactionData);
        return { success: true, data: result?.data };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
    [addMutation]
  );

  const updateTransaction = useCallback(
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

  const deleteTransaction = useCallback(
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

  // Record a partial payment for a transaction
  const recordPayment = useCallback(
    async (
      id,
      amount,
      receiptUrls = null,
      paymentDate = null,
      notes = "",
      isReturn = false,
      lumpsum = null
    ) => {
      const transaction = transactions.find(t => t.id === id);
      if (!transaction) return { success: false, error: "Transaction not found" };

      const totalAmount = transaction.amount || 0;
      const currentPaid = transaction.paidAmount || 0;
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
        notes: notes || "",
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
        payments: [...(transaction.payments || []), newPayment],
        paidAmount: newPaidAmount,
        paymentStatus: computePaymentStatus(newPaidAmount, totalAmount),
      };

      return await updateTransaction(id, updates);
    },
    [transactions, updateTransaction]
  );

  // Mark transaction as fully paid
  const markFullPaid = useCallback(
    async (id, receiptUrls = null, paymentDate = null) => {
      const transaction = transactions.find(t => t.id === id);
      if (!transaction) return { success: false, error: "Transaction not found" };

      const totalAmount = transaction.amount || 0;
      const currentPaid = transaction.paidAmount || 0;
      const remainingAmount = totalAmount - currentPaid;

      // Support both single URL (string) and array of URLs
      const receipts = receiptUrls
        ? Array.isArray(receiptUrls)
          ? receiptUrls
          : [receiptUrls]
        : [];

      const payments = [...(transaction.payments || [])];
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

      return await updateTransaction(id, {
        paymentStatus: "paid",
        paidAmount: totalAmount,
        paidDate: dateToUse,
        payments: payments,
      });
    },
    [transactions, updateTransaction]
  );

  // Update a specific payment in a transaction
  const updatePayment = useCallback(
    async (transactionId, paymentId, paymentUpdates) => {
      const transaction = transactions.find(t => t.id === transactionId);
      if (!transaction) return { success: false, error: "Transaction not found" };

      const payments = [...(transaction.payments || [])];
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
      const newPaidAmount = (transaction.paidAmount || 0) + amountDiff;
      const totalAmount = transaction.amount || 0;

      const paymentStatus = computePaymentStatus(newPaidAmount, totalAmount);

      return await updateTransaction(transactionId, {
        payments: payments,
        paidAmount: newPaidAmount,
        paymentStatus: paymentStatus,
        paidDate: paymentStatus === "paid" ? new Date().toISOString() : null,
      });
    },
    [transactions, updateTransaction]
  );

  // Delete a specific payment from a transaction
  const deletePayment = useCallback(
    async (transactionId, paymentId) => {
      const transaction = transactions.find(t => t.id === transactionId);
      if (!transaction) return { success: false, error: "Transaction not found" };

      const payments = [...(transaction.payments || [])];
      const paymentIndex = payments.findIndex(p => p.id === paymentId);

      if (paymentIndex === -1) {
        return { success: false, error: "Payment not found" };
      }

      const removed = payments[paymentIndex];

      payments.splice(paymentIndex, 1);

      let nextPayments = payments;
      const lumpsumId = removed?.lumpsumId ?? null;
      if (lumpsumId) {
        const scope = transactions.map(t =>
          t.id === transactionId ? { ...t, payments: nextPayments } : t
        );
        const lumpsumPatches = buildLumpsumSiblingPaymentUpdates(scope, lumpsumId, removed.id);
        const selfPatch = lumpsumPatches.find(u => u.txnId === transactionId);
        if (selfPatch) nextPayments = selfPatch.payments;
      }

      const newPaidAmount = nextPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const totalAmount = transaction.amount || 0;
      const paymentStatus = computePaymentStatus(newPaidAmount, totalAmount);

      const result = await updateTransaction(transactionId, {
        payments: nextPayments,
        paidAmount: newPaidAmount,
        paymentStatus,
        paidDate: paymentStatus === "paid" ? new Date().toISOString() : null,
      });

      if (!result?.success || !lumpsumId) {
        return result;
      }

      const scope = transactions.map(t =>
        t.id === transactionId ? { ...t, payments: nextPayments } : t
      );
      const lumpsumPatches = buildLumpsumSiblingPaymentUpdates(scope, lumpsumId, removed.id);

      for (const { txnId, payments: patched } of lumpsumPatches) {
        if (txnId === transactionId) continue;
        const txn = transactions.find(t => t.id === txnId);
        if (!txn) continue;
        const paidAmount = patched.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        const status = computePaymentStatus(paidAmount, txn.amount || 0);
        await updateTransaction(txnId, {
          payments: patched,
          paidAmount,
          paymentStatus: status,
          paidDate: status === "paid" ? txn.paidDate || new Date().toISOString() : null,
        });
      }

      return result;
    },
    [transactions, updateTransaction]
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
      const { ok, error, updates } = planLumpsumReplace(transactions, {
        lumpsumId,
        childPaymentIds: childIds,
        lumpsumTotal,
        paymentDate,
        notes,
        isReturn,
        receiptUrls,
        getTotalAmount: t => Number(t.amount) || 0,
        getMeta: t => ({
          description: t.itemName || t.description || t.itemDescription || t.notes,
          date: t.date || t.createdAt,
        }),
      });

      if (!ok) {
        return { success: false, error: error || "Failed to plan lumpsum update" };
      }

      for (const patch of updates) {
        const result = await updateTransaction(patch.id, {
          payments: patch.payments,
          paidAmount: patch.paidAmount,
          paymentStatus: patch.paymentStatus,
          paidDate: patch.paidDate,
        });
        if (!result?.success) {
          return result;
        }
      }

      return { success: true };
    },
    [transactions, updateTransaction]
  );

  const removeLumpsum = useCallback(
    async ({ lumpsumId = null, childPaymentIds = [] }) => {
      const childIds = new Set(childPaymentIds.filter(Boolean).map(String));
      const { ok, error, updates } = planLumpsumRemoval(transactions, {
        lumpsumId,
        childPaymentIds: childIds,
        getTotalAmount: t => Number(t.amount) || 0,
      });

      if (!ok) {
        return { success: false, error: error || "Failed to remove lumpsum" };
      }

      for (const patch of updates) {
        const result = await updateTransaction(patch.id, {
          payments: patch.payments,
          paidAmount: patch.paidAmount,
          paymentStatus: patch.paymentStatus,
          paidDate: patch.paidDate,
        });
        if (!result?.success) {
          return result;
        }
      }

      return { success: true, billCount: updates.length };
    },
    [transactions, updateTransaction]
  );

  const getPendingPayments = useCallback(() => {
    return transactions.filter(t => t.paymentStatus === "pending" || t.paymentStatus === "partial");
  }, [transactions]);

  const getRecentTransactions = useCallback(
    (limit = 10) => {
      return [...transactions]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, limit);
    },
    [transactions]
  );

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: TRANSACTIONS_KEY });
  }, [queryClient]);

  return {
    transactions,
    loading,
    error: error?.message || null,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    recordPayment,
    markFullPaid,
    updatePayment,
    deletePayment,
    replaceLumpsum,
    removeLumpsum,
    getPendingPayments,
    getRecentTransactions,
    refresh,
    // Pagination helpers (only relevant when fetchAll=false)
    totalCount,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  };
}

export default useTransactions;
