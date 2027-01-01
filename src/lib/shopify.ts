const STORE_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN!;
const CLIENT_ID = process.env.SHOPIFY_CLIENT_ID!;
const CLIENT_SECRET = process.env.SHOPIFY_CLIENT_SECRET!;
const API_VERSION = process.env.SHOPIFY_API_VERSION || '2026-10';

async function getShopifyAccessToken(): Promise<string> {
  const response = await fetch(`https://${STORE_DOMAIN}/admin/oauth/access_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      grant_type: 'client_credentials',
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gagal mendapatkan Shopify Access Token: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.access_token;
}

export async function fetchShopifyData() {
  const accessToken = await getShopifyAccessToken();

  const headers = {
    'X-Shopify-Access-Token': accessToken,
    'Content-Type': 'application/json',
  };

  const [productsRes, ordersRes] = await Promise.all([
    fetch(`https://${STORE_DOMAIN}/admin/api/${API_VERSION}/products.json?limit=50&status=active`, {
      headers,
      cache: 'no-store',
    }),
    fetch(`https://${STORE_DOMAIN}/admin/api/${API_VERSION}/orders.json?status=any&limit=50`, {
      headers,
      cache: 'no-store',
    }),
  ]);

  if (!productsRes.ok) {
    const errText = await productsRes.text();
    throw new Error(`Gagal mengambil produk Shopify (${productsRes.status}): ${errText}`);
  }
  if (!ordersRes.ok) {
    const errText = await ordersRes.text();
    throw new Error(`Gagal mengambil pesanan Shopify (${ordersRes.status}): ${errText}`);
  }

  const { products } = await productsRes.json();
  const { orders } = await ordersRes.json();

  return { products, orders };
}