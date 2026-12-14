import type { Metadata } from "next";
import "./global.css";

export const metadata: Metadata = {
  title: "Valhalla TTT",
  icons: { icon: "/favicon.ico" },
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
