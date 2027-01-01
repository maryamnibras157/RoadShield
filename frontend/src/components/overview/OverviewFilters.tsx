import { RotateCcw } from "lucide-react";
import type {
  OverviewFilterOptionsResponse,
  OverviewFilterState,
} from "../../types/api";
import { Button } from "../ui/Button";

function formatOptionLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function FilterSelect({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
  formatLabel,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  disabled?: boolean;
  onChange: (value: string) => void;
  formatLabel?: (value: string) => string;
}) {
  const noOptions = options.length === 0;
  return (
    <div className="min-w-[140px] flex-1">
      <label
        htmlFor={id}
        className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled || noOptions}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full border border-surface-line bg-surface px-3 py-2 text-sm text-navy-900 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-navy-500"
      >
        <option value="">
          {noOptions ? "No verified incident data" : `All ${label.toLowerCase()}s`}
        </option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {formatLabel ? formatLabel(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}

export function OverviewFilters({
  filters,
  options,
  loading,
  onChange,
  onReset,
}: {
  filters: OverviewFilterState;
  options: OverviewFilterOptionsResponse | null;
  loading: boolean;
  onChange: (next: OverviewFilterState) => void;
  onReset: () => void;
}) {
  const hasActiveFilter = Object.values(filters).some(Boolean);

  return (
    <div className="border border-surface-line bg-surface px-5 py-4">
      <p className="mb-3 text-xs text-navy-600">
        These filters apply only to verified incident-level records in{" "}
        <span className="font-mono text-[11px]">accident_records</span>.
        Verified MoRTH State/UT annual statistics (2021–2024) have separate
        selectors below.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          id="filter-country"
          label="Country"
          value={filters.country}
          options={options?.countries ?? []}
          disabled={loading}
          onChange={(country) =>
            onChange({
              country,
              state: "",
              district: "",
              year: "",
              severity: "",
            })
          }
        />
        <FilterSelect
          id="filter-state"
          label="State"
          value={filters.state}
          options={options?.states ?? []}
          disabled={loading}
          onChange={(state) =>
            onChange({
              ...filters,
              state,
              district: "",
              year: "",
              severity: "",
            })
          }
        />
        <FilterSelect
          id="filter-district"
          label="District"
          value={filters.district}
          options={options?.districts ?? []}
          disabled={loading}
          onChange={(district) =>
            onChange({
              ...filters,
              district,
              year: "",
              severity: "",
            })
          }
        />
        <FilterSelect
          id="filter-year"
          label="Year"
          value={filters.year}
          options={(options?.years ?? []).map(String)}
          disabled={loading}
          onChange={(year) => onChange({ ...filters, year })}
        />
        <FilterSelect
          id="filter-severity"
          label="Severity"
          value={filters.severity}
          options={options?.severities ?? []}
          disabled={loading}
          formatLabel={formatOptionLabel}
          onChange={(severity) => onChange({ ...filters, severity })}
        />

        <Button
          size="sm"
          variant="secondary"
          onClick={onReset}
          disabled={!hasActiveFilter || loading}
          className="h-[38px] shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </Button>
      </div>
    </div>
  );
}
