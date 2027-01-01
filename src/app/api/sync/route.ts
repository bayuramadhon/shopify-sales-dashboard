import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fetchShopifyData } from '@/lib/shopify';

export async function POST() {
  try {
    const { products, orders } = await fetchShopifyData();

    // 1. Sinkronisasi Produk ke PostgreSQL
    const productMap = new Map<string, string>();

    for (const item of products) {
      const shopifyProductId = String(item.id);
      const firstVariant = item.variants?.[0];
      const totalInventory =
        item.variants?.reduce(
          (sum: number, v: { inventory_quantity?: number }) => sum + (v.inventory_quantity ?? 0),
          0
        ) ?? 0;

      const savedProduct = await prisma.product.upsert({
        where: { shopifyProductId },
        update: {
          title: item.title,
          vendor: item.vendor || null,
          status: item.status || 'active',
          price: firstVariant?.price ? Number(firstVariant.price) : 0,
          inventoryQty: totalInventory,
          imageUrl: item.image?.src || null,
        },
        create: {
          shopifyProductId,
          title: item.title,
          vendor: item.vendor || null,
          status: item.status || 'active',
          price: firstVariant?.price ? Number(firstVariant.price) : 0,
          inventoryQty: totalInventory,
          imageUrl: item.image?.src || null,
        },
      });

      productMap.set(shopifyProductId, savedProduct.id);
    }

    // 2. Sinkronisasi Pesanan & Item Pesanan ke PostgreSQL
    for (const order of orders) {
      const shopifyOrderId = String(order.id);
      const customerName = order.customer
        ? `${order.customer.first_name ?? ''} ${order.customer.last_name ?? ''}`.trim() || 'Guest'
        : 'Guest';

      const savedOrder = await prisma.order.upsert({
        where: { shopifyOrderId },
        update: {
          orderNumber: String(order.order_number || order.name),
          customerName,
          totalPrice: Number(order.total_price || 0),
          financialStatus: order.financial_status || 'pending',
          processedAt: new Date(order.processed_at || order.created_at),
        },
        create: {
          shopifyOrderId,
          orderNumber: String(order.order_number || order.name),
          customerName,
          totalPrice: Number(order.total_price || 0),
          financialStatus: order.financial_status || 'pending',
          processedAt: new Date(order.processed_at || order.created_at),
        },
      });

      // Reset & simpan ulang line items agar tetap akurat saat re-sync
      await prisma.orderItem.deleteMany({
        where: { orderId: savedOrder.id },
      });

      if (Array.isArray(order.line_items) && order.line_items.length > 0) {
        await prisma.orderItem.createMany({
          data: order.line_items.map(
            (line: { product_id?: number; title: string; quantity: number; price: string }) => ({
              orderId: savedOrder.id,
              productId: line.product_id ? productMap.get(String(line.product_id)) ?? null : null,
              title: line.title,
              quantity: line.quantity,
              price: Number(line.price || 0),
            })
          ),
        });
      }
    }

    return NextResponse.json({
      success: true,
      syncedProducts: products.length,
      syncedOrders: orders.length,
    });
  } catch (error) {
    console.error('Shopify Sync Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Terjadi kesalahan saat sinkronisasi',
      },
      { status: 500 }
    );
  }
}