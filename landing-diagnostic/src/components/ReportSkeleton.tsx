"use client";

export default function ReportSkeleton() {
  return (
    <div className="report-skeleton" aria-hidden="true">
      <div className="report-skeleton__top">
        <div className="shimmer report-skeleton__score" />
        <div className="report-skeleton__dims">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="shimmer report-skeleton__dim" />
          ))}
        </div>
      </div>
      <div className="shimmer report-skeleton__line" />
      <div className="shimmer report-skeleton__line" />
      <div className="shimmer report-skeleton__line short" />
    </div>
  );
}