import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

const serviceAccountPath = path.resolve(__dirname, '../../firebase-service-account.json');
if (!fs.existsSync(serviceAccountPath)) {
  throw new Error(`Service account not found at ${serviceAccountPath}`);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}

const auth = admin.auth();
const db = admin.firestore();

function getColomboParts(date: Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  const hourNum = Number(get('hour') === '24' ? '00' : get('hour'));
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    dateStr: `${get('year')}-${get('month')}-${get('day')}`,
    timeStr: `${String(hourNum).padStart(2, '0')}:${get('minute')}`,
  };
}

function addDaysColombo(daysOffset: number, hour = 8, minute = 0): { dateStr: string; iso: string } {
  const nowParts = getColomboParts(new Date());
  const baseUtc = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day) + daysOffset * 86400000;
  const target = new Date(baseUtc);
  const yyyy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  // Convert Colombo (+05:30) timestamp cleanly to UTC ISO string
  const utcDate = new Date(`${dateStr}T${hh}:${min}:00+05:30`);
  return { dateStr, iso: utcDate.toISOString() };
}

async function clearCollection(name: string) {
  const snap = await db.collection(name).get();
  if (snap.empty) return;
  let batch = db.batch();
  let count = 0;
  for (const doc of snap.docs) {
    batch.delete(doc.ref);
    count++;
    if (count % 400 === 0) {
      await batch.commit();
      batch = db.batch();
    }
  }
  await batch.commit();
  console.log(`Cleared ${count} docs from ${name}`);
}

interface RoleUserSpec {
  role: string;
  name: string;
  email: string;
  password: string;
  phoneNumber: string;
  employeeId: string;
}

const ROLE_USERS: RoleUserSpec[] = [
  {
    role: 'Admin',
    name: 'System Administrator',
    email: 'admin@wtps.com',
    password: 'Admin@123',
    phoneNumber: '+94 77 100 0001',
    employeeId: 'EMP-001',
  },
  {
    role: 'Operator',
    name: 'Kasun Perera',
    email: 'operator@wtps.com',
    password: 'Operator@123',
    phoneNumber: '+94 77 234 5102',
    employeeId: 'EMP-002',
  },
  {
    role: 'Supervisor',
    name: 'Nadeesha Silva',
    email: 'supervisor@wtps.com',
    password: 'Supervisor@123',
    phoneNumber: '+94 77 345 6203',
    employeeId: 'EMP-003',
  },
  {
    role: 'Utility Engineer',
    name: 'Tharindu Jayawardena',
    email: 'engineer@wtps.com',
    password: 'Engineer@123',
    phoneNumber: '+94 77 456 7304',
    employeeId: 'EMP-004',
  },
  {
    role: 'Consultant',
    name: 'Dr. Dilshan Fernando',
    email: 'consultant@wtps.com',
    password: 'Consultant@123',
    phoneNumber: '+94 77 567 8405',
    employeeId: 'EMP-005',
  },
  {
    role: 'Upper Management',
    name: 'Ruwan Gunasekara',
    email: 'management@wtps.com',
    password: 'Management@123',
    phoneNumber: '+94 77 678 9506',
    employeeId: 'EMP-006',
  },
  {
    role: 'Business Owner',
    name: 'Saman Wijesinghe',
    email: 'owner@wtps.com',
    password: 'Owner@123',
    phoneNumber: '+94 77 789 0607',
    employeeId: 'EMP-007',
  },
];

async function upsertRoleUsers() {
  const existingUsersSnap = await db.collection('users').get();
  const allowedEmails = new Set(ROLE_USERS.map((u) => u.email));
  for (const doc of existingUsersSnap.docs) {
    const data = doc.data();
    if (!allowedEmails.has(data.email)) {
      await doc.ref.delete();
      try {
        await auth.deleteUser(doc.id);
      } catch {}
    }
  }

  const resolved: Record<string, RoleUserSpec & { uid: string }> = {};
  const nowIso = new Date().toISOString();

  for (const spec of ROLE_USERS) {
    let uid: string;
    try {
      const existing = await auth.getUserByEmail(spec.email);
      uid = existing.uid;
      await auth.updateUser(uid, {
        password: spec.password,
        displayName: spec.name,
        emailVerified: true,
      });
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        const created = await auth.createUser({
          email: spec.email,
          password: spec.password,
          displayName: spec.name,
          emailVerified: true,
        });
        uid = created.uid;
      } else {
        throw err;
      }
    }

    await auth.setCustomUserClaims(uid, { role: spec.role });
    await db.collection('users').doc(uid).set(
      {
        uid,
        name: spec.name,
        email: spec.email,
        phoneNumber: spec.phoneNumber,
        employeeId: spec.employeeId,
        role: spec.role,
        status: 'Approved',
        isVerified: true,
        failedLoginAttempts: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true },
    );

    resolved[spec.role] = { ...spec, uid };
    console.log(`Provisioned [${spec.role}] -> ${spec.email} (UID: ${uid})`);
  }

  return resolved;
}

