import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Dura-Pak Delivery Planner",
  description: "Delivery route planning for Emballages Dura-Pak Inc",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <nav className="bg-blue-700 text-white shadow-lg">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <Link href="/" className="text-xl font-bold">
                Dura-Pak Delivery Planner
              </Link>
              <div className="flex space-x-4">
                <Link href="/" className="hover:bg-blue-600 px-3 py-2 rounded-md text-sm font-medium">
                  Calendar
                </Link>
                <Link href="/customers" className="hover:bg-blue-600 px-3 py-2 rounded-md text-sm font-medium">
                  Customers
                </Link>
                <Link href="/settings" className="hover:bg-blue-600 px-3 py-2 rounded-md text-sm font-medium">
                  Settings
                </Link>
              </div>
            </div>
          </div>
        </nav>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
