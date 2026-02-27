/** Argentine IVA tax rates */
export const IVA_RATES = [
    { value: "0", label: "Exento (0%)" },
    { value: "10.5", label: "Reducido (10.5%)" },
    { value: "21", label: "General (21%)" },
    { value: "27", label: "Incrementado (27%)" },
] as const;

/** Payment method options */
export const PAYMENT_METHODS = [
    { value: "cash", label: "Efectivo", icon: "💵" },
    { value: "mercadopago", label: "Mercado Pago", icon: "📱" },
    { value: "transfer", label: "Transferencia", icon: "🏦" },
    { value: "card", label: "Tarjeta", icon: "💳" },
    { value: "fiado", label: "Fiado", icon: "📒" },
] as const;

/** POS keyboard shortcuts */
export const KEYBOARD_SHORTCUTS = {
    SEARCH: "F1",
    CHECKOUT: "F2",
    CUSTOMER_SEARCH: "F3",
    TOGGLE_FIADO: "F4",
    OPEN_CAJA: "F5",
    VOID_LAST_ITEM: "F8",
    REPRINT_RECEIPT: "F10",
    ADMIN_PANEL: "F12",
    CANCEL: "Escape",
    CONFIRM: "Enter",
    VOID_SALE: "ctrl+z",
} as const;

/** Rounding rule options for bulk price updates */
export const ROUNDING_RULES = [
    { value: "None", label: "Sin redondeo" },
    { value: "Nearest5", label: "Redondear a $5" },
    { value: "Nearest10", label: "Redondear a $10" },
] as const;

/** Scope options for bulk price updates */
export const PRICE_UPDATE_SCOPES = [
    { value: "all", label: "Todos los productos" },
    { value: "category", label: "Por categoría" },
    { value: "supplier", label: "Por proveedor" },
] as const;
