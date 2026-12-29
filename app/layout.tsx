import "./style.css";
export const metadata = { title: "Brainstorm | Independent Electronic Artist" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