async function main() {
  console.log('1. Provisioning 1 verified account for each RBAC role...');
  const users = await upsertRoleUsers();
  const operator = users['Operator'];
  const supervisor = users['Supervisor'];
  const engineer = users['Utility Engineer'];
  const consultant = users['Consultant'];
  const adminUser = users['Admin'];

  console.log('2. Clearing existing operational collections...');
  const collectionsToClear = [
    'operator_logs',
    'compliance_records',
    'maintenance_logs',
    'consultant_logs',
    'inventory',
    'inventory_transactions',
    'inventory_audit',
    'shifts',
    'roster_assignments',
    'leave_requests',
    'shift_replacements',
    'attendance_records',
    'approval_history',
    'roster_audit_logs',
    'notifications',
  ];
  for (const col of collectionsToClear) {
    await clearCollection(col);
  }

  console.log('3. Seeding Operator Logs (14 realistic CEA-compliant industrial ETP readings across 7 days)...');
  const telemetrySpecs = [
    { dayOffset: -6, hour: 7, min: 30, infFlow: 152.4, effFlow: 148.2, ph: 7.2, infCod: 740, effCod: 84.5, bod: 18.2, tss: 24.0, staff: operator, remarks: 'Morning shift startup steady; PAC dosing trimmed to 72 mg/L after jar test.' },
    { dayOffset: -6, hour: 19, min: 30, infFlow: 146.8, effFlow: 142.5, ph: 7.4, infCod: 710, effCod: 79.0, bod: 16.5, tss: 21.5, staff: operator, remarks: 'Evening equalization level at 54%; MBBR DO stable at 2.6 mg/L.' },
    { dayOffset: -5, hour: 8, min: 0, infFlow: 164.0, effFlow: 159.1, ph: 7.1, infCod: 820, effCod: 92.0, bod: 19.8, tss: 26.2, staff: operator, remarks: 'Dyeing line batch received in EQ-101; increased APAM coagulant aid to 1.2 mg/L.' },
    { dayOffset: -5, hour: 20, min: 0, infFlow: 158.5, effFlow: 153.8, ph: 7.3, infCod: 785, effCod: 86.2, bod: 17.9, tss: 23.0, staff: supervisor, remarks: 'Clarifier sludge blanket maintained below 1.2 m; clear overflow weir.' },
    { dayOffset: -4, hour: 7, min: 45, infFlow: 171.2, effFlow: 165.8, ph: 6.9, infCod: 960, effCod: 124.0, bod: 22.4, tss: 31.5, staff: operator, remarks: 'Peak mid-week process load; lime slurry pH trim active at EQ discharge.' },
    { dayOffset: -4, hour: 19, min: 45, infFlow: 168.0, effFlow: 163.2, ph: 7.2, infCod: 910, effCod: 112.5, bod: 20.6, tss: 28.4, staff: operator, remarks: 'Dual-media filter DMF-501 backwashed at 30 m/h for 12 min; headloss restored.' },
    { dayOffset: -3, hour: 8, min: 15, infFlow: 176.5, effFlow: 171.0, ph: 7.5, infCod: 1080, effCod: 146.0, bod: 24.5, tss: 36.0, staff: operator, remarks: 'High-strength production surge absorbed; both MBBR blowers BLW-401A/B online.' },
    { dayOffset: -3, hour: 20, min: 15, infFlow: 162.0, effFlow: 157.4, ph: 7.4, infCod: 890, effCod: 104.0, bod: 19.2, tss: 25.8, staff: supervisor, remarks: 'Filter press FP-701 cycle #3 completed with 28% dry cake solids.' },
    { dayOffset: -2, hour: 8, min: 0, infFlow: 132.5, effFlow: 129.0, ph: 7.3, infCod: 645, effCod: 68.5, bod: 14.8, tss: 18.2, staff: operator, remarks: 'Weekend reduced factory shift; lowered blower VFD frequency to 38 Hz.' },
    { dayOffset: -2, hour: 20, min: 0, infFlow: 126.0, effFlow: 122.8, ph: 7.5, infCod: 610, effCod: 62.0, bod: 13.5, tss: 16.4, staff: operator, remarks: 'Low organic load; effluent turbidity < 5 NTU, NaOCl residual at 0.4 mg/L.' },
    { dayOffset: -1, hour: 7, min: 30, infFlow: 128.4, effFlow: 125.1, ph: 7.4, infCod: 630, effCod: 65.4, bod: 14.2, tss: 17.5, staff: operator, remarks: 'Sunday maintenance isolation completed; all standby pumps verified.' },
    { dayOffset: -1, hour: 19, min: 30, infFlow: 141.0, effFlow: 137.2, ph: 7.2, infCod: 705, effCod: 74.8, bod: 16.0, tss: 20.1, staff: operator, remarks: 'Sunday night production ramp-up; EQ level balanced at 48%.' },
    { dayOffset: 0, hour: 0, min: 10, infFlow: 149.6, effFlow: 145.4, ph: 7.3, infCod: 755, effCod: 78.4, bod: 16.8, tss: 22.0, staff: operator, remarks: 'Night shift steady-state operation; full CEA Gazette 2264/17 compliance verified.' },
    { dayOffset: 0, hour: 0, min: 25, infFlow: 154.0, effFlow: 149.8, ph: 7.3, infCod: 760, effCod: 76.2, bod: 16.2, tss: 21.2, staff: operator, remarks: 'Current shift telemetry: PAC 75 mg/L, DO 2.5 mg/L, clear final effluent discharge.' },
  ];

  for (const t of telemetrySpecs) {
    const docRef = db.collection('operator_logs').doc();
    const eff = Number((((t.infCod - t.effCod) / t.infCod) * 100).toFixed(1));
    await docRef.set({
      id: docRef.id,
      influentFlowRate: t.infFlow,
      effluentFlowRate: t.effFlow,
      phLevel: t.ph,
      influentCod: t.infCod,
      codLevel: t.effCod,
      bodLevel: t.bod,
      tssLevel: t.tss,
      codRemovalEfficiency: eff,
      remarks: t.remarks,
      proofUrl: '',
      operatorUid: t.staff.uid,
      operatorName: t.staff.name,
      timestamp: addDaysColombo(t.dayOffset, t.hour, t.min).iso,
    });
  }

  console.log('4. Seeding Compliance Records (CEA Gazette No. 2264/17 Schedule I / List IIIA)...');
  const complianceSpecs = [
    { param: 'pH', val: 7.3, limit: 8.5, unit: 'pH', status: 'Compliant', by: engineer.name, dayOffset: 0, hour: 0, min: 20 },
    { param: 'Chemical Oxygen Demand (COD)', val: 76.2, limit: 250, unit: 'mg/L', status: 'Compliant', by: engineer.name, dayOffset: 0, hour: 0, min: 18 },
    { param: 'Biochemical Oxygen Demand (BOD)', val: 16.2, limit: 30, unit: 'mg/L', status: 'Compliant', by: engineer.name, dayOffset: 0, hour: 0, min: 15 },
    { param: 'Total Suspended Solids (TSS)', val: 21.2, limit: 50, unit: 'mg/L', status: 'Compliant', by: engineer.name, dayOffset: 0, hour: 0, min: 12 },
    { param: 'Oil & Grease', val: 4.2, limit: 10, unit: 'mg/L', status: 'Compliant', by: consultant.name, dayOffset: -1, hour: 16, min: 0 },
    { param: 'Total Residual Chlorine', val: 0.45, limit: 1.0, unit: 'mg/L', status: 'Compliant', by: supervisor.name, dayOffset: -1, hour: 11, min: 30 },
    { param: 'Chemical Oxygen Demand (COD)', val: 221.0, limit: 250, unit: 'mg/L', status: 'Warning', by: consultant.name, dayOffset: -3, hour: 15, min: 0 },
    { param: 'pH', val: 6.3, limit: 8.5, unit: 'pH', status: 'Warning', by: supervisor.name, dayOffset: -4, hour: 10, min: 0 },
    { param: 'Total Suspended Solids (TSS)', val: 54.2, limit: 50, unit: 'mg/L', status: 'Violation', by: engineer.name, dayOffset: -5, hour: 14, min: 20 },
    { param: 'Biochemical Oxygen Demand (BOD)', val: 18.2, limit: 30, unit: 'mg/L', status: 'Compliant', by: engineer.name, dayOffset: -6, hour: 9, min: 0 },
  ];

  for (const c of complianceSpecs) {
    const docRef = db.collection('compliance_records').doc();
    await docRef.set({
      id: docRef.id,
      parameterName: c.param,
      measuredValue: c.val,
      permissibleLimit: c.limit,
      unit: c.unit,
      status: c.status,
      recordedBy: c.by,
      timestamp: addDaysColombo(c.dayOffset, c.hour, c.min).iso,
    });
  }

  console.log('5. Seeding Inventory & Transaction Audit Trail...');
  const expiry90 = addDaysColombo(80, 12, 0).dateStr;
  const expiry365 = addDaysColombo(365, 12, 0).dateStr;
  const expiry500 = addDaysColombo(500, 12, 0).dateStr;

  const inventorySpecs = [
    {
      itemName: 'Poly Aluminium Chloride (PAC 30% Solution)',
      category: 'Chemical',
      chemicalSubCategory: 'Coagulant',
      quantity: 3600,
      unit: 'Liters',
      storageLocation: 'Chemical Shed Bulk Tank-01',
      tankCapacityLiters: 10000,
      minThreshold: 1000,
      reorderPoint: 1800,
      avgDailyConsumption: 225,
      concentrationPurity: '30% w/w PAC (~10% Al2O3)',
      batchNumber: 'PAC-2026-12A',
      expiryDate: expiry365,
      sdsUrl: 'https://pubchem.ncbi.nlm.nih.gov/compound/Polyaluminum-chloride',
      hazardClass: 'Corrosive',
      requiredPpe: ['Face Shield', 'Chemical Splash Goggles', 'Acid-Resistant Apron', 'Neoprene Gloves'],
      specificGravity: 1.20,
      activeChemicalMassKg: 1296,
      storageCompatibilityGroup: 'Coagulant (Group 4)',
      unitCost: 0.42,
      supplierName: 'Lanka Industrial Chemicals (Pvt) Ltd',
      supplierContact: '+94 11 244 8120',
      leadTimeDays: 3,
      status: 'In Stock',
    },
    {
      itemName: 'Sodium Hypochlorite (NaOCl 12.5% Liquid Chlorine)',
      category: 'Chemical',
      chemicalSubCategory: 'Disinfectant',
      quantity: 840,
      unit: 'Liters',
      storageLocation: 'Disinfection Building Tank B (Isolated Bund)',
      tankCapacityLiters: 3000,
      minThreshold: 500,
      reorderPoint: 1000,
      avgDailyConsumption: 168,
      concentrationPurity: '12.5% Active Chlorine',
      batchNumber: 'NAOCL-2026-114',
      expiryDate: expiry90,
      sdsUrl: 'https://www.nj.gov/health/eoh/rtkweb/documents/fs/1707.pdf',
      hazardClass: 'Oxidizer',
      requiredPpe: ['Full Face Shield', 'Chemical Splash Goggles', 'PVC Gloves', 'Chemical-Resistant Apron'],
      specificGravity: 1.20,
      activeChemicalMassKg: 126,
      storageCompatibilityGroup: 'Oxidizer (Group 2)',
      unitCost: 0.38,
      supplierName: 'Ceylon Chlor-Alkali Supplies',
      supplierContact: '+94 11 258 9340',
      leadTimeDays: 2,
      status: 'Low Stock',
    },
    {
      itemName: 'Hydrated Lime (Ca(OH)2 92% Dry Powder)',
      category: 'Chemical',
      chemicalSubCategory: 'pH Adjuster',
      quantity: 4400,
      unit: 'kg',
      storageLocation: 'Dry Chemical Store Bay 3',
      tankCapacityLiters: 8000,
      minThreshold: 1000,
      reorderPoint: 1750,
      avgDailyConsumption: 175,
      concentrationPurity: '92% Ca(OH)2 Industrial Grade',
      batchNumber: 'LIME-2026-44B',
      expiryDate: expiry500,
      sdsUrl: 'https://www.nj.gov/health/eoh/rtkweb/documents/fs/0322.pdf',
      hazardClass: 'Corrosive',
      requiredPpe: ['N95 Particulate Respirator', 'Chemical Safety Goggles', 'PVC Gloves', 'Long-Sleeve Coveralls'],
      specificGravity: 2.24,
      activeChemicalMassKg: 4048,
      storageCompatibilityGroup: 'Base / Alkali (Group 3)',
      unitCost: 0.22,
      supplierName: 'Puttalam Industrial Lime Co.',
      supplierContact: '+94 32 226 5400',
      leadTimeDays: 4,
      status: 'In Stock',
    },
    {
      itemName: 'Anionic Polyacrylamide (APAM Flocculant)',
      category: 'Chemical',
      chemicalSubCategory: 'Flocculant',
      quantity: 175,
      unit: 'kg',
      storageLocation: 'Dry Polymer Bay 2',
      tankCapacityLiters: 500,
      minThreshold: 50,
      reorderPoint: 75,
      avgDailyConsumption: 4.5,
      concentrationPurity: '98% Dry Granular Polymer',
      batchNumber: 'APAM-2026-19C',
      expiryDate: expiry365,
      sdsUrl: 'https://pubchem.ncbi.nlm.nih.gov/compound/Polyacrylamide',
      hazardClass: 'Non-Hazardous',
      requiredPpe: ['N95 Dust Mask', 'Safety Glasses', 'Nitrile Gloves', 'Non-Slip Boots'],
      specificGravity: 1.05,
      activeChemicalMassKg: 171.5,
      storageCompatibilityGroup: 'Coagulant (Group 4)',
      unitCost: 2.15,
      supplierName: 'Colombo Polymer & Water Tech',
      supplierContact: '+94 11 287 4110',
      leadTimeDays: 5,
      status: 'In Stock',
    },
    {
      itemName: 'Cationic Polyacrylamide (CPAM Sludge Dewatering)',
      category: 'Chemical',
      chemicalSubCategory: 'Flocculant',
      quantity: 125,
      unit: 'kg',
      storageLocation: 'Filter Press Polymer Room',
      tankCapacityLiters: 500,
      minThreshold: 50,
      reorderPoint: 100,
      avgDailyConsumption: 5.5,
      concentrationPurity: 'High-Charge Cationic Granules',
      batchNumber: 'CPAM-2026-08D',
      expiryDate: expiry365,
      sdsUrl: 'https://www.nj.gov/health/eoh/rtkweb/documents/fs/0022.pdf',
      hazardClass: 'Non-Hazardous',
      requiredPpe: ['N95 Dust Mask', 'Safety Glasses', 'Nitrile Gloves', 'Non-Slip Boots'],
      specificGravity: 1.05,
      activeChemicalMassKg: 122.5,
      storageCompatibilityGroup: 'Coagulant (Group 4)',
      unitCost: 3.20,
      supplierName: 'Colombo Polymer & Water Tech',
      supplierContact: '+94 11 287 4110',
      leadTimeDays: 7,
      status: 'In Stock',
    },
    {
      itemName: 'Silica Sand Filter Media (0.5 - 1.0 mm, ES 0.50 mm)',
      category: 'Filter Media',
      quantity: 95,
      unit: 'Bags',
      storageLocation: 'Warehouse Filter Media Rack A (40 kg Bags)',
      tankCapacityLiters: 4000,
      minThreshold: 25,
      reorderPoint: 40,
      avgDailyConsumption: 0.5,
      concentrationPurity: '98.5% Washed Quartz Silica (SG 2.65)',
      batchNumber: 'SIL-2026-302',
      expiryDate: expiry500,
      sdsUrl: 'https://www.nj.gov/health/eoh/rtkweb/documents/fs/1660.pdf',
      hazardClass: 'Toxic',
      requiredPpe: ['P100 Dust Respirator', 'Safety Goggles', 'Work Gloves'],
      specificGravity: 2.65,
      storageCompatibilityGroup: 'Filter Media (Group 5)',
      unitCost: 9.50,
      supplierName: 'Lanka Silica & Filtration Materials',
      supplierContact: '+94 11 269 3210',
      leadTimeDays: 5,
      status: 'In Stock',
    },
    {
      itemName: 'Anthracite Filter Media (0.9 - 1.2 mm)',
      category: 'Filter Media',
      quantity: 32,
      unit: 'Bags',
      storageLocation: 'Warehouse Filter Media Rack B (25 kg Bags)',
      tankCapacityLiters: 2000,
      minThreshold: 15,
      reorderPoint: 25,
      avgDailyConsumption: 0.25,
      concentrationPurity: 'Calcined Anthracite (SG 1.50)',
      batchNumber: 'ANT-2026-019',
      expiryDate: expiry500,
      hazardClass: 'Non-Hazardous',
      requiredPpe: ['N95 Dust Mask', 'Safety Glasses', 'Work Gloves'],
      specificGravity: 1.50,
      storageCompatibilityGroup: 'Filter Media (Group 5)',
      unitCost: 28.00,
      supplierName: 'HydroTech Filtration Sri Lanka',
      supplierContact: '+94 11 250 7780',
      leadTimeDays: 14,
      status: 'In Stock',
    },
    {
      itemName: 'ProMinent Beta/Alpha Wet-End Spare Kit (1001724)',
      category: 'Spare Part',
      quantity: 3,
      unit: 'Units',
      storageLocation: 'Maintenance Spares Cabinet 4B',
      tankCapacityLiters: 10,
      minThreshold: 1,
      reorderPoint: 2,
      avgDailyConsumption: 0.02,
      equipmentMappedTo: 'Coagulant Dosing Pump DP-202',
      manufacturerPartNo: 'PROMINENT-1001724',
      hazardClass: 'Non-Hazardous',
      requiredPpe: ['Nitrile Gloves', 'Safety Glasses'],
      storageCompatibilityGroup: 'Spare Parts (Group 6)',
      unitCost: 245.00,
      supplierName: 'Prudence Engineering Services',
      supplierContact: '+94 11 273 4490',
      leadTimeDays: 10,
      status: 'In Stock',
    },
    {
      itemName: 'Online pH/DO Calibration Buffer & Cleaning Kit',
      category: 'Consumable',
      quantity: 6,
      unit: 'Units',
      storageLocation: 'Lab & Instrumentation Cabinet 1',
      tankCapacityLiters: 20,
      minThreshold: 2,
      reorderPoint: 4,
      avgDailyConsumption: 0.2,
      equipmentMappedTo: 'EQ Tank pH AIT-101 & MBBR DO AIT-401',
      manufacturerPartNo: 'HACH-C20C370-KIT',
      hazardClass: 'Non-Hazardous',
      requiredPpe: ['Nitrile Gloves', 'Safety Glasses'],
      storageCompatibilityGroup: 'Spare Parts (Group 6)',
      unitCost: 95.00,
      supplierName: 'Analytical Instruments Lanka',
      supplierContact: '+94 11 268 1190',
      leadTimeDays: 5,
      status: 'In Stock',
    },
  ];

  const createdItems: any[] = [];
  for (const item of inventorySpecs) {
    const docRef = db.collection('inventory').doc();
    const daysLeft = Number((item.quantity / item.avgDailyConsumption).toFixed(1));
    const docData = {
      id: docRef.id,
      ...item,
      daysOfSupplyRemaining: daysLeft,
      updatedBy: engineer.name,
      lastUpdated: addDaysColombo(0, 0, 5).iso,
    };
    await docRef.set(docData);
    createdItems.push(docData);
  }

  // Write matching movement records to both inventory_transactions & inventory_audit
  const movements = [
    {
      item: createdItems[0],
      type: 'STOCK_IN' as const,
      auditType: 'STOCK IN',
      qty: 2000,
      prev: 1825,
      next: 3825,
      reason: 'PO-2026-1189: Bulk PAC 30% tanker delivery (Batch PAC-2026-12A)',
      by: engineer.name,
      dayOffset: -2,
      hour: 10,
    },
    {
      item: createdItems[0],
      type: 'STOCK_OUT' as const,
      auditType: 'STOCK OUT',
      qty: 225,
      prev: 3825,
      next: 3600,
      reason: 'Daily coagulation dosing (75 mg/L @ 3,600 m3/day)',
      by: operator.name,
      dayOffset: -1,
      hour: 18,
    },
    {
      item: createdItems[1],
      type: 'STOCK_OUT' as const,
      auditType: 'STOCK OUT',
      qty: 168,
      prev: 1008,
      next: 840,
      reason: 'Disinfection contact tank dosing (7.0 mg/L active Cl2) — reorder triggered',
      by: operator.name,
      dayOffset: 0,
      hour: 0,
    },
    {
      item: createdItems[2],
      type: 'STOCK_IN' as const,
      auditType: 'STOCK IN',
      qty: 1500,
      prev: 2900,
      next: 4400,
      reason: 'PO-2026-1194: Hydrated Lime pallet delivery (Batch LIME-2026-44B)',
      by: supervisor.name,
      dayOffset: -3,
      hour: 14,
    },
    {
      item: createdItems[7],
      type: 'STOCK_OUT' as const,
      auditType: 'STOCK OUT',
      qty: 1,
      prev: 4,
      next: 3,
      reason: 'WO-2026-409: 5,000-hr PM diaphragm overhaul on Coagulant Pump DP-202',
      by: engineer.name,
      dayOffset: -4,
      hour: 11,
    },
  ];

  for (const m of movements) {
    const ts = addDaysColombo(m.dayOffset, m.hour, 0).iso;
    const txRef = db.collection('inventory_transactions').doc();
    await txRef.set({
      id: txRef.id,
      itemId: m.item.id,
      itemName: m.item.itemName,
      type: m.type,
      quantity: m.qty,
      previousQuantity: m.prev,
      newQuantity: m.next,
      unit: m.item.unit,
      reasonOrPo: m.reason,
      recordedBy: m.by,
      timestamp: ts,
    });

    const auditRef = db.collection('inventory_audit').doc();
    await auditRef.set({
      id: auditRef.id,
      timestamp: ts,
      itemName: m.item.itemName,
      type: m.auditType,
      quantity: m.qty,
      unit: m.item.unit,
      prevQty: m.prev,
      newQty: m.next,
      reason: m.reason,
      operator: m.by,
      batchNo: m.item.batchNumber || '',
    });
  }

  console.log('6. Seeding Maintenance Logs...');
  const maintSpecs = [
    {
      equipmentName: 'Coagulant Dosing Pump DP-202 (ProMinent Beta)',
      maintenanceType: 'Preventive',
      description: 'Replaced PTFE diaphragm, suction/discharge check-valve balls, and Viton seals (kit 1001724) at 5,000 running hours; stroke calibrated with 1,000 mL column.',
      technicianName: engineer.name,
      status: 'Completed',
      cost: 285,
      dayOffset: -4,
      hour: 11,
    },
    {
      equipmentName: 'MBBR Aeration Roots Blower BLW-401A',
      maintenanceType: 'Preventive',
      description: '4,000-hr scheduled PM: changed ISO VG 220 synthetic gear oil, replaced inlet air filter element (058271-0000), tensioned V-belt drive, and rotated duty to BLW-401B.',
      technicianName: engineer.name,
      status: 'Completed',
      cost: 340,
      dayOffset: -3,
      hour: 10,
    },
    {
      equipmentName: 'EQ Tank pH AIT-101 & MBBR DO AIT-401 Analyzers',
      maintenanceType: 'Calibration',
      description: 'Two-point pH buffer calibration (4.01 & 7.00), protein/grease probe cleaning, and optical DO air-slope verification against handheld meter (2.5 mg/L setpoint).',
      technicianName: supervisor.name,
      status: 'Completed',
      cost: 120,
      dayOffset: -2,
      hour: 9,
    },
    {
      equipmentName: 'Lamella Tube Settler Clarifier LAM-301',
      maintenanceType: 'Preventive',
      description: 'Low-pressure hose flushing of inclined lamella plates to clear biofilm bridging and sludge hopper valve exercising; restored supernatant clarity.',
      technicianName: operator.name,
      status: 'Completed',
      cost: 410,
      dayOffset: -5,
      hour: 15,
    },
    {
      equipmentName: 'Recessed Plate Filter Press FP-701',
      maintenanceType: 'Breakdown',
      description: 'Replaced 8 blinded/torn polypropylene filter cloths causing wet cake (<22% solids) and high feed pressure; acid-washed remaining cloths to remove CaCO3 scale.',
      technicianName: engineer.name,
      status: 'Completed',
      cost: 1650,
      dayOffset: -6,
      hour: 13,
    },
    {
      equipmentName: 'Flash Mixer FLM-101 & Flocculator FLC-102',
      maintenanceType: 'Preventive',
      description: 'Scheduled quarterly gearbox oil sampling, shaft alignment verification, and VFD paddle speed calibration.',
      technicianName: engineer.name,
      status: 'Scheduled',
      cost: 240,
      dayOffset: 0,
      hour: 0,
    },
  ];

  for (const m of maintSpecs) {
    const docRef = db.collection('maintenance_logs').doc();
    await docRef.set({
      id: docRef.id,
      equipmentName: m.equipmentName,
      maintenanceType: m.maintenanceType,
      description: m.description,
      technicianName: m.technicianName,
      status: m.status,
      cost: m.cost,
      timestamp: addDaysColombo(m.dayOffset, m.hour, 0).iso,
    });
  }

  console.log('7. Seeding Consultant Technical Audit Logs...');
  const consultantSpecs = [
    {
      topic: 'Chemical Storage Compatibility & Bund Segregation Audit',
      observation: 'Verified isolated containment bunds between Bulk PAC (Coagulant Group 4) and 12.5% Sodium Hypochlorite (Oxidizer Group 2). Color-coded key-locked camlocks prevent accidental cross-connection and chlorine gas generation.',
      recommendations: 'Schedule weekly bund sump inspection and calibrate the ambient Cl2 gas detector in Disinfection Building Tank B.',
      dayOffset: 0,
      hour: 0,
    },
    {
      topic: 'CEA Gazette 2264/17 Discharge Compliance & Dual-Media Polishing',
      observation: 'Final effluent BOD5 (16.2 mg/L), COD (76.2 mg/L), TSS (21.2 mg/L), and pH (7.3) remain comfortably within CEA List IIIA inland surface water limits. Peak dye-house run triggered temporary 221 mg/L COD warning three days ago.',
      recommendations: 'Enforce high-strength dye bath segregation in EQ-101 and run 30 m/h backwash on Dual-Media Filter DMF-501 whenever differential pressure exceeds 0.6 bar.',
      dayOffset: -1,
      hour: 16,
    },
    {
      topic: 'MBBR Biofilm Activity, Dissolved Oxygen & Nutrient Ratio',
      observation: 'During peak afternoon hydraulic load (176.5 m3/h), MBBR dissolved oxygen dipped briefly to 1.4 mg/L. Biofilm carrier fill stays well fluidized at ~50% volume.',
      recommendations: 'Maintain DO strictly between 2.0 and 3.5 mg/L via VFD blower trim, verify wedgewire retention sieves weekly, and maintain BOD5:N:P ratio near 100:5:1.',
      dayOffset: -3,
      hour: 17,
    },
    {
      topic: 'Physico-Chemical Coagulation & Lamella Clarifier Performance',
      observation: 'Historical TSS carryover (54.2 mg/L on day -5) traced to fixed PAC overdosing without jar testing and delayed lamella plate flushing.',
      recommendations: 'Mandate shift jar tests to keep PAC between 65-85 mg/L and APAM at 1.0-1.5 mg/L, plus automated 2-hourly lamella hopper desludging.',
      dayOffset: -4,
      hour: 15,
    },
  ];

  for (const log of consultantSpecs) {
    const docRef = db.collection('consultant_logs').doc();
    await docRef.set({
      id: docRef.id,
      topic: log.topic,
      observation: log.observation,
      recommendations: log.recommendations,
      consultantName: consultant.name,
      timestamp: addDaysColombo(log.dayOffset, log.hour, 0).iso,
    });
  }

  console.log('8. Seeding Roster Shifts, Assignments, Attendance, Leave Workflows & Audit Logs...');
  const shifts = [
    { name: 'Morning Shift', code: 'MORN', startTime: '06:00', endTime: '14:00', breakMinutes: 30, isOvernight: false, minOperators: 2, minSupervisors: 1, active: true },
    { name: 'Evening Shift', code: 'EVE', startTime: '14:00', endTime: '22:00', breakMinutes: 30, isOvernight: false, minOperators: 2, minSupervisors: 1, active: true },
    { name: 'Night Shift', code: 'NIGHT', startTime: '22:00', endTime: '06:00', breakMinutes: 30, isOvernight: true, minOperators: 2, minSupervisors: 1, active: true },
    { name: 'General Day Shift', code: 'GEN', startTime: '08:30', endTime: '17:00', breakMinutes: 60, isOvernight: false, minOperators: 1, minSupervisors: 1, active: true },
  ];

  for (const s of shifts) {
    await db.collection('shifts').doc(s.code).set({
      ...s,
      createdBy: adminUser.uid,
      createdAt: new Date().toISOString(),
    });
  }

  const nowParts = getColomboParts(new Date());
  const activeShift =
    shifts.find((s) =>
      s.isOvernight
        ? nowParts.timeStr >= s.startTime || nowParts.timeStr < s.endTime
        : nowParts.timeStr >= s.startTime && nowParts.timeStr < s.endTime,
    ) || shifts[0];

  const todayStr = nowParts.dateStr;
  const currentMonthPrefix = todayStr.slice(0, 7);

  // Build assignments for days in current month up to today
  const assignmentHistoryDays = [-5, -4, -3, -2, -1];
  const createdAssignments: any[] = [];

  for (const offset of assignmentHistoryDays) {
    const dayObj = addDaysColombo(offset, 6, 0);
    if (!dayObj.dateStr.startsWith(currentMonthPrefix)) continue;

    // Operator on MORN
    const opShift = offset === -4 ? shifts[1] : shifts[0];
    const opAssignRef = db.collection('roster_assignments').doc();
    const isLeaveDay = offset === -5;
    const opAssign = {
      id: opAssignRef.id,
      userId: operator.uid,
      userName: operator.name,
      userEmail: operator.email,
      userRole: operator.role,
      employeeId: operator.employeeId,
      shiftId: opShift.code,
      shiftName: opShift.name,
      shiftCode: opShift.code,
      startTime: opShift.startTime,
      endTime: opShift.endTime,
      isOvernight: opShift.isOvernight,
      workDate: dayObj.dateStr,
      startAt: `${dayObj.dateStr}T${opShift.startTime}:00+05:30`,
      endAt: `${dayObj.dateStr}T${opShift.endTime}:00+05:30`,
      scheduledHours: 7.5,
      assignmentType: 'regular',
      status: isLeaveDay ? 'on_leave' : 'scheduled',
      assignedBy: supervisor.uid,
      assignedByName: supervisor.name,
      createdAt: dayObj.iso,
    };
    await opAssignRef.set(opAssign);
    createdAssignments.push(opAssign);

    if (!isLeaveDay) {
      await db.collection('attendance_records').add({
        assignmentId: opAssignRef.id,
        userId: operator.uid,
        recordedBy: supervisor.uid,
        workDate: dayObj.dateStr,
        type: 'CHECK_IN',
        notes: 'Verified shift handover & SCADA login',
        timestamp: new Date(`${dayObj.dateStr}T${opShift.startTime}:00+05:30`).toISOString(),
      });
      await db.collection('attendance_records').add({
        assignmentId: opAssignRef.id,
        userId: operator.uid,
        recordedBy: supervisor.uid,
        workDate: dayObj.dateStr,
        type: 'CHECK_OUT',
        notes: 'Shift completed cleanly',
        timestamp: new Date(`${dayObj.dateStr}T${opShift.endTime}:00+05:30`).toISOString(),
      });
    }

    // Supervisor on MORN
    const supAssignRef = db.collection('roster_assignments').doc();
    await supAssignRef.set({
      id: supAssignRef.id,
      userId: supervisor.uid,
      userName: supervisor.name,
      userEmail: supervisor.email,
      userRole: supervisor.role,
      employeeId: supervisor.employeeId,
      shiftId: 'MORN',
      shiftName: 'Morning Shift',
      shiftCode: 'MORN',
      startTime: '06:00',
      endTime: '14:00',
      isOvernight: false,
      workDate: dayObj.dateStr,
      startAt: `${dayObj.dateStr}T06:00:00+05:30`,
      endAt: `${dayObj.dateStr}T14:00:00+05:30`,
      scheduledHours: 7.5,
      assignmentType: 'regular',
      status: 'scheduled',
      assignedBy: engineer.uid,
      assignedByName: engineer.name,
      createdAt: dayObj.iso,
    });
    await db.collection('attendance_records').add({
      assignmentId: supAssignRef.id,
      userId: supervisor.uid,
      recordedBy: engineer.uid,
      workDate: dayObj.dateStr,
      type: 'CHECK_IN',
      notes: 'On site',
      timestamp: new Date(`${dayObj.dateStr}T06:00:00+05:30`).toISOString(),
    });
    await db.collection('attendance_records').add({
      assignmentId: supAssignRef.id,
      userId: supervisor.uid,
      recordedBy: engineer.uid,
      workDate: dayObj.dateStr,
      type: 'CHECK_OUT',
      notes: 'Shift completed',
      timestamp: new Date(`${dayObj.dateStr}T14:00:00+05:30`).toISOString(),
    });
  }

  // Today's live assignments (for Active Shift verification)
  const todayAssignments = [
    { staff: operator, shift: activeShift, checkedIn: true },
    { staff: supervisor, shift: activeShift, checkedIn: true },
    { staff: engineer, shift: shifts[3], checkedIn: true },
    { staff: consultant, shift: shifts[3], checkedIn: false },
  ];

  for (const item of todayAssignments) {
    const ref = db.collection('roster_assignments').doc();
    await ref.set({
      id: ref.id,
      userId: item.staff.uid,
      userName: item.staff.name,
      userEmail: item.staff.email,
      userRole: item.staff.role,
      employeeId: item.staff.employeeId,
      shiftId: item.shift.code,
      shiftName: item.shift.name,
      shiftCode: item.shift.code,
      startTime: item.shift.startTime,
      endTime: item.shift.endTime,
      isOvernight: item.shift.isOvernight,
      workDate: todayStr,
      startAt: `${todayStr}T${item.shift.startTime}:00+05:30`,
      endAt: `${todayStr}T${item.shift.endTime}:00+05:30`,
      scheduledHours: 7.5,
      assignmentType: 'regular',
      status: 'scheduled',
      assignedBy: adminUser.uid,
      assignedByName: adminUser.name,
      createdAt: new Date().toISOString(),
    });

    if (item.checkedIn) {
      await db.collection('attendance_records').add({
        assignmentId: ref.id,
        userId: item.staff.uid,
        recordedBy: adminUser.uid,
        workDate: todayStr,
        type: 'CHECK_IN',
        notes: 'Active shift check-in',
        timestamp: new Date().toISOString(),
      });
    }
  }

  // Leave workflow examples (approved + pending supervisor + pending consultant)
  const approvedDate = addDaysColombo(-5, 9, 0);
  if (approvedDate.dateStr.startsWith(currentMonthPrefix)) {
    const approvedLeaveRef = db.collection('leave_requests').doc();
    await approvedLeaveRef.set({
      id: approvedLeaveRef.id,
      requesterId: operator.uid,
      requesterName: operator.name,
      requesterRole: operator.role,
      employeeId: operator.employeeId,
      leaveStartDate: approvedDate.dateStr,
      leaveEndDate: approvedDate.dateStr,
      reason: 'Scheduled annual occupational health screening',
      preferredReplacementUserId: engineer.uid,
      advanceNoticeSatisfied: true,
      daysInAdvance: 5,
      status: 'approved',
      supervisorId: supervisor.uid,
      supervisorName: supervisor.name,
      supervisorComment: 'Replacement coverage confirmed with Utility Engineer.',
      consultantId: consultant.uid,
      consultantName: consultant.name,
      consultantComment: 'Approved — minimum plant supervision coverage maintained.',
      replacementUserId: engineer.uid,
      replacementUserName: engineer.name,
      submittedAt: addDaysColombo(-10, 9, 0).iso,
      reviewedAt: addDaysColombo(-8, 10, 0).iso,
      approvedAt: addDaysColombo(-7, 14, 0).iso,
    });

    // Replacement assignment on that day
    const repRef = db.collection('roster_assignments').doc();
    await repRef.set({
      id: repRef.id,
      userId: engineer.uid,
      userName: engineer.name,
      userEmail: engineer.email,
      userRole: engineer.role,
      employeeId: engineer.employeeId,
      shiftId: 'MORN',
      shiftName: 'Morning Shift',
      shiftCode: 'MORN',
      startTime: '06:00',
      endTime: '14:00',
      isOvernight: false,
      workDate: approvedDate.dateStr,
      startAt: `${approvedDate.dateStr}T06:00:00+05:30`,
      endAt: `${approvedDate.dateStr}T14:00:00+05:30`,
      scheduledHours: 7.5,
      assignmentType: 'replacement',
      status: 'scheduled',
      leaveRequestId: approvedLeaveRef.id,
      replacesUserId: operator.uid,
      replacesUserName: operator.name,
      assignedBy: consultant.uid,
      assignedByName: consultant.name,
      createdAt: addDaysColombo(-7, 14, 0).iso,
    });

    await db.collection('shift_replacements').add({
      leaveRequestId: approvedLeaveRef.id,
      originalUserId: operator.uid,
      originalUserName: operator.name,
      replacementUserId: engineer.uid,
      replacementUserName: engineer.name,
      workDate: approvedDate.dateStr,
      shiftName: 'Morning Shift',
      status: 'confirmed',
      confirmedBy: consultant.uid,
      confirmedAt: addDaysColombo(-7, 14, 0).iso,
    });

    await db.collection('approval_history').add({
      leaveRequestId: approvedLeaveRef.id,
      actorId: operator.uid,
      actorName: operator.name,
      actorRole: operator.role,
      action: 'SUBMITTED',
      comment: 'Submitted annual health screening leave request',
      actionAt: addDaysColombo(-10, 9, 0).iso,
    });
    await db.collection('approval_history').add({
      leaveRequestId: approvedLeaveRef.id,
      actorId: supervisor.uid,
      actorName: supervisor.name,
      actorRole: supervisor.role,
      action: 'SUPERVISOR_FORWARDED',
      comment: 'Verified replacement availability',
      replacementUserId: engineer.uid,
      actionAt: addDaysColombo(-8, 10, 0).iso,
    });
    await db.collection('approval_history').add({
      leaveRequestId: approvedLeaveRef.id,
      actorId: consultant.uid,
      actorName: consultant.name,
      actorRole: consultant.role,
      action: 'CONSULTANT_APPROVED',
      comment: 'Approved with replacement coverage',
      actionAt: addDaysColombo(-7, 14, 0).iso,
    });
  }

  // Pending Supervisor review
  const futureSupLeave = addDaysColombo(4, 9, 0);
  const supLeaveRef = db.collection('leave_requests').doc();
  await supLeaveRef.set({
    id: supLeaveRef.id,
    requesterId: operator.uid,
    requesterName: operator.name,
    requesterRole: operator.role,
    employeeId: operator.employeeId,
    leaveStartDate: futureSupLeave.dateStr,
    leaveEndDate: futureSupLeave.dateStr,
    reason: 'Personal family obligation — 4 days advance notice',
    preferredReplacementUserId: null,
    advanceNoticeSatisfied: true,
    daysInAdvance: 4,
    status: 'pending_supervisor_review',
    supervisorId: null,
    supervisorName: null,
    supervisorComment: null,
    consultantId: null,
    consultantName: null,
    consultantComment: null,
    replacementUserId: null,
    replacementUserName: null,
    submittedAt: new Date().toISOString(),
  });

  // Pending Consultant approval
  const futureConLeave = addDaysColombo(6, 9, 0);
  const conLeaveRef = db.collection('leave_requests').doc();
  await conLeaveRef.set({
    id: conLeaveRef.id,
    requesterId: supervisor.uid,
    requesterName: supervisor.name,
    requesterRole: supervisor.role,
    employeeId: supervisor.employeeId,
    leaveStartDate: futureConLeave.dateStr,
    leaveEndDate: futureConLeave.dateStr,
    reason: 'CEA Hazardous Chemical Handling Refresher Workshop',
    preferredReplacementUserId: engineer.uid,
    advanceNoticeSatisfied: true,
    daysInAdvance: 6,
    status: 'pending_consultant_approval',
    supervisorId: engineer.uid,
    supervisorName: engineer.name,
    supervisorComment: 'Utility Engineer available to cover plant shift supervision.',
    consultantId: null,
    consultantName: null,
    consultantComment: null,
    replacementUserId: engineer.uid,
    replacementUserName: engineer.name,
    submittedAt: addDaysColombo(-1, 10, 0).iso,
    reviewedAt: new Date().toISOString(),
  });

  await db.collection('roster_audit_logs').add({
    action: 'ASSIGNMENT_CREATED',
    targetId: todayStr,
    targetCollection: 'roster_assignments',
    actorId: adminUser.uid,
    actorName: adminUser.name,
    actorRole: adminUser.role,
    details: { workDate: todayStr, shiftCode: activeShift.code },
    timestamp: new Date().toISOString(),
  });

  console.log('9. Seeding Notifications...');
  const notifSpecs = [
    {
      userId: adminUser.uid,
      title: 'Low Stock Alert: Sodium Hypochlorite 12.5%',
      message: 'Disinfection Building Tank B is at 840 Liters (5.0 days supply remaining, below 1,000 L reorder point).',
      type: 'low_stock',
    },
    {
      userId: engineer.uid,
      title: 'Scheduled PM Due: Flash Mixer FLM-101',
      message: 'Quarterly gearbox oil sampling and VFD paddle calibration scheduled.',
      type: 'system',
    },
    {
      userId: supervisor.uid,
      title: 'Leave Request Pending Review',
      message: `${operator.name} submitted a leave request for ${futureSupLeave.dateStr}.`,
      type: 'leave_submitted',
    },
    {
      userId: consultant.uid,
      title: 'Leave Approval Required',
      message: `${supervisor.name} workshop leave (${futureConLeave.dateStr}) forwarded for final sign-off.`,
      type: 'leave_pending_consultant',
    },
    {
      userId: operator.uid,
      title: 'Shift Assignment Confirmed',
      message: `Assigned to ${activeShift.name} (${activeShift.startTime} - ${activeShift.endTime}) for ${todayStr}.`,
      type: 'roster_assignment',
    },
  ];

  for (const n of notifSpecs) {
    await db.collection('notifications').add({
      ...n,
      metadata: {},
      isRead: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  console.log('\nSeeding complete!');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
