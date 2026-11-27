import 'dotenv/config';
import request from 'supertest';
import { createApp } from '../app.js';

const app = createApp();

async function testEndpoints() {
  console.log('=== TESTING API ENDPOINTS WITH SEEDED DATA ===');

  // 1. Categories
  console.log('1. GET /api/v1/services/categories');
  const catRes = await request(app).get('/api/v1/services/categories');
  console.log(`Status: ${catRes.status}, Success: ${catRes.body.success}`);
  console.log(`Total categories returned: ${catRes.body.data?.length}`);
  console.log('First category:', catRes.body.data?.[0]?.name, 'servicesCount:', catRes.body.data?.[0]?.servicesCount);

  // 2. Services List
  console.log('\n2. GET /api/v1/services');
  const svcsRes = await request(app).get('/api/v1/services');
  console.log(`Status: ${svcsRes.status}, Total items: ${svcsRes.body.pagination?.totalItems}`);
  console.log(`Items count: ${svcsRes.body.data?.length}`);
  const first = svcsRes.body.data?.[0];
  console.log('Sample service:', first?.name, 'category:', first?.categoryName, 'pricing:', first?.currentPricing);

  // 3. Category Filter
  console.log('\n3. GET /api/v1/services?category=cleaning');
  const cleanRes = await request(app).get('/api/v1/services?category=cleaning');
  console.log(`Cleaning services: ${cleanRes.body.data?.length}`);
  cleanRes.body.data?.forEach((s: any) => console.log(` - ${s.name} (pricing: ${s.currentPricing ? 'set' : 'null'})`));

  // 4. Search Filter
  console.log('\n4. GET /api/v1/services?q=jet');
  const searchRes = await request(app).get('/api/v1/services?q=jet');
  console.log(`Search 'jet' results: ${searchRes.body.data?.length}`);
  console.log('Match:', searchRes.body.data?.[0]?.name);

  // 5. Popular Services (Cold start check)
  console.log('\n5. GET /api/v1/services/popular');
  const popRes = await request(app).get('/api/v1/services/popular');
  console.log(`Status: ${popRes.status}, Returned: ${popRes.body.data?.length}`);
  popRes.body.data?.forEach((s: any) => console.log(` - Popular/Featured: ${s.name} (${s.categoryName})`));

  // 6. Service Detail by ID/slug
  console.log('\n6. GET /api/v1/services/tap-mixer-replacement');
  const detailRes = await request(app).get('/api/v1/services/tap-mixer-replacement');
  console.log(`Status: ${detailRes.status}, Name: ${detailRes.body.data?.name}`);
  console.log(`Pricing: ${JSON.stringify(detailRes.body.data?.currentPricing)}`);

  console.log('\n=== API ENDPOINT TESTING COMPLETE ===');
}

testEndpoints()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
