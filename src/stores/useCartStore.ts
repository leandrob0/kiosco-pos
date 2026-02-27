import { create } from "zustand";
import type { Product } from "../lib/tauri";

export interface CartItem {
    product: Product;
    quantity: number;
}

interface CartState {
    items: CartItem[];
    customerId: string | null;
    isFiado: boolean;

    // Actions
    addItem: (product: Product) => void;
    removeItem: (productId: string) => void;
    updateQuantity: (productId: string, quantity: number) => void;
    incrementQuantity: (productId: string) => void;
    decrementQuantity: (productId: string) => void;
    setCustomer: (customerId: string | null) => void;
    setFiado: (isFiado: boolean) => void;
    clear: () => void;

    // Computed
    getSubtotal: () => number;
    getIvaTotal: () => number;
    getTotal: () => number;
    getItemCount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
    items: [],
    customerId: null,
    isFiado: false,

    addItem: (product: Product) => {
        set((state) => {
            const existing = state.items.find((i) => i.product.id === product.id);
            if (existing) {
                return {
                    items: state.items.map((i) =>
                        i.product.id === product.id
                            ? { ...i, quantity: i.quantity + 1 }
                            : i
                    ),
                };
            }
            return { items: [...state.items, { product, quantity: 1 }] };
        });
    },

    removeItem: (productId: string) => {
        set((state) => ({
            items: state.items.filter((i) => i.product.id !== productId),
        }));
    },

    updateQuantity: (productId: string, quantity: number) => {
        if (quantity <= 0) {
            get().removeItem(productId);
            return;
        }
        set((state) => ({
            items: state.items.map((i) =>
                i.product.id === productId ? { ...i, quantity } : i
            ),
        }));
    },

    incrementQuantity: (productId: string) => {
        set((state) => ({
            items: state.items.map((i) =>
                i.product.id === productId ? { ...i, quantity: i.quantity + 1 } : i
            ),
        }));
    },

    decrementQuantity: (productId: string) => {
        const item = get().items.find((i) => i.product.id === productId);
        if (item && item.quantity <= 1) {
            get().removeItem(productId);
        } else {
            set((state) => ({
                items: state.items.map((i) =>
                    i.product.id === productId ? { ...i, quantity: i.quantity - 1 } : i
                ),
            }));
        }
    },

    setCustomer: (customerId) => set({ customerId }),
    setFiado: (isFiado) => set({ isFiado }),
    clear: () => set({ items: [], customerId: null, isFiado: false }),

    getSubtotal: () => {
        return get().items.reduce((sum, item) => {
            const price = parseFloat(item.product.sell_price) || 0;
            return sum + price * item.quantity;
        }, 0);
    },

    getIvaTotal: () => {
        return get().items.reduce((sum, item) => {
            const price = parseFloat(item.product.sell_price) || 0;
            const rate = parseFloat(item.product.iva_rate) || 0;
            return sum + (price * item.quantity * rate) / 100;
        }, 0);
    },

    getTotal: () => {
        return get().getSubtotal() + get().getIvaTotal();
    },

    getItemCount: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
    },
}));
