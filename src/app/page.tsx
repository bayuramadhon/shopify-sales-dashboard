'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  RefreshCw,
  DollarSign,
  ShoppingBag,
  Package,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface Kpis {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  lowStockCount: number;
}

interface SalesChartPoint {
  date: string;
  revenue: number;
  orders: number;
}

interface Product {
  id: string;
  shopifyProductId: string;
  title: string;
  vendor: string | null;
  status: string;
  price: number;
  inventoryQty: number;
}

interface OrderItem {
  id: string;
  title: string;
  quantity: number;
  price: number;
}

interface Order {
  id: string;
  shopifyOrderId: string;
  orderNumber: string;
  customerName: string;
  totalPrice: number;
  financialStatus: string;
  processedAt: string;
  items: OrderItem[];
}

interface DashboardData {
  kpis: Kpis;
  salesChart: SalesChartPoint[];
  products: Product[];
  orders: Order[];
}

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat data dashboard');
      const json: DashboardData = await res.json();
      setData(json);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan memuat data',
      });
    } finally {
      setLoading(false);
    }
  }, []);

 useEffect(() => {
  let active = true;

  const initDashboard = async () => {
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat data dashboard');
      const json: DashboardData = await res.json();
      if (active) setData(json);
    } catch (err) {
      if (active) {
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Terjadi kesalahan memuat data',
        });
      }
    } finally {
      if (active) setLoading(false);
    }
  };

  void initDashboard();

  return () => {
    active = false;
  };
}, []);

  const handleSync = async () => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const rawText = await res.text();

      let json: {
        success?: boolean;
        message?: string;
        syncedProducts?: number;
        syncedOrders?: number;
      } = {};

      if (rawText) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed === 'object') {
            json = parsed;
          }
        } catch {
          throw new Error(
            res.ok
              ? 'Respons server bukan format JSON yang valid.'
              : `Sinkronisasi gagal (HTTP ${res.status}): Respons server tidak valid.`
          );
        }
      }

      if (!res.ok || !json.success) {
        throw new Error(
          json.message || `Sinkronisasi gagal (HTTP ${res.status})`
        );
      }

      setStatusMessage({
        type: 'success',
        text: `Sinkronisasi berhasil: ${json.syncedProducts ?? 0} produk & ${json.syncedOrders ?? 0} pesanan diperbarui.`,
      });
      await loadDashboard();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal sinkronisasi dengan Shopify',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Internal Sales & Inventory Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Toko: <span className="font-medium text-slate-700">bayu-internal-store</span> • PostgreSQL Neon Sync
            </p>
          </div>
          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Menyinkronkan...' : 'Sync Shopify'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Notifikasi Status */}
        {statusMessage && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
              statusMessage.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Kartu KPI */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Total Pendapatan</span>
              <DollarSign className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : formatRupiah(data?.kpis.totalRevenue ?? 0)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Total Pesanan</span>
              <ShoppingBag className="h-5 w-5 text-blue-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : data?.kpis.totalOrders ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Total Produk</span>
              <Package className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? '...' : data?.kpis.totalProducts ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Stok Menipis (&le; 5)</span>
              <AlertTriangle className="h-5 w-5 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {loading ? '...' : data?.kpis.lowStockCount ?? 0}
            </p>
          </div>
        </div>

        {/* Grafik Penjualan */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Tren Pendapatan Harian
          </h2>
          {data && data.salesChart.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.salesChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="#64748b"
                    tickFormatter={(val) => `${Math.round(val / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatRupiah(Number(value ?? 0)),
                      'Pendapatan',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0f172a"
                    fill="#cbd5e1"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-400">
              Belum ada data penjualan. Klik tombol &ldquo;Sync Shopify&rdquo; di kanan atas.
            </div>
          )}
        </div>

        {/* Tabel Produk & Pesanan */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Inventaris Produk */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Inventaris Produk</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Produk</th>
                    <th className="px-6 py-3">Harga</th>
                    <th className="px-6 py-3">Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.products.length ? (
                    data.products.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-medium text-slate-900">
                          {product.title}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {formatRupiah(product.price)}
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              product.inventoryQty === 0
                                ? 'bg-rose-100 text-rose-700'
                                : product.inventoryQty <= 5
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {product.inventoryQty} unit
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-6 py-8 text-center text-slate-400">
                        Belum ada produk tersinkronisasi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pesanan Terbaru */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Pesanan Terbaru</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Order</th>
                    <th className="px-6 py-3">Pelanggan</th>
                    <th className="px-6 py-3">Total</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data?.orders.length ? (
                    data.orders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-medium text-slate-900">
                          #{order.orderNumber}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {order.customerName}
                        </td>
                        <td className="px-6 py-3.5 text-slate-900">
                          {formatRupiah(order.totalPrice)}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                            <Clock className="h-3 w-3" />
                            {order.financialStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                        Belum ada pesanan tersinkronisasi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}