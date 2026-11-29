"use client";
import { useState } from "react";
import { Field } from "./ui";
import {
  statuses,
  type Data,
  type Customer,
  type Service,
  type Product,
  type Appointment,
  type AppointmentItem,
} from "@/types";
import { endTime, money, today, timeLabel } from "@/lib/utils";
import {
  appointmentItems,
  itemsTotal,
  itemsDuration,
} from "@/lib/appointment-items";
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
  const [items, setItems] = useState<AppointmentItem[]>(
    v ? appointmentItems(v, props.data.services) : [],
  );
  const [visitStatus, setVisitStatus] = useState(v?.status || "Confirmed");
  const [productOnly, setProductOnly] = useState(!!v && !v.service_id);
  function updateItem(index: number, patch: Partial<AppointmentItem>) {
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  const [time, setTime] = useState(v?.start_time.slice(0, 5) || "09:00");
  const [customer, setCustomer] = useState(
    v?.customer_id || props.customerId || "",
  );
  const [quick, setQuick] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const duration = itemsDuration(items);
  let end = "";
  try {
    end = endTime(time, duration);
  } catch {}
  return (
    <form
      onSubmit={(e) =>
        f.submit(e, (x) => {
          if (!items.length)
            throw new Error("Add at least one treatment or product.");
          if (!productOnly && !items.some((item) => item.kind === "treatment"))
            throw new Error("Add a treatment or choose Product sale only.");
          return {
            ...x,
            customer_id: customer || null,
            service_id:
              items.find((item) => item.kind === "treatment")?.service_id ||
              null,
            items,
            start_time: time,
            end_time: endTime(time, duration),
          };
        })
      }
    >
      <Field label={productOnly ? "Customer" : "Customer *"}>
        <select
          name="customer_id"
          required={!productOnly}
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        >
          <option value="">
            {productOnly ? "Walk-in customer" : "Select a customer"}
          </option>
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
      <Field label="Visit type">
        <select
          value={productOnly ? "sale" : "treatment"}
          onChange={(e) => {
            const sale = e.target.value === "sale";
            setProductOnly(sale);
            if (!v) setVisitStatus(sale ? "Completed" : "Confirmed");
            if (sale)
              setItems((current) =>
                current.filter((item) => item.kind === "product"),
              );
          }}
        >
          <option value="treatment">
            Treatment appointment with optional products
          </option>
          <option value="sale">Product sale only</option>
        </select>
      </Field>
      {(["treatment", "product"] as const)
        .filter((kind) => !productOnly || kind === "product")
        .map((kind) => (
          <section className="visit-section" key={kind}>
            <div className="visit-section-heading">
              <h3>{kind === "treatment" ? "Treatments" : "Products"}</h3>
              <span>
                {items.filter((item) => item.kind === kind).length} added
              </span>
            </div>
            <Field
              label={kind === "treatment" ? "Add a treatment" : "Add a product"}
            >
              <select
                value=""
                onChange={(e) => {
                  const selected = (
                    kind === "treatment"
                      ? props.data.services
                      : props.data.products
                  ).find((entry) => entry.id === e.target.value);
                  if (!selected) return;
                  setItems((current) => [
                    ...current,
                    {
                      kind,
                      service_id: kind === "treatment" ? selected.id : null,
                      name: selected.name,
                      quantity: 1,
                      unit_price: Number(selected.price),
                      duration_minutes:
                        "duration_minutes" in selected
                          ? Number(selected.duration_minutes)
                          : 0,
                    },
                  ]);
                }}
              >
                <option value="">
                  {kind === "treatment" ? "Select treatment" : "Select product"}
                </option>
                {(kind === "treatment"
                  ? props.data.services
                  : props.data.products
                )
                  .filter((entry) => entry.is_active)
                  .map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} - {money(entry.price)}
                    </option>
                  ))}
              </select>
            </Field>
            {kind === "product" &&
              !props.data.products.some((p) => p.is_active) && (
                <p className="muted">
                  Add active products in the Products section first.
                </p>
              )}
            {items.map((item, i) =>
              item.kind !== kind ? null : (
                <div className="visit-item" key={i}>
                  <div className="visit-item-heading">
                    <div>
                      <strong>{item.name}</strong>
                      {kind === "treatment" && (
                        <small>
                          {item.duration_minutes * item.quantity} minutes
                        </small>
                      )}
                    </div>
                    <button
                      className="text-button"
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() =>
                        setItems((current) =>
                          current.filter((_, index) => index !== i),
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                  <div className="visit-item-fields">
                    <Field label="Quantity">
                      <input
                        aria-label={`Item ${i + 1} quantity`}
                        type="number"
                        min="1"
                        max="999"
                        step="1"
                        required
                        value={item.quantity}
                        onFocus={(e) => e.target.select()}
                        onBlur={(e) => {
                          e.target.value = String(item.quantity);
                        }}
                        onChange={(e) =>
                          updateItem(i, { quantity: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label="Unit price (LKR)">
                      <input
                        aria-label={`Item ${i + 1} price`}
                        type="number"
                        min="0"
                        max="9999999999"
                        step="0.01"
                        required
                        value={item.unit_price}
                        onFocus={(e) => e.target.select()}
                        onBlur={(e) => {
                          e.target.value = String(item.unit_price);
                        }}
                        placeholder="0.00"
                        onChange={(e) =>
                          updateItem(i, { unit_price: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <div className="visit-line-total">
                      <small>Subtotal</small>
                      <strong>{money(itemsTotal([item]))}</strong>
                    </div>
                  </div>
                </div>
              ),
            )}
          </section>
        ))}
      <div className="service-summary">
        <span>
          {duration
            ? `${duration} minutes`
            : "Product sale - no treatment time reserved"}
        </span>
        <strong>Total: {money(itemsTotal(items))}</strong>
        {duration > 0 && (
          <span>
            {end ? `Ends at ${timeLabel(end)}` : "Must finish before midnight"}
          </span>
        )}
      </div>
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
        <select
          name="status"
          value={visitStatus}
          onChange={(e) => setVisitStatus(e.target.value as typeof visitStatus)}
        >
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

export function ProductForm(props: Props<Product>) {
  const f = useForm(props),
    v = props.initial;
  return (
    <form
      onSubmit={(e) =>
        f.submit(e, (x) => ({
          ...x,
          name: String(x.name).trim(),
          price: Number(x.price),
          is_active: x.is_active === "true",
        }))
      }
    >
      <Field label="Product name *">
        <input
          name="name"
          required
          maxLength={200}
          pattern=".*\S.*"
          defaultValue={v?.name}
        />
      </Field>
      <Field label="Price (LKR) *">
        <input
          name="price"
          type="number"
          required
          min="0"
          max="9999999999"
          step="0.01"
          defaultValue={v?.price}
        />
      </Field>
      <Field label="Availability">
        <select name="is_active" defaultValue={String(v?.is_active ?? true)}>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </Field>
      <Footer {...f} onClose={props.onClose} />
    </form>
  );
}
