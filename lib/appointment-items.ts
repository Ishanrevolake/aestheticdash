import type { Appointment, AppointmentItem, Service } from "@/types";

export function appointmentItems(
  a: Appointment,
  services: Service[],
): AppointmentItem[] {
  if (a.items?.length) return a.items;
  const service = services.find((s) => s.id === a.service_id);
  return service
    ? [
        {
          kind: "treatment",
          service_id: service.id,
          name: service.name,
          quantity: 1,
          unit_price: Number(service.price),
          duration_minutes: service.duration_minutes,
        },
      ]
    : [];
}
export const itemsTotal = (items: AppointmentItem[]) =>
  Math.round(
    items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) * 100,
  ) / 100;
export const itemsDuration = (items: AppointmentItem[]) =>
  items.reduce(
    (sum, item) =>
      sum +
      (item.kind === "treatment" ? item.duration_minutes * item.quantity : 0),
    0,
  );
export const itemsLabel = (items: AppointmentItem[]) =>
  items
    .map(
      (item) => `${item.name}${item.quantity > 1 ? ` × ${item.quantity}` : ""}`,
    )
    .join(", ");
