import { cn } from "@/lib/utils";

export type Series = { key: string; name: string; colorClass: string; swatchClass: string };
export type ColumnDatum = { label: string; values: Record<string, number> };

/** Rounds the axis max up to a "nice" number so gridlines land on readable values. */
export function niceMax(value: number) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find(s => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

function compact(value: number) {
  return new Intl.NumberFormat("en-KE", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function Legend({ series }: { series: Series[] }) {
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{series.map(s => <li key={s.key} className="flex items-center gap-1.5"><span aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-sm", s.swatchClass)} />{s.name}</li>)}</ul>;
}

/**
 * Stacked column chart in HTML/CSS (resizes without clipping). Hover/focus shows exact values;
 * a visually hidden table provides the same data to assistive technology.
 */
export function StackedColumnChart({ data, series, format, caption }: { data: ColumnDatum[]; series: Series[]; format: (n: number) => string; caption: string }) {
  const totals = data.map(d => series.reduce((sum, s) => sum + (d.values[s.key] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  return <figure className="m-0">
    <div className="flex gap-3" aria-hidden="true">
      <div className="flex h-56 flex-col justify-between pb-6 text-right text-[11px] text-subtle tabular-nums">{ticks.map(t => <span key={t} className="-translate-y-1/2 leading-none">{compact(max * t)}</span>)}</div>
      <div className="relative flex-1">
        <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">{ticks.map(t => <div key={t} className="border-t border-dashed border-line" />)}</div>
        <div className="relative flex h-56 items-end gap-2 sm:gap-4">
          {data.map((d, i) => <div key={d.label} className="group relative flex h-full flex-1 flex-col items-center justify-end">
            <div className="flex w-full max-w-[44px] flex-1 flex-col justify-end pb-6">
              <div className="flex flex-col-reverse overflow-hidden rounded-t-md" style={{ height: `${(totals[i] / max) * 100}%` }}>
                {series.map(s => { const v = d.values[s.key] ?? 0; return v > 0 ? <div key={s.key} className={s.colorClass} style={{ height: `${(v / (totals[i] || 1)) * 100}%` }} /> : null; })}
              </div>
            </div>
            <span className="absolute bottom-0 text-[11px] text-muted">{d.label}</span>
            <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden min-w-[150px] rounded-lg border border-line bg-surface p-2.5 text-xs shadow-pop group-hover:block">
              <p className="mb-1 font-semibold text-ink">{d.label}</p>
              {series.map(s => <p key={s.key} className="flex justify-between gap-3 text-muted"><span>{s.name}</span><span className="tabular-nums text-ink">{format(d.values[s.key] ?? 0)}</span></p>)}
              <p className="mt-1 flex justify-between gap-3 border-t border-line pt-1 font-semibold text-ink"><span>Total</span><span className="tabular-nums">{format(totals[i])}</span></p>
            </div>
          </div>)}
        </div>
      </div>
    </div>
    {/* sr-only on a wrapper: tables ignore the 1px width and would widen the page. */}
    <div className="sr-only"><table><caption>{caption}</caption><thead><tr><th scope="col">Period</th>{series.map(s => <th key={s.key} scope="col">{s.name}</th>)}<th scope="col">Total</th></tr></thead>
      <tbody>{data.map((d, i) => <tr key={d.label}><th scope="row">{d.label}</th>{series.map(s => <td key={s.key}>{format(d.values[s.key] ?? 0)}</td>)}<td>{format(totals[i])}</td></tr>)}</tbody></table></div>
  </figure>;
}

export type Slice = { name: string; value: number; strokeClass: string; swatchClass: string };

/** Donut chart with a legend listing values and shares (so color is never the only cue). */
export function DonutChart({ slices, total, format, centerLabel }: { slices: Slice[]; total: number; format: (n: number) => string; centerLabel: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const offsets = slices.reduce<number[]>((acc, s, i) => [...acc, (acc[i - 1] ?? 0) + (i ? slices[i - 1].value : 0)], []);
  // Container query: stack the legend under the donut whenever the card itself is narrow.
  return <div className="@container"><div className="flex flex-col items-center gap-6 @md:flex-row">
    <div className="relative h-44 w-44 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={`${centerLabel}: ${format(total)}`}>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="12" className="stroke-surface-sunken" />
        {total > 0 && slices.map((s, i) => <circle key={s.name} cx="50" cy="50" r={r} fill="none" strokeWidth="12" className={s.strokeClass}
          strokeDasharray={`${(s.value / total) * c} ${c}`} strokeDashoffset={-(offsets[i] / total) * c}><title>{`${s.name}: ${format(s.value)}`}</title></circle>)}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center"><span className="text-xs text-muted">{centerLabel}</span><span className="max-w-[110px] truncate text-sm font-bold text-ink tabular-nums">{format(total)}</span></div>
    </div>
    <ul className="w-full space-y-2.5 text-sm">{slices.map(s => <li key={s.name} className="flex items-center gap-2.5">
      <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-sm", s.swatchClass)} />
      <span className="min-w-0 flex-1 truncate text-muted" title={s.name}>{s.name}</span>
      <span className="font-medium text-ink tabular-nums">{format(s.value)}</span>
      <span className="w-12 text-right text-xs text-subtle tabular-nums">{total ? `${((s.value / total) * 100).toFixed(0)}%` : "0%"}</span>
    </li>)}</ul>
  </div></div>;
}
