"use client";
import { useState } from "react";
import { Field } from "./ui";
import {
  statuses,
  type Data,
  type Customer,
  type Service,
  type Appointment,
} from "@/types";
import { endTime, money, today, timeLabel } from "@/lib/utils";
export type Values = Record<string, unknown>;
type Props<T> = {
  initial?: T;
  onSave: (v: Values) => Promise<void>;
  onClose: () => void;
};
function useForm<T>(props: Props<T>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return {
    busy,
    error,
    submit: async (
      e: React.FormEvent<HTMLFormElement>,
      transform?: (v: Values) => Values,
    ) => {
      e.preventDefault();
      setError("");
      setBusy(true);
      try {
        const v = Object.fromEntries(new FormData(e.currentTarget));
        await props.onSave(transform ? transform(v) : v);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Unable to save. Please try again.",
        );
      } finally {
        setBusy(false);
      }
    },
  };
}
function Footer({
  busy,
  error,
  onClose,
}: {
  busy: boolean;
  error: string;
  onClose: () => void;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="error form-error">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </>
  );
}
export function CustomerForm(props: Props<Customer>) {
  const f = useForm(props),
    v = props.initial;
  return (
    <form
      onSubmit={(e) =>
        f.submit(e, (x) => ({ ...x, date_of_birth: x.date_of_birth || null }))
      }
    >
      <div className="form-grid">
        <Field label="Full name *">
          <input
            name="full_name"
            required
            pattern=".*\S.*"
            defaultValue={v?.full_name}
            placeholder="Customer’s full name"
          />
        </Field>
        <Field label="Mobile number *">
          <input
            name="phone"
            type="tel"
            required
            pattern=".*\S.*"
            defaultValue={v?.phone}
            placeholder="077 123 4567"
          />
        </Field>
        <Field label="Email">
          <input name="email" type="email" defaultValue={v?.email} />
        </Field>
        <Field label="Date of birth">
          <input
            name="date_of_birth"
            type="date"
            max={today()}
            defaultValue={v?.date_of_birth || ""}
          />
        </Field>
        <Field label="Gender">
          <select name="gender" defaultValue={v?.gender || ""}>
            <option value="">Prefer not to say</option>
            {["Female", "Male", "Other"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Address">
          <input name="address" defaultValue={v?.address} />
        </Field>
      </div>
      <Field label="Notes">
        <textarea
          name="notes"
          defaultValue={v?.notes}
          placeholder="Preferences or helpful information…"
        />
      </Field>
      <Footer {...f} onClose={props.onClose} />
    </form>
  );
}
export function ServiceForm(props: Props<Service>) {
  const f = useForm(props),
    v = props.initial;
  return (
    <form
      onSubmit={(e) =>
        f.submit(e, (x) => ({
          ...x,
          duration_minutes: Number(x.duration_minutes),
          price: Number(x.price),
          is_active: x.is_active === "true",
        }))
      }
    >
      <div className="form-grid">
        <Field label="Service name *">
          <input name="name" required pattern=".*\S.*" defaultValue={v?.name} />
        </Field>
        <Field label="Category *">
          <input name="category" required defaultValue={v?.category} />
        </Field>
        <Field label="Duration (minutes) *">
          <input
            name="duration_minutes"
            type="number"
            min="1"
            max="720"
            required
            defaultValue={v?.duration_minutes || 60}
          />
        </Field>
        <Field label="Price (LKR) *">
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={v?.price ?? 0}
          />
        </Field>
        <Field label="Availability">
          <select name="is_active" defaultValue={String(v?.is_active ?? true)}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </Field>
      </div>
      <Field label="Description">
        <textarea name="description" defaultValue={v?.description} />
      </Field>
      <Footer {...f} onClose={props.onClose} />
    </form>
  );
}
export function AppointmentForm(
  props: Props<Appointment> & {
    data: Data;
    customerId?: string;
    date?: string;
    quickCustomer: (v: Values) => Promise<string>;
  },
) {
  const f = useForm(props),
    v = props.initial;
  const [service, setService] = useState(v?.service_id || "");
  const [time, setTime] = useState(v?.start_time.slice(0, 5) || "09:00");
  const [customer, setCustomer] = useState(
    v?.customer_id || props.customerId || "",
  );
  const [quick, setQuick] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const s = props.data.services.find((s) => s.id === service);
  const keepExistingEnd =
    v && service === v.service_id && time === v.start_time.slice(0, 5);
  let end = "";
  try {
    end = keepExistingEnd
      ? v.end_time.slice(0, 5)
      : s
        ? endTime(time, s.duration_minutes)
        : "";
  } catch {}
  return (
    <form
      onSubmit={(e) =>
        f.submit(e, (x) => ({
          ...x,
          customer_id: customer,
          service_id: service,
          start_time: time,
          end_time: keepExistingEnd
            ? v.end_time.slice(0, 5)
            : s
              ? endTime(time, s.duration_minutes)
              : "",
        }))
      }
    >
      <Field label="Customer *">
        <select
          name="customer_id"
          required
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        >
          <option value="">Select a customer</option>
          {props.data.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name} · {c.phone}
            </option>
          ))}
        </select>
      </Field>
      <button
        type="button"
        className="text-button quick-link"
        onClick={() => setQuick(!quick)}
      >
        + Add a new customer
      </button>
      {quick && (
        <div className="quick-customer">
          <Field label="Full name">
            <input
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
            />
          </Field>
          <Field label="Mobile number">
            <input
              type="tel"
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
            />
          </Field>
          <button
            type="button"
            disabled={f.busy || !quickName.trim() || !quickPhone.trim()}
            onClick={async () => {
              const id = await props.quickCustomer({
                full_name: quickName.trim(),
                phone: quickPhone.trim(),
                email: "",
                date_of_birth: null,
                gender: "",
                address: "",
                notes: "",
              });
              if (id) {
                setCustomer(id);
                setQuick(false);
              }
            }}
          >
            Add customer
          </button>
        </div>
      )}
      <Field label="Service *">
        <select
          name="service_id"
          required
          value={service}
          onChange={(e) => setService(e.target.value)}
        >
          <option value="">Select a treatment</option>
          {props.data.services
            .filter((s) => s.is_active || s.id === v?.service_id)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </Field>
      {s && (
        <div className="service-summary">
          <span>{s.duration_minutes} minutes</span>
          <strong>{money(s.price)}</strong>
          <span>
            {end ? `Ends at ${timeLabel(end)}` : "Must finish before midnight"}
          </span>
        </div>
      )}
      <div className="form-grid">
        <Field label="Appointment date *">
          <input
            name="appointment_date"
            type="date"
            required
            defaultValue={v?.appointment_date || props.date || today()}
          />
        </Field>
        <Field label="Start time *">
          <input
            name="start_time"
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Status">
        <select name="status" defaultValue={v?.status || "Confirmed"}>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Notes">
        <textarea
          name="notes"
          defaultValue={v?.notes}
          placeholder="Anything we should know before the visit…"
        />
      </Field>
      <Footer {...f} onClose={props.onClose} />
    </form>
  );
}
