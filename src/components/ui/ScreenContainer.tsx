import React from "react";

interface ScreenContainerProps {
  children: React.ReactNode;
}

export function ScreenContainer({ children }: ScreenContainerProps) {
  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 flock-screen-bottom-safe lg:pb-10 flex flex-col gap-4">
      {children}
    </div>
  );
}
