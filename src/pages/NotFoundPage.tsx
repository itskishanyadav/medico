import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] px-4 py-12">
      <div className="ui-card w-full max-w-lg p-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF5F2] text-[#0D6E52]">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-5 font-data text-sm font-bold uppercase tracking-widest text-[#0D6E52]">
          Error 404
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#0F2744] sm:text-3xl">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The page URL you requested does not exist or may have moved. Use the links below to return to the public portal or admin console.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="ui-btn-primary text-xs">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link to="/admin/dashboard" className="ui-btn-secondary text-xs">
            <LayoutDashboard className="h-4 w-4 text-[#0D6E52]" aria-hidden="true" />
            <span>Admin Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
