// Datenschicht: Firebase (Auth + Firestore) oder Demo-Modus (localStorage).
// Beide Varianten bieten dieselbe API, die App merkt keinen Unterschied.
import { firebaseConfig } from './firebase-config.js';
import { DEFAULT_SETTINGS } from './calc.js';

export const COLLECTIONS = ['filamente', 'standorte', 'materialien', 'kasse', 'kalkulationen'];
const FB = 'https://www.gstatic.com/firebasejs/11.0.2/';

export const state = { settings: { ...DEFAULT_SETTINGS }, user: null, mode: 'demo' };
COLLECTIONS.forEach((c) => (state[c] = []));

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sortByName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'de');

/* ---------------- Demo-Modus ---------------- */
function createLocalStore(onChange) {
  const KEY = 'ft3-data';
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { data = {}; }
  COLLECTIONS.forEach((c) => (data[c] = data[c] || []));
  data.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { alert('Speicher voll: ' + e.message); }
    COLLECTIONS.forEach((c) => (state[c] = [...data[c]].sort(sortByName)));
    state.settings = data.settings;
    onChange();
  };
  setTimeout(persist, 0);
  return {
    mode: 'demo',
    async add(col, obj) { const id = uid(); data[col].push({ ...obj, id, erstellt: Date.now() }); persist(); return id; },
    async update(col, id, obj) { const i = data[col].findIndex((x) => x.id === id); if (i >= 0) data[col][i] = { ...data[col][i], ...obj }; else data[col].push({ ...obj, id }); persist(); },
    async remove(col, id) { data[col] = data[col].filter((x) => x.id !== id); persist(); },
    async saveSettings(obj) { data.settings = { ...data.settings, ...obj }; persist(); },
    async signIn() {}, async signUp() {}, async signOut() {}, async resetPassword() {},
  };
}

/* ---------------- Firebase ---------------- */
async function createFirebaseStore(onChange, onAuth) {
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  const a = auth.getAuth(app);
  let db;
  try {
    db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  } catch { db = fs.getFirestore(app); }

  let unsubs = [];
  const colRef = (c) => fs.collection(db, 'users', state.user.uid, c);
  const settingsRef = () => fs.doc(db, 'users', state.user.uid, 'meta', 'settings');
  const clean = (o) => JSON.parse(JSON.stringify(o)); // undefined entfernen

  auth.onAuthStateChanged(a, (user) => {
    unsubs.forEach((u) => u()); unsubs = [];
    state.user = user ? { uid: user.uid, email: user.email } : null;
    COLLECTIONS.forEach((c) => (state[c] = []));
    state.settings = { ...DEFAULT_SETTINGS };
    if (user) {
      COLLECTIONS.forEach((c) => {
        unsubs.push(fs.onSnapshot(colRef(c), (snap) => {
          state[c] = snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort(sortByName);
          onChange();
        }, (err) => console.error(c, err)));
      });
      unsubs.push(fs.onSnapshot(settingsRef(), (d) => {
        state.settings = { ...DEFAULT_SETTINGS, ...(d.exists() ? d.data() : {}) };
        onChange();
      }));
    }
    onAuth(state.user);
  });

  return {
    mode: 'firebase',
    async add(col, obj) { const r = await fs.addDoc(colRef(col), clean({ ...obj, erstellt: Date.now() })); return r.id; },
    async update(col, id, obj) { await fs.setDoc(fs.doc(colRef(col), id), clean(obj), { merge: true }); },
    async remove(col, id) { await fs.deleteDoc(fs.doc(colRef(col), id)); },
    async saveSettings(obj) { await fs.setDoc(settingsRef(), clean(obj), { merge: true }); },
    signIn: (e, p) => auth.signInWithEmailAndPassword(a, e, p),
    signUp: (e, p) => auth.createUserWithEmailAndPassword(a, e, p),
    signOut: () => auth.signOut(a),
    resetPassword: (e) => auth.sendPasswordResetEmail(a, e),
  };
}

export async function initStore(onChange, onAuth) {
  if (firebaseConfig.apiKey) {
    state.mode = 'firebase';
    return createFirebaseStore(onChange, onAuth);
  }
  state.mode = 'demo';
  state.user = { uid: 'demo', email: 'Demo-Modus' };
  const s = createLocalStore(onChange);
  setTimeout(() => onAuth(state.user), 0);
  return s;
}
