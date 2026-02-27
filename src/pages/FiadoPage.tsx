import { useState, useEffect } from "react";
import { useAppStore } from "../stores/useAppStore";
import {
    listCustomers,
    createCustomer,
    getCustomerLedger,
    getCustomerPayments,
    registerPayment,
} from "../lib/tauri";
import type { Customer, Sale, Payment } from "../lib/tauri";
import { formatARS, formatDate, formatPaymentMethod } from "../lib/format";
import { PAYMENT_METHODS } from "../lib/constants";

export default function FiadoPage() {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [ledger, setLedger] = useState<Sale[]>([]);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [showNewCustomer, setShowNewCustomer] = useState(false);
    const [showPayment, setShowPayment] = useState(false);

    const [newName, setNewName] = useState("");
    const [newPhone, setNewPhone] = useState("");
    const [newLimit, setNewLimit] = useState("10000");

    const [payAmount, setPayAmount] = useState("");
    const [payMethod, setPayMethod] = useState("cash");
    const [payNotes, setPayNotes] = useState("");

    const addToast = useAppStore((s) => s.addToast);

    useEffect(() => { loadCustomers(); }, []);

    const loadCustomers = async () => {
        try { setCustomers(await listCustomers(false)); } catch { /* ignore */ }
    };

    const selectCustomer = async (customer: Customer) => {
        setSelectedCustomer(customer);
        try {
            const [l, p] = await Promise.all([
                getCustomerLedger(customer.id),
                getCustomerPayments(customer.id),
            ]);
            setLedger(l);
            setPayments(p);
        } catch { /* ignore */ }
    };

    const handleCreateCustomer = async () => {
        try {
            const customer = await createCustomer({
                name: newName,
                phone: newPhone || undefined,
                credit_limit: newLimit,
            });
            addToast(`Cliente "${customer.name}" creado`, "success");
            setShowNewCustomer(false);
            setNewName(""); setNewPhone(""); setNewLimit("10000");
            loadCustomers();
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        }
    };

    const handleRegisterPayment = async () => {
        if (!selectedCustomer) return;
        try {
            await registerPayment({
                customer_id: selectedCustomer.id,
                amount: payAmount,
                method: payMethod,
                notes: payNotes || undefined,
            });
            addToast(`Pago de ${formatARS(payAmount)} registrado`, "success");
            setShowPayment(false);
            setPayAmount(""); setPayNotes("");
            loadCustomers();
            selectCustomer(selectedCustomer);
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

    return (
        <div style={{ height: "100%", display: "flex" }}>
            {/* Customer List */}
            <div style={{
                width: 320, borderRight: "1px solid var(--color-border)",
                display: "flex", flexDirection: "column",
            }}>
                <div style={{
                    padding: "16px", borderBottom: "1px solid var(--color-border)",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                }}>
                    <h1 style={{ fontSize: 18, fontWeight: 800 }}>📒 Fiado</h1>
                    <button onClick={() => setShowNewCustomer(true)} style={{
                        padding: "6px 12px", background: "var(--color-accent-primary)",
                        border: "none", borderRadius: "var(--radius-md)",
                        color: "#fff", cursor: "pointer", fontWeight: 600, fontSize: 12,
                    }}>+ Nuevo</button>
                </div>
                <div style={{ flex: 1, overflow: "auto" }}>
                    {customers.map((c) => (
                        <div
                            key={c.id}
                            onClick={() => selectCustomer(c)}
                            style={{
                                padding: "12px 16px",
                                borderBottom: "1px solid var(--color-border)",
                                cursor: "pointer",
                                background: selectedCustomer?.id === c.id ? "var(--color-bg-active)" : "transparent",
                                transition: "background var(--transition-fast)",
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span style={{ fontWeight: 600, fontSize: 14 }}>{c.name}</span>
                                <span style={{
                                    fontSize: 14, fontWeight: 700,
                                    color: parseFloat(c.balance) > 0 ? "var(--color-accent-warning)" : "var(--color-accent-success)",
                                }} className="text-ars">
                                    {formatARS(c.balance)}
                                </span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--color-text-muted)", marginTop: 2 }}>
                                {c.phone || "Sin teléfono"} • Límite: {formatARS(c.credit_limit)}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Customer Detail */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                {!selectedCustomer ? (
                    <div style={{
                        flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
                        color: "var(--color-text-muted)", flexDirection: "column", gap: 8,
                    }}>
                        <span style={{ fontSize: 48, opacity: 0.3 }}>📒</span>
                        <p>Seleccione un cliente para ver su cuenta</p>
                    </div>
                ) : (
                    <>
                        {/* Customer Header */}
                        <div style={{
                            padding: "20px 24px", borderBottom: "1px solid var(--color-border)",
                            display: "flex", justifyContent: "space-between", alignItems: "center",
                        }}>
                            <div>
                                <h2 style={{ fontSize: 20, fontWeight: 700 }}>{selectedCustomer.name}</h2>
                                <p style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                                    {selectedCustomer.phone || "Sin teléfono"} • Cliente desde {formatDate(selectedCustomer.created_at).split(" ")[0]}
                                </p>
                            </div>
                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--color-accent-warning)" }} className="text-ars">
                                    {formatARS(selectedCustomer.balance)}
                                </div>
                                <p style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                                    Deuda actual • Límite: {formatARS(selectedCustomer.credit_limit)}
                                </p>
                                {parseFloat(selectedCustomer.balance) > 0 && (
                                    <button onClick={() => { setShowPayment(true); setPayAmount(selectedCustomer.balance); }} style={{
                                        marginTop: 8, padding: "8px 16px",
                                        background: "var(--color-accent-success)",
                                        border: "none", borderRadius: "var(--radius-md)",
                                        color: "#fff", cursor: "pointer", fontWeight: 700, fontSize: 13,
                                    }}>Registrar Pago</button>
                                )}
                            </div>
                        </div>

                        {/* Ledger */}
                        <div style={{ flex: 1, overflow: "auto", padding: "16px 24px" }}>
                            <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 12 }}>
                                Historial de Compras (Fiado)
                            </h3>
                            {ledger.length === 0 ? (
                                <p style={{ color: "var(--color-text-muted)", fontSize: 13 }}>No hay compras fiadas</p>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                    {ledger.map((sale) => (
                                        <div key={sale.id} style={{
                                            display: "flex", justifyContent: "space-between", padding: "10px 12px",
                                            background: "var(--color-bg-card)", borderRadius: "var(--radius-sm)",
                                            fontSize: 13,
                                        }}>
                                            <div>
                                                <span style={{ color: "var(--color-text-muted)" }}>{formatDate(sale.created_at)}</span>
                                            </div>
                                            <span style={{ fontWeight: 600, color: "var(--color-accent-danger)" }} className="text-ars">
                                                +{formatARS(sale.total)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-secondary)", marginTop: 24, marginBottom: 12 }}>
                                Historial de Pagos
                            </h3>
                            {payments.length === 0 ? (
                                <p style={{ color: "var(--color-text-muted)", fontSize: 13 }}>No hay pagos registrados</p>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                    {payments.map((p) => (
                                        <div key={p.id} style={{
                                            display: "flex", justifyContent: "space-between", padding: "10px 12px",
                                            background: "var(--color-bg-card)", borderRadius: "var(--radius-sm)",
                                            fontSize: 13,
                                        }}>
                                            <div>
                                                <span style={{ color: "var(--color-text-muted)" }}>{formatDate(p.created_at)}</span>
                                                <span style={{ marginLeft: 8, fontSize: 11, color: "var(--color-text-muted)" }}>
                                                    ({formatPaymentMethod(p.method)})
                                                </span>
                                            </div>
                                            <span style={{ fontWeight: 600, color: "var(--color-accent-success)" }} className="text-ars">
                                                −{formatARS(p.amount)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* New Customer Modal */}
            {showNewCustomer && (
                <div style={{
                    position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
                    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
                }} onClick={() => setShowNewCustomer(false)}>
                    <div className="animate-fade-in" onClick={(e) => e.stopPropagation()} style={{
                        width: 400, background: "var(--color-bg-card)",
                        borderRadius: "var(--radius-xl)", padding: 24,
                        border: "1px solid var(--color-border)",
                    }}>
                        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Nuevo Cliente</h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre *" style={inputStyle} />
                            <input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Teléfono" style={inputStyle} />
                            <input value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="Límite de crédito" style={inputStyle} type="number" />
                        </div>
                        <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                            <button onClick={() => setShowNewCustomer(false)} style={{
                                flex: 1, padding: "10px 0", background: "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                                color: "var(--color-text-secondary)", cursor: "pointer",
                            }}>Cancelar</button>
                            <button onClick={handleCreateCustomer} style={{
                                flex: 2, padding: "10px 0", background: "var(--color-accent-primary)",
                                border: "none", borderRadius: "var(--radius-md)",
                                color: "#fff", cursor: "pointer", fontWeight: 700,
                            }}>Crear Cliente</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Payment Modal */}
            {showPayment && (
                <div style={{
                    position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)",
                    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
                }} onClick={() => setShowPayment(false)}>
                    <div className="animate-fade-in" onClick={(e) => e.stopPropagation()} style={{
                        width: 400, background: "var(--color-bg-card)",
                        borderRadius: "var(--radius-xl)", padding: 24,
                        border: "1px solid var(--color-border)",
                    }}>
                        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Registrar Pago</h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 4, display: "block" }}>Monto</label>
                                <input value={payAmount} onChange={(e) => setPayAmount(e.target.value)} style={inputStyle} type="number" step="0.01" />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 4, display: "block" }}>Método</label>
                                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={inputStyle}>
                                    {PAYMENT_METHODS.filter((m) => m.value !== "fiado").map((m) => (
                                        <option key={m.value} value={m.value}>{m.icon} {m.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 4, display: "block" }}>Notas</label>
                                <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Opcional" style={inputStyle} />
                            </div>
                        </div>
                        <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                            <button onClick={() => setShowPayment(false)} style={{
                                flex: 1, padding: "10px 0", background: "var(--color-bg-elevated)",
                                border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)",
                                color: "var(--color-text-secondary)", cursor: "pointer",
                            }}>Cancelar</button>
                            <button onClick={handleRegisterPayment} style={{
                                flex: 2, padding: "10px 0", background: "var(--color-accent-success)",
                                border: "none", borderRadius: "var(--radius-md)",
                                color: "#fff", cursor: "pointer", fontWeight: 700,
                            }}>Registrar Pago</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
