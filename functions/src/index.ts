import { onRequest } from 'firebase-functions/v2/https';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import Groq from 'groq-sdk';

if (getApps().length === 0) {
  initializeApp();
}

const adminAuth = getAuth();
const adminDb = getFirestore();

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(uid);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(uid, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function setCorsHeaders(res: any): void {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

async function authenticateRequest(req: any): Promise<DecodedIdToken> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHENTICATED: Missing Bearer token');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('UNAUTHENTICATED: Empty token');
  }
  return adminAuth.verifyIdToken(token);
}

function getGroqClient(): { client: Groq; model: string } {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('CONFIG_ERROR: GROQ_API_KEY is not configured on the server.');
  }
  const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  return {
    client: new Groq({ apiKey, timeout: 25_000 }),
    model,
  };
}

function normalizeSemester(input: unknown): string {
  const match = String(input ?? '1').match(/(\d+)/);
  return match ? match[1] : '1';
}

function getTodayDateAndDay(): { dateStr: string; dayName: string } {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return { dateStr, dayName: days[now.getDay()] };
}

async function buildAuthorizedStudentContext(uid: string): Promise<string> {
  const userSnap = await adminDb.collection('users').doc(uid).get();
  if (!userSnap.exists) {
    return 'Student profile not found.';
  }
  const user = userSnap.data()!;
  const department = user.department || 'CS';
  const semester = normalizeSemester(user.semester);
  const { dateStr, dayName } = getTodayDateAndDay();

  const [
    timetableSnap,
    sessionsSnap,
    attendanceSnap,
    assignmentsSnap,
    busesSnap,
    announcementsSnap,
    eventsSnap,
  ] = await Promise.all([
    adminDb.collection('timetables').doc(`${department}_${semester}_${dayName}`).get(),
    adminDb
      .collection('class_sessions')
      .where('department', '==', department)
      .where('semester', '==', semester)
      .where('date', '==', dateStr)
      .get(),
    adminDb.collection('attendance').where('studentUid', '==', uid).limit(100).get(),
    adminDb
      .collection('assignments')
      .where('department', '==', department)
      .where('semester', '==', semester)
      .limit(20)
      .get(),
    adminDb.collection('buses').limit(15).get(),
    adminDb.collection('announcements').orderBy('createdAt', 'desc').limit(5).get(),
    adminDb.collection('career_hub').orderBy('createdAt', 'desc').limit(5).get(),
  ]);

  const sessionStatusMap = new Map<string, any>();
  sessionsSnap.forEach((doc) => {
    const data = doc.data();
    if (data.slotId) sessionStatusMap.set(data.slotId, data);
  });

  const slots = timetableSnap.exists ? (timetableSnap.data()?.slots ?? []) : [];
  const todayClasses = slots.map((slot: any) => {
    const session = sessionStatusMap.get(slot.slotId);
    const status = session?.status || 'ON';
    return `- ${slot.subject} (${slot.startTime}-${slot.endTime}, Room ${slot.room || 'TBA'}, Teacher: ${slot.teacherName || 'TBA'}) -> Status: ${status}`;
  });

  let presentCount = 0;
  let totalCount = 0;
  attendanceSnap.forEach((doc) => {
    const d = doc.data();
    totalCount += 1;
    if (d.status === 'present') presentCount += 1;
  });
  const attendancePct = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  const assignmentsList = assignmentsSnap.docs.map((doc) => {
    const d = doc.data();
    return `- ${d.title} (${d.subject})`;
  });

  const busesList = busesSnap.docs.map((doc) => {
    const d = doc.data();
    return `- Bus ${d.busNumber} (${d.route}): ${d.status}`;
  });

  const announcementsList = announcementsSnap.docs.map((doc) => {
    const d = doc.data();
    return `- [${String(d.priority || 'normal').toUpperCase()}] ${d.title}: ${d.content}`;
  });

  const eventsList = eventsSnap.docs.map((doc) => {
    const d = doc.data();
    return `- [${d.type || 'event'}] ${d.title}`;
  });

  return [
    `Student: ${user.name || 'Student'} | Department: ${department} | Semester: ${semester} | Date: ${dateStr} (${dayName})`,
    `\nToday's Classes:\n${todayClasses.length ? todayClasses.join('\n') : 'No classes scheduled today.'}`,
    `\nAttendance Summary: ${presentCount}/${totalCount} classes present (${attendancePct}%)`,
    `\nDepartment Assignments:\n${assignmentsList.length ? assignmentsList.join('\n') : 'No active assignments.'}`,
    `\nCampus Buses:\n${busesList.length ? busesList.join('\n') : 'No bus data available.'}`,
    `\nRecent Announcements:\n${announcementsList.length ? announcementsList.join('\n') : 'No recent announcements.'}`,
    `\nRecent Career Events:\n${eventsList.length ? eventsList.join('\n') : 'No upcoming events.'}`,
  ].join('\n');
}

