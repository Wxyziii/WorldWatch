import { create } from "zustand";

interface UIStore {
  sidebarOpen: boolean;
  infoPanelOpen: boolean;
  timelineOpen: boolean;
  searchOpen: boolean;
  toggleSidebar: () => void;
  toggleInfoPanel: () => void;
  toggleTimeline: () => void;
  setSearchOpen: (open: boolean) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: true,
  infoPanelOpen: true,
  timelineOpen: true,
  searchOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleInfoPanel: () => set((s) => ({ infoPanelOpen: !s.infoPanelOpen })),
  toggleTimeline: () => set((s) => ({ timelineOpen: !s.timelineOpen })),
  setSearchOpen: (open) => set({ searchOpen: open }),
}));

