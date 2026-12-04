export function Notice({ children, kind = "info" }: { children: React.ReactNode; kind?: "info" | "success" | "error" }) {
  const styles = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    success: "border-green-200 bg-green-50 text-green-900",
    error: "border-red-200 bg-red-50 text-red-900",
  };
  return <div role={kind === "error" ? "alert" : "status"} className={`mb-5 rounded-xl border px-4 py-3 text-sm ${styles[kind]}`}>{children}</div>;
}
