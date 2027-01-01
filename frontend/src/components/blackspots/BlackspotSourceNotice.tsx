import { ExternalLink } from "lucide-react";
import type { BlackspotSourceMeta } from "../../types/api";
import { Alert } from "../ui/Alert";

export function BlackspotSourceNotice({
  source,
  unreportedNote,
}: {
  source: BlackspotSourceMeta;
  unreportedNote?: string;
}) {
  return (
    <Alert tone="info" title={source.name}>
      <div className="space-y-1.5 text-xs leading-relaxed">
        <p>
          <strong>Agency:</strong> {source.source_agency} &middot;{" "}
          <strong>Original title:</strong>{" "}
          {source.original_title ?? "Not recorded"} &middot;{" "}
          <strong>Publication year:</strong>{" "}
          {source.publication_year ?? "N/A"} &middot;{" "}
          <strong>Assessment period:</strong> {source.assessment_period}
        </p>
        <p>
          <strong>Official source:</strong>{" "}
          {source.source_url ? (
            <a
              href={source.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              {source.source_url}
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ) : (
            <span className="text-navy-500">Not recorded</span>
          )}
        </p>
        {source.sha256_checksum ? (
          <p className="font-mono text-[11px] text-navy-600 break-all">
            <strong>SHA-256:</strong> {source.sha256_checksum}
          </p>
        ) : null}
        <p>{source.disclaimer}</p>
        {unreportedNote ? (
          <p className="text-navy-600">{unreportedNote}</p>
        ) : null}
      </div>
    </Alert>
  );
}
