import "./style.css";
export const metadata = {
  title: "PNHD · Сквозная аналитика",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