export const aiChat = onRequest({ cors: true }, async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const decoded = await authenticateRequest(req);
    if (!checkRateLimit(decoded.uid)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const { message, history } = req.body || {};
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Missing message' });
      return;
    }

    const { client, model } = getGroqClient();
    const context = await buildAuthorizedStudentContext(decoded.uid);

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .map((m: any) => ({ role: m.role as 'user' | 'assistant', content: m.content.slice(0, 2000) }))
      : [];

    const completion = await client.chat.completions.create({
      model,
      temperature: 0.4,
      max_tokens: 800,
      messages: [
        {
          role: 'system',
          content:
            'You are CampusHub AI, a helpful academic assistant for a college student. ' +
            'Answer using ONLY the authorized student context below and general academic knowledge. ' +
            'Never invent grades, attendance, or private records of other students.\n\n' +
            context,
        },
        ...safeHistory,
        { role: 'user', content: message.slice(0, 2000) },
      ],
    });

    const reply = completion.choices[0]?.message?.content || 'I could not generate a response.';
    res.status(200).json({ reply, model });
  } catch (err: any) {
    const msg = err?.message || 'Internal server error';
    if (msg.startsWith('UNAUTHENTICATED')) {
      res.status(401).json({ error: msg });
      return;
    }
    if (msg.startsWith('CONFIG_ERROR')) {
      res.status(503).json({ error: 'AI service is not configured on the server.' });
      return;
    }
    res.status(500).json({ error: 'Failed to process AI request.' });
  }
});

export const aiQuiz = onRequest({ cors: true }, async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const decoded = await authenticateRequest(req);
    if (!checkRateLimit(decoded.uid)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const { topic, difficulty = 'medium', count = 5 } = req.body || {};
    if (!topic || typeof topic !== 'string') {
      res.status(400).json({ error: 'Missing topic' });
      return;
    }

    const safeCount = Math.min(Math.max(Number(count) || 5, 1), 10);
    const { client, model } = getGroqClient();

    const completion = await client.chat.completions.create({
      model,
      temperature: 0.5,
      max_tokens: 1500,
      messages: [
        {
          role: 'system',
          content:
            'Generate a multiple-choice quiz in strict JSON format: ' +
            '{"questions":[{"question":string,"options":[string,string,string,string],"correctIndex":number,"explanation":string}]}. ' +
            'Return ONLY valid JSON without markdown code fences.',
        },
        {
          role: 'user',
          content: `Create ${safeCount} ${difficulty} multiple-choice questions on: ${topic.slice(0, 200)}`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content || '{}';
    const cleaned = raw.replace(/```json\s*|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    res.status(200).json({ questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
  } catch (err: any) {
    const msg = err?.message || 'Internal server error';
    if (msg.startsWith('UNAUTHENTICATED')) {
      res.status(401).json({ error: msg });
      return;
    }
    if (msg.startsWith('CONFIG_ERROR')) {
      res.status(503).json({ error: 'AI service is not configured on the server.' });
      return;
    }
    res.status(500).json({ error: 'Failed to generate quiz.' });
  }
});

export const aiStudyAssistant = onRequest({ cors: true }, async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const decoded = await authenticateRequest(req);
    if (!checkRateLimit(decoded.uid)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const { question, subject } = req.body || {};
    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'Missing question' });
      return;
    }

    const { client, model } = getGroqClient();
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.4,
      max_tokens: 700,
      messages: [
        {
          role: 'system',
          content: `You are a concise, encouraging study tutor helping a student during a focus session${subject ? ` on ${String(subject).slice(0, 100)}` : ''}.`,
        },
        { role: 'user', content: question.slice(0, 1500) },
      ],
    });

    const reply = completion.choices[0]?.message?.content || 'No answer generated.';
    res.status(200).json({ reply });
  } catch (err: any) {
    const msg = err?.message || 'Internal server error';
    if (msg.startsWith('UNAUTHENTICATED')) {
      res.status(401).json({ error: msg });
      return;
    }
    if (msg.startsWith('CONFIG_ERROR')) {
      res.status(503).json({ error: 'AI service is not configured on the server.' });
      return;
    }
    res.status(500).json({ error: 'Failed to process study question.' });
  }
});

export const approveStaffAccount = onRequest({ cors: true }, async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const decoded = await authenticateRequest(req);
    const callerDoc = await adminDb.collection('users').doc(decoded.uid).get();
    const caller = callerDoc.data();

    if (!caller || caller.role !== 'teacher' || caller.accountStatus !== 'active') {
      res.status(403).json({ error: 'Only active faculty/administrators can approve staff accounts.' });
      return;
    }

    const { targetUid, status = 'active' } = req.body || {};
    if (!targetUid || !['active', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid targetUid or status' });
      return;
    }

    await adminDb.collection('users').doc(targetUid).update({
      accountStatus: status,
      approvedByUid: decoded.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.status(200).json({ ok: true, targetUid, status });
  } catch (err: any) {
    const msg = err?.message || 'Internal server error';
    if (msg.startsWith('UNAUTHENTICATED')) {
      res.status(401).json({ error: msg });
      return;
    }
    res.status(500).json({ error: 'Failed to update staff account status.' });
  }
});
