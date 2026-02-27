import { useState, useEffect } from "react";
import { useCajaStore } from "../stores/useCajaStore";
import { useAppStore } from "../stores/useAppStore";
import {
    openCaja, closeCaja, getActiveSession, getSessionHistory,
} from "../lib/tauri";
import type { CashSession } from "../lib/tauri";
import { formatARS, formatDate } from "../lib/format";

export default function CajaPage() {
    const activeSession = useCajaStore((s) => s.activeSession);
    const setActiveSession = useCajaStore((s) => s.setActiveSession);
    const [history, setHistory] = useState<CashSession[]>([]);
    const [openingCash, setOpeningCash] = useState("");
    const [closingCash, setClosingCash] = useState("");
    const [closeNotes, setCloseNotes] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const addToast = useAppStore((s) => s.addToast);

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            const [session, hist] = await Promise.all([
                getActiveSession(), getSessionHistory(20),
            ]);
            setActiveSession(session);
            setHistory(hist);
        } catch { /* ignore */ }
    };

    const handleOpen = async () => {
        if (!openingCash) return;
        setIsProcessing(true);
        try {
            const session = await openCaja({ opening_cash: openingCash });
            setActiveSession(session);
            setOpeningCash("");
            addToast("Caja abierta", "success");
            loadData();
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        } finally { setIsProcessing(false); }
    };

    const handleClose = async () => {
        if (!closingCash) return;
        setIsProcessing(true);
        try {
            const session = await closeCaja({
                closing_cash: closingCash,
                notes: closeNotes || undefined,
            });
            setActiveSession(null);
            setClosingCash(""); setCloseNotes("");
            addToast(`Caja cerrada — Dif: ${formatARS(session.difference || "0")}`, "info");
            loadData();
        } catch (err) {
            addToast(`Error: ${err}`, "error");
        } finally { setIsProcessing(false); }
    };

    const inp: React.CSSProperties = {
        width: "100%", padding: "14px 16px",
        background: "var(--color-bg-elevated)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-lg)",
        color: "var(--color-text-primary)",
        fontSize: 18, fontWeight: 600, outline: "none",
        textAlign: "center",
    };

    return (
        <div style={{ height: "100%", overflow: "auto", padding: 24 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 24 }}>
                💰 Caja Registradora
            </h1>
            <div style={{ display: "flex", gap: 24, maxWidth: 900 }}>
                {/* Status Card */}
                <div style={{
                    flex: 1, background: "var(--color-bg-card)",
                    borderRadius: "var(--radius-xl)",
                    border: "1px solid var(--color-border)", padding: 24,
                }}>
                    <div style={{
                        display: "flex", alignItems: "center", gap: 12,
                        marginBottom: 20,
                    }}>
                        <div style={{
                            width: 12, height: 12, borderRadius: "50%",
                            background: activeSession
                                ? "var(--color-accent-success)"
                                : "var(--color-accent-danger)",
                            boxShadow: activeSession
                                ? "0 0 12px rgba(34,197,94,0.5)"
                                : "0 0 12px rgba(239,68,68,0.5)",
                        }} />
                        <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                            {activeSession ? "Caja Abierta" : "Caja Cerrada"}
                        </h2>
                    </div>

                    {activeSession ? (
                        <>
                            <div style={{
                                padding: 16, background: "var(--color-bg-elevated)",
                                borderRadius: "var(--radius-lg)", marginBottom: 20,
                            }}>
                                <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                                    Abierta: {formatDate(activeSession.opened_at)}
                                </div>
                                <div style={{
                                    fontSize: 14, color: "var(--color-text-secondary)",
                                    marginTop: 8,
                                }}>
                                    Efectivo inicial:{" "}
                                    <strong style={{ color: "var(--color-text-primary)" }}>
                                        {formatARS(activeSession.opening_cash)}
                                    </strong>
                                </div>
                            </div>
                            <h3 style={{
                                fontSize: 14, fontWeight: 600, marginBottom: 8,
                                color: "var(--color-text-secondary)",
                            }}>Cerrar Caja</h3>
                            <input
                                value={closingCash}
                                onChange={(e) => setClosingCash(e.target.value)}
                                placeholder="Efectivo contado" style={inp}
                                type="number" step="0.01"
                            />
                            <input
                                value={closeNotes}
                                onChange={(e) => setCloseNotes(e.target.value)}
                                placeholder="Notas (opcional)"
                                style={{
                                    ...inp, fontSize: 14, fontWeight: 400,
                                    textAlign: "left", marginTop: 8,
                                }}
                            />
                            <button
                                onClick={handleClose} disabled={isProcessing}
                                style={{
                                    width: "100%", marginTop: 12, padding: "14px 0",
                                    background: "linear-gradient(135deg, #ef4444, #dc2626)",
                                    border: "none", borderRadius: "var(--radius-lg)",
                                    color: "#fff", cursor: "pointer",
                                    fontWeight: 700, fontSize: 16,
                                }}
                            >
                                {isProcessing ? "Cerrando..." : "Cerrar Caja"}
                            </button>
                        </>
                    ) : (
                        <>
                            <h3 style={{
                                fontSize: 14, fontWeight: 600, marginBottom: 8,
                                color: "var(--color-text-secondary)",
                            }}>Abrir Caja</h3>
                            <input
                                value={openingCash}
                                onChange={(e) => setOpeningCash(e.target.value)}
                                placeholder="Efectivo inicial" style={inp}
                                type="number" step="0.01" autoFocus
                            />
                            <button
                                onClick={handleOpen} disabled={isProcessing}
                                style={{
                                    width: "100%", marginTop: 12, padding: "14px 0",
                                    background: "linear-gradient(135deg, #22c55e, #16a34a)",
                                    border: "none", borderRadius: "var(--radius-lg)",
                                    color: "#fff", cursor: "pointer",
                                    fontWeight: 700, fontSize: 16,
                                }}
                            >
                                {isProcessing ? "Abriendo..." : "Abrir Caja"}
                            </button>
                        </>
                    )}
                </div>

                {/* History */}
                <div style={{ flex: 1 }}>
                    <h3 style={{
                        fontSize: 14, fontWeight: 600,
                        color: "var(--color-text-secondary)", marginBottom: 12,
                    }}>Historial de Sesiones</h3>
                    <div style={{
                        display: "flex", flexDirection: "column", gap: 8,
                    }}>
                        {history.filter((s) => s.closed_at).map((s) => (
                            <div key={s.id} style={{
                                padding: "12px 16px",
                                background: "var(--color-bg-card)",
                                borderRadius: "var(--radius-md)",
                                border: "1px solid var(--color-border)",
                            }}>
                                <div style={{
                                    display: "flex", justifyContent: "space-between",
                                    marginBottom: 4,
                                }}>
                                    <span style={{
                                        fontSize: 12, color: "var(--color-text-muted)",
                                    }}>{formatDate(s.opened_at)}</span>
                                    <span style={{
                                        fontSize: 12, fontWeight: 600,
                                        color: parseFloat(s.difference || "0") === 0
                                            ? "var(--color-accent-success)"
                                            : "var(--color-accent-warning)",
                                    }}>Dif: {formatARS(s.difference || "0")}</span>
                                </div>
                                <div style={{
                                    display: "flex", justifyContent: "space-between",
                                    fontSize: 13,
                                }}>
                                    <span style={{ color: "var(--color-text-secondary)" }}>
                                        Apertura: {formatARS(s.opening_cash)}
                                    </span>
                                    <span style={{ color: "var(--color-text-secondary)" }}>
                                        Cierre: {formatARS(s.closing_cash || "0")}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
