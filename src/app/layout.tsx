import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Valhalla TTT",
  description:
    "Event countdown, pull timer and rider rotation for Valhalla team time trials.",
};

const RootLayout = ({ children }: LayoutProps<"/">) => {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
};

export default RootLayout;
