import assert from 'node:assert/strict';
import test from 'node:test';
import { destinationDefinitions } from '../prisma/seed-data/destinations.js';
import { demoImageSources, validateDemoImageSources } from '../prisma/seed-data/images.js';
import { demoProductCounts, demoProducts } from '../prisma/seed-data/products.js';
import { supplierDefinitions } from '../prisma/seed-data/suppliers.js';

test('development marketplace seed has 22 destinations and exactly 30 products by requested type', () => {
  assert.equal(destinationDefinitions.length, 22);
  assert.equal(supplierDefinitions.length, 4);
  assert.equal(demoProducts.length, 30);
  for (const [type, count] of Object.entries(demoProductCounts)) {
    assert.equal(demoProducts.filter((product) => product.type === type).length, count);
  }
  assert.ok(
    demoProducts.every((product) => typeof product.price === 'bigint' && product.price > 0n),
  );
  assert.ok(
    demoProducts.every(
      (product) => typeof product.supplierCost === 'bigint' && product.supplierCost > 0n,
    ),
  );
});

test('each demo product has one unique, attributed image under an allowed license', () => {
  validateDemoImageSources(demoImageSources, demoProducts);
  assert.equal(new Set(demoImageSources.map(({ imageUrl }) => imageUrl)).size, 30);
  assert.equal(new Set(demoImageSources.map(({ sourceUrl }) => sourceUrl)).size, 30);
});

test('image validation rejects duplicated source files and unapproved licenses', () => {
  const duplicateSource = [...demoImageSources];
  duplicateSource[1] = { ...duplicateSource[1]!, sourceUrl: duplicateSource[0]!.sourceUrl };
  assert.throws(() => validateDemoImageSources(duplicateSource, demoProducts), /must be unique/);

  const invalidLicense = [...demoImageSources];
  invalidLicense[0] = { ...invalidLicense[0]!, license: 'CC BY-NC 4.0' };
  assert.throws(
    () => validateDemoImageSources(invalidLicense, demoProducts),
    /Invalid image source or attribution/,
  );
});
