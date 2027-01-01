import { RotateCcw } from "lucide-react";
import type {
  MapFilterOptionsResponse,
  MapFilterState,
} from "../../types/api";
import { Button } from "../ui/Button";

export interface MapLayerVisibility {
  showChoropleth: boolean;
  showMarkers: boolean;
  showDensity: boolean;
  showHotspots: boolean;
}

function formatLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function SelectField({
  id,
  label,
  value,
  options,
  disabled,
  formatOption,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  disabled?: boolean;
  formatOption?: (value: string) => string;
  onChange: (value: string) => void;
}) {
  const empty = options.length === 0;
  return (
    <div className="min-w-[130px] flex-1">
      <label
        htmlFor={id}
        className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-navy-500"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled || empty}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full border border-surface-line bg-surface px-2.5 py-2 text-xs text-navy-900 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-navy-500 sm:text-sm"
      >
        <option value="">
          {empty ? "No options" : `All ${label.toLowerCase()}s`}
        </option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {formatOption ? formatOption(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}

export function MapFilters({
  filters,
  options,
  layers,
  loading,
  choroplethYears,
  choroplethYear,
  choroplethLoading,
  onChangeFilters,
  onResetFilters,
  onChangeLayers,
  onChangeChoroplethYear,
}: {
  filters: MapFilterState;
  options: MapFilterOptionsResponse | null;
  layers: MapLayerVisibility;
  loading: boolean;
  choroplethYears: number[];
  choroplethYear: number | null;
  choroplethLoading: boolean;
  onChangeFilters: (next: MapFilterState) => void;
  onResetFilters: () => void;
  onChangeLayers: (next: MapLayerVisibility) => void;
  onChangeChoroplethYear: (year: number) => void;
}) {
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="border border-surface-line bg-surface">
      <div className="flex flex-wrap items-end gap-3 px-5 py-4">
        <SelectField
          id="map-country"
          label="Country"
          value={filters.country}
          options={options?.countries ?? []}
          disabled={loading}
          onChange={(country) =>
            onChangeFilters({
              country,
              state: "",
              district: "",
              year: "",
              severity: "",
              category: "",
            })
          }
        />
        <SelectField
          id="map-state"
          label="State"
          value={filters.state}
          options={options?.states ?? []}
          disabled={loading}
          onChange={(state) =>
            onChangeFilters({
              ...filters,
              state,
              district: "",
              year: "",
              severity: "",
              category: "",
            })
          }
        />
        <SelectField
          id="map-district"
          label="District"
          value={filters.district}
          options={options?.districts ?? []}
          disabled={loading}
          onChange={(district) =>
            onChangeFilters({
              ...filters,
              district,
              year: "",
              severity: "",
              category: "",
            })
          }
        />
        <SelectField
          id="map-year"
          label="Year"
          value={filters.year}
          options={(options?.years ?? []).map(String)}
          disabled={loading}
          onChange={(year) => onChangeFilters({ ...filters, year })}
        />
        <SelectField
          id="map-severity"
          label="Severity"
          value={filters.severity}
          options={options?.severities ?? []}
          disabled={loading}
          formatOption={formatLabel}
          onChange={(severity) => onChangeFilters({ ...filters, severity })}
        />
        <SelectField
          id="map-category"
          label="Category"
          value={filters.category}
          options={options?.categories ?? []}
          disabled={loading}
          formatOption={formatLabel}
          onChange={(category) => onChangeFilters({ ...filters, category })}
        />

        <Button
          size="sm"
          variant="secondary"
          disabled={!hasFilters || loading}
          onClick={onResetFilters}
          className="h-[38px] shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset filters
        </Button>
      </div>

      {/* Layer toggle strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-surface-line bg-surface-canvas px-5 py-2.5 text-xs text-navy-700">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-navy-500">
          Map Layers
        </span>
        <label className="flex cursor-pointer items-center gap-2 font-medium text-navy-900">
          <input
            type="checkbox"
            checked={layers.showChoropleth}
            onChange={(e) =>
              onChangeLayers({ ...layers, showChoropleth: e.target.checked })
            }
            className="h-3.5 w-3.5 border-surface-line text-accent focus:ring-accent"
          />
          <span>State/UT annual statistics choropleth (2021–2024)</span>
        </label>
        {layers.showChoropleth && choroplethYears.length > 0 ? (
          <label className="flex items-center gap-1.5 text-xs text-navy-700">
            <span className="font-mono text-[10px] uppercase tracking-wider text-navy-500">
              Year
            </span>
            <select
              aria-label="Choropleth reporting year"
              value={choroplethYear ?? choroplethYears[choroplethYears.length - 1]}
              disabled={choroplethLoading}
              onChange={(e) => onChangeChoroplethYear(Number(e.target.value))}
              className="border border-surface-line bg-surface px-2 py-1 font-mono text-xs text-navy-900 focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {choroplethYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={layers.showMarkers}
            onChange={(e) =>
              onChangeLayers({ ...layers, showMarkers: e.target.checked })
            }
            className="h-3.5 w-3.5 border-surface-line text-accent focus:ring-accent"
          />
          <span>Clustered accident markers</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={layers.showDensity}
            onChange={(e) =>
              onChangeLayers({ ...layers, showDensity: e.target.checked })
            }
            className="h-3.5 w-3.5 border-surface-line text-accent focus:ring-accent"
          />
          <span>Accident density grid</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={layers.showHotspots}
            onChange={(e) =>
              onChangeLayers({ ...layers, showHotspots: e.target.checked })
            }
            className="h-3.5 w-3.5 border-surface-line text-accent focus:ring-accent"
          />
          <span>Identified hotspot boundaries</span>
        </label>
      </div>
    </div>
  );
}
