interface Props {
  label: string;
  detail?: string;
  value: string | null;
}

/** A labelled figure. Shows a dash when there is no value. */
export function StatCard({ label, detail, value }: Props) {
  return (
    <div className="bg-card flex flex-col justify-between rounded-xl border p-4 shadow-sm">
      <div>
        <p className="text-muted-foreground text-sm">{label}</p>
        {detail && <p className="text-muted-foreground text-xs">{detail}</p>}
      </div>
      <p
        className={`mt-1 text-2xl font-bold tabular-nums ${value == null ? "text-muted-foreground" : ""}`}
      >
        {value ?? "—"}
      </p>
    </div>
  );
}
