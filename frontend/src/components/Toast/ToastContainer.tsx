'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '@/contexts/ToastContext';
import ToastItem from './ToastItem';

export default function ToastContainer() {
  const { toasts, removerToast } = useToast();
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  if (!montado) return null;

  return createPortal(
    <div
      aria-label="Notificações"
      role="region"
      className="pointer-events-none fixed top-4 right-4 z-50 flex flex-col gap-3"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemover={removerToast} />
      ))}
    </div>,
    document.body
  );
}
