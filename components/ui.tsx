"use client";
import {
  cloneElement,
  useEffect,
  useRef,
  useState,
  useId,
  type ReactElement,
  type ComponentProps,
} from "react";
import { X, Search, CalendarDays, Eye, EyeOff } from "lucide-react";
import type { Status } from "@/types";
export function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input">
      <input {...props} type={visible ? "text" : "password"} />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? (
          <EyeOff size={19} aria-hidden="true" />
        ) : (
          <Eye size={19} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status.toLowerCase().replaceAll(" ", "-")}`}>
      <i />
      {status}
    </span>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function EmptyState({
  title = "No appointments found",
  action,
}: {
  title?: string;
  action?: () => void;
}) {
  return (
    <div className="empty">
      <CalendarDays size={30} />
      <h3>{title}</h3>
      <p>A little space for something wonderful.</p>
      {action && (
        <button className="primary" onClick={action}>
          + New Appointment
        </button>
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-head">
        <div>
          <span className="eyebrow">VINU • CLIENT CARE</span>
          <h2>{title}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ConfirmDialog({
  title,
  onConfirm,
  onClose,
  busy,
}: {
  title: string;
  onConfirm: () => void;
  onClose: () => void;
  busy: boolean;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">
        Please confirm this action. Deleted records cannot be restored.
      </p>
      <div className="form-actions">
        <button onClick={onClose}>Keep record</button>
        <button className="danger" disabled={busy} onClick={onConfirm}>
          {busy ? "Working…" : "Confirm"}
        </button>
      </div>
    </Modal>
  );
}
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  const [validation, setValidation] = useState("");
  const id = useId();
  return (
    <div
      className="field"
      onInvalid={(e) =>
        setValidation((e.target as HTMLInputElement).validationMessage)
      }
      onChange={() => setValidation("")}
    >
      <label htmlFor={id}>{label}</label>
      {cloneElement(children as ReactElement<Record<string, unknown>>, {
        id,
        "aria-invalid": Boolean(error || validation),
        "aria-describedby": error || validation ? `${id}-error` : undefined,
      })}
      {(error || validation) && (
        <small id={`${id}-error`} className="error" role="alert">
          {error || validation}
        </small>
      )}
    </div>
  );
}
