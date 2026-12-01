export function profileOverlayBlocksBackground(ui) {
  if (!ui) return false;

  const {
    showProfile,
    showMenu,
    selectedTransaction,
    paymentFormOpen,
    profileImageViewerOpen,
    transactionFormOpen,
    udharFormOpen,
    editFormOpen,
    imageViewerOpen,
    deleteDialogOpen,
    deleteTransactionDialog,
    editingPayment,
    editingPaymentTxn,
    isDeleting,
  } = ui;

  return Boolean(
    showProfile ||
      showMenu ||
      selectedTransaction ||
      paymentFormOpen ||
      profileImageViewerOpen ||
      transactionFormOpen ||
      udharFormOpen ||
      editFormOpen ||
      imageViewerOpen ||
      deleteDialogOpen ||
      deleteTransactionDialog ||
      (editingPayment && editingPaymentTxn) ||
      isDeleting
  );
}
