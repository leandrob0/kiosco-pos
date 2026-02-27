import { create } from "zustand";
import type { CashSession } from "../lib/tauri";

interface CajaState {
    activeSession: CashSession | null;
    isLoading: boolean;
    setActiveSession: (session: CashSession | null) => void;
    setLoading: (loading: boolean) => void;
}

export const useCajaStore = create<CajaState>((set) => ({
    activeSession: null,
    isLoading: true,
    setActiveSession: (session) => set({ activeSession: session, isLoading: false }),
    setLoading: (loading) => set({ isLoading: loading }),
}));
