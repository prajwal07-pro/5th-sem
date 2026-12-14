/**
 * Development Database Seeder (Emulator-only by default)
 * Usage:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node scripts/seed-dev.mjs
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';

const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
if (!isEmulator && !process.argv.includes('--allow-prod')) {
  console.error(
    'Refusing to seed outside Firebase Emulators.\n' +
    'Start emulators first (`npm run emulators`) and set FIRESTORE_EMULATOR_HOST & FIREBASE_AUTH_EMULATOR_HOST,\n' +
    'or pass --allow-prod if you intentionally want to seed a target project.'
  );
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'demo-college';
if (getApps().length === 0) {
  initializeApp({ projectId });
}

const auth = getAuth();
const db = getFirestore();

const TEST_USERS = [
  {
    email: 'student@test.edu',
    password: 'Password123!',
    name: 'Aarav Sharma (Test Student)',
    role: 'student',
    studentId: '1MS22CS001',
    department: 'CS',
    semester: '6',
    accountStatus: 'active',
  },
  {
    email: 'teacher@test.edu',
    password: 'Password123!',
    name: 'Prof. Meera Nair (Test Faculty)',
    role: 'teacher',
    employeeId: 'FAC101',
    department: 'CS',
    accountStatus: 'active',
  },
  {
    email: 'guard@test.edu',
    password: 'Password123!',
    name: 'Ramesh Kumar (Test Guard)',
    role: 'guard',
    employeeId: 'SEC201',
    department: 'Security',
    accountStatus: 'active',
  },
  {
    email: 'driver@test.edu',
    password: 'Password123!',
    name: 'Suresh Patil (Test Driver)',
    role: 'driver',
    employeeId: 'DRV301',
    department: 'Transport',
    accountStatus: 'active',
  },
];

async function upsertAuthUser(u) {
  try {
    const existing = await auth.getUserByEmail(u.email);
    return existing.uid;
  } catch {
    const created = await auth.createUser({
      email: u.email,
      password: u.password,
      displayName: u.name,
    });
    return created.uid;
  }
}

async function main() {
  console.log(`Seeding development data into project "${projectId}"...`);
  const uids = {};

  for (const u of TEST_USERS) {
    const uid = await upsertAuthUser(u);
    uids[u.role] = uid;
    await db.collection('users').doc(uid).set(
      {
        uid,
        name: u.name,
        email: u.email,
        role: u.role,
        studentId: u.studentId || null,
        employeeId: u.employeeId || null,
        department: u.department,
        semester: u.semester || null,
        hasBiometric: false,
        accountStatus: u.accountStatus,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayName = days[today.getDay()] === 'Sunday' ? 'Monday' : days[today.getDay()];

  const slotId = 'CS_6_slot_1';
  await db.collection('timetables').doc(`CS_6_${dayName}`).set(
    {
      department: 'CS',
      semester: '6',
      day: dayName,
      slots: [
        {
          slotId,
          subject: 'Distributed Systems',
          teacherUid: uids.teacher,
          teacherName: 'Prof. Meera Nair (Test Faculty)',
          room: 'CS-301',
          time: '09:00',
          startTime: '09:00',
          endTime: '10:00',
        },
        {
          slotId: 'CS_6_slot_2',
          subject: 'Machine Learning',
          teacherUid: uids.teacher,
          teacherName: 'Prof. Meera Nair (Test Faculty)',
          room: 'CS-302',
          time: '10:00',
          startTime: '10:00',
          endTime: '11:00',
        },
      ],
      updatedBy: uids.teacher,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('class_sessions').doc(`${dateStr}_${slotId}`).set(
    {
      sessionId: `${dateStr}_${slotId}`,
      date: dateStr,
      slotId,
      department: 'CS',
      semester: '6',
      subject: 'Distributed Systems',
      teacherUid: uids.teacher,
      teacherName: 'Prof. Meera Nair (Test Faculty)',
      room: 'CS-301',
      startTime: '09:00',
      endTime: '10:00',
      status: 'ON',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('attendance').doc(`${dateStr}_CS_6_${uids.student}`).set(
    {
      studentUid: uids.student,
      studentName: 'Aarav Sharma (Test Student)',
      teacherUid: uids.teacher,
      sessionId: `${dateStr}_CS_6`,
      subjectId: 'CS_6',
      subjectName: 'CS - Sem 6',
      department: 'CS',
      semester: '6',
      date: dateStr,
      status: 'present',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('assignments').doc('seed_assign_1').set(
    {
      title: 'MapReduce Lab Report',
      description: 'Implement word count and summarize fault-tolerance guarantees.',
      subject: 'Distributed Systems',
      department: 'CS',
      semester: '6',
      teacherUid: uids.teacher,
      teacherName: 'Prof. Meera Nair (Test Faculty)',
      dueDate: Timestamp.fromDate(new Date(Date.now() + 5 * 86400_000)),
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('buses').doc('bus_101').set(
    {
      busId: 'bus_101',
      busNumber: 'KA-01-CC-101',
      route: 'Main Gate -> North Campus -> Hostel Block',
      assignedDriverUid: uids.driver,
      driverName: 'Suresh Patil (Test Driver)',
      currentLocation: null,
      status: 'STOPPED',
      activeTripId: null,
      lastLocationUpdate: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('announcements').doc('seed_ann_1').set(
    {
      title: 'Mid-Semester Timetable Published',
      content: 'All CS Semester 6 students can review updated lab slots in the Timetable tab.',
      priority: 'normal',
      targetAudience: 'All',
      authorUid: uids.teacher,
      authorName: 'Prof. Meera Nair (Test Faculty)',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('career_hub').doc('seed_event_1').set(
    {
      title: 'Annual Campus Hackathon 2026',
      type: 'hackathon',
      content: '24-hour team hackathon on AI and Smart Campus solutions.',
      links: ['https://example.edu/hackathon'],
      postedByUid: uids.teacher,
      postedBy: 'Prof. Meera Nair (Test Faculty)',
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('gate_passes').doc('seed_pass_1').set(
    {
      studentUid: uids.student,
      studentName: 'Aarav Sharma (Test Student)',
      studentId: '1MS22CS001',
      department: 'CS',
      semester: '6',
      reason: 'Medical appointment at city clinic',
      outTime: Timestamp.fromDate(new Date(Date.now() + 3600_000)),
      expectedReturn: Timestamp.fromDate(new Date(Date.now() + 3 * 3600_000)),
      status: 'PENDING',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log('Development seed completed successfully.');
  console.log('Test credentials (Emulator):');
  for (const u of TEST_USERS) {
    console.log(`  [${u.role}] ${u.email} / ${u.password}`);
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
