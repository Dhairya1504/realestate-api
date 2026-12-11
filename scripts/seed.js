// Creates a super admin, 3 branches, staff and sample data. Safe to run again (skips if already seeded).
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Client } = require('pg');

const PASSWORD = process.env.SEED_PASSWORD || 'Password@123';

const branches = [
  { code: 'VAD', name: 'Vadodara Branch', city: 'Vadodara', state: 'Gujarat', slug: 'vadodara', pin: '390007',
    props: [['3 BHK Apartment in Alkapuri', 'apartment', 'Alkapuri', 3, 1450], ['Independent Villa, Akota', 'villa', 'Akota', 4, 3200], ['Commercial Shop, RC Dutt Road', 'commercial', 'RC Dutt Road', null, 600]] },
  { code: 'AMD', name: 'Ahmedabad Branch', city: 'Ahmedabad', state: 'Gujarat', slug: 'ahmedabad', pin: '380015',
    props: [['2 BHK Flat, Satellite', 'apartment', 'Satellite', 2, 1100], ['Office Space, SG Highway', 'office', 'SG Highway', null, 2400], ['Row House, Bopal', 'house', 'Bopal', 3, 1800]] },
  { code: 'MUM', name: 'Mumbai Branch', city: 'Mumbai', state: 'Maharashtra', slug: 'mumbai', pin: '400050',
    props: [['1 BHK, Bandra West', 'apartment', 'Bandra West', 1, 650], ['3 BHK Sea-view, Worli', 'apartment', 'Worli', 3, 1900], ['Office, Andheri East', 'office', 'Andheri East', null, 1500]] },
];

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const hash = await bcrypt.hash(PASSWORD, 10);
    if ((await db.query('SELECT 1 FROM users LIMIT 1')).rowCount) { console.log('Database already has users. Run "npm run migrate:reset" first to re-seed.'); return; }
    await db.query("INSERT INTO users (tenant_id,name,email,password_hash,role) VALUES (NULL,'Platform Admin','superadmin@realestate.example.in',$1,'super_admin')", [hash]);

    for (const b of branches) {
      const t = (await db.query('INSERT INTO tenants (code,name,city,state) VALUES ($1,$2,$3,$4) RETURNING id', [b.code, b.name, b.city, b.state])).rows[0];
      const user = async (name, role, key) => (await db.query(
        'INSERT INTO users (tenant_id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [t.id, name, `${key}@${b.slug}.example.in`, hash, role])).rows[0].id;
      await user(`${b.city} Admin`, 'branch_admin', 'admin');
      const agent = await user(`${b.city} Agent`, 'agent', 'agent');
      await user(`${b.city} Viewer`, 'viewer', 'viewer');

      const listingIds = [];
      for (const [title, type, locality, beds, area] of b.props) {
        const p = (await db.query(
          `INSERT INTO properties (tenant_id,title,property_type,address_line,locality,city,state,pincode,bedrooms,bathrooms,area_sqft)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
          [t.id, title, type, `${locality}, ${b.city}`, locality, b.city, b.state, b.pin, beds, beds ? Math.max(1, beds - 1) : null, area])).rows[0];
        const rent = type === 'commercial' || type === 'office' || beds <= 2;
        const l = (await db.query(
          `INSERT INTO listings (tenant_id,property_id,agent_id,listing_type,price_paise,security_deposit_paise)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [t.id, p.id, agent, rent ? 'rent' : 'sale', rent ? 2500000 : 1250000000 /* ₹1.25 Cr */, rent ? 7500000 : null])).rows[0];
        listingIds.push(l.id);
      }
      const phones = { VAD: '9825012345', AMD: '9898012345', MUM: '9820012345' };
      const c = (await db.query(
        "INSERT INTO clients (tenant_id,full_name,email,phone,client_type,city) VALUES ($1,$2,$3,$4,'tenant',$5) RETURNING id",
        [t.id, `Client of ${b.city}`, `client@${b.slug}.example.in`, phones[b.code], b.city])).rows[0];
      await db.query("INSERT INTO inquiries (tenant_id,client_id,listing_id,assigned_agent_id,message,visit_on) VALUES ($1,$2,$3,$4,'Interested, please arrange a visit','2026-12-20')", [t.id, c.id, listingIds[0], agent]);
      const ag = (await db.query(
        "INSERT INTO agreements (tenant_id,listing_id,client_id,agreement_type,start_date,end_date,amount_paise,status) VALUES ($1,$2,$3,'rent','2027-01-01','2027-11-30',2500000,'active') RETURNING id",
        [t.id, listingIds[0], c.id])).rows[0];
      await db.query("INSERT INTO payments (tenant_id,agreement_id,payment_type,amount_paise,paid_on,method,reference_no) VALUES ($1,$2,'deposit',7500000,'2026-12-28','upi','UPI-DEMO-1')", [t.id, ag.id]);
      console.log(`Seeded ${b.name}: admin@${b.slug}.example.in / agent@${b.slug}.example.in / viewer@${b.slug}.example.in`);
    }
    console.log(`\nSuper admin: superadmin@realestate.example.in\nPassword for every seeded user: ${PASSWORD}`);
  } finally { await db.end(); }
})().catch((e) => { console.error(e); process.exit(1); });