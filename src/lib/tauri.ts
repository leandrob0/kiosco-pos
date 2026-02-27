import { invoke } from "@tauri-apps/api/core";

// ===== Type Definitions (mirrors Rust models) =====

export interface Category {
    id: string;
    name: string;
    description: string | null;
    created_at: string;
}

export interface Supplier {
    id: string;
    name: string;
    contact_info: string | null;
    phone: string | null;
    created_at: string;
}

export interface Product {
    id: string;
    barcode: string | null;
    name: string;
    description: string | null;
    category_id: string | null;
    supplier_id: string | null;
    cost_price: string;
    sell_price: string;
    iva_rate: string;
    stock_qty: number;
    min_stock: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface Customer {
    id: string;
    name: string;
    phone: string | null;
    balance: string;
    credit_limit: string;
    notes: string | null;
    is_active: boolean;
    created_at: string;
}

export interface Sale {
    id: string;
    session_id: string;
    customer_id: string | null;
    payment_method: string;
    subtotal: string;
    iva_total: string;
    total: string;
    is_fiado: boolean;
    created_at: string;
}

export interface SaleItem {
    id: string;
    sale_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    iva_rate: string;
    subtotal: string;
}

export interface CashSession {
    id: string;
    opened_at: string;
    closed_at: string | null;
    opening_cash: string;
    closing_cash: string | null;
    expected_cash: string | null;
    difference: string | null;
    notes: string | null;
}

export interface Payment {
    id: string;
    customer_id: string;
    amount: string;
    method: string;
    notes: string | null;
    created_at: string;
}

export interface PriceUpdate {
    id: string;
    scope: string;
    scope_id: string | null;
    percentage: string;
    rounding_rule: string;
    products_affected: number;
    applied_at: string;
}

export interface PriceUpdatePreview {
    product_id: string;
    product_name: string;
    current_price: string;
    new_price: string;
}

export interface DailySummary {
    date: string;
    total_sales: number;
    total_revenue: string;
    total_iva: string;
    cash_total: string;
    digital_total: string;
    fiado_total: string;
}

export interface TopProduct {
    product_name: string;
    total_quantity: number;
    total_revenue: string;
}

export interface CategorySales {
    category_name: string;
    total_sales: number;
    total_revenue: string;
}

// ===== Input DTOs =====

export interface ProductFilter {
    search?: string;
    category_id?: string;
    supplier_id?: string;
    low_stock_only?: boolean;
    active_only?: boolean;
}

export interface NewProduct {
    barcode?: string;
    name: string;
    description?: string;
    category_id?: string;
    supplier_id?: string;
    cost_price: string;
    sell_price: string;
    iva_rate: string;
    stock_qty: number;
    min_stock: number;
}

export interface NewSale {
    payment_method: string;
    customer_id?: string;
    items: { product_id: string; quantity: number }[];
}

export interface NewCustomer {
    name: string;
    phone?: string;
    credit_limit: string;
    notes?: string;
}

export interface BulkPriceUpdateRequest {
    scope: { AllProducts: null } | { ByCategory: string } | { BySupplier: string };
    percentage: string;
    rounding_rule: "None" | "Nearest5" | "Nearest10";
}

// ===== API Functions (typed invoke wrappers) =====

// Categories
export const listCategories = () => invoke<Category[]>("cmd_list_categories");
export const createCategory = (input: { name: string; description?: string }) =>
    invoke<Category>("cmd_create_category", { input });
export const updateCategory = (input: { id: string; name?: string; description?: string }) =>
    invoke<Category>("cmd_update_category", { input });
export const deleteCategory = (id: string) => invoke<void>("cmd_delete_category", { id });

// Products
export const listProducts = (filter: ProductFilter = {}) =>
    invoke<Product[]>("cmd_list_products", { filter });
export const getProductByBarcode = (barcode: string) =>
    invoke<Product>("cmd_get_product_by_barcode", { barcode });
export const getProductById = (id: string) =>
    invoke<Product>("cmd_get_product_by_id", { id });
export const createProduct = (input: NewProduct) =>
    invoke<Product>("cmd_create_product", { input });
export const updateProduct = (input: { id: string;[key: string]: unknown }) =>
    invoke<Product>("cmd_update_product", { input });
export const toggleProductActive = (id: string) =>
    invoke<Product>("cmd_toggle_product_active", { id });

// Sales
export const createSale = (input: NewSale) => invoke<Sale>("cmd_create_sale", { input });
export const getSale = (id: string) => invoke<Sale>("cmd_get_sale", { id });
export const getSaleItems = (saleId: string) =>
    invoke<SaleItem[]>("cmd_get_sale_items", { saleId });
export const getDailySales = (date: string) =>
    invoke<Sale[]>("cmd_get_daily_sales", { date });
export const getDailySummary = (date: string) =>
    invoke<DailySummary>("cmd_get_daily_summary", { date });

// Customers
export const listCustomers = (activeOnly: boolean = true) =>
    invoke<Customer[]>("cmd_list_customers", { activeOnly });
export const getCustomer = (id: string) => invoke<Customer>("cmd_get_customer", { id });
export const createCustomer = (input: NewCustomer) =>
    invoke<Customer>("cmd_create_customer", { input });
export const updateCustomer = (input: { id: string;[key: string]: unknown }) =>
    invoke<Customer>("cmd_update_customer", { input });

// Fiado
export const registerPayment = (input: {
    customer_id: string;
    amount: string;
    method: string;
    notes?: string;
}) => invoke<Payment>("cmd_register_payment", { input });
export const getCustomerLedger = (customerId: string) =>
    invoke<Sale[]>("cmd_get_customer_ledger", { customerId });
export const getCustomerPayments = (customerId: string) =>
    invoke<Payment[]>("cmd_get_customer_payments", { customerId });

// Inventory
export const adjustStock = (productId: string, delta: number) =>
    invoke<Product>("cmd_adjust_stock", { productId, delta });
export const getLowStock = () => invoke<Product[]>("cmd_get_low_stock");

// Pricing
export const previewPriceUpdate = (request: BulkPriceUpdateRequest) =>
    invoke<PriceUpdatePreview[]>("cmd_preview_price_update", { request });
export const applyPriceUpdate = (request: BulkPriceUpdateRequest) =>
    invoke<PriceUpdate>("cmd_apply_price_update", { request });
export const getPriceUpdateHistory = () =>
    invoke<PriceUpdate[]>("cmd_get_price_update_history");

// Cash Register
export const openCaja = (input: { opening_cash: string }) =>
    invoke<CashSession>("cmd_open_caja", { input });
export const closeCaja = (input: { closing_cash: string; notes?: string }) =>
    invoke<CashSession>("cmd_close_caja", { input });
export const getActiveSession = () =>
    invoke<CashSession | null>("cmd_get_active_session");
export const getSessionHistory = (limit: number = 10) =>
    invoke<CashSession[]>("cmd_get_session_history", { limit });

// Reports
export const getTopProducts = (dateFrom: string, dateTo: string, limit: number = 10) =>
    invoke<TopProduct[]>("cmd_top_products", { dateFrom, dateTo, limit });
export const getSalesByCategory = (dateFrom: string, dateTo: string) =>
    invoke<CategorySales[]>("cmd_sales_by_category", { dateFrom, dateTo });
