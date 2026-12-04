import assert from 'node:assert/strict';
import test from 'node:test';

const baseUrl = process.env.STOREFRONT_BASE_URL ?? 'http://127.0.0.1:3200';

async function page(path) {
  const response = await fetch(new URL(path, baseUrl));
  return { response, html: await response.text() };
}

test('homepage and catalogue render Persian RTL content and a collapsed mobile filter control', async () => {
  const home = await page('/');
  assert.equal(home.response.status, 200);
  assert.match(home.html, /lang="fa"[^>]*dir="rtl"/);
  assert.match(home.html, /سفر، از یک/);

  const catalogue = await page('/products');
  assert.equal(catalogue.response.status, 200);
  assert.match(catalogue.html, /aria-expanded="false"/);
  assert.match(catalogue.html, /name="search"/);
  assert.match(catalogue.html, /name="minPrice"/);
  assert.ok(catalogue.html.includes('کارگاه آشپزی کاشانی'));
  assert.ok(catalogue.html.includes('۱٬۶۵۰٬۰۰۰ تومان'));
});

test('catalogue query parameters remain selected and visible in the collapsed filter summary', async () => {
  const { response, html } = await page(
    '/products?type=FLIGHT&search=%D9%BE%D8%B1%D9%88%D8%A7%D8%B2',
  );
  assert.equal(response.status, 200);
  assert.match(html, /aria-label="2 فیلتر فعال"/);
  assert.match(html, /جست‌وجو: پرواز/);
  assert.match(html, /value="FLIGHT" selected/);
  assert.match(html, /value="پرواز"/);

  const secondPage = await page('/products?page=2');
  assert.equal(secondPage.response.status, 200);
  assert.match(secondPage.html, /phase41-yazd-classic/);

  const empty = await page('/products?search=عبارت-پیدانشدنی-Phase41');
  assert.equal(empty.response.status, 200);
  assert.match(empty.html, /سفری با این مشخصات پیدا نشد/);
});

test('published cards and all four product detail types render real API content', async () => {
  const details = [
    ['/products/phase41-yazd-classic', 'روزهای پیش‌رو', 'در بسته'],
    ['/products/phase41-tehran-yazd', 'اطلاعات پرواز', 'THR'],
    ['/products/phase41-yazd-house', 'خانهٔ بادگیر یزد', 'امکانات ثبت‌شده'],
    ['/products/phase41-yazd-old-town-walk', 'جزئیات تجربه', 'پیاده‌گردی شهری'],
  ];

  for (const [path, title, detail] of details) {
    const { response, html } = await page(path);
    assert.equal(response.status, 200, path);
    assert.ok(html.includes(title), `${path} should render ${title}`);
    assert.ok(html.includes(detail), `${path} should render ${detail}`);
    assert.ok(html.includes('تومان'), `${path} should render the TOM currency label`);
  }

  const draft = await page('/products/phase41-draft-desert-walk');
  assert.equal(draft.response.status, 404);
});

test('administrative order routes require a customer session before rendering private content', async () => {
  const paths = [
    '/admin/orders',
    '/admin/orders/cancellations',
    '/admin/orders/00000000-0000-4000-8000-000000000001',
  ];

  for (const path of paths) {
    const { response, html } = await page(path);
    assert.equal(response.status, 200, path);
    assert.match(html, /در حال بررسی حساب کاربری/);
    assert.doesNotMatch(html, /اطلاعات مشتری|یادداشت‌های داخلی|دلیل تصمیم/);
  }
});
