/**
 * Format a numeric string as Argentine Peso (ARS) currency.
 * Uses dot for thousands separator and comma for decimals.
 * Example: "1234.56" → "$1.234,56"
 */
export function formatARS(amount: string | number): string {
    const num = typeof amount === "string" ? parseFloat(amount) : amount;
    if (isNaN(num)) return "$0,00";

    return num.toLocaleString("es-AR", {
        style: "currency",
        currency: "ARS",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

/**
 * Format a date string to a human-readable format in Argentina timezone.
 * Example: "2024-01-15T10:30:00" → "15/01/2024 10:30"
 */
export function formatDate(dateStr: string): string {
    try {
        const date = new Date(dateStr);
        return date.toLocaleString("es-AR", {
            timeZone: "America/Argentina/Buenos_Aires",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return dateStr;
    }
}

/**
 * Format a date string to just the date portion.
 * Example: "2024-01-15T10:30:00" → "15/01/2024"
 */
export function formatDateShort(dateStr: string): string {
    try {
        const date = new Date(dateStr);
        return date.toLocaleDateString("es-AR", {
            timeZone: "America/Argentina/Buenos_Aires",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        });
    } catch {
        return dateStr;
    }
}

/**
 * Get today's date in YYYY-MM-DD format (for SQLite queries).
 */
export function todayISO(): string {
    const now = new Date();
    return now.toISOString().split("T")[0]!;
}

/**
 * Format a payment method key to a display label.
 */
export function formatPaymentMethod(method: string): string {
    const labels: Record<string, string> = {
        cash: "Efectivo",
        mercadopago: "Mercado Pago",
        transfer: "Transferencia",
        card: "Tarjeta",
        fiado: "Fiado",
    };
    return labels[method] ?? method;
}

/**
 * Format an IVA rate for display.
 */
export function formatIvaRate(rate: string): string {
    return `${rate}%`;
}
