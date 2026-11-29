export const statuses = [
  "Pending",
  "Confirmed",
  "Arrived",
  "In Progress",
  "Completed",
  "Cancelled",
  "No Show",
] as const;
export type Status = (typeof statuses)[number];
export interface RecordBase {
  id: string;
  created_at: string;
  updated_at: string;
}
export interface Customer extends RecordBase {
  full_name: string;
  phone: string;
  email: string;
  date_of_birth: string | null;
  gender: string;
  address: string;
  notes: string;
}
export interface Service extends RecordBase {
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  is_active: boolean;
}
export interface Product extends RecordBase {
  name: string;
  price: number;
  is_active: boolean;
}
export interface Appointment extends RecordBase {
  customer_id: string | null;
  service_id: string | null;
  items?: AppointmentItem[];
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: Status;
  notes: string;
}
export interface AppointmentItem {
  kind: "treatment" | "product";
  service_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  duration_minutes: number;
}
export interface Settings extends RecordBase {
  business_name: string;
  phone: string;
  email: string;
  address: string;
}
export interface Data {
  products: Product[];
  customers: Customer[];
  services: Service[];
  appointments: Appointment[];
  business_settings: Settings[];
}
export type Table = keyof Data;
