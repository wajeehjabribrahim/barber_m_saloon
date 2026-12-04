/** Typographic wordmark used wherever the shop name is shown. */
export default function Brand({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`display font-bold ${size === "lg" ? "text-3xl" : "text-xl"}`}>{name}</div>
      <div className="rule" />
    </div>
  );
}
