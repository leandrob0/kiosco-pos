import { useState, useEffect, useRef, useCallback } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { useCartStore } from "../stores/useCartStore";
import { useCajaStore } from "../stores/useCajaStore";
import { useAppStore } from "../stores/useAppStore";
import {
    listProducts,
    getProductByBarcode,
    createSale,
    listCustomers,
} from "../lib/tauri";
import type { Product, Customer } from "../lib/tauri";
import { formatARS, formatPaymentMethod } from "../lib/format";
import { PAYMENT_METHODS } from "../lib/constants";

export default function PosPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<Product[]>([]);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [showPayment, setShowPayment] = useState(false);
    const [showFiadoSelect, setShowFiadoSelect] = useState(false);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [paymentMethod, setPaymentMethod] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);

    const searchRef = useRef<HTMLInputElement>(null);
    const barcodeBufferRef = useRef("");
    const barcodeTimerRef = useRef<ReturnType<typeof setTimeout>>();

    const cart = useCartStore();
    const activeSession = useCajaStore((s) => s.activeSession);
    const addToast = useAppStore((s) => s.addToast);

    // Barcode scanner detection: rapid keystrokes = scanner input
    useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            if (showPayment || showFiadoSelect) return;
            if (e.target instanceof HTMLInputElement && e.target !== searchRef.current) return;

            // Barcode scanners send characters rapidly followed by Enter
            if (e.key === "Enter" && barcodeBufferRef.current.length >= 4) {
                e.preventDefault();
                const barcode = barcodeBufferRef.current;
                barcodeBufferRef.current = "";
                handleBarcodeScan(barcode);
                return;
            }

            if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
                barcodeBufferRef.current += e.key;
                clearTimeout(barcodeTimerRef.current);
                barcodeTimerRef.current = setTimeout(() => {
                    barcodeBufferRef.current = "";
                }, 100);
            }
        };

        window.addEventListener("keydown", handleKeyPress);
        return () => window.removeEventListener("keydown", handleKeyPress);
    }, [showPayment, showFiadoSelect]); // eslint-disable-line

    const handleBarcodeScan = async (barcode: string) => {
        try {
            const product = await getProductByBarcode(barcode);
            cart.addItem(product);
            addToast(`${product.name} agregado`, "success");
        } catch {
            addToast(`Producto no encontrado: ${barcode}`, "error");
        }
    };

    // Search products
    useEffect(() => {
        if (searchQuery.length < 1) {
            setSearchResults([]);
            return;
        }
        const timer = setTimeout(async () => {
            try {
                const results = await listProducts({ search: searchQuery, active_only: true });
                setSearchResults(results);
                setSelectedIndex(0);
            } catch {
                setSearchResults([]);
            }
        }, 200);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const addSelectedProduct = useCallback(() => {
        if (searchResults.length > 0 && searchResults[selectedIndex]) {
            cart.addItem(searchResults[selectedIndex]);
            setSearchQuery("");
            setSearchResults([]);
            addToast(`${searchResults[selectedIndex].name} agregado`, "success");
        }
    }, [searchResults, selectedIndex, cart, addToast]);

    // Keyboard shortcuts
    useHotkeys("f1", (e) => { e.preventDefault(); searchRef.current?.focus(); }, { enableOnFormTags: true });
    useHotkeys("f2", (e) => { e.preventDefault(); if (cart.items.length > 0) setShowPayment(true); }, { enableOnFormTags: true });
    useHotkeys("f4", (e) => { e.preventDefault(); cart.setFiado(!cart.isFiado); }, { enableOnFormTags: true });
    useHotkeys("f8", (e) => {
        e.preventDefault();
        if (cart.items.length > 0) {
            const lastItem = cart.items[cart.items.length - 1];
            if (lastItem) cart.removeItem(lastItem.product.id);
        }
    }, { enableOnFormTags: true });
    useHotkeys("escape", (e) => {
        e.preventDefault();
        if (showPayment) setShowPayment(false);
        else if (showFiadoSelect) setShowFiadoSelect(false);
        else { setSearchQuery(""); setSearchResults([]); }
    }, { enableOnFormTags: true });
    useHotkeys("ctrl+z", (e) => { e.preventDefault(); cart.clear(); }, { enableOnFormTags: true });

    const handleCheckout = async () => {
        if (!activeSession) {
            addToast("Primero debe abrir la caja", "error");
            return;
        }
        if (cart.items.length === 0) return;

        const method = PAYMENT_METHODS[paymentMethod];
        if (!method) return;

        if (method.value === "fiado" && !cart.customerId) {
            setShowPayment(false);
            setShowFiadoSelect(true);
            try { setCustomers(await listCustomers(true)); } catch { /* ignore */ }
            return;
        }

        setIsProcessing(true);
        try {
            await createSale({
                payment_method: method.value,
                customer_id: cart.customerId ?? undefined,
                items: cart.items.map((i) => ({
                    product_id: i.product.id,
                    quantity: i.quantity,
                })),
            });
            addToast(`Venta completada — ${formatARS(cart.getTotal())}`, "success");
            cart.clear();
            setShowPayment(false);
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        } finally {
            setIsProcessing(false);
        }
    };

    const selectCustomerForFiado = (customer: Customer) => {
        cart.setCustomer(customer.id);
        cart.setFiado(true);
        setShowFiadoSelect(false);
        setShowPayment(true);
        setPaymentMethod(PAYMENT_METHODS.findIndex((m) => m.value === "fiado"));
    };

    return (
        <div style={{ display: "flex", height: "100%", overflow: "hidden" }}>
            {/* Left: Product Search */}
            <div style={{
                width: "45%",
                borderRight: "1px solid var(--color-border)",
                display: "flex",
                flexDirection: "column",
                background: "var(--color-bg-primary)",
            }}>
                {/* Search Bar */}
                <div style={{ padding: 16, borderBottom: "1px solid var(--color-border)" }}>
                    <div style={{ position: "relative" }}>
                        <input
                            ref={searchRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIndex((i) => Math.min(i + 1, searchResults.length - 1)); }
                                if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIndex((i) => Math.max(i - 1, 0)); }
                                if (e.key === "Enter") { e.preventDefault(); addSelectedProduct(); }
                            }}
                            placeholder="Buscar producto o escanear código..."
                            style={{
                                width: "100%",
                                padding: "12px 16px",
                                paddingLeft: 44,
                                background: "var(--color-bg-card)",
                                border: "1px solid var(--color-border)",
                                borderRadius: "var(--radius-lg)",
                                color: "var(--color-text-primary)",
                                fontSize: 15,
                                outline: "none",
                                transition: "border-color var(--transition-fast)",
                            }}
                        />
                        <span style={{
                            position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)",
                            fontSize: 18, opacity: 0.5,
                        }}>🔍</span>
                        <span className="kbd" style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)" }}>F1</span>
                    </div>
                </div>

                {/* Search Results */}
                <div style={{ flex: 1, overflow: "auto", padding: "0 8px" }}>
                    {searchResults.length === 0 && searchQuery.length === 0 && (
                        <div style={{
                            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                            height: "100%", color: "var(--color-text-muted)", gap: 12,
                        }}>
                            <span style={{ fontSize: 48, opacity: 0.3 }}>🏪</span>
                            <p style={{ fontSize: 14 }}>Escanee un código de barras o busque un producto</p>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: 8 }}>
                                {[
                                    { key: "F1", desc: "Buscar" },
                                    { key: "F2", desc: "Cobrar" },
                                    { key: "F4", desc: "Fiado" },
                                    { key: "F8", desc: "Anular" },
                                    { key: "Ctrl+Z", desc: "Vaciar" },
                                ].map((s) => (
                                    <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--color-text-muted)" }}>
                                        <span className="kbd">{s.key}</span> {s.desc}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {searchResults.map((product, idx) => (
                        <div
                            key={product.id}
                            onClick={() => { cart.addItem(product); setSearchQuery(""); setSearchResults([]); }}
                            style={{
                                display: "flex", alignItems: "center", gap: 12,
                                padding: "10px 12px", margin: "2px 0",
                                borderRadius: "var(--radius-md)",
                                background: idx === selectedIndex ? "var(--color-bg-active)" : "transparent",
                                cursor: "pointer",
                                transition: "background var(--transition-fast)",
                            }}
                        >
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 14, fontWeight: 500 }}>{product.name}</div>
                                <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                                    {product.barcode || "Sin código"} • Stock: {product.stock_qty}
                                </div>
                            </div>
                            <div style={{ fontSize: 16, fontWeight: 700, color: "var(--color-accent-success)" }} className="text-ars">
                                {formatARS(product.sell_price)}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Right: Cart */}
            <div style={{
                flex: 1, display: "flex", flexDirection: "column",
                background: "var(--color-bg-secondary)",
            }}>
                {/* Cart Header */}
                <div style={{
                    padding: "16px 20px",
                    borderBottom: "1px solid var(--color-border)",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                }}>
                    <div>
                        <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                            Ticket de Venta
                        </h2>
                        <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                            {cart.getItemCount()} {cart.getItemCount() === 1 ? "producto" : "productos"}
                        </span>
                    </div>
                    {cart.isFiado && (
                        <span style={{
                            padding: "4px 12px",
                            borderRadius: "var(--radius-lg)",
                            background: "#f59e0b22",
                            color: "var(--color-accent-warning)",
                            fontSize: 12, fontWeight: 600,
                            border: "1px solid #f59e0b44",
                        }}>
                            📒 FIADO
                        </span>
                    )}
                </div>

                {/* Cart Items */}
                <div style={{ flex: 1, overflow: "auto", padding: "8px 12px" }}>
                    {cart.items.length === 0 ? (
                        <div style={{
                            display: "flex", alignItems: "center", justifyContent: "center",
                            height: "100%", color: "var(--color-text-muted)", fontSize: 14,
                        }}>
                            El carrito está vacío
                        </div>
                    ) : (
                        cart.items.map((item) => (
                            <div
                                key={item.product.id}
                                className="animate-fade-in"
                                style={{
                                    display: "flex", alignItems: "center", gap: 12,
                                    padding: "10px 12px", margin: "2px 0",
                                    background: "var(--color-bg-card)",
                                    borderRadius: "var(--radius-md)",
                                    border: "1px solid var(--color-border)",
                                }}
                            >
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 14, fontWeight: 500 }}>{item.product.name}</div>
                                    <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                                        {formatARS(item.product.sell_price)} c/u
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                    <button
                                        onClick={() => cart.decrementQuantity(item.product.id)}
                                        style={{
                                            width: 28, height: 28, borderRadius: "var(--radius-sm)",
                                            background: "var(--color-bg-elevated)", border: "1px solid var(--color-border)",
                                            color: "var(--color-text-primary)", cursor: "pointer",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            fontSize: 16, fontWeight: 700,
                                        }}
                                    >−</button>
                                    <span style={{
                                        width: 36, textAlign: "center", fontSize: 15, fontWeight: 600,
                                    }}>
                                        {item.quantity}
                                    </span>
                                    <button
                                        onClick={() => cart.incrementQuantity(item.product.id)}
                                        style={{
                                            width: 28, height: 28, borderRadius: "var(--radius-sm)",
                                            background: "var(--color-bg-elevated)", border: "1px solid var(--color-border)",
                                            color: "var(--color-text-primary)", cursor: "pointer",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            fontSize: 16, fontWeight: 700,
                                        }}
                                    >+</button>
                                </div>
                                <div style={{ width: 100, textAlign: "right", fontSize: 15, fontWeight: 700 }} className="text-ars">
                                    {formatARS(parseFloat(item.product.sell_price) * item.quantity)}
                                </div>
                                <button
                                    onClick={() => cart.removeItem(item.product.id)}
                                    style={{
                                        width: 28, height: 28, borderRadius: "var(--radius-sm)",
                                        background: "transparent", border: "none",
                                        color: "var(--color-accent-danger)", cursor: "pointer",
                                        fontSize: 16, opacity: 0.7,
                                    }}
                                >✕</button>
                            </div>
                        ))
                    )}
                </div>

                {/* Cart Summary & Checkout */}
                <div style={{
                    borderTop: "1px solid var(--color-border)",
                    padding: "16px 20px",
                    background: "var(--color-bg-card)",
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 4 }}>
                        <span>Subtotal</span>
                        <span className="text-ars">{formatARS(cart.getSubtotal())}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>
                        <span>IVA</span>
                        <span className="text-ars">{formatARS(cart.getIvaTotal())}</span>
                    </div>
                    <div style={{
                        display: "flex", justifyContent: "space-between",
                        fontSize: 22, fontWeight: 800,
                        paddingTop: 8,
                        borderTop: "1px solid var(--color-border)",
                    }}>
                        <span>TOTAL</span>
                        <span className="text-ars" style={{ color: "var(--color-accent-success)" }}>
                            {formatARS(cart.getTotal())}
                        </span>
                    </div>

                    <button
                        onClick={() => cart.items.length > 0 && setShowPayment(true)}
                        disabled={cart.items.length === 0}
                        style={{
                            width: "100%", marginTop: 16, padding: "14px 0",
                            background: cart.items.length > 0
                                ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                                : "var(--color-bg-elevated)",
                            color: cart.items.length > 0 ? "#fff" : "var(--color-text-muted)",
                            border: "none", borderRadius: "var(--radius-lg)",
                            fontSize: 16, fontWeight: 700, cursor: cart.items.length > 0 ? "pointer" : "default",
                            transition: "all var(--transition-fast)",
                            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                        }}
                    >
                        Cobrar <span className="kbd" style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff" }}>F2</span>
                    </button>
                </div>
            </div>

            {/* Payment Modal */}
            {showPayment && (
                <div style={{
                    position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    zIndex: 1000,
                }}
                    onClick={() => setShowPayment(false)}
                >
                    <div
                        className="animate-fade-in"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: 440, background: "var(--color-bg-card)",
                            borderRadius: "var(--radius-xl)", padding: 24,
                            border: "1px solid var(--color-border)",
                            boxShadow: "0 24px 48px rgba(0,0,0,0.4)",
                        }}
                    >
                        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>
                            Método de Pago
                        </h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
                            {PAYMENT_METHODS.map((method, idx) => (
                                <button
                                    key={method.value}
                                    onClick={() => setPaymentMethod(idx)}
                                    onDoubleClick={handleCheckout}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 12,
                                        padding: "14px 16px",
                                        background: idx === paymentMethod ? "var(--color-accent-primary)" : "var(--color-bg-elevated)",
                                        border: `1px solid ${idx === paymentMethod ? "var(--color-accent-primary)" : "var(--color-border)"}`,
                                        borderRadius: "var(--radius-md)",
                                        color: "var(--color-text-primary)",
                                        cursor: "pointer", fontSize: 15, fontWeight: 500,
                                        transition: "all var(--transition-fast)",
                                    }}
                                >
                                    <span style={{ fontSize: 20 }}>{method.icon}</span>
                                    <span>{method.label}</span>
                                </button>
                            ))}
                        </div>
                        <div style={{
                            display: "flex", justifyContent: "space-between", fontSize: 22, fontWeight: 800, marginBottom: 20,
                            padding: "12px 0", borderTop: "1px solid var(--color-border)",
                        }}>
                            <span>Total</span>
                            <span className="text-ars" style={{ color: "var(--color-accent-success)" }}>
                                {formatARS(cart.getTotal())}
                            </span>
                        </div>
                        <div style={{ display: "flex", gap: 12 }}>
                            <button
                                onClick={() => setShowPayment(false)}
                                style={{
                                    flex: 1, padding: "12px 0",
                                    background: "var(--color-bg-elevated)",
                                    border: "1px solid var(--color-border)",
                                    borderRadius: "var(--radius-md)",
                                    color: "var(--color-text-secondary)", cursor: "pointer",
                                    fontSize: 14, fontWeight: 600,
                                }}
                            >
                                Cancelar <span className="kbd" style={{ marginLeft: 4 }}>Esc</span>
                            </button>
                            <button
                                onClick={handleCheckout}
                                disabled={isProcessing}
                                style={{
                                    flex: 2, padding: "12px 0",
                                    background: "linear-gradient(135deg, #22c55e, #16a34a)",
                                    border: "none", borderRadius: "var(--radius-md)",
                                    color: "#fff", cursor: "pointer",
                                    fontSize: 15, fontWeight: 700,
                                    opacity: isProcessing ? 0.7 : 1,
                                }}
                            >
                                {isProcessing ? "Procesando..." : "Confirmar Venta"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Customer Selection Modal (for Fiado) */}
            {showFiadoSelect && (
                <div style={{
                    position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    zIndex: 1000,
                }}
                    onClick={() => setShowFiadoSelect(false)}
                >
                    <div
                        className="animate-fade-in"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: 440, maxHeight: "70vh",
                            background: "var(--color-bg-card)",
                            borderRadius: "var(--radius-xl)", padding: 24,
                            border: "1px solid var(--color-border)",
                            boxShadow: "0 24px 48px rgba(0,0,0,0.4)",
                        }}
                    >
                        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 16 }}>
                            Seleccionar Cliente (Fiado)
                        </h3>
                        <div style={{ overflow: "auto", maxHeight: "50vh", display: "flex", flexDirection: "column", gap: 8 }}>
                            {customers.length === 0 ? (
                                <p style={{ color: "var(--color-text-muted)", fontSize: 14, textAlign: "center", padding: 20 }}>
                                    No hay clientes registrados
                                </p>
                            ) : (
                                customers.map((customer) => (
                                    <button
                                        key={customer.id}
                                        onClick={() => selectCustomerForFiado(customer)}
                                        style={{
                                            display: "flex", alignItems: "center", justifyContent: "space-between",
                                            padding: "12px 16px", background: "var(--color-bg-elevated)",
                                            border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                                            color: "var(--color-text-primary)", cursor: "pointer", textAlign: "left",
                                        }}
                                    >
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: 14 }}>{customer.name}</div>
                                            <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                                                {customer.phone || "Sin teléfono"}
                                            </div>
                                        </div>
                                        <div style={{ textAlign: "right" }}>
                                            <div style={{ fontSize: 13, color: "var(--color-accent-warning)", fontWeight: 600 }}>
                                                Deuda: {formatARS(customer.balance)}
                                            </div>
                                            <div style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                                                Límite: {formatARS(customer.credit_limit)}
                                            </div>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* No Caja Warning */}
            {!activeSession && (
                <div style={{
                    position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)",
                    padding: "10px 24px", background: "#991b1b",
                    borderRadius: "var(--radius-lg)", fontSize: 13, fontWeight: 600,
                    color: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                    border: "1px solid #ef444444",
                    zIndex: 100,
                }}
                    className="animate-pulse-subtle"
                >
                    ⚠️ Caja cerrada — Abra la caja antes de vender
                </div>
            )}
        </div>
    );
}
