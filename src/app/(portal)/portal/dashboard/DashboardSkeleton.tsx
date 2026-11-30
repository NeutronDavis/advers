import React from "react";

export default function DashboardSkeleton() {
  return (
    <div className="space-y-5 pb-24 md:pb-8" aria-busy="true" aria-label="Loading overview">
      <div className="skeleton h-44 sm:h-52 w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 md:hidden">
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-28 rounded-2xl" />
      </div>
      <div className="space-y-2.5">
        <div className="skeleton h-4 w-32 rounded" />
        <div className="flex gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="skeleton h-14 w-14 rounded-full" />
          ))}
        </div>
      </div>
      <div className="space-y-2.5">
        <div className="skeleton h-4 w-40 rounded" />
        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="skeleton h-[76px] rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="space-y-2.5">
        <div className="skeleton h-4 w-36 rounded" />
        <div className="skeleton h-40 w-full rounded-2xl" />
      </div>
    </div>
  );
}
