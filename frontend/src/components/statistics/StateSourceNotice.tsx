import { ExternalLink } from "lucide-react";
import type { StatisticsSourceMeta } from "../../types/api";
import { Alert } from "../ui/Alert";

export function StateSourceNotice({
  source,
}: {
  source: StatisticsSourceMeta;
}) {
  const hasYearInName =
    source.publication_year !== null &&
    source.name.includes(String(source.publication_year));
  const title =
    source.publication_year && !hasYearInName
      ? `${source.name} (${source.publication_year})`
      : source.name;

  return (
    <Alert tone="info" title={title}>
      <div className="space-y-1.5 text-xs leading-relaxed">
        <p>
          <strong>Source:</strong> {source.source_agency}
          {source.source_url ? (
            <>
              {" "}
              &mdash;{" "}
              <a
                href={source.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
              >
                Original source
                <ExternalLink className="h-3 w-3" />
              </a>
            </>
          ) : (
            <span className="text-navy-500"> (source URL not recorded)</span>
          )}
        </p>
        <p>{source.disclaimer}</p>
        <p className="text-navy-600">
          <strong>Unavailable in this dataset:</strong>{" "}
          {source.unavailable_metrics
            .map((m) => m.replace(/_/g, " "))
            .join(", ")}
          .
        </p>
      </div>
    </Alert>
  );
}
