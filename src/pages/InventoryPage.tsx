import { useState, useEffect } from "react";
import { useAppStore } from "../stores/useAppStore";
import {
    listProducts,
    listCategories,
    createProduct,
    updateProduct,
    toggleProductActive,
    previewPriceUpdate,
    applyPriceUpdate,
    getLowStock,
} from "../lib/tauri";
import type { Product, Category, PriceUpdatePreview, BulkPriceUpdateRequest } from "../lib/tauri";
import { formatARS } from "../lib/format";
import { IVA_RATES, ROUNDING_RULES } from "../lib/constants";

export default function InventoryPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [lowStock, setLowStock] = useState<Product[]>([]);
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [showPriceUpdate, setShowPriceUpdate] = useState(false);
    const [tab, setTab] = useState<"products" | "lowstock" | "pricing">("products");
    const addToast = useAppStore((s) => s.addToast);

    // Product form state
    const [formData, setFormData] = useState({
        barcode: "", name: "", description: "", category_id: "",
        cost_price: "", sell_price: "", iva_rate: "21", stock_qty: "0", min_stock: "0",
    });

    // Price update state
    const [priceScope, setPriceScope] = useState("all");
    const [priceScopeId, setPriceScopeId] = useState("");
    const [pricePercentage, setPricePercentage] = useState("");
    const [priceRounding, setPriceRounding] = useState("None");
    const [pricePreviews, setPricePreviews] = useState<PriceUpdatePreview[]>([]);

    useEffect(() => {
        loadProducts();
        loadCategories();
        loadLowStock();
    }, []);

    useEffect(() => { loadProducts(); }, [search, categoryFilter]);

    const loadProducts = async () => {
        try {
            const result = await listProducts({
                search: search || undefined,
                category_id: categoryFilter || undefined,
                active_only: true,
            });
            setProducts(result);
        } catch { /* ignore */ }
    };

    const loadCategories = async () => {
        try { setCategories(await listCategories()); } catch { /* ignore */ }
    };

    const loadLowStock = async () => {
        try { setLowStock(await getLowStock()); } catch { /* ignore */ }
    };

    const handleSubmit = async () => {
        try {
            if (editingProduct) {
                await updateProduct({
                    id: editingProduct.id,
                    barcode: formData.barcode || undefined,
                    name: formData.name,
                    description: formData.description || undefined,
                    category_id: formData.category_id || undefined,
                    cost_price: formData.cost_price,
                    sell_price: formData.sell_price,
                    iva_rate: formData.iva_rate,
                    stock_qty: parseInt(formData.stock_qty),
                    min_stock: parseInt(formData.min_stock),
                });
                addToast("Producto actualizado", "success");
            } else {
                await createProduct({
                    barcode: formData.barcode || undefined,
                    name: formData.name,
                    description: formData.description || undefined,
                    category_id: formData.category_id || undefined,
                    cost_price: formData.cost_price,
                    sell_price: formData.sell_price,
                    iva_rate: formData.iva_rate,
                    stock_qty: parseInt(formData.stock_qty),
                    min_stock: parseInt(formData.min_stock),
                });
                addToast("Producto creado", "success");
            }
            setShowForm(false);
            setEditingProduct(null);
            resetForm();
            loadProducts();
            loadLowStock();
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        }
    };

    const resetForm = () => {
        setFormData({
            barcode: "", name: "", description: "", category_id: "",
            cost_price: "", sell_price: "", iva_rate: "21", stock_qty: "0", min_stock: "0",
        });
    };

    const startEdit = (product: Product) => {
        setEditingProduct(product);
        setFormData({
            barcode: product.barcode || "",
            name: product.name,
            description: product.description || "",
            category_id: product.category_id || "",
            cost_price: product.cost_price,
            sell_price: product.sell_price,
            iva_rate: product.iva_rate,
            stock_qty: product.stock_qty.toString(),
            min_stock: product.min_stock.toString(),
        });
        setShowForm(true);
    };

    const handlePreviewPrices = async () => {
        try {
            const scope: BulkPriceUpdateRequest["scope"] =
                priceScope === "category" ? { ByCategory: priceScopeId } :
                    priceScope === "supplier" ? { BySupplier: priceScopeId } :
                        { AllProducts: null } as unknown as BulkPriceUpdateRequest["scope"];

            const previews = await previewPriceUpdate({
                scope,
                percentage: pricePercentage,
                rounding_rule: priceRounding as BulkPriceUpdateRequest["rounding_rule"],
            });
            setPricePreviews(previews);
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        }
    };

    const handleApplyPrices = async () => {
        try {
            const scope: BulkPriceUpdateRequest["scope"] =
                priceScope === "category" ? { ByCategory: priceScopeId } :
                    priceScope === "supplier" ? { BySupplier: priceScopeId } :
                        { AllProducts: null } as unknown as BulkPriceUpdateRequest["scope"];

            const result = await applyPriceUpdate({
                scope,
                percentage: pricePercentage,
                rounding_rule: priceRounding as BulkPriceUpdateRequest["rounding_rule"],
            });
            addToast(`Precios actualizados: ${result.products_affected} productos`, "success");
            setPricePreviews([]);
            loadProducts();
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        }
    };

    const inputStyle: React.CSSProperties = {
        width: "100%", padding: "10px 12px",
        background: "var(--color-bg-elevated)", border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)", color: "var(--color-text-primary)",
        fontSize: 14, outline: "none",
    };

    const labelStyle: React.CSSProperties = {
        fontSize: 12, fontWeight: 600, color: "var(--color-text-secondary)",
        marginBottom: 4, display: "block",
    };

    return (
        <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
            {/* Header */}
            <div style={{
                padding: "16px 24px",
                borderBottom: "1px solid var(--color-border)",
                display: "flex", alignItems: "center", justifyContent: "space-between",
            }}>
                <h1 style={{ fontSize: 22, fontWeight: 800 }}>📦 Inventario</h1>
                <div style={{ display: "flex", gap: 8 }}>
                    {(["products", "lowstock", "pricing"] as const).map((t) => (
                        <button
                            key={t}
                            onClick={() => setTab(t)}
                            style={{
                                padding: "8px 16px", borderRadius: "var(--radius-md)",
                                background: tab === t ? "var(--color-accent-primary)" : "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border)",
                                color: "var(--color-text-primary)", cursor: "pointer",
                                fontSize: 13, fontWeight: 600,
                            }}
                        >
                            {t === "products" ? "Productos" : t === "lowstock" ? `⚠️ Stock Bajo (${lowStock.length})` : "📈 Precios"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Products Tab */}
            {tab === "products" && (
                <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    {/* Filters */}
                    <div style={{ padding: "12px 24px", display: "flex", gap: 12, borderBottom: "1px solid var(--color-border)" }}>
                        <input
                            value={search} onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar producto..." style={{ ...inputStyle, flex: 1 }}
                        />
                        <select
                            value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
                            style={{ ...inputStyle, width: 200 }}
                        >
                            <option value="">Todas las categorías</option>
                            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                        <button
                            onClick={() => { resetForm(); setEditingProduct(null); setShowForm(true); }}
                            style={{
                                padding: "10px 20px", background: "var(--color-accent-primary)",
                                border: "none", borderRadius: "var(--radius-md)",
                                color: "#fff", cursor: "pointer", fontWeight: 700, fontSize: 14, whiteSpace: "nowrap",
                            }}
                        >
                            + Nuevo Producto
                        </button>
                    </div>

                    {/* Product Table */}
                    <div style={{ flex: 1, overflow: "auto", padding: "0 24px" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                            <thead>
                                <tr style={{ position: "sticky", top: 0, background: "var(--color-bg-primary)", zIndex: 1 }}>
                                    {["Código", "Nombre", "Categoría", "Costo", "Venta", "IVA", "Stock", "Min", ""].map((h) => (
                                        <th key={h} style={{
                                            textAlign: "left", padding: "12px 8px",
                                            color: "var(--color-text-muted)", fontWeight: 600, fontSize: 11,
                                            borderBottom: "1px solid var(--color-border)", textTransform: "uppercase",
                                        }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {products.map((p) => (
                                    <tr key={p.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
                                        <td style={{ padding: "10px 8px", color: "var(--color-text-muted)", fontFamily: "var(--font-mono)", fontSize: 12 }}>{p.barcode || "—"}</td>
                                        <td style={{ padding: "10px 8px", fontWeight: 500 }}>{p.name}</td>
                                        <td style={{ padding: "10px 8px", color: "var(--color-text-secondary)", fontSize: 12 }}>
                                            {categories.find((c) => c.id === p.category_id)?.name || "—"}
                                        </td>
                                        <td style={{ padding: "10px 8px" }} className="text-ars">{formatARS(p.cost_price)}</td>
                                        <td style={{ padding: "10px 8px", fontWeight: 600, color: "var(--color-accent-success)" }} className="text-ars">{formatARS(p.sell_price)}</td>
                                        <td style={{ padding: "10px 8px", color: "var(--color-text-muted)" }}>{p.iva_rate}%</td>
                                        <td style={{
                                            padding: "10px 8px", fontWeight: 600,
                                            color: p.stock_qty <= p.min_stock && p.min_stock > 0 ? "var(--color-accent-danger)" : "var(--color-text-primary)",
                                        }}>{p.stock_qty}</td>
                                        <td style={{ padding: "10px 8px", color: "var(--color-text-muted)" }}>{p.min_stock}</td>
                                        <td style={{ padding: "10px 8px" }}>
                                            <div style={{ display: "flex", gap: 4 }}>
                                                <button onClick={() => startEdit(p)} style={{
                                                    padding: "4px 10px", background: "var(--color-bg-elevated)",
                                                    border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)",
                                                    color: "var(--color-text-secondary)", cursor: "pointer", fontSize: 12,
                                                }}>✏️</button>
                                                <button onClick={async () => {
                                                    await toggleProductActive(p.id);
                                                    addToast("Producto desactivado", "info");
                                                    loadProducts();
                                                }} style={{
                                                    padding: "4px 10px", background: "var(--color-bg-elevated)",
                                                    border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)",
                                                    color: "var(--color-accent-danger)", cursor: "pointer", fontSize: 12, opacity: 0.7,
                                                }}>🗑️</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Low Stock Tab */}
            {tab === "lowstock" && (
                <div style={{ flex: 1, overflow: "auto", padding: 24 }}>
                    {lowStock.length === 0 ? (
                        <div style={{ textAlign: "center", color: "var(--color-text-muted)", padding: 40 }}>
                            <span style={{ fontSize: 48 }}>✅</span>
                            <p style={{ marginTop: 12 }}>No hay productos con stock bajo</p>
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {lowStock.map((p) => (
                                <div key={p.id} style={{
                                    padding: "12px 16px", background: "var(--color-bg-card)",
                                    borderRadius: "var(--radius-md)", border: "1px solid var(--color-border)",
                                    display: "flex", alignItems: "center", justifyContent: "space-between",
                                }}>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</div>
                                        <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>{p.barcode || "Sin código"}</div>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                                        <div style={{ textAlign: "right" }}>
                                            <div style={{ fontSize: 20, fontWeight: 800, color: "var(--color-accent-danger)" }}>{p.stock_qty}</div>
                                            <div style={{ fontSize: 11, color: "var(--color-text-muted)" }}>mín: {p.min_stock}</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Pricing Tab */}
            {tab === "pricing" && (
                <div style={{ flex: 1, overflow: "auto", padding: 24 }}>
                    <div style={{ maxWidth: 600 }}>
                        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>📈 Actualización Masiva de Precios</h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <label style={labelStyle}>Alcance</label>
                                <select value={priceScope} onChange={(e) => setPriceScope(e.target.value)} style={inputStyle}>
                                    <option value="all">Todos los productos</option>
                                    <option value="category">Por categoría</option>
                                </select>
                            </div>
                            {priceScope === "category" && (
                                <div>
                                    <label style={labelStyle}>Categoría</label>
                                    <select value={priceScopeId} onChange={(e) => setPriceScopeId(e.target.value)} style={inputStyle}>
                                        <option value="">Seleccionar...</option>
                                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label style={labelStyle}>Porcentaje de aumento (%)</label>
                                <input value={pricePercentage} onChange={(e) => setPricePercentage(e.target.value)}
                                    placeholder="Ej: 15" style={inputStyle} type="number" />
                            </div>
                            <div>
                                <label style={labelStyle}>Regla de redondeo</label>
                                <select value={priceRounding} onChange={(e) => setPriceRounding(e.target.value)} style={inputStyle}>
                                    {ROUNDING_RULES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                                </select>
                            </div>
                            <div style={{ display: "flex", gap: 12 }}>
                                <button onClick={handlePreviewPrices} style={{
                                    padding: "10px 20px", background: "var(--color-bg-elevated)",
                                    border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                                    color: "var(--color-text-primary)", cursor: "pointer", fontWeight: 600,
                                }}>Vista Previa</button>
                                {pricePreviews.length > 0 && (
                                    <button onClick={handleApplyPrices} style={{
                                        padding: "10px 20px", background: "var(--color-accent-danger)",
                                        border: "none", borderRadius: "var(--radius-md)",
                                        color: "#fff", cursor: "pointer", fontWeight: 700,
                                    }}>Aplicar Cambios ({pricePreviews.length} productos)</button>
                                )}
                            </div>
                        </div>

                        {pricePreviews.length > 0 && (
                            <div style={{ marginTop: 20 }}>
                                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: "var(--color-text-secondary)" }}>
                                    Vista Previa ({pricePreviews.length} productos)
                                </h4>
                                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                    {pricePreviews.slice(0, 20).map((p) => (
                                        <div key={p.product_id} style={{
                                            display: "flex", justifyContent: "space-between", padding: "8px 12px",
                                            background: "var(--color-bg-card)", borderRadius: "var(--radius-sm)",
                                            fontSize: 13,
                                        }}>
                                            <span>{p.product_name}</span>
                                            <div style={{ display: "flex", gap: 12 }}>
                                                <span style={{ color: "var(--color-text-muted)", textDecoration: "line-through" }}>{formatARS(p.current_price)}</span>
                                                <span style={{ color: "var(--color-accent-success)", fontWeight: 600 }}>{formatARS(p.new_price)}</span>
                                            </div>
                                        </div>
                                    ))}
                                    {pricePreviews.length > 20 && (
                                        <p style={{ fontSize: 12, color: "var(--color-text-muted)", textAlign: "center", marginTop: 8 }}>
                                            ...y {pricePreviews.length - 20} productos más
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Product Form Modal */}
            {showForm && (
                <div style={{
                    position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
                    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
                }} onClick={() => setShowForm(false)}>
                    <div className="animate-fade-in" onClick={(e) => e.stopPropagation()} style={{
                        width: 480, background: "var(--color-bg-card)",
                        borderRadius: "var(--radius-xl)", padding: 24,
                        border: "1px solid var(--color-border)",
                        boxShadow: "0 24px 48px rgba(0,0,0,0.4)",
                        maxHeight: "80vh", overflow: "auto",
                    }}>
                        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>
                            {editingProduct ? "Editar Producto" : "Nuevo Producto"}
                        </h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div><label style={labelStyle}>Código de Barras</label>
                                <input value={formData.barcode} onChange={(e) => setFormData({ ...formData, barcode: e.target.value })} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Nombre *</label>
                                <input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Descripción</label>
                                <input value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Categoría</label>
                                <select value={formData.category_id} onChange={(e) => setFormData({ ...formData, category_id: e.target.value })} style={inputStyle}>
                                    <option value="">Sin categoría</option>
                                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select></div>
                            <div style={{ display: "flex", gap: 12 }}>
                                <div style={{ flex: 1 }}><label style={labelStyle}>Precio Costo</label>
                                    <input value={formData.cost_price} onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })} style={inputStyle} type="number" step="0.01" /></div>
                                <div style={{ flex: 1 }}><label style={labelStyle}>Precio Venta</label>
                                    <input value={formData.sell_price} onChange={(e) => setFormData({ ...formData, sell_price: e.target.value })} style={inputStyle} type="number" step="0.01" /></div>
                            </div>
                            <div><label style={labelStyle}>Tasa IVA</label>
                                <select value={formData.iva_rate} onChange={(e) => setFormData({ ...formData, iva_rate: e.target.value })} style={inputStyle}>
                                    {IVA_RATES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                                </select></div>
                            <div style={{ display: "flex", gap: 12 }}>
                                <div style={{ flex: 1 }}><label style={labelStyle}>Stock Actual</label>
                                    <input value={formData.stock_qty} onChange={(e) => setFormData({ ...formData, stock_qty: e.target.value })} style={inputStyle} type="number" /></div>
                                <div style={{ flex: 1 }}><label style={labelStyle}>Stock Mínimo</label>
                                    <input value={formData.min_stock} onChange={(e) => setFormData({ ...formData, min_stock: e.target.value })} style={inputStyle} type="number" /></div>
                            </div>
                        </div>
                        <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
                            <button onClick={() => setShowForm(false)} style={{
                                flex: 1, padding: "12px 0", background: "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                                color: "var(--color-text-secondary)", cursor: "pointer", fontWeight: 600,
                            }}>Cancelar</button>
                            <button onClick={handleSubmit} style={{
                                flex: 2, padding: "12px 0",
                                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                                border: "none", borderRadius: "var(--radius-md)",
                                color: "#fff", cursor: "pointer", fontWeight: 700, fontSize: 15,
                            }}>{editingProduct ? "Guardar Cambios" : "Crear Producto"}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
