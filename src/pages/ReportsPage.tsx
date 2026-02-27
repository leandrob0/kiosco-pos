import { useState, useEffect } from "react";
import { getDailySummary, getTopProducts, getSalesByCategory } from "../lib/tauri";
import type { DailySummary, TopProduct, CategorySales } from "../lib/tauri";
import { formatARS, todayISO } from "../lib/format";

export default function ReportsPage() {
    const [summary, setSummary] = useState<DailySummary | null>(null);
    const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
    const [catSales, setCatSales] = useState<CategorySales[]>([]);
    const [date, setDate] = useState(todayISO());

    useEffect(() => { loadData(); }, [date]);

    const loadData = async () => {
        try {
            const [s, tp, cs] = await Promise.all([
                getDailySummary(date),
                getTopProducts(date, date, 10),
                getSalesByCategory(date, date),
            ]);
            setSummary(s); setTopProducts(tp); setCatSales(cs);
        } catch { /* ignore */ }
    };

    const statCard = (label: string, value: string, color: string) => (
        <div style={{
            flex: 1, padding: 20, background: "var(--color-bg-card)",
            borderRadius: "var(--radius-lg)", border: "1px solid var(--color-border)",
        }}>
            <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginBottom: 8 }}>{label}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color }} className="text-ars">{value}</div>
        </div>
    );

    return (
        <div style={{ height: "100%", overflow: "auto", padding: 24 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
                <h1 style={{ fontSize: 22, fontWeight: 800 }}>📊 Reportes</h1>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{
                    padding: "8px 12px", background: "var(--color-bg-elevated)",
                    border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                    color: "var(--color-text-primary)", fontSize: 14,
                }} />
            </div>

            {summary && (
                <>
                    <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
                        {statCard("Ventas Totales", summary.total_sales.toString(), "var(--color-accent-primary)")}
                        {statCard("Recaudación", formatARS(summary.total_revenue), "var(--color-accent-success)")}
                        {statCard("IVA", formatARS(summary.total_iva), "var(--color-text-secondary)")}
                    </div>
                    <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
                        {statCard("💵 Efectivo", formatARS(summary.cash_total), "var(--color-accent-success)")}
                        {statCard("💳 Digital", formatARS(summary.digital_total), "var(--color-accent-info)")}
                        {statCard("📒 Fiado", formatARS(summary.fiado_total), "var(--color-accent-warning)")}
                    </div>
                </>
            )}

            <div style={{ display: "flex", gap: 24 }}>
                <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 12 }}>
                        🏆 Productos Más Vendidos
                    </h3>
                    {topProducts.length === 0 ? (
                        <p style={{ color: "var(--color-text-muted)", fontSize: 13 }}>Sin datos</p>
                    ) : (
                        topProducts.map((p, i) => (
                            <div key={p.product_name} style={{
                                display: "flex", alignItems: "center", gap: 12,
                                padding: "10px 12px", background: "var(--color-bg-card)",
                                borderRadius: "var(--radius-sm)", marginBottom: 4,
                            }}>
                                <span style={{
                                    width: 24, height: 24, borderRadius: "50%",
                                    background: i < 3 ? "var(--color-accent-primary)" : "var(--color-bg-elevated)",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    fontSize: 11, fontWeight: 700,
                                }}>{i + 1}</span>
                                <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{p.product_name}</span>
                                <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>{p.total_quantity} uds</span>
                                <span style={{ fontSize: 13, fontWeight: 600 }} className="text-ars">{formatARS(p.total_revenue)}</span>
                            </div>
                        ))
                    )}
                </div>

                <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 12 }}>
                        📂 Ventas por Categoría
                    </h3>
                    {catSales.length === 0 ? (
                        <p style={{ color: "var(--color-text-muted)", fontSize: 13 }}>Sin datos</p>
                    ) : (
                        catSales.map((c) => (
                            <div key={c.category_name} style={{
                                display: "flex", justifyContent: "space-between",
                                padding: "10px 12px", background: "var(--color-bg-card)",
                                borderRadius: "var(--radius-sm)", marginBottom: 4, fontSize: 13,
                            }}>
                                <span style={{ fontWeight: 500 }}>{c.category_name}</span>
                                <span style={{ fontWeight: 600 }} className="text-ars">{formatARS(c.total_revenue)}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
