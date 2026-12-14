/**
 * Idempotent Firestore Schema Migration Script
 * Defaults to --dry-run. Pass --apply to write changes.
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const applyMode = process.argv.includes('--apply');
const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;

if (!projectId && !process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('Set FIREBASE_PROJECT_ID or FIRESTORE_EMULATOR_HOST before running migration.');
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({ projectId: projectId || 'demo-college' });
}

const db = getFirestore();

const DEPT_MAP = {
  CSE: 'CS',
  'COMPUTER SCIENCE': 'CS',
  'COMPUTER SCIENCE & ENGINEERING': 'CS',
  CS: 'CS',
  AIML: 'AI',
  'AI & ML': 'AI',
  AI: 'AI',
  ECE: 'EC',
  'ELECTRONICS & COMMUNICATION': 'EC',
  EC: 'EC',
  EEE: 'EE',
  'ELECTRICAL ENGINEERING': 'EE',
  EE: 'EE',
  MECH: 'ME',
  'MECHANICAL ENGINEERING': 'ME',
  ME: 'ME',
  CIVIL: 'CE',
  'CIVIL ENGINEERING': 'CE',
  CE: 'CE',
};

function normDept(val) {
  if (!val) return 'CS';
  const key = String(val).trim().toUpperCase();
  return DEPT_MAP[key] || String(val).trim();
}

function normSem(val) {
  const m = String(val ?? '1').match(/(\d+)/);
  return m ? m[1] : '1';
}

async function migrateUsers() {
  const snap = await db.collection('users').get();
  let updated = 0;
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const patch = {};
    if (!d.uid) patch.uid = docSnap.id;
    if (!d.name && d.full_name) patch.name = d.full_name;
    if (!d.department && d.branch) patch.department = normDept(d.branch);
    else if (d.department && normDept(d.department) !== d.department) patch.department = normDept(d.department);
    if (d.semester !== undefined && normSem(d.semester) !== String(d.semester)) patch.semester = normSem(d.semester);
    if (!d.accountStatus) patch.accountStatus = 'active';
    if ('password' in d) patch.password = FieldValue.delete();

    if (Object.keys(patch).length > 0) {
      updated += 1;
      console.log(`[users/${docSnap.id}] ${applyMode ? 'APPLY' : 'DRY-RUN'} patch:`, Object.keys(patch));
      if (applyMode) {
        patch.updatedAt = FieldValue.serverTimestamp();
        await docSnap.ref.update(patch);
      }
    }
  }
  return updated;
}

async function migrateGatePasses() {
  const snap = await db.collection('gate_passes').get();
  let updated = 0;
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const patch = {};
    if (!d.studentUid && d.userId) patch.studentUid = d.userId;
    if (d.status && String(d.status).toUpperCase() !== d.status) {
      patch.status = String(d.status).toUpperCase();
    }
    if (d.department && normDept(d.department) !== d.department) {
      patch.department = normDept(d.department);
    }
    if (Object.keys(patch).length > 0) {
      updated += 1;
      console.log(`[gate_passes/${docSnap.id}] ${applyMode ? 'APPLY' : 'DRY-RUN'} patch:`, Object.keys(patch));
      if (applyMode) {
        patch.updatedAt = FieldValue.serverTimestamp();
        await docSnap.ref.update(patch);
      }
    }
  }
  return updated;
}

async function migrateBuses() {
  const snap = await db.collection('buses').get();
  let updated = 0;
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const patch = {};
    if (!d.busId) patch.busId = docSnap.id;
    if (d.status && String(d.status).toUpperCase() !== d.status) {
      patch.status = String(d.status).toUpperCase();
    }
    if (Object.keys(patch).length > 0) {
      updated += 1;
      console.log(`[buses/${docSnap.id}] ${applyMode ? 'APPLY' : 'DRY-RUN'} patch:`, Object.keys(patch));
      if (applyMode) await docSnap.ref.update(patch);
    }
  }
  return updated;
}

async function main() {
  console.log(`Running schema migration (${applyMode ? 'APPLY MODE' : 'DRY-RUN MODE'})...`);
  const usersCount = await migrateUsers();
  const passesCount = await migrateGatePasses();
  const busesCount = await migrateBuses();
  console.log(`Summary: users=${usersCount}, gate_passes=${passesCount}, buses=${busesCount}`);
  if (!applyMode) {
    console.log('Dry run complete. Re-run with --apply to persist changes.');
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
