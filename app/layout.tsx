import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Aesthetic by Vinu",
  icons: { icon: "/vinu-logo.jpg", apple: "/vinu-logo.jpg" },
  description:
    "A considered space for exceptional care. Appointment and customer management.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('vinu-theme');document.documentElement.dataset.theme=t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){}})()`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
