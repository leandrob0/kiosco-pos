import { Routes, Route, NavLink, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useCajaStore } from "./stores/useCajaStore";
import { useAppStore } from "./stores/useAppStore";
import { getActiveSession } from "./lib/tauri";
import PosPage from "./pages/PosPage";
import InventoryPage from "./pages/InventoryPage";
import FiadoPage from "./pages/FiadoPage";
import CajaPage from "./pages/CajaPage";
import ReportsPage from "./pages/ReportsPage";

const NAV_ITEMS = [
    { path: "/", label: "Ventas", icon: "🛒", shortcut: "F1" },
    { path: "/inventory", label: "Inventario", icon: "📦", shortcut: "F12" },
    { path: "/fiado", label: "Fiado", icon: "📒", shortcut: "F3" },
    { path: "/caja", label: "Caja", icon: "💰", shortcut: "F5" },
    { path: "/reports", label: "Reportes", icon: "📊", shortcut: "" },
];

function ToastContainer() {
    const toasts = useAppStore((s) => s.toasts);
    const removeToast = useAppStore((s) => s.removeToast);

    if (toasts.length === 0) return null;

    return (
        <div style={{
            position: "fixed",
            top: 16,
            right: 16,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            gap: 8,
        }}>
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    onClick={() => removeToast(toast.id)}
                    className="animate-slide-in"
                    style={{
                        padding: "12px 20px",
                        borderRadius: "var(--radius-md)",
                        background:
                            toast.type === "success" ? "#166534" :
                                toast.type === "error" ? "#991b1b" :
                                    toast.type === "warning" ? "#92400e" :
                                        "#1e3a5f",
                        color: "var(--color-text-primary)",
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: "pointer",
                        boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
                        border: `1px solid ${toast.type === "success" ? "#22c55e33" :
                                toast.type === "error" ? "#ef444433" :
                                    toast.type === "warning" ? "#f59e0b33" :
                                        "#38bdf833"
                            }`,
                        maxWidth: 360,
                    }}
                >
                    {toast.message}
                </div>
            ))}
        </div>
    );
}

export default function App() {
    const activeSession = useCajaStore((s) => s.activeSession);
    const setActiveSession = useCajaStore((s) => s.setActiveSession);
    const location = useLocation();

    useEffect(() => {
        getActiveSession()
            .then((session) => setActiveSession(session))
            .catch(() => setActiveSession(null));
    }, [setActiveSession]);

    return (
        <>
            {/* Sidebar Navigation */}
            <nav style={{
                width: 220,
                minWidth: 220,
                background: "var(--color-bg-secondary)",
                borderRight: "1px solid var(--color-border)",
                display: "flex",
                flexDirection: "column",
                height: "100%",
            }}>
                {/* Logo */}
                <div style={{
                    padding: "20px 16px",
                    borderBottom: "1px solid var(--color-border)",
                }}>
                    <h1 style={{
                        fontSize: 20,
                        fontWeight: 800,
                        background: "linear-gradient(135deg, #6366f1, #a855f7)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        letterSpacing: "-0.5px",
                    }}>
                        KioscoPOS
                    </h1>
                    <p style={{
                        fontSize: 11,
                        color: "var(--color-text-muted)",
                        marginTop: 4,
                    }}>
                        Punto de Venta
                    </p>
                </div>

                {/* Nav Links */}
                <div style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
                    {NAV_ITEMS.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 12,
                                padding: "10px 12px",
                                borderRadius: "var(--radius-md)",
                                textDecoration: "none",
                                fontSize: 14,
                                fontWeight: 500,
                                color: location.pathname === item.path
                                    ? "var(--color-text-primary)"
                                    : "var(--color-text-secondary)",
                                background: location.pathname === item.path
                                    ? "var(--color-bg-active)"
                                    : "transparent",
                                transition: "all var(--transition-fast)",
                            }}
                        >
                            <span style={{ fontSize: 18 }}>{item.icon}</span>
                            <span style={{ flex: 1 }}>{item.label}</span>
                            {item.shortcut && <span className="kbd">{item.shortcut}</span>}
                        </NavLink>
                    ))}
                </div>

                {/* Caja Status Footer */}
                <div style={{
                    padding: "12px 16px",
                    borderTop: "1px solid var(--color-border)",
                }}>
                    <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 12,
                    }}>
                        <div style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: activeSession ? "var(--color-accent-success)" : "var(--color-accent-danger)",
                            boxShadow: activeSession
                                ? "0 0 8px rgba(34, 197, 94, 0.5)"
                                : "0 0 8px rgba(239, 68, 68, 0.5)",
                        }} />
                        <span style={{ color: "var(--color-text-secondary)" }}>
                            Caja: {activeSession ? "Abierta" : "Cerrada"}
                        </span>
                    </div>
                </div>
            </nav>

            {/* Main Content */}
            <main style={{
                flex: 1,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
            }}>
                <Routes>
                    <Route path="/" element={<PosPage />} />
                    <Route path="/inventory" element={<InventoryPage />} />
                    <Route path="/fiado" element={<FiadoPage />} />
                    <Route path="/caja" element={<CajaPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                </Routes>
            </main>

            <ToastContainer />
        </>
    );
}
