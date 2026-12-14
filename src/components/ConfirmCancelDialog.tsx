import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { Order } from '../types';
import { FAST_EASE, formatEGP } from './ui/SharedUI';

interface ConfirmCancelDialogProps {
  order: Order | null;
  onClose: () => void;
  onConfirmCancel: (order: Order) => Promise<void> | void;
}

export function ConfirmCancelDialog({
  order,
  onClose,
  onConfirmCancel,
}: ConfirmCancelDialogProps) {
  const [isCancelling, setIsCancelling] = useState(false);

  const handleConfirm = async () => {
    if (!order) return;
    setIsCancelling(true);
    try {
      await onConfirmCancel(order);
      onClose();
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <AnimatePresence>
      {order && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isCancelling && onClose()}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: FAST_EASE }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 max-w-md mx-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl p-6 z-50 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <button
                type="button"
                disabled={isCancelling}
                onClick={onClose}
                aria-label="Close confirmation"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Cancel Order {order.id}?
              </h3>
              <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                This will mark <span className="font-semibold text-slate-800">{order.customerName}</span>&apos;s order ({formatEGP(order.total)}) as <span className="font-semibold text-rose-600">Cancelled</span>, halt fulfillment, and issue a refund status if already paid. This action cannot be undone.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isCancelling}
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Keep Order
              </button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                disabled={isCancelling}
                onClick={handleConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-70"
              >
                {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Cancellation</span>
              </motion.button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
