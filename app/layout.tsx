import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Aesthetic by Vinu",
  description:
    "A considered space for exceptional care. Appointment and customer management.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
