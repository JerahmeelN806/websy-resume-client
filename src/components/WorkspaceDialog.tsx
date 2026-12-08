import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

export default function WorkspaceDialog({ title, onClose, busy = false, children, className = "" }: {
  title: string; onClose: () => void; busy?: boolean; children: ReactNode; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={`websy-public wd-dialog ${className}`} aria-labelledby={label} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <header><h2 id={label}>{title}</h2><button type="button" className="wd-icon" aria-label={`Close ${title.toLowerCase()}`} disabled={busy} onClick={onClose}><X size={18} /></button></header>
    {children}
  </dialog>;
}
