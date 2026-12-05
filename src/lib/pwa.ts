import type { Metadata } from "next";

// Only the owner's pages link the manifest: a customer who saves a ticket page must keep opening that ticket.
export const ownerAppMetadata = (shopName: string): Metadata => ({
  title: shopName,
  manifest: "/app.webmanifest",
  appleWebApp: { capable: true, title: shopName, statusBarStyle: "black" },
});
