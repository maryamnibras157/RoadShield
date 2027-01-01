import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";

export function NotFoundPage() {
  return (
    <div className="border border-surface-line bg-surface p-10 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-accent">
        Error 404
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-navy-900">
        Page not found
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-navy-600">
        The address you opened does not match any section of RoadShield.
      </p>
      <div className="mt-6">
        <Link to="/">
          <Button variant="primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Overview
          </Button>
        </Link>
      </div>
    </div>
  );
}
