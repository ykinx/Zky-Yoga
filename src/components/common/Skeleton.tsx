import React, { useEffect, useRef, useState } from "react";

interface SkeletonProps {
  className?: string;
}

const SKELETON_DELAY_MS = 200;
const SKELETON_FLOOR_MS = 200;

export function useDelayedSkeleton(isLoading: boolean): boolean {
  const [isVisible, setIsVisible] = useState(false);
  const visibleAt = useRef<number | null>(null);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;

    if (isLoading) {
      if (visibleAt.current !== null) return;
      timeout = setTimeout(() => {
        visibleAt.current = Date.now();
        setIsVisible(true);
      }, SKELETON_DELAY_MS);
    } else if (visibleAt.current !== null) {
      const remaining = Math.max(0, SKELETON_FLOOR_MS - (Date.now() - visibleAt.current));
      timeout = setTimeout(() => {
        visibleAt.current = null;
        setIsVisible(false);
      }, remaining);
    }

    return () => {
      if (timeout !== undefined) clearTimeout(timeout);
    };
  }, [isLoading]);

  return isVisible;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`rounded-md bg-prana-sand/45 animate-[pulse_2s_ease-in-out_1s_infinite] motion-reduce:animate-none ${className}`}
  />
);
