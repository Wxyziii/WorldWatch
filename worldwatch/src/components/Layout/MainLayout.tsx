"use client";

import { PropsWithChildren } from "react";
import { Sidebar } from "@/components/UI/Sidebar";
import { SearchBar } from "@/components/UI/SearchBar";
import { InfoPanel } from "@/components/UI/InfoPanel";
import { Timeline } from "@/components/UI/Timeline";

export function MainLayout({ children }: PropsWithChildren) {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-dark-bg text-dark-text">
      <Sidebar />
      <SearchBar />
      <InfoPanel />
      <main className="h-full w-full pb-10">{children}</main>
      <Timeline />
    </div>
  );
}

