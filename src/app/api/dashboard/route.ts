import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { Product, Order, OrderItem } from '@/generated/prisma/client';

type OrderWithItems = Order & { items: OrderItem[] };

export async function GET() {
  try {
    const [products, orders]: [Product[], OrderWithItems[]] = await Promise.all([
      prisma.product.findMany({
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.order.findMany({
        include: { items: true },
        orderBy: { processedAt: 'desc' },
      }),
    ]);

    // Hitung KPI utama
    const validOrders = orders.filter(
      (o: OrderWithItems) => o.financialStatus !== 'refunded'
    );
    const totalRevenue = validOrders.reduce(
      (sum: number, order: OrderWithItems) => sum + Number(order.totalPrice),
      0
    );
    const totalOrders = orders.length;
    const totalProducts = products.length;
    const lowStockProducts = products.filter((p: Product) => p.inventoryQty <= 5);

    // Kelompokkan pendapatan harian untuk grafik Recharts (urut kronologis)
    const dailySalesMap = new Map<
      string,
      { date: string; revenue: number; orders: number }
    >();

    const sortedOrdersAsc = [...validOrders].sort(
      (a: OrderWithItems, b: OrderWithItems) =>
        new Date(a.processedAt).getTime() - new Date(b.processedAt).getTime()
    );

    for (const order of sortedOrdersAsc) {
      const dateKey = new Date(order.processedAt).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
      });

      const existing = dailySalesMap.get(dateKey) ?? {
        date: dateKey,
        revenue: 0,
        orders: 0,
      };

      existing.revenue += Number(order.totalPrice);
      existing.orders += 1;
      dailySalesMap.set(dateKey, existing);
    }

    // Konversi tipe Decimal Prisma menjadi number agar aman diserialisasi ke JSON
    const formattedProducts = products.map((product: Product) => ({
      ...product,
      price: Number(product.price),
    }));

    const formattedOrders = orders.map((order: OrderWithItems) => ({
      ...order,
      totalPrice: Number(order.totalPrice),
      items: order.items.map((item: OrderItem) => ({
        ...item,
        price: Number(item.price),
      })),
    }));

    return NextResponse.json({
      kpis: {
        totalRevenue,
        totalOrders,
        totalProducts,
        lowStockCount: lowStockProducts.length,
      },
      salesChart: Array.from(dailySalesMap.values()),
      products: formattedProducts,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Dashboard API Error:', error);
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'Gagal memuat data analitik dashboard',
      },
      { status: 500 }
    );
  }
}