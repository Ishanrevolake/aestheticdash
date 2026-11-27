import type { Data, Status } from "@/types";
import { today, shiftDate, endTime } from "../../lib/utils";
export function seed(): Data {
  const base = {
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const customers = [
    "Ananya Perera",
    "Nethmi Fernando",
    "Shanali Silva",
    "Dinithi Jayawardena",
    "Amaya Wijesinghe",
    "Kavindi De Silva",
    "Yasara Gunawardena",
    "Tharushi Senanayake",
  ].map((full_name, i) => ({
    ...base,
    id: `customer-${i}`,
    full_name,
    phone: `077${1234567 + i * 12345}`,
    email: full_name.split(" ")[0].toLowerCase() + "@example.com",
    date_of_birth: null,
    gender: "",
    address: "Colombo, Sri Lanka",
    notes: "",
  }));
  const services = [
    ["Signature Hydrafacial", "Facials", 60, 8500],
    ["Skin Consultation", "Consultations", 30, 2000],
    ["Radiance Peel", "Skin treatments", 45, 6500],
    ["Classic Pedicure", "Nail care", 45, 3500],
    ["LED Light Therapy", "Skin treatments", 30, 4500],
    ["Deep Cleansing Facial", "Facials", 60, 5000],
  ].map(([name, category, duration_minutes, price], i) => ({
    ...base,
    id: `service-${i}`,
    name: String(name),
    category: String(category),
    duration_minutes: Number(duration_minutes),
    price: Number(price),
    is_active: true,
    description: "Thoughtfully tailored care for healthy, radiant skin.",
  }));
  const times = [
    "09:00",
    "10:00",
    "10:30",
    "11:15",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
  ];
  const st: Status[] = [
    "Completed",
    "Completed",
    "Arrived",
    "Confirmed",
    "Pending",
    "Confirmed",
    "Confirmed",
    "Cancelled",
  ];
  const appointments = Array.from({ length: 16 }, (_, i) => {
    const s = services[i % 6];
    return {
      ...base,
      id: `appointment-${i}`,
      customer_id: customers[i % 8].id,
      service_id: s.id,
      appointment_date:
        i < 8 ? today() : shiftDate(today(), 1 + Math.floor((i - 8) / 4)),
      start_time: times[i % 8],
      end_time: endTime(times[i % 8], s.duration_minutes),
      status: i < 8 ? st[i] : ("Confirmed" as Status),
      notes: "",
    };
  });
  return {
    customers,
    services,
    appointments,
    business_settings: [
      {
        ...base,
        id: "00000000-0000-0000-0000-000000000001",
        business_name: "Aesthetic by Vinu",
        phone: "+94 77 123 4567",
        email: "hello@aurea.lk",
        address: "Colombo, Sri Lanka",
      },
    ],
  };
}
