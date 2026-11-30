import React from "react";

export default function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading overview">
      {/* Desktop skeleton */}
      <div className="hidden lg:block space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-8 w-80 rounded" />
            <div className="skeleton h-3 w-96 rounded" />
          </div>
          <div className="skeleton h-10 w-40 rounded-xl" />
        </div>

        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>

        <div className="skeleton h-64 w-full rounded-3xl" />

        <div className="space-y-3">
          <div className="skeleton h-5 w-56 rounded" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6">
          <div className="skeleton h-72 rounded-2xl col-span-2" />
          <div className="skeleton h-72 rounded-2xl" />
        </div>
      </div>

      {/* Mobile/tablet skeleton */}
      <div className="lg:hidden space-y-5 pb-24" aria-hidden>
        <div className="skeleton h-44 sm:h-52 w-full rounded-3xl" />
        <div className="grid grid-cols-2 gap-3">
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
    </div>
  );
}
