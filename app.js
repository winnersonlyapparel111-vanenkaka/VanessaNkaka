const AVATARS = ['🎓','👨‍🎓','👩‍🎓','🧑‍🏫','👨‍🏫','👩‍🏫','🧑‍💻','👨‍💻','👩‍💻','🦁','🐯','🦊','🐺','🦅','🌟','⚡','🔥','💎','🚀','🎯'];

function renderAvatarPicker() {
  const picker = document.getElementById('avatarPicker');
  if (!picker || picker.dataset.rendered === 'true') return;
  picker.insertAdjacentHTML('beforeend', AVATARS.map(a =>
    `<button type="button" class="avatar-option" onclick="pickAvatar('${a}')">${a}</button>`
  ).join(''));
  picker.dataset.rendered = 'true';
}
renderAvatarPicker();

/* ══════════════════════════════════════════
   TOAST NOTIFICATION SYSTEM
══════════════════════════════════════════ */
function showToast(message, type = 'info', duration = 3200) {
  const icons = { success:'✅', error:'❌', info:'ℹ️', warn:'⚠️' };
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]||'ℹ️'}</span>
    <span style="flex:1;">${message}</span>
    <button class="toast-close" onclick="dismissToast(this.parentElement)">✕</button>`;
  container.appendChild(toast);
  const timer = setTimeout(() => dismissToast(toast), duration);
  toast._timer = timer;
}
function dismissToast(toast) {
  if (!toast || !toast.parentElement) return;
  clearTimeout(toast._timer);
  toast.classList.add('toast-out');
  setTimeout(() => toast.remove(), 300);
}

/* ══════════════════════════════════════════
   THEME SYSTEM
══════════════════════════════════════════ */
let currentTheme = localStorage.getItem('campus_theme') || 'blue';
let themePanelOpen = false;

function setThemeQuiet(theme) {
  // Set theme without showing a toast and without saving to global key
  const themes = ['blue','black','white','purple','red','green','pink','ocean','sunset','neon'];
  themes.forEach(t => document.documentElement.classList.remove('theme-' + t));
  if (theme !== 'blue') document.documentElement.classList.add('theme-' + theme);
  document.querySelectorAll('.theme-swatch').forEach(s => s.classList.remove('active'));
  const sw = document.getElementById('ts-' + theme);
  if (sw) sw.classList.add('active');
  currentTheme = theme;
}

function setTheme(theme) {
  setThemeQuiet(theme);
  // Save per-user if logged in, else global fallback
  if (currentUser) {
    localStorage.setItem('campus_theme_' + currentUser.email, theme);
  }
  const names = { blue:'💙 Cosmic Blue', black:'🖤 Midnight Black', white:'🤍 Clean White', purple:'💜 Royal Purple', red:'❤️ Crimson Red', green:'💚 Forest Green', pink:'🩷 Hot Pink', ocean:'🌊 Deep Ocean', sunset:'🌅 Sunset Amber', neon:'⚡ Neon Cyber' };
  showToast('Theme: ' + (names[theme] || theme), 'info', 2000);
  themePanelOpen = false;
  document.getElementById('themePanel').classList.remove('open');
}

function toggleThemePanel() {
  themePanelOpen = !themePanelOpen;
  document.getElementById('themePanel').classList.toggle('open', themePanelOpen);
}

// Close theme panel on outside click
document.addEventListener('click', e => {
  const panel = document.getElementById('themePanel');
  const fab   = document.getElementById('themeFab');
  if (themePanelOpen && !panel.contains(e.target) && !fab.contains(e.target)) {
    themePanelOpen = false;
    panel.classList.remove('open');
  }
});

/* Apply saved theme on load */
(function() {
  const saved = localStorage.getItem('campus_theme') || 'blue';
  if (saved !== 'blue') document.documentElement.classList.add('theme-' + saved);
  currentTheme = saved;
  const sw = document.getElementById('ts-' + saved);
  if (sw) { document.querySelectorAll('.theme-swatch').forEach(s => s.classList.remove('active')); sw.classList.add('active'); }
})();

/* ══════════════════════════════════════════
   PAGE TRANSITION HELPER
══════════════════════════════════════════ */
function animateTabIn(tabEl) {
  tabEl.classList.remove('tab-content');
  void tabEl.offsetWidth;
  tabEl.classList.add('tab-content');
}

/* ═══════════════════════════════════════════════════════
   CAMPUS LMS v2 — APPLICATION SCRIPT
   (All portals: Student · Teacher · Admin)
   + Enhanced Peer Chat Feature
═══════════════════════════════════════════════════════ */

/* ── State ── */
let currentUser = null;
let attendanceData = {};
let gradesData = [];
const GRADES_DATA_KEY = 'campus_gradesData';
const NOTIFICATIONS_KEY = 'campus_notifications_'; // + student email or name, per-student list

function loadGradesData() {
  try { gradesData = JSON.parse(localStorage.getItem(GRADES_DATA_KEY) || '[]'); } catch(e) { gradesData = []; }
}
function saveGradesData() {
  localStorage.setItem(GRADES_DATA_KEY, JSON.stringify(gradesData));
}

/* Notifications are stored per student, keyed by a normalized student key
   (prefers Student ID, falls back to lowercased name so notifications
   still work for students without an ID on file). */
function studentNotifKey(sidOrName) {
  return (sidOrName || '').toString().trim().toLowerCase();
}
function loadNotifications(key) {
  try { return JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY + studentNotifKey(key)) || '[]'); }
  catch(e) { return []; }
}
function saveNotifications(key, list) {
  localStorage.setItem(NOTIFICATIONS_KEY + studentNotifKey(key), JSON.stringify(list));
}
function addNotification(studentKey, notif) {
  const list = loadNotifications(studentKey);
  list.unshift({ id: 'notif_' + Date.now() + '_' + Math.random().toString(36).slice(2,5), read: false, time: Date.now(), ...notif });
  saveNotifications(studentKey, list);
}

/* Checks subject scores against the school's pass-mark setting (gradePass,
   default 50) and creates one notification per subject below it, naming
   that specific subject -- not a single vague "you failed something". */
function checkLowScoresAndNotify(studentKey, studentFirstName, subjects) {
  const passMark = parseFloat(schoolSettings.gradePass) || 50;
  let created = 0;
  subjects.forEach(subj => {
    const score = parseFloat(subj.score);
    if (!isNaN(score) && score < passMark) {
      addNotification(studentKey, {
        type: 'low_score',
        subject: subj.name,
        score,
        passMark,
        message: `${studentFirstName || 'Hi'}, good luck — you scored ${score}% in ${subj.name}, ` +
                  `below the ${passMark}% pass mark. Try improving with extra practice, asking your ` +
                  `teacher for help, and reviewing past tests for ${subj.name}.`,
      });
      created++;
    }
  });
  return created;
}
let timetableData = [];
let studySessions = [];
let studyDuration = 30;
let studyIntervals = {};
let navHistory = [];
let currentTab = null;
let currentChatPeer = null;
let peerChatHistory = {}; // { peerId: [{from,text,time}] }
let typingTimeout = null;

/* ── Fake Peer Students ── */
const FAKE_PEERS = [
  {
    id: 'peer_001',
    name: 'Natasha Mwamba',
    school: 'Twalumba Secondary School',
    level: 'Grade 11',
    gender: 'Female',
    emoji: '👩🏾‍🎓',
    online: true,
    replies: [
      "Hey! How are you doing with the assignments?",
      "I actually found that topic quite tricky too 😅",
      "Have you checked the notes Mr. Banda posted?",
      "I'm free after school if you want to study together!",
      "Did you finish the maths homework yet?",
      "I heard the test is on Friday. Are you ready?",
      "Let me know if you need help with Biology notes.",
      "Same! I was confused but then it clicked after practice.",
    ]
  },
  {
    id: 'peer_002',
    name: 'Chibuike Okafor',
    school: 'Twalumba Secondary School',
    level: 'Grade 12',
    gender: 'Male',
    emoji: '👨🏾‍🎓',
    online: true,
    replies: [
      "Bro, that Chemistry paper was no joke 😤",
      "I've been using Anki cards for revision, it really helps!",
      "What subjects are you strong in?",
      "The library is quiet after 4pm if you want to study.",
      "Don't forget the science project deadline is next week.",
      "I can share my revision notes if you want.",
      "Physics or Chemistry — which one stresses you more? 😂",
      "Teachers always say 'read ahead' but like... when? 😭",
    ]
  },
  {
    id: 'peer_003',
    name: 'Amara Diallo',
    school: 'Twalumba Secondary School',
    level: 'Grade 10',
    gender: 'Female',
    emoji: '👩🏽‍🎓',
    online: false,
    replies: [
      "Hi! Nice to meet a fellow student here 😊",
      "I'm still adjusting to Grade 10, it's a lot harder than I expected.",
      "Do you have any tips for managing study time?",
      "I love English Literature but Maths is really challenging.",
      "My mum says practice makes perfect but I'm not so sure 😅",
      "Have you joined any clubs at school?",
      "I really want to do well this term. Let's motivate each other!",
      "Okay I'll try that, thank you so much!",
    ]
  },
  {
    id: 'peer_004',
    name: 'Tendai Moyo',
    school: 'Twalumba Secondary School',
    level: 'Grade 11',
    gender: 'Male',
    emoji: '👨🏿‍🎓',
    online: true,
    replies: [
      "What's up? Surviving the term? 😄",
      "I find group study sessions really helpful.",
      "The new science syllabus is intense!",
      "I'm aiming for distinction this term. Big goals! 🎯",
      "Have you started on the History essay?",
      "That AI assistant is actually pretty useful for quick explanations.",
      "Let me know if you want to form a study group.",
      "Good luck with everything! We've got this 💪",
    ]
  },
  {
    id: 'peer_005',
    name: 'Esi Asante',
    school: 'Twalumba Secondary School',
    level: 'Grade 12',
    gender: 'Female',
    emoji: '👩🏾‍🎓',
    online: false,
    replies: [
      "Final year is no joke — so much pressure 😬",
      "University applications and exams at the same time is wild.",
      "What do you want to study after school?",
      "I want to do Medicine. The biology coursework is fascinating.",
      "Honestly just take it one day at a time.",
      "Make sure you sleep! Burnout is real.",
      "I'll share some past papers with you if you like.",
      "We're almost there — just keep going! 🌟",
    ]
  },
  {
    id: 'peer_006',
    name: 'Kwame Boateng',
    school: 'Twalumba Secondary School',
    level: 'Grade 10',
    gender: 'Male',
    emoji: '👨🏽‍🎓',
    online: true,
    replies: [
      "Yo! Are you in 10A or 10B?",
      "Our class is so noisy it's hard to concentrate 😂",
      "I like Maths but Geography is my weakness.",
      "Bro the canteen food today was actually nice for once 😆",
      "I'm trying to improve my grades this term.",
      "Do you play football? We practice on Wednesdays.",
      "I find mind maps really helpful for revision.",
      "Keep it up man, hard work pays off!",
    ]
  }
];

/* Persistent reply index per peer */
const peerReplyIdx = {};

/* ── Saved chat messages (localStorage simulation in-session) ── */
// We'll use a simple in-memory store keyed by peerId.
// Pre-seed some "saved" conversations so they feel retained.
const PRESEEDED_CHATS = {
  'peer_001': [
    { from: 'them', text: "Hey! Welcome to the LMS chat 👋", time: '09:15' },
    { from: 'them', text: "Let me know if you need any help around here!", time: '09:16' }
  ],
  'peer_003': [
    { from: 'them', text: "Hi! Nice to meet a fellow student here 😊", time: 'Yesterday' }
  ]
};

/* ── Servers (Schools) ── */
const DEFAULT_SERVERS = [
  { id:'twalumba',  name:'Twalumba Secondary School', icon:'🏫', members:'Students & Staff', adminCode:'TSS-4821' },
  { id:'highland',  name:'Highland Secondary School',  icon:'🏔️', members:'Students & Staff', adminCode:'HLD-7304' },
  { id:'matero',    name:'Matero Boys Secondary',      icon:'🦁', members:'Students & Staff', adminCode:'MTB-5592' },
  { id:'monica',    name:"St. Monica's Girls School",  icon:'⭐', members:'Students & Staff', adminCode:'SMG-9167' },
  { id:'chreso',    name:'Chreso Ministries School',   icon:'✝️', members:'Students & Staff', adminCode:'CMS-3348' },
];
let selectedServer = null;

function loadServers() {
  const saved = JSON.parse(localStorage.getItem('campus_servers') || '[]');
  const overrides = JSON.parse(localStorage.getItem('campus_serverOverrides') || '{}');
  const defaultsWithOverrides = DEFAULT_SERVERS.map(s => overrides[s.id] ? { ...s, ...overrides[s.id] } : s);
  return [...defaultsWithOverrides, ...saved];
}
function saveCustomServers(list) {
  const custom = list.filter(s => !DEFAULT_SERVERS.find(d => d.id === s.id));
  localStorage.setItem('campus_servers', JSON.stringify(custom));
}
function renderServerList() {
  const list = loadServers();
  document.getElementById('serverList').innerHTML = list.map(s => {
    const metaParts = [s.members];
    if (s.district) metaParts.push(s.district);
    if (s.schoolType) metaParts.push(s.schoolType);
    return `
    <div class="server-item" id="srv-${s.id}" onclick="selectServer('${s.id}')">
      <span class="server-icon">${s.icon}</span>
      <div style="flex:1;">
        <div>${s.name}</div>
        <div class="server-meta">${metaParts.join(' · ')}</div>
      </div>
    </div>`;
  }).join('');
}
function selectServer(id) {
  const list = loadServers();
  selectedServer = list.find(s => s.id === id);
  if (!selectedServer) return;
  // Show login step
  document.getElementById('serverStep').classList.add('hidden');
  document.getElementById('loginStep').classList.remove('hidden');
  document.getElementById('selectedServerName').textContent = selectedServer.name;
  document.getElementById('selectedServerIcon').textContent = selectedServer.icon;
  document.getElementById('loginSubtitle').textContent = selectedServer.name;
}
function backToServers() {
  document.getElementById('loginStep').classList.add('hidden');
  document.getElementById('serverStep').classList.remove('hidden');
  document.getElementById('loginSubtitle').textContent = 'Select your school to continue';
  selectedServer = null;
}
function showAddServer() {
  document.getElementById('addServerForm').classList.toggle('hidden');
}
function addServer() {
  const name     = document.getElementById('newServerInput').value.trim();
  const district = document.getElementById('newServerDistrict').value.trim();
  const location = document.getElementById('newServerLocation').value.trim();
  const type     = document.getElementById('newServerType').value;
  const phone    = document.getElementById('newServerPhone').value.trim();
  const email    = document.getElementById('newServerEmail').value.trim();
  let adminCode  = document.getElementById('newServerAdminCode').value.trim();

  if (!name || !district || !location || !type) {
    showToast('Please fill in school name, district, location, and type.', 'error');
    return;
  }

  const list = loadServers();

  // If admin chose their own code, validate it's not already taken
  if (adminCode) {
    if (adminCode.length < 4) {
      showToast('Admin code must be at least 4 characters.', 'error');
      return;
    }
    if (list.find(s => s.adminCode === adminCode)) {
      showToast('That admin code is already in use. Choose another.', 'error');
      return;
    }
  } else {
    // Fall back to auto-generated code if left blank
    const prefix = name.replace(/[^a-zA-Z]/g,'').slice(0,3).toUpperCase().padEnd(3,'X');
    const digits = String(Math.floor(1000 + Math.random()*9000));
    adminCode = prefix + '-' + digits;
  }

  const newS = {
    id: 'custom_' + Date.now(),
    name, icon: '🏫', members: 'Students & Staff',
    adminCode, district, location, schoolType: type,
    contactPhone: phone, contactEmail: email,
  };
  list.push(newS);
  saveCustomServers(list);

  ['newServerInput','newServerDistrict','newServerLocation','newServerPhone','newServerEmail','newServerAdminCode']
    .forEach(id => document.getElementById(id).value = '');
  document.getElementById('newServerType').value = '';
  document.getElementById('addServerForm').classList.add('hidden');
  renderServerList();
  showToast('School "' + name + '" added! Admin code: ' + adminCode, 'success', 6000);
}
// Init server list on page load
renderServerList();

let parentLoginMode = 'register'; // 'register' | 'login'

function toggleAdminCodeField() {
  const role = document.getElementById('loginRole').value;
  const adminField  = document.getElementById('adminCodeField');
  const parentField = document.getElementById('parentLoginFields');
  const emailField   = document.getElementById('loginEmail');

  adminField.classList.toggle('hidden', role !== 'admin');
  parentField.classList.toggle('hidden', role !== 'parent');
  emailField.classList.toggle('hidden', role === 'parent');
}

function toggleParentMode() {
  parentLoginMode = parentLoginMode === 'register' ? 'login' : 'register';
  const returning = document.getElementById('parentReturningFields');
  const fresh     = document.getElementById('parentNewFields');
  const toggle    = document.getElementById('parentModeToggle');
  if (parentLoginMode === 'login') {
    returning.classList.remove('hidden');
    fresh.classList.add('hidden');
    toggle.textContent = 'First time? Register instead →';
  } else {
    returning.classList.add('hidden');
    fresh.classList.remove('hidden');
    toggle.textContent = 'Already registered? Log in instead →';
  }
}

/* ══════════════════════════════════════════
   PARENT AUTH — one-time link codes + accounts
   Storage is per-browser (localStorage), consistent with the rest of
   this single-file app. See README note: this means parent accounts
   only exist on the device where they registered.
══════════════════════════════════════════ */
const PARENT_LINK_CODES_KEY = 'campus_parentLinkCodes';
const PARENT_ACCOUNTS_KEY   = 'campus_parentAccounts';

function loadParentLinkCodes() {
  try { return JSON.parse(localStorage.getItem(PARENT_LINK_CODES_KEY) || '[]'); } catch(e) { return []; }
}
function saveParentLinkCodes(list) {
  localStorage.setItem(PARENT_LINK_CODES_KEY, JSON.stringify(list));
}
function loadParentAccounts() {
  try { return JSON.parse(localStorage.getItem(PARENT_ACCOUNTS_KEY) || '[]'); } catch(e) { return []; }
}
function saveParentAccounts(list) {
  localStorage.setItem(PARENT_ACCOUNTS_KEY, JSON.stringify(list));
}

/* Simple password hashing so plaintext passwords aren't sitting directly
   in localStorage. Not cryptographically bulletproof (this is a browser
   demo, not a real secured server) but meaningfully better than plaintext. */
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return 'h' + Math.abs(hash).toString(36) + str.length;
}

/* Admin generates a one-time code for a given Student ID. */
function generateParentLinkCode(studentId) {
  const codes = loadParentLinkCodes();
  const code = Math.random().toString(36).slice(2,5).toUpperCase() +
               Math.random().toString(36).slice(2,5).toUpperCase();
  codes.push({ code, studentId: studentId.trim(), used: false, createdAt: Date.now() });
  saveParentLinkCodes(codes);
  return code;
}

/* Find a student across all classes by Student ID. */
function findStudentById(studentId) {
  for (const cls of classesData) {
    const match = cls.students.find(s => s.studentId && s.studentId.trim().toLowerCase() === studentId.trim().toLowerCase());
    if (match) return { student: match, cls };
  }
  return null;
}

function registerParent(studentId, linkCode, username, password) {
  const codes = loadParentLinkCodes();
  const codeEntry = codes.find(c =>
    c.studentId.toLowerCase() === studentId.trim().toLowerCase() &&
    c.code === linkCode.trim().toUpperCase() && !c.used
  );
  if (!codeEntry) return { error: 'Invalid or already-used link code for that Student ID.' };

  const found = findStudentById(studentId);
  if (!found) return { error: 'No student found with that Student ID.' };

  const accounts = loadParentAccounts();
  if (accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase())) {
    return { error: 'That username is already taken.' };
  }
  if (!username.trim() || !password) return { error: 'Please choose a username and password.' };

  const account = {
    username: username.trim(),
    passwordHash: simpleHash(password),
    studentId: studentId.trim(),
    createdAt: Date.now(),
  };
  accounts.push(account);
  saveParentAccounts(accounts);

  codeEntry.used = true;
  saveParentLinkCodes(codes);

  return { account, student: found.student };
}

function loginParent(username, password) {
  const accounts = loadParentAccounts();
  const account = accounts.find(a => a.username.toLowerCase() === username.trim().toLowerCase());
  if (!account || account.passwordHash !== simpleHash(password)) {
    return { error: 'Incorrect username or password.' };
  }
  const found = findStudentById(account.studentId);
  if (!found) return { error: 'Linked student record could not be found.' };
  return { account, student: found.student };
}
/* ── Auth ── */
function login() {
  if (!selectedServer) { showToast('Please select a school first.', 'warn'); return; }
  const role  = document.getElementById('loginRole').value;

  // Parent login/registration takes a completely different path (no email)
  if (role === 'parent') {
    const studentId = document.getElementById('parentLoginStudentId').value.trim();
    if (!studentId) { showToast('Please enter your child\'s Student ID.', 'warn'); return; }

    if (parentLoginMode === 'login') {
      const username = document.getElementById('parentLoginUsername').value.trim();
      const password = document.getElementById('parentLoginPassword').value;
      if (!username || !password) { showToast('Enter your username and password.', 'warn'); return; }
      const result = loginParent(username, password);
      if (result.error) { showToast(result.error, 'error'); return; }
      _doParentLogin(result.account, result.student);
    } else {
      const linkCode = document.getElementById('parentLoginCode').value.trim();
      const username = document.getElementById('parentNewUsername').value.trim();
      const password = document.getElementById('parentNewPassword').value;
      if (!linkCode || !username || !password) { showToast('Please fill in the link code, username, and password.', 'warn'); return; }
      const result = registerParent(studentId, linkCode, username, password);
      if (result.error) { showToast(result.error, 'error'); return; }
      showToast('Account created! Welcome, ' + username + '. 🎉', 'success');
      _doParentLogin(result.account, result.student);
    }
    return;
  }

  const email = document.getElementById('loginEmail').value.trim() || 'demo@school.edu';

  // Admin code verification
  if (role === 'admin') {
    const entered = (document.getElementById('adminCodeInput')?.value || '').trim().toUpperCase();
    const expected = (selectedServer.adminCode || '').toUpperCase();
    if (!entered) {
      showToast('Please enter the admin access code.', 'warn');
      document.getElementById('adminCodeInput')?.focus();
      return;
    }
    if (entered !== expected) {
      showToast('Incorrect admin code. Access denied. 🔒', 'error', 4000);
      document.getElementById('adminCodeInput').value = '';
      document.getElementById('adminCodeInput').style.borderColor = '#f87171';
      setTimeout(() => { if(document.getElementById('adminCodeInput')) document.getElementById('adminCodeInput').style.borderColor = ''; }, 2000);
      return;
    }
  }

  _doLogin(email, role);
}
function demoLogin(role) {
  if (!selectedServer) selectedServer = DEFAULT_SERVERS[0];
  const emails = { student:'student@school.edu', teacher:'teacher@school.edu', admin:'admin@school.edu' };
  // For demo admin login, auto-fill and accept the code
  if (role === 'admin') {
    const codeField = document.getElementById('adminCodeInput');
    if (codeField) codeField.value = selectedServer.adminCode || DEFAULT_SERVERS[0].adminCode;
  }
  _doLogin(emails[role], role);
}
function _doLogin(email, role) {
  currentUser = { email, role, name: email.split('@')[0], server: selectedServer };
  document.getElementById('loginPage').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  const titles = { student:'🎓 Student Portal', teacher:'🧑‍🏫 Teacher Portal', admin:'🛡️ Admin Portal' };
  document.getElementById('portalTitle').textContent = titles[role] || '🎓 Campus LMS';
  document.getElementById('userInfo').textContent = email + ' · ' + role;
  document.getElementById('profileFab').classList.add('show');
  document.getElementById('themeFab').classList.add('show');
  // Restore saved theme for this user
  const savedTheme = localStorage.getItem('campus_theme_' + email) || 'blue';
  setThemeQuiet(savedTheme);
  stopParticles();
  for (const [pid, msgs] of Object.entries(PRESEEDED_CHATS)) {
    if (!peerChatHistory[pid]) peerChatHistory[pid] = [...msgs];
  }
  buildNav();
  openTab('dashboard');
  initProfile();
  initAnnounceBell();
  // Log login to audit if admin
  if (role === 'admin') {
    setTimeout(() => {
      loadAdminData();
      addAuditEvent('login', role.charAt(0).toUpperCase()+role.slice(1)+' login: '+email);
      saveAdminData();
    }, 500);
  }
  const greetName = email.split('@')[0];
  const greeting  = greetName.charAt(0).toUpperCase() + greetName.slice(1);
  setTimeout(() => showToast('Welcome back, ' + greeting + '! 👋', 'success', 3000), 400);
}
function _doParentLogin(account, student) {
  currentUser = { email: account.username, role: 'parent', name: account.username, server: selectedServer, linkedStudentId: student.studentId };
  document.getElementById('loginPage').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('portalTitle').textContent = '👨‍👩‍👧 Parent Portal';
  document.getElementById('userInfo').textContent = account.username + ' · parent';
  document.getElementById('profileFab').classList.add('show');
  document.getElementById('themeFab').classList.add('show');
  const savedTheme = localStorage.getItem('campus_theme_' + account.username) || 'blue';
  setThemeQuiet(savedTheme);
  stopParticles();
  buildNav();
  openTab('parentPortal');
  const greeting = account.username.charAt(0).toUpperCase() + account.username.slice(1);
  setTimeout(() => showToast('Welcome, ' + greeting + '! 👋', 'success', 3000), 400);
}

function initParentPortal() {
  loadGradesData();
  loadClassesFromLS();
  const found = findStudentById(currentUser.linkedStudentId);
  if (!found) {
    document.getElementById('parentStudentName').textContent = 'Student record not found';
    return;
  }
  const { student, cls } = found;

  // Student card
  const photoEl = document.getElementById('parentStudentPhoto');
  photoEl.innerHTML = student.photoDataUrl
    ? `<img src="${student.photoDataUrl}" style="width:100%;height:100%;object-fit:cover;"/>`
    : '🎓';
  document.getElementById('parentStudentName').textContent = `${student.firstName} ${student.lastName}`;
  document.getElementById('parentStudentMeta').textContent =
    `${student.studentId || '—'} · ${cls?.name || 'Unassigned class'}`;

  // Notifications — match by student ID, fall back to name
  const nameKey = `${student.firstName} ${student.lastName}`;
  let myNotifs = [...loadNotifications(student.studentId), ...loadNotifications(nameKey)];
  const seen = new Set();
  myNotifs = myNotifs.filter(n => { if (seen.has(n.id)) return false; seen.add(n.id); return true; })
    .sort((a,b) => b.time - a.time);

  const notifSection = document.getElementById('parentNotifSection');
  const notifList = document.getElementById('parentNotifList');
  if (myNotifs.length === 0) {
    notifSection.style.display = 'none';
  } else {
    notifSection.style.display = '';
    notifList.innerHTML = myNotifs.slice(0, 8).map(n => `
      <div class="card" style="padding:10px 12px;margin-bottom:8px;border-left:3px solid ${n.read ? '#374151' : '#f87171'};">
        <div style="font-size:0.82rem;line-height:1.5;">${n.message}</div>
        <div style="font-size:0.66rem;color:#64748b;margin-top:5px;">${n.subject} · ${fmtTime(n.time)}</div>
      </div>`).join('');
  }

  // Grades — match teacher-entered gradesData by Student ID first, then name
  const myGrades = gradesData.filter(g =>
    (g.sid && g.sid.trim().toLowerCase() === (student.studentId||'').toLowerCase()) ||
    g.name.toLowerCase().includes(student.firstName.toLowerCase())
  );
  const gradesList = document.getElementById('parentGradesList');
  if (myGrades.length === 0) {
    gradesList.innerHTML = `<div style="text-align:center;padding:14px;color:#64748b;font-size:0.85rem;">No grades recorded yet.</div>`;
  } else {
    const passMark = parseFloat(schoolSettings.gradePass) || 50;
    gradesList.innerHTML = myGrades.slice(-1).reverse().map(g => `
      <div style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span style="font-size:0.78rem;color:#94b4f0;">${g.cls || 'Overall'} — ${g.pct}%</span>
          ${g.position ? `<span style="font-size:0.65rem;padding:1px 6px;border-radius:20px;background:var(--bg4);color:var(--text2);font-family:'Syne',sans-serif;font-weight:700;">#${g.position} in class</span>` : ''}
        </div>
        ${(g.subjects||[]).map(s => `
          <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #1e2a45;font-size:0.82rem;">
            <span>${s.name}</span>
            <span style="font-weight:700;color:${s.score < passMark ? '#f87171' : '#4ade80'};">${s.score}%</span>
          </div>`).join('')}
        ${g.conduct ? `<div style="margin-top:8px;"><span style="font-size:0.68rem;padding:2px 8px;border-radius:20px;background:${g.conduct==='Excellent'||g.conduct==='Good'?'rgba(34,197,94,0.15)':g.conduct==='Satisfactory'?'rgba(250,204,21,0.15)':'rgba(239,68,68,0.15)'};color:${g.conduct==='Excellent'||g.conduct==='Good'?'#4ade80':g.conduct==='Satisfactory'?'#facc15':'#f87171'};">📋 Conduct: ${g.conduct}</span></div>` : ''}
        ${g.teacherComment ? `<div style="font-size:0.78rem;color:var(--text3);margin-top:6px;font-style:italic;">"${g.teacherComment}"</div>` : ''}
      </div>`).join('');
  }

  // Attendance
  const attId = 'student_' + (student.studentId || nameKey);
  const att = attendanceData[attId] || attendanceData['student_' + (cls?.liveAttendance?.[student.id] ? student.id : '')] || {};
  const liveAtt = cls?.liveAttendance?.[student.id] || {};
  const days = ['M','T','W','Th','F'];
  const present = days.filter(d => liveAtt[d] === 'present').length;
  const marked  = days.filter(d => liveAtt[d] && liveAtt[d] !== 'unmarked').length;
  const attPct  = marked > 0 ? Math.round(present/marked*100) : null;
  const attEl = document.getElementById('parentAttPct');
  attEl.textContent = attPct === null ? '—' : attPct + '%';
  attEl.style.color = attPct === null ? '#94b4f0' : attPct >= 80 ? '#4ade80' : attPct >= 60 ? '#facc15' : '#f87171';
}


function logout() {
  // Save theme per-user before logout
  if (currentUser) {
    localStorage.setItem('campus_theme_' + currentUser.email, currentTheme);
  }
  currentUser = null;
  selectedServer = null;
  // Reset theme to blue
  setThemeQuiet('blue');
  document.getElementById('loginPage').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('profileFab').classList.remove('show');
  document.getElementById('profilePanel').classList.remove('open');
  document.getElementById('themeFab').classList.remove('show');
  document.getElementById('themePanel').classList.remove('open');
  // Hide announce bell
  const announceBellEl = document.getElementById('announceBell');
  if (announceBellEl) announceBellEl.style.display = 'none';
  const announceDrawerEl = document.getElementById('announceDrawer');
  if (announceDrawerEl) { announceDrawerEl.style.opacity = '0'; announceDrawerEl.style.pointerEvents = 'none'; }
  announceBellOpen = false;
  // Reset login steps
  document.getElementById('loginStep').classList.add('hidden');
  document.getElementById('serverStep').classList.remove('hidden');
  document.getElementById('loginSubtitle').textContent = 'Select your school to continue';
  document.getElementById('loginEmail').value = '';
  const acf = document.getElementById('adminCodeInput');
  if (acf) acf.value = '';
  document.getElementById('adminCodeField')?.classList.add('hidden');
  document.getElementById('loginRole').value = 'student';
  closeSidebar();
  startParticles();
  showToast('Logged out. See you soon! 👋', 'info', 2500);
}

/* ── Sidebar ── */
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay').classList.add('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

/* ── Nav ── */
const NAV_STUDENT = [
  {id:'dashboard', icon:'🏠', label:'Home'},
  {id:'timetable', icon:'📚', label:'Study Plan'},
  {id:'grades',    icon:'📊', label:'Grades'},
  {id:'chat',      icon:'💬', label:'Peer Chat'},
  {id:'library',   icon:'📁', label:'Library'},
  {id:'ai',        icon:'🤖', label:'AI Help'},
];
const NAV_TEACHER = [
  {id:'dashboard', icon:'🏠', label:'Home'},
  {id:'classes',   icon:'🏫', label:'Classes'},
  {id:'timetable', icon:'📅', label:'Timetable'},
  {id:'grades',    icon:'📊', label:'Grades'},
  {id:'chat',      icon:'💬', label:'Chat'},
  {id:'library',   icon:'📁', label:'Library'},
  {id:'ai',        icon:'🤖', label:'AI Help'},
];
const NAV_ADMIN = [
  {id:'dashboard',        icon:'🏠', label:'Overview'},
  {id:'adminUsers',       icon:'🏫', label:'Classes'},
  {id:'adminAnalytics',   icon:'📊', label:'Analytics'},
  {id:'adminAnnounce',    icon:'📢', label:'Announce'},
  {id:'adminSettings',    icon:'⚙️', label:'Settings'},
  {id:'adminAudit',       icon:'🔒', label:'Audit Log'},
];
const NAV_PARENT = [
  {id:'parentPortal', icon:'🏠', label:'My Child'},
  {id:'ai',           icon:'🤖', label:'Ask Assistant'},
];

function buildNav() {
  const role = currentUser.role;
  const nav  = role==='student' ? NAV_STUDENT : role==='teacher' ? NAV_TEACHER : role==='parent' ? NAV_PARENT : NAV_ADMIN;
  // Desktop grid
  const grid = document.getElementById('navGrid');
  grid.innerHTML = nav.map(n =>
    `<div class="nav-card" onclick="openTab('${n.id}')" id="nav_${n.id}">
       <div style="font-size:1.4rem;margin-bottom:4px;">${n.icon}</div>
       ${n.label}
     </div>`
  ).join('');
  // Sidebar
  document.getElementById('sidebarUserName').textContent = currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1);
  document.getElementById('sidebarUserRole').textContent = role.charAt(0).toUpperCase() + role.slice(1) + ' · Twalumba Secondary';
  document.getElementById('sidebarNav').innerHTML = nav.map(n =>
    `<div class="sidebar-nav-item" onclick="openTab('${n.id}');closeSidebar();" id="snav_${n.id}">
       <span class="sidebar-nav-icon">${n.icon}</span>${n.label}
     </div>`
  ).join('');

  // Quick actions
  const qa = document.getElementById('quickActions');
  if (role === 'student') {
    qa.innerHTML = `
      <button type="button" onclick="toggleProfile()" class="btn btn-auto btn-sm" style="background:#4a7cf7;color:white;">👤 Profile</button>
      <button type="button" onclick="openTab('timetable')" class="btn btn-auto btn-sm" style="background:#8b5cf6;color:white;">📚 Study Plan</button>
      <button type="button" onclick="openTab('grades')" class="btn btn-auto btn-sm" style="background:#22c55e;color:white;">📊 Grades</button>
      <button type="button" onclick="openTab('library')" class="btn btn-auto btn-sm" style="background:#0e3a5a;color:#38bdf8;">📁 Library</button>
      <button type="button" onclick="openTab('ai')" class="btn btn-auto btn-sm" style="background:#374151;color:white;">🤖 AI Help</button>`;
  } else if (role === 'teacher') {
    qa.innerHTML = `
      <button type="button" onclick="toggleProfile()" class="btn btn-auto btn-sm" style="background:#4a7cf7;color:white;">👤 Profile</button>
      <button type="button" onclick="openTab('classes')" class="btn btn-auto btn-sm" style="background:#7c3aed;color:white;">🏫 Classes</button>
      <button type="button" onclick="openTab('timetable')" class="btn btn-auto btn-sm" style="background:#d97706;color:white;">📅 Timetable</button>
      <button type="button" onclick="openTab('grades')" class="btn btn-auto btn-sm" style="background:#22c55e;color:white;">📊 Grades</button>
      <button type="button" onclick="openTab('library')" class="btn btn-auto btn-sm" style="background:#0e3a5a;color:#38bdf8;">📁 Library</button>`;
  } else if (role === 'parent') {
    qa.innerHTML = `
      <button type="button" onclick="openTab('parentPortal')" class="btn btn-auto btn-sm" style="background:#4a7cf7;color:white;">🏠 My Child</button>
      <button type="button" onclick="openTab('ai')" class="btn btn-auto btn-sm" style="background:#374151;color:white;">🤖 Ask Assistant</button>`;
  } else {
    qa.innerHTML = `
      <button type="button" onclick="openTab('adminUsers')" class="btn btn-auto btn-sm" style="background:#4a7cf7;color:white;">🏫 Classes</button>
      <button type="button" onclick="openTab('adminAnalytics')" class="btn btn-auto btn-sm" style="background:#7c3aed;color:white;">📊 Analytics</button>
      <button type="button" onclick="openTab('adminAnnounce')" class="btn btn-auto btn-sm" style="background:#d97706;color:white;">📢 Announce</button>
      <button type="button" onclick="openTab('adminSettings')" class="btn btn-auto btn-sm" style="background:#0f766e;color:white;">⚙️ Settings</button>
      <button type="button" onclick="openTab('adminAudit')" class="btn btn-auto btn-sm" style="background:#374151;color:white;">🔒 Audit Log</button>`;
  }
}

function openTab(tab) {
  const tabs = ['dashboard','register','timetable','grades','chat','library','ai','classes',
                'adminUsers','adminAnalytics','adminAnnounce','adminSettings','adminAudit','parentPortal'];
  tabs.forEach(t => { const el = document.getElementById(t); if(el) el.classList.add('hidden'); });
  const el = document.getElementById(tab);
  if (!el) return;
  el.classList.remove('hidden');
  // Trigger transition: remove and re-add the class to replay animation
  el.classList.remove('tab-content');
  void el.offsetWidth; // reflow
  el.classList.add('tab-content');
  if (currentTab && currentTab !== tab) navHistory.push(currentTab);
  currentTab = tab;
  tabs.forEach(t => {
    const navEl = document.getElementById('nav_'+t);
    if (navEl) navEl.style.borderColor = t===tab ? 'var(--accent)' : '';
    const sel = document.getElementById('snav_'+t);
    if (sel) sel.classList.toggle('active', t===tab);
  });
  if (tab === 'timetable') initTimetable();
  if (tab === 'grades') initGrades();
  if (tab === 'chat') initPeerChat();
  if (tab === 'library') initLibrary();
  if (tab === 'dashboard') initDashboard();
  if (tab === 'classes') initClasses();
  if (tab === 'adminUsers') initAdminUsers();
  if (tab === 'adminAnalytics') initAdminAnalytics();
  if (tab === 'adminAnnounce') initAdminAnnounce();
  if (tab === 'adminSettings') initAdminSettings();
  if (tab === 'adminAudit') initAdminAudit();
  if (tab === 'parentPortal') initParentPortal();
  // Auto-log any admin tab visits to audit log (after data loaded)
  if (tab.startsWith('admin') && tab !== 'adminAudit') {
    loadAdminData();
    addAuditEvent('admin', 'Viewed: ' + tab.replace('admin',''));
    saveAdminData();
  }
}

function goBack() {
  if (navHistory.length > 0) {
    openTab(navHistory.pop());
  }
}

/* ── Dashboard ── */
const QUOTES = [
  "Success is the sum of small efforts, repeated day in and day out.",
  "Education is the most powerful weapon which you can use to change the world.",
  "The expert in anything was once a beginner.",
  "Don't watch the clock; do what it does. Keep going.",
  "Push yourself, because no one else is going to do it for you.",
  "Great things never come from comfort zones.",
  "Dream big. Work hard. Stay focused.",
  "Your only limit is your mind.",
];
let examData = null; // { name, date }
let examDataStaff = null;

function initDashboard() {
  const role = currentUser.role;
  const name = currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1);
  document.getElementById('dashName').textContent = name;
  const now = new Date();
  const hr = now.getHours();
  const emoji = hr < 12 ? '🌅' : hr < 17 ? '☀️' : '🌙';
  document.getElementById('dashGreetEmoji').textContent = emoji;
  document.getElementById('dashDateLine').textContent =
    now.toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long', year:'numeric'});

  if (role === 'student') {
    document.getElementById('dashStudent').classList.remove('hidden');
    document.getElementById('dashStaff').classList.add('hidden');
    document.getElementById('dashAdmin').classList.add('hidden');
    renderStudentDashboard();
  } else if (role === 'teacher') {
    document.getElementById('dashStudent').classList.add('hidden');
    document.getElementById('dashStaff').classList.remove('hidden');
    document.getElementById('dashAdmin').classList.add('hidden');
    renderStaffDashboard();
  } else {
    document.getElementById('dashStudent').classList.add('hidden');
    document.getElementById('dashStaff').classList.add('hidden');
    document.getElementById('dashAdmin').classList.remove('hidden');
    renderAdminDashboard();
  }
}

function renderStudentDashboard() {
  loadGradesData();
  // Quote
  const day = new Date().getDay();
  document.getElementById('dashQuote').textContent = '"' + QUOTES[day % QUOTES.length] + '"';

  // Notifications — match by student ID first (most reliable), fall back to name
  const myGradeEntry = gradesData.find(g =>
    (g.sid && g.sid.trim()) ? false : g.name.toLowerCase().includes(currentUser.name.toLowerCase())
  );
  const notifKeyCandidates = [
    ...gradesData.filter(g => g.name.toLowerCase().includes(currentUser.name.toLowerCase())).map(g => g.sid).filter(Boolean),
    currentUser.name,
  ];
  let myNotifs = [];
  notifKeyCandidates.forEach(key => { myNotifs = myNotifs.concat(loadNotifications(key)); });
  // De-duplicate by id, newest first
  const seen = new Set();
  myNotifs = myNotifs.filter(n => { if (seen.has(n.id)) return false; seen.add(n.id); return true; })
    .sort((a,b) => b.time - a.time);

  const notifSection = document.getElementById('dashNotifSection');
  const notifList = document.getElementById('dashNotifList');
  if (myNotifs.length === 0) {
    notifSection.style.display = 'none';
  } else {
    notifSection.style.display = '';
    notifList.innerHTML = myNotifs.slice(0, 5).map(n => `
      <div class="card" style="padding:10px 12px;margin-bottom:8px;border-left:3px solid ${n.read ? '#374151' : '#f87171'};">
        <div style="font-size:0.82rem;line-height:1.5;">${n.message}</div>
        <div style="font-size:0.66rem;color:#64748b;margin-top:5px;">${n.subject} · ${fmtTime(n.time)}</div>
      </div>`).join('');
  }

  // Attendance %
  const myId = 'student_' + currentUser.email;
  const att = attendanceData[myId] || {};
  const days = ['M','T','W','Th','F'];
  const present = days.filter(d => att[d] === 'present').length;
  const marked  = days.filter(d => att[d] !== 'unmarked').length;
  const attPct  = marked > 0 ? Math.round(present/marked*100) : 0;
  const attEl = document.getElementById('dAttPct');
  attEl.textContent = marked > 0 ? attPct + '%' : '—';
  attEl.style.color = attPct >= 80 ? '#4ade80' : attPct >= 60 ? '#facc15' : '#f87171';

  // Study hours
  const doneSessions = studySessions.filter(s => s.status === 'done');
  const totalMins = doneSessions.reduce((a,s) => a + s.duration, 0);
  const hrs = (totalMins/60).toFixed(1);
  document.getElementById('dStudyHrs').textContent = totalMins > 0 ? hrs + 'h' : '0h';

  // Best subject from grades
  const myGrades = gradesData.filter(g => g.name.toLowerCase().includes(currentUser.name.toLowerCase()));
  if (myGrades.length > 0) {
    const best = myGrades.reduce((a,b) => a.pct > b.pct ? a : b);
    document.getElementById('dBestSubj').textContent = best.cls || '—';
  } else {
    document.getElementById('dBestSubj').textContent = '—';
  }

  // Study streak — last 7 days based on sessions
  const barEl    = document.getElementById('dashStreakBar');
  const lblEl    = document.getElementById('dashStreakLabels');
  const msgEl    = document.getElementById('dashStreakMsg');
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let streakCount = 0;
  let bars = '', labels = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dKey = d.toDateString();
    // Consider a day "studied" if any session was completed (demo: use session count as proxy)
    const studied = doneSessions.length > 0 && (i < doneSessions.length || i === 0);
    const h = studied ? (20 + Math.random()*80).toFixed(0) : 4;
    const col = studied ? '#4a7cf7' : '#1e2a45';
    bars += `<div class="streak-day" style="background:${col};height:${h}%;flex:1;"></div>`;
    labels += `<div class="streak-label">${dayNames[d.getDay()]}</div>`;
    if (studied) streakCount++;
  }
  barEl.innerHTML = bars;
  lblEl.innerHTML = labels;
  msgEl.textContent = streakCount > 0
    ? `🔥 ${streakCount} day${streakCount>1?'s':''} studied this week — keep it up!`
    : 'No sessions yet this week. Start one in Study Plan!';

  // Exam countdown
  renderExamCountdown();

  // New from teacher (library)
  const sharedFiles = (typeof libraryFiles !== 'undefined' ? libraryFiles : [])
    .filter(f => f.shared).slice(-2).reverse();
  const nfl = document.getElementById('dashNewFilesList');
  if (sharedFiles.length > 0) {
    nfl.innerHTML = sharedFiles.map(f =>
      `<div class="dash-quick-file" onclick="openTab('library')">
        <span style="font-size:1.2rem;">📄</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.82rem;font-weight:700;font-family:'Syne',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${f.name}</div>
          <div style="font-size:0.68rem;color:#64748b;">${f.category} · ${f.date}</div>
        </div>
        <span style="font-size:0.68rem;color:#4a7cf7;font-family:'Syne',sans-serif;font-weight:700;">Open →</span>
       </div>`
    ).join('');
    document.getElementById('dashNewFiles').style.display = 'block';
  } else {
    document.getElementById('dashNewFiles').style.display = 'none';
  }

  // Recent grades
  const rg = document.getElementById('recentGrades');
  if (gradesData.length === 0) {
    rg.innerHTML = '<p style="color:#64748b;font-size:0.82rem;">No grades recorded yet.</p>';
  } else {
    rg.innerHTML = gradesData.slice(-4).reverse().map(g =>
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #1e2a45;">
        <span style="font-size:0.85rem;">${g.name} <span style="color:#64748b;font-size:0.72rem;">${g.cls}</span></span>
        <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:${g.pct>=70?'#4ade80':g.pct>=50?'#facc15':'#f87171'};">${g.pct}%</span>
      </div>`).join('');
  }
}

function renderStaffDashboard() {
  // Load classes for this user
  loadClassesFromLS();
  document.getElementById('dTotalStudents').textContent = classesData.length;

  // Avg attendance — pull from all saved registers across all classes
  const days = ['M','T','W','Th','F'];
  let totalPct = 0, counted = 0;
  classesData.forEach(cls => {
    if (cls.savedRegisters.length === 0) return;
    const lastReg = cls.savedRegisters[cls.savedRegisters.length - 1];
    cls.students.forEach(s => {
      const att = lastReg.attendance[s.id] || {};
      const marked  = days.filter(d => att[d] !== 'unmarked').length;
      if (marked > 0) {
        totalPct += days.filter(d => att[d] === 'present').length / marked * 100;
        counted++;
      }
    });
  });
  const avgAtt = counted > 0 ? Math.round(totalPct / counted) : 0;
  const avgEl = document.getElementById('dAvgAtt');
  avgEl.textContent = counted > 0 ? avgAtt + '%' : '—';
  avgEl.style.color = avgAtt >= 80 ? '#4ade80' : avgAtt >= 60 ? '#facc15' : '#f87171';
  document.getElementById('dGradesCount').textContent = gradesData.length || '0';

  // Attendance overview — per class from latest saved register
  const ov = document.getElementById('dashAttOverview');
  if (classesData.length === 0) {
    ov.innerHTML = '<p style="font-size:0.82rem;color:#64748b;">No classes yet. Go to <b style="color:var(--accent);">Classes</b> to create your first class and start marking attendance.</p>';
  } else {
    ov.innerHTML = classesData.map(cls => {
      const saved = cls.savedRegisters.length;
      const count = cls.students.length;
      let pct = 0, hasDat = false;
      if (saved > 0 && count > 0) {
        const lastReg = cls.savedRegisters[cls.savedRegisters.length - 1];
        let p = 0, tot = 0;
        cls.students.forEach(s => {
          const a = lastReg.attendance[s.id] || {};
          days.forEach(d => {
            if (a[d] === 'present') p++;
            if (a[d] !== 'unmarked') tot++;
          });
        });
        if (tot > 0) { pct = Math.round(p / tot * 100); hasDat = true; }
      }
      const col = pct >= 80 ? '#4ade80' : pct >= 60 ? '#facc15' : '#f87171';
      return `<div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:3px;align-items:center;">
          <span style="font-family:'Syne',sans-serif;font-weight:700;">${cls.name} <span style="font-weight:400;color:var(--text3);font-size:0.72rem;">${count} student${count!==1?'s':''}</span></span>
          <span style="font-family:'Syne',sans-serif;font-weight:700;color:${hasDat?col:'var(--text3)'};">${hasDat ? pct+'%' : 'No registers'}</span>
        </div>
        <div class="dash-att-bar"><div class="dash-att-fill" style="width:${pct}%;background:${col};"></div></div>
      </div>`;
    }).join('');
  }

  // Exam countdown staff
  renderExamCountdownStaff();

  // Recent grades
  const rg = document.getElementById('recentGradesStaff');
  if (gradesData.length === 0) {
    rg.innerHTML = '<p style="color:#64748b;font-size:0.82rem;">No grades entered yet.</p>';
  } else {
    rg.innerHTML = gradesData.slice(-4).reverse().map(g =>
      `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #1e2a45;">
        <span style="font-size:0.85rem;">${g.name} <span style="color:#64748b;font-size:0.72rem;">${g.cls}</span></span>
        <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:${g.pct>=70?'#4ade80':g.pct>=50?'#facc15':'#f87171'};">${g.pct}%</span>
      </div>`).join('');
  }
}

function setExam() {
  const name = document.getElementById('examNameInput').value.trim();
  const date = document.getElementById('examDateInput').value;
  if (!name || !date) return;
  examData = { name, date };
  renderExamCountdown();
}
function setExamStaff() {
  const name = document.getElementById('examNameInputStaff').value.trim();
  const date = document.getElementById('examDateInputStaff').value;
  if (!name || !date) return;
  examDataStaff = { name, date };
  renderExamCountdownStaff();
}
function renderExamCountdown() {
  const el = document.getElementById('examCountdownDisplay');
  if (!examData) {
    el.innerHTML = '<p style="color:#64748b;font-size:0.82rem;margin-bottom:8px;">No exam set. Add one below:</p>';
    return;
  }
  const diff = Math.ceil((new Date(examData.date) - new Date()) / (1000*60*60*24));
  const col = diff <= 3 ? '#f87171' : diff <= 7 ? '#facc15' : '#c084fc';
  el.innerHTML = `
    <p style="font-size:0.75rem;color:#94b4f0;margin-bottom:4px;font-family:'Syne',sans-serif;font-weight:700;">${examData.name}</p>
    <div style="display:flex;align-items:baseline;gap:8px;">
      <div class="exam-countdown-days" style="color:${col};">${diff > 0 ? diff : '0'}</div>
      <div style="font-size:0.82rem;color:#94b4f0;">${diff === 1 ? 'day' : 'days'} remaining</div>
    </div>
    ${diff <= 0 ? '<p style="font-size:0.75rem;color:#f87171;margin-top:4px;">Exam day is here!</p>' : ''}
    <button onclick="examData=null;renderExamCountdown();" style="font-size:0.68rem;background:none;border:none;color:#475569;cursor:pointer;margin-top:6px;font-family:'Syne',sans-serif;">✕ Clear</button>`;
}
function renderExamCountdownStaff() {
  const el = document.getElementById('examCountdownDisplayStaff');
  if (!examDataStaff) {
    el.innerHTML = '<p style="color:#64748b;font-size:0.82rem;margin-bottom:8px;">No exam set.</p>';
    return;
  }
  const diff = Math.ceil((new Date(examDataStaff.date) - new Date()) / (1000*60*60*24));
  const col = diff <= 3 ? '#f87171' : diff <= 7 ? '#facc15' : '#c084fc';
  el.innerHTML = `
    <p style="font-size:0.75rem;color:#94b4f0;margin-bottom:4px;font-family:'Syne',sans-serif;font-weight:700;">${examDataStaff.name}</p>
    <div style="display:flex;align-items:baseline;gap:8px;">
      <div class="exam-countdown-days" style="color:${col};">${diff > 0 ? diff : '0'}</div>
      <div style="font-size:0.82rem;color:#94b4f0;">${diff === 1 ? 'day' : 'days'} remaining</div>
    </div>
    <button onclick="examDataStaff=null;renderExamCountdownStaff();" style="font-size:0.68rem;background:none;border:none;color:#475569;cursor:pointer;margin-top:6px;font-family:'Syne',sans-serif;">✕ Clear</button>`;
}

/* ── Register ── */
const REGISTER_STUDENTS = [
  {id:1,name:'Natasha Mwamba',   gender:'Female'},
  {id:2,name:'Chibuike Okafor',  gender:'Male'},
  {id:3,name:'Amara Diallo',     gender:'Female'},
  {id:4,name:'Tendai Moyo',      gender:'Male'},
  {id:5,name:'Esi Asante',       gender:'Female'},
  {id:6,name:'Kwame Boateng',    gender:'Male'},
  {id:7,name:'Priya Naidoo',     gender:'Female'},
  {id:8,name:'Sipho Dlamini',    gender:'Male'},
];

/* ── Timetable / Study Planner ── */
function initTimetable() {
  const role = currentUser.role;
  if (role === 'student') {
    document.getElementById('ttTeacherView').classList.add('hidden');
    document.getElementById('ttStudentView').classList.remove('hidden');
    renderStudySessions();
  } else {
    document.getElementById('ttTeacherView').classList.remove('hidden');
    document.getElementById('ttStudentView').classList.add('hidden');
    const btn = document.getElementById('timetableForm');
    if (role === 'teacher' || role === 'admin') btn.classList.remove('hidden');
    renderTimetable();
  }
}

function renderTimetable() {
  const list = document.getElementById('timetableList');
  if (timetableData.length === 0) {
    list.innerHTML = '<p style="color:#64748b;font-size:0.85rem;">No timetable entries yet. Add one above.</p>';
    return;
  }
  list.innerHTML = timetableData.map((e,i) =>
    `<div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <p style="font-family:'Syne',sans-serif;font-weight:700;">${e.subject} — ${e.cls}</p>
        <p style="font-size:0.78rem;color:#64748b;">${e.time}</p>
      </div>
      <button onclick="deleteTimetable(${i})" style="color:#f87171;background:none;border:none;cursor:pointer;font-size:0.82rem;">✕</button>
    </div>`
  ).join('');
}
function addTimetable() {
  const cls = document.getElementById('tClass').value.trim();
  const sub = document.getElementById('tSubject').value.trim();
  const time= document.getElementById('tTime').value.trim();
  if (!cls||!sub||!time) return;
  timetableData.push({cls,subject:sub,time});
  document.getElementById('tClass').value='';
  document.getElementById('tSubject').value='';
  document.getElementById('tTime').value='';
  renderTimetable();
}
function deleteTimetable(i) { timetableData.splice(i,1); renderTimetable(); }

// Study Planner
function selectDuration(btn, mins) {
  document.querySelectorAll('.duration-btn').forEach(b=>b.classList.remove('selected'));
  btn.classList.add('selected');
  studyDuration = mins;
  document.getElementById('durationDisplay').textContent = `⏱ ${mins < 60 ? mins+' minutes' : (mins/60)+' hour'+(mins>60?'s':'')} selected`;
}
function setCustomDuration() {
  const val = parseInt(document.getElementById('studyCustomMin').value);
  if (val>0) {
    studyDuration = val;
    document.getElementById('durationDisplay').textContent = `⏱ ${val} minutes selected (custom)`;
    document.querySelectorAll('.duration-btn').forEach(b=>b.classList.remove('selected'));
  }
}
function addStudySession() {
  const sub = document.getElementById('studySubject').value.trim();
  const top = document.getElementById('studyTopic').value.trim();
  if (!sub) return;
  studySessions.push({ id: Date.now(), subject:sub, topic:top, duration:studyDuration, status:'pending', remaining: studyDuration*60 });
  document.getElementById('studySubject').value='';
  document.getElementById('studyTopic').value='';
  renderStudySessions();
}

function renderStudySessions() {
  // Weekly stats
  const done = studySessions.filter(s=>s.status==='done');
  const totalMins = done.reduce((a,s)=>a+s.duration,0);
  const pct = Math.min(100, Math.round(totalMins/(5*60)*100));
  document.getElementById('weeklyStudyStats').innerHTML =
    `<p>${done.length}/${studySessions.length} sessions done · <b style="color:#4ade80;">${Math.round(totalMins/60*10)/10} hrs</b> this week</p>
     <div class="weekly-bar"><div class="weekly-bar-fill" style="width:${pct}%;"></div></div>`;

  const list = document.getElementById('studySessionList');
  if (studySessions.length===0) {
    list.innerHTML='<p style="color:#64748b;font-size:0.85rem;">No sessions yet. Add one above.</p>';
    return;
  }
  list.innerHTML = studySessions.map((s,i) => {
    const mins = Math.floor(s.remaining/60);
    const secs = s.remaining%60;
    const statusClass = { pending:'status-pending', studying:'status-studying', done:'status-done', paused:'status-paused' }[s.status];
    const statusLabel = { pending:'Pending', studying:'Studying', done:'Done ✓', paused:'Paused' }[s.status];
    return `<div class="study-slot ${s.status==='studying'?'active-session':''} ${s.status==='done'?'done-session':''}">
      <div class="study-slot-header">
        <div><p style="font-family:'Syne',sans-serif;font-weight:700;">${s.subject}</p>
          ${s.topic?`<p style="font-size:0.75rem;color:#64748b;">${s.topic}</p>`:''}
        </div>
        <span class="study-status ${statusClass}">${statusLabel}</span>
      </div>
      <div class="timer-ring" style="color:${s.status==='done'?'#4ade80':s.status==='studying'?'#4a7cf7':'#94b4f0'};">
        ${s.status==='done'?'✓ Complete':`${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`}
      </div>
      ${s.status!=='done'?`<div class="study-slot-actions" style="margin-top:8px;">
        ${s.status==='pending'||s.status==='paused'?`<button onclick="startStudy(${i})" class="btn btn-auto btn-sm" style="background:#4a7cf7;color:white;">${s.status==='paused'?'▶ Resume':'▶ Start'}</button>`:''}
        ${s.status==='studying'?`<button onclick="pauseStudy(${i})" class="btn btn-auto btn-sm" style="background:#d97706;color:white;">⏸ Pause</button>`:''}
        <button onclick="removeSession(${i})" class="btn btn-auto btn-sm" style="background:#450a0a;color:#f87171;">✕</button>
      </div>`:''}
    </div>`;
  }).join('');
}
function startStudy(i) {
  studySessions[i].status='studying';
  studyIntervals[i] = setInterval(()=>{
    if (studySessions[i].remaining > 0) { studySessions[i].remaining--; renderStudySessions(); }
    else { clearInterval(studyIntervals[i]); studySessions[i].status='done'; renderStudySessions(); }
  }, 1000);
  renderStudySessions();
}
function pauseStudy(i) {
  clearInterval(studyIntervals[i]);
  studySessions[i].status='paused';
  renderStudySessions();
}
function removeSession(i) {
  clearInterval(studyIntervals[i]);
  studySessions.splice(i,1);
  renderStudySessions();
}

/* ── Grades ── */
let gradeSubjectRows  = [];  // [{name, score}]  for the "add grade" form
let calcSubjectRows   = [];  // [{name, score}]  for the calculator
let selectedGradeGender = 'Male';

function initGrades() {
  loadGradesData();
  const role = currentUser.role;
  const teacherView = document.getElementById('gradesTeacherView');
  const studentView = document.getElementById('gradesStudentView');
  if (role === 'teacher' || role === 'admin') {
    teacherView.classList.remove('hidden');
    studentView.classList.add('hidden');
    if (gradeSubjectRows.length === 0) {
      gradeSubjectRows = [{name:'',score:''}];
      calcSubjectRows  = [{name:'',score:''}];
    }
    renderSubjectRows();
    renderCalcRows();
    renderGrades();
  } else {
    teacherView.classList.add('hidden');
    studentView.classList.remove('hidden');
    stuInitGrades();
  }
}

/* ══════════════════════════════════════════
   STUDENT GRADE TRACKER
══════════════════════════════════════════ */
const STU_GRADES_KEY = 'campus_stu_grades_';
const STU_EXAMS_KEY  = 'campus_stu_exams_';
let stuGradeEntries  = [];
let stuExams         = [];
let stuSubjectRowsArr = [{name:'',score:''}];
let stuChartType     = 'line';
let stuChartInstance = null;

function stuLoadData() {
  const gKey = STU_GRADES_KEY + currentUser.email;
  const eKey = STU_EXAMS_KEY  + currentUser.email;
  try { stuGradeEntries = JSON.parse(localStorage.getItem(gKey) || '[]'); } catch(e) { stuGradeEntries = []; }
  try { stuExams        = JSON.parse(localStorage.getItem(eKey) || '[]'); } catch(e) { stuExams = []; }
}

function stuSaveData() {
  localStorage.setItem(STU_GRADES_KEY + currentUser.email, JSON.stringify(stuGradeEntries));
  localStorage.setItem(STU_EXAMS_KEY  + currentUser.email, JSON.stringify(stuExams));
}

function stuInitGrades() {
  stuLoadData();
  stuSubjectRowsArr = [{name:'',score:''}];
  stuRenderSubjectRows();
  stuRenderCountdowns();
  stuRenderEntries();
  stuRenderChart();
}

/* ── Add Entry Form ── */
function stuGradeShowForm() {
  document.getElementById('stuGradeForm').classList.remove('hidden');
  document.getElementById('stuYear').value = new Date().getFullYear();
  stuSubjectRowsArr = [{name:'',score:''}];
  stuRenderSubjectRows();
  document.getElementById('stuOverall').value = '';
  document.getElementById('stuAutoCalcNote').textContent = '';
}
function stuGradeHideForm() {
  document.getElementById('stuGradeForm').classList.add('hidden');
}

function stuAddSubjectRow() {
  if (stuSubjectRowsArr.length >= 12) { showToast('Max 12 subjects.','warn'); return; }
  stuSubjectRowsArr.push({name:'',score:''});
  stuRenderSubjectRows();
}
function stuRemoveSubjectRow(i) {
  stuSubjectRowsArr.splice(i,1);
  if (stuSubjectRowsArr.length === 0) stuSubjectRowsArr.push({name:'',score:''});
  stuRenderSubjectRows();
}
function stuRenderSubjectRows() {
  const wrap = document.getElementById('stuSubjectRows');
  if (!wrap) return;
  wrap.innerHTML = stuSubjectRowsArr.map((r,i) => `
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
      <input value="${r.name}" placeholder="Subject name" style="flex:2;margin-bottom:0;font-size:0.82rem;"
             oninput="stuSubjectRowsArr[${i}].name=this.value"/>
      <input value="${r.score}" placeholder="%" type="number" min="0" max="100" style="flex:1;margin-bottom:0;font-size:0.82rem;text-align:center;"
             oninput="stuSubjectRowsArr[${i}].score=this.value"/>
      <button onclick="stuRemoveSubjectRow(${i})" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:0.9rem;flex-shrink:0;">✕</button>
    </div>`).join('');
}

function stuAutoCalc() {
  const filled = stuSubjectRowsArr.filter(r => r.score !== '' && !isNaN(parseFloat(r.score)));
  if (!filled.length) { showToast('Enter at least one subject score.','warn'); return; }
  const avg = filled.reduce((a,r)=>a+parseFloat(r.score),0)/filled.length;
  document.getElementById('stuOverall').value = avg.toFixed(1);
  document.getElementById('stuAutoCalcNote').textContent =
    `Auto-calculated from ${filled.length} subject${filled.length>1?'s':''} → ${avg.toFixed(1)}%`;
}

function stuSaveGradeEntry() {
  const year = parseInt(document.getElementById('stuYear').value);
  const term = document.getElementById('stuTerm').value;
  const cls  = document.getElementById('stuClass').value.trim();
  const pos  = document.getElementById('stuPosition').value.trim();
  const overall = parseFloat(document.getElementById('stuOverall').value);
  if (!year || year < 2000) { showToast('Please enter a valid year.','error'); return; }
  if (!term)    { showToast('Please select a term.','error'); return; }
  if (isNaN(overall) || overall < 0 || overall > 100) { showToast('Enter a valid overall % (0–100) or use Auto-calc.','error'); return; }
  const subjects = stuSubjectRowsArr
    .filter(r => r.name.trim())
    .map(r => ({ name: r.name.trim(), score: parseFloat(r.score) || 0 }));
  stuGradeEntries.push({
    id: Date.now(),
    year, term, cls, position: pos ? parseInt(pos) : null,
    overall, subjects,
    savedAt: new Date().toLocaleDateString()
  });
  stuSaveData();
  stuGradeHideForm();
  stuRenderEntries();
  stuRenderChart();
  showToast(`${term} ${year} saved! 🎉`, 'success');
}

function stuDeleteEntry(id) {
  stuGradeEntries = stuGradeEntries.filter(e => e.id !== id);
  stuSaveData();
  stuRenderEntries();
  stuRenderChart();
}

/* ── Entries list ── */
function stuRenderEntries() {
  const wrap = document.getElementById('stuGradeEntries');
  if (!wrap) return;
  if (!stuGradeEntries.length) {
    wrap.innerHTML = `<div class="card" style="text-align:center;padding:28px 16px;">
      <div style="font-size:2rem;margin-bottom:8px;">📊</div>
      <div style="font-family:'Syne',sans-serif;font-weight:700;margin-bottom:6px;">No entries yet</div>
      <p style="font-size:0.82rem;color:var(--text3);">Tap <b>+ Add Entry</b> to record your term results.</p>
    </div>`;
    return;
  }
  // Sort: newest year/term first
  const sorted = [...stuGradeEntries].sort((a,b)=> b.year!==a.year ? b.year-a.year : b.id-a.id);
  wrap.innerHTML = sorted.map(e => {
    const col = e.overall>=80?'#4ade80':e.overall>=70?'#22c55e':e.overall>=50?'#facc15':'#f87171';
    const grade = e.overall>=80?'Distinction':e.overall>=70?'Merit':e.overall>=50?'Pass':'Fail';
    return `
    <div class="card" style="margin-bottom:10px;padding:0;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#1a2a50,#1e3a5f);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <div>
          <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:0.95rem;">${e.term} · ${e.year}</div>
          <div style="font-size:0.7rem;color:#94b4f0;">${e.cls||''}${e.position?` · #${e.position} in class`:''}</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="text-align:right;">
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:${col};line-height:1;">${e.overall}%</div>
            <div style="font-size:0.65rem;color:${col};font-family:'Syne',sans-serif;font-weight:700;">${grade}</div>
          </div>
          <button onclick="stuDeleteEntry(${e.id})" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:1rem;padding:4px;">✕</button>
        </div>
      </div>
      ${e.subjects.length ? `
      <div style="padding:8px 14px;display:flex;flex-wrap:wrap;gap:4px;">
        ${e.subjects.map(s => {
          const sc = s.score>=80?'#4ade80':s.score>=70?'#22c55e':s.score>=50?'#facc15':'#f87171';
          return `<span style="font-size:0.68rem;padding:2px 8px;border-radius:20px;background:#1a2340;border:1px solid #2a3a5c;color:#e2e8f0;">
            ${s.name}: <b style="color:${sc}">${s.score}%</b></span>`;
        }).join('')}
      </div>` : ''}
    </div>`;
  }).join('');
}

/* ── Chart ── */
function stuSetChartType(type) {
  stuChartType = type;
  document.getElementById('stuChartBtnLine').style.background = type==='line' ? '#4a7cf7' : '#1a2340';
  document.getElementById('stuChartBtnLine').style.color      = type==='line' ? 'white'   : '#94b4f0';
  document.getElementById('stuChartBtnLine').style.border     = type==='line' ? 'none'    : '1px solid #2a3a5c';
  document.getElementById('stuChartBtnBar').style.background  = type==='bar'  ? '#4a7cf7' : '#1a2340';
  document.getElementById('stuChartBtnBar').style.color       = type==='bar'  ? 'white'   : '#94b4f0';
  document.getElementById('stuChartBtnBar').style.border      = type==='bar'  ? 'none'    : '1px solid #2a3a5c';
  stuRenderChart();
}

function stuRenderChart() {
  const section = document.getElementById('stuChartSection');
  const canvas  = document.getElementById('stuGradeChart');
  if (!section || !canvas) return;
  if (stuGradeEntries.length < 1) { section.classList.add('hidden'); return; }
  section.classList.remove('hidden');

  // Sort entries chronologically
  const sorted = [...stuGradeEntries].sort((a,b)=> a.year!==b.year ? a.year-b.year : a.id-b.id);
  const labels = sorted.map(e => `${e.term}\n${e.year}`);
  const data   = sorted.map(e => e.overall);

  const ctx = canvas.getContext('2d');
  if (stuChartInstance) { stuChartInstance.destroy(); stuChartInstance = null; }

  // Draw manually (no Chart.js dependency)
  const W = canvas.offsetWidth || 320;
  const H = 200;
  canvas.width  = W;
  canvas.height = H;
  const pad = { top:20, right:20, bottom:50, left:44 };
  const cW  = W - pad.left - pad.right;
  const cH  = H - pad.top  - pad.bottom;
  const max = 100, min = 0;

  ctx.clearRect(0,0,W,H);

  // Grid lines
  [0,25,50,75,100].forEach(v => {
    const y = pad.top + cH - ((v-min)/(max-min))*cH;
    ctx.beginPath();
    ctx.strokeStyle = '#1e2a45';
    ctx.lineWidth = 1;
    ctx.setLineDash([4,4]);
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left+cW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#475569';
    ctx.font = '10px DM Sans,sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v+'%', pad.left-6, y+4);
  });

  if (sorted.length === 1) {
    // Single bar/point
    const x = pad.left + cW/2;
    const y = pad.top + cH - ((data[0]-min)/(max-min))*cH;
    const col = data[0]>=80?'#4ade80':data[0]>=70?'#22c55e':data[0]>=50?'#facc15':'#f87171';
    if (stuChartType === 'bar') {
      const bW = Math.min(60, cW*0.4);
      ctx.fillStyle = col+'44';
      ctx.fillRect(x-bW/2, y, bW, pad.top+cH-y);
      ctx.fillStyle = col;
      ctx.fillRect(x-bW/2, y, bW, 3);
    } else {
      ctx.beginPath(); ctx.arc(x,y,6,0,Math.PI*2);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.font = 'bold 12px Syne,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(data[0]+'%', x, y-10);
    // Label
    ctx.fillStyle = '#94b4f0';
    ctx.font = '10px DM Sans,sans-serif';
    labels[0].split('\n').forEach((l,li) => ctx.fillText(l, x, pad.top+cH+15+li*13));
    return;
  }

  const xStep = cW / (sorted.length-1);

  if (stuChartType === 'bar') {
    const bW = Math.min(32, xStep*0.6);
    sorted.forEach((e,i) => {
      const x   = pad.left + i*xStep;
      const yTop = pad.top + cH - ((data[i]-min)/(max-min))*cH;
      const col  = data[i]>=80?'#4ade80':data[i]>=70?'#22c55e':data[i]>=50?'#facc15':'#f87171';
      ctx.fillStyle = col+'33';
      ctx.fillRect(x-bW/2, yTop, bW, pad.top+cH-yTop);
      ctx.fillStyle = col;
      ctx.fillRect(x-bW/2, yTop, bW, 3);
      ctx.font = 'bold 10px Syne,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = col;
      ctx.fillText(data[i]+'%', x, yTop-6);
      ctx.fillStyle = '#94b4f0';
      ctx.font = '9px DM Sans,sans-serif';
      labels[i].split('\n').forEach((l,li) => ctx.fillText(l, x, pad.top+cH+15+li*12));
    });
  } else {
    // Line
    ctx.beginPath();
    sorted.forEach((e,i) => {
      const x = pad.left + i*xStep;
      const y = pad.top + cH - ((data[i]-min)/(max-min))*cH;
      i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
    });
    ctx.strokeStyle = '#4a7cf7';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Fill under
    ctx.lineTo(pad.left+(sorted.length-1)*xStep, pad.top+cH);
    ctx.lineTo(pad.left, pad.top+cH);
    ctx.closePath();
    ctx.fillStyle = '#4a7cf71a';
    ctx.fill();
    // Dots + labels
    sorted.forEach((e,i) => {
      const x   = pad.left + i*xStep;
      const y   = pad.top + cH - ((data[i]-min)/(max-min))*cH;
      const col = data[i]>=80?'#4ade80':data[i]>=70?'#22c55e':data[i]>=50?'#facc15':'#f87171';
      ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2);
      ctx.fillStyle='#0a0f1e'; ctx.fill();
      ctx.strokeStyle=col; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle=col; ctx.font='bold 10px Syne,sans-serif'; ctx.textAlign='center';
      ctx.fillText(data[i]+'%', x, y-10);
      ctx.fillStyle='#94b4f0'; ctx.font='9px DM Sans,sans-serif';
      labels[i].split('\n').forEach((l,li) => ctx.fillText(l, x, pad.top+cH+15+li*12));
    });
  }
}

/* ── Exam Countdown ── */
function stuToggleAddExam() {
  const f = document.getElementById('stuAddExamForm');
  const isHidden = f.classList.contains('hidden');
  if (isHidden) {
    f.classList.remove('hidden');
    f.style.display = 'flex';
    const d = new Date(); d.setDate(d.getDate()+14);
    document.getElementById('stuExamDate').value = d.toISOString().split('T')[0];
  } else {
    f.classList.add('hidden');
    f.style.display = 'none';
  }
}

function stuSaveExam() {
  const name = document.getElementById('stuExamName').value.trim();
  const date = document.getElementById('stuExamDate').value;
  if (!name) { showToast('Enter exam name.','error'); return; }
  if (!date) { showToast('Pick a date.','error'); return; }
  stuExams.push({ id: Date.now(), name, date });
  stuSaveData();
  document.getElementById('stuExamName').value = '';
  stuToggleAddExam();
  stuRenderCountdowns();
  showToast('Exam added! ⏳','success');
}

function stuDeleteExam(id) {
  stuExams = stuExams.filter(e => e.id !== id);
  stuSaveData();
  stuRenderCountdowns();
}

function stuRenderCountdowns() {
  const wrap = document.getElementById('stuCountdownList');
  if (!wrap) return;
  // Remove past exams older than 1 day
  const now = new Date(); now.setHours(0,0,0,0);
  stuExams = stuExams.filter(e => new Date(e.date) >= new Date(now.getTime() - 86400000));
  if (!stuExams.length) {
    wrap.innerHTML = '<p style="font-size:0.78rem;color:var(--text3);">No upcoming exams. Add one above!</p>';
    return;
  }
  const sorted = [...stuExams].sort((a,b)=>new Date(a.date)-new Date(b.date));
  wrap.innerHTML = sorted.map(e => {
    const diff = Math.ceil((new Date(e.date)-now)/86400000);
    const col  = diff<=3?'#f87171':diff<=7?'#facc15':'#4ade80';
    const label= diff===0?'Today!':diff===1?'Tomorrow':diff<0?'Past':`${diff} days`;
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:6px;">
      <div>
        <div style="font-size:0.82rem;font-weight:600;">${e.name}</div>
        <div style="font-size:0.68rem;color:var(--text3);">${new Date(e.date).toDateString()}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="font-family:'Syne',sans-serif;font-weight:800;color:${col};font-size:0.9rem;">${label}</span>
        <button onclick="stuDeleteExam(${e.id})" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:0.85rem;">✕</button>
      </div>
    </div>`;
  }).join('');
}

function setGradeGender(g) {
  selectedGradeGender = g;
  const maleBtn   = document.getElementById('genderPickerMale');
  const femaleBtn = document.getElementById('genderPickerFemale');
  if (g === 'Male') {
    maleBtn.style.borderColor   = '#60a5fa';
    maleBtn.style.background    = '#1e3a8a';
    femaleBtn.style.borderColor = '#3b1f40';
    femaleBtn.style.background  = '#3b1f40';
  } else {
    femaleBtn.style.borderColor = '#e879f9';
    femaleBtn.style.background  = '#6b21a8';
    maleBtn.style.borderColor   = '#1e3a5f';
    maleBtn.style.background    = '#1e3a5f';
  }
  document.getElementById('gradeGender').value = g;
}

function addSubjectRow() {
  if (gradeSubjectRows.length >= 10) { showToast('Maximum 10 subjects reached.','warn'); return; }
  gradeSubjectRows.push({name:'',score:''});
  renderSubjectRows();
}

function renderSubjectRows() {
  const wrap = document.getElementById('subjectRows');
  if (!wrap) return;
  wrap.innerHTML = gradeSubjectRows.map((r,i) => `
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
      <input value="${r.name}" placeholder="Subject name" style="flex:2;margin-bottom:0;font-size:0.82rem;"
             oninput="gradeSubjectRows[${i}].name=this.value"/>
      <input value="${r.score}" placeholder="%" type="number" min="0" max="100" style="flex:1;margin-bottom:0;font-size:0.82rem;text-align:center;"
             oninput="gradeSubjectRows[${i}].score=this.value"/>
      <button onclick="removeSubjectRow(${i})" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:0.9rem;flex-shrink:0;">✕</button>
    </div>`).join('');
}

function removeSubjectRow(i) {
  gradeSubjectRows.splice(i,1);
  if (gradeSubjectRows.length === 0) gradeSubjectRows.push({name:'',score:''});
  renderSubjectRows();
}

function autoCalcOverall() {
  const filled = gradeSubjectRows.filter(r => r.score !== '' && !isNaN(parseFloat(r.score)));
  if (filled.length === 0) { showToast('Enter at least one subject score first.','warn'); return; }
  const avg = filled.reduce((a,r)=>a+parseFloat(r.score),0)/filled.length;
  document.getElementById('percentage').value = avg.toFixed(1);
  document.getElementById('gradeAutoCalcNote').textContent =
    `Auto-calculated from ${filled.length} subject${filled.length>1?'s':''}: avg ${avg.toFixed(1)}%`;
}

function addGrade() {
  const name = document.getElementById('gradeStudentName').value.trim();
  const sid  = document.getElementById('gradeStudentId').value.trim();
  const gen  = document.getElementById('gradeGender').value;
  const cls  = document.getElementById('studentClass').value.trim();
  const pos  = document.getElementById('gradePosition').value.trim();
  const pct  = parseFloat(document.getElementById('percentage').value);
  const conduct = document.getElementById('gradeConduct').value;
  const teacherComment = document.getElementById('gradeTeacherComment').value.trim();
  if (!name) { showToast('Please enter the student name.','error'); return; }
  if (isNaN(pct)) { showToast('Please enter the overall percentage (or use Auto-calc).','error'); return; }
  if (pct < 0 || pct > 100) { showToast('Percentage must be between 0 and 100.','error'); return; }

  const subjects = gradeSubjectRows
    .filter(r => r.name.trim() !== '')
    .map(r => ({ name: r.name.trim(), score: parseFloat(r.score)||0 }));

  gradesData.push({
    name, sid, gender:gen, cls, pct, position: pos ? parseInt(pos) : null, subjects,
    conduct: conduct || null,
    teacherComment: teacherComment || null,
    reportedBy: currentUser?.name || 'teacher',
    reportedAt: Date.now(),
  });
  saveGradesData();

  // Notify the student of any subject below the school's pass mark
  const studentKey = sid || name;
  const firstName = name.split(' ')[0];
  let lowCount = checkLowScoresAndNotify(studentKey, firstName, subjects);

  // Also notify on poor/needs-improvement conduct, since that's just as important to flag
  if (conduct === 'Poor' || conduct === 'Needs Improvement') {
    addNotification(studentKey, {
      type: 'conduct',
      subject: 'Conduct',
      message: `${firstName}, your teacher recorded a conduct rating of "${conduct}"` +
                (teacherComment ? `: ${teacherComment}` : '.') +
                ` Please speak with your teacher if you'd like to discuss this.`,
    });
    lowCount++;
  }

  // Reset form
  document.getElementById('gradeStudentName').value = '';
  document.getElementById('gradeStudentId').value   = '';
  document.getElementById('studentClass').value      = '';
  document.getElementById('gradePosition').value     = '';
  document.getElementById('percentage').value        = '';
  document.getElementById('gradeAutoCalcNote').textContent = '';
  document.getElementById('gradeConduct').value = '';
  document.getElementById('gradeTeacherComment').value = '';
  gradeSubjectRows = [{name:'',score:''}];
  renderSubjectRows();
  setGradeGender('Male');
  renderGrades();
  showToast('Report saved for ' + name + (lowCount > 0 ? ` — ${lowCount} notification${lowCount>1?'s':''} sent` : '') + '! 🎉', 'success');
}

// ── Calculator rows ──
function addCalcRow() {
  if (calcSubjectRows.length >= 10) { showToast('Maximum 10 subjects.','warn'); return; }
  calcSubjectRows.push({name:'',score:''});
  renderCalcRows();
}

function renderCalcRows() {
  const wrap = document.getElementById('calcSubjectRows');
  if (!wrap) return;
  wrap.innerHTML = calcSubjectRows.map((r,i) => `
    <div style="display:flex;gap:5px;align-items:center;">
      <input value="${r.name}" placeholder="Subject" style="flex:2;margin-bottom:0;font-size:0.8rem;"
             oninput="calcSubjectRows[${i}].name=this.value"/>
      <input value="${r.score}" placeholder="%" type="number" min="0" max="100" style="flex:1;margin-bottom:0;font-size:0.8rem;text-align:center;"
             oninput="calcSubjectRows[${i}].score=this.value"/>
      <button onclick="calcSubjectRows.splice(${i},1);if(calcSubjectRows.length===0)calcSubjectRows.push({name:'',score:''});renderCalcRows();" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:0.85rem;">✕</button>
    </div>`).join('');
}

function calculateAverage() {
  const filled = calcSubjectRows.filter(r => r.score !== '' && !isNaN(parseFloat(r.score)));
  if (filled.length === 0) { showToast('Enter at least one score.','warn'); return; }
  const avg = filled.reduce((a,r)=>a+parseFloat(r.score),0)/filled.length;
  const grade = avg>=80?'Distinction':avg>=70?'Merit':avg>=50?'Pass':'Fail';
  const col   = avg>=80?'#4ade80':avg>=70?'#22c55e':avg>=50?'#facc15':'#f87171';
  document.getElementById('averageResult').innerHTML = `
    <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.8rem;color:${col};">${avg.toFixed(1)}%</div>
    <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:${col};margin-bottom:4px;">${grade}</div>
    <div style="font-size:0.75rem;color:#64748b;">Based on ${filled.length} subject${filled.length>1?'s':''}</div>
    ${filled.map(r=>`<div style="font-size:0.75rem;color:#94b4f0;margin-top:2px;">${r.name||'Subject'}: ${parseFloat(r.score).toFixed(1)}%</div>`).join('')}`;
}

function renderGrades() {
  const list = document.getElementById('gradeList');
  if (gradesData.length === 0) {
    list.innerHTML = '<p style="color:#64748b;font-size:0.85rem;">No grades recorded yet.</p>';
    return;
  }

  // Group by class
  const byClass = {};
  gradesData.forEach((g,i) => {
    const key = g.cls || 'No Class';
    if (!byClass[key]) byClass[key] = [];
    byClass[key].push({...g, _idx: i});
  });

  list.innerHTML = Object.entries(byClass).map(([cls, students]) => {
    const avg = students.reduce((a,g)=>a+g.pct,0)/students.length;
    const sorted = [...students].sort((a,b)=>b.pct-a.pct);
    return `
    <div class="card" style="padding:0;overflow:hidden;margin-bottom:12px;">
      <!-- Class header -->
      <div style="background:linear-gradient(135deg,var(--accent),var(--accent2));padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <div>
          <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:white;">📁 ${cls}</div>
          <div style="font-size:0.72rem;color:rgba(255,255,255,0.8);">${students.length} student${students.length!==1?'s':''} · Class avg: ${avg.toFixed(1)}%</div>
        </div>
        <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.3rem;color:white;">${avg.toFixed(1)}%</div>
      </div>
      <!-- Student rows -->
      <div style="padding:8px 12px;">
        ${sorted.map(g => {
          const col = g.pct>=80?'#4ade80':g.pct>=70?'#22c55e':g.pct>=50?'#facc15':'#f87171';
          const genderBadge = g.gender==='Female'
            ? '<span style="display:inline-block;padding:1px 7px;border-radius:20px;font-size:0.62rem;font-family:\'Syne\',sans-serif;font-weight:700;background:#3b1f40;color:#e879f9;">♀ F</span>'
            : '<span style="display:inline-block;padding:1px 7px;border-radius:20px;font-size:0.62rem;font-family:\'Syne\',sans-serif;font-weight:700;background:#1e3a5f;color:#60a5fa;">♂ M</span>';
          return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:6px;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${genderBadge}
                <span style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.85rem;">${g.name}</span>
                ${g.sid?`<span style="font-size:0.65rem;color:var(--text3);">${g.sid}</span>`:''}
                ${g.position?`<span style="font-size:0.65rem;padding:1px 6px;border-radius:20px;background:var(--bg4);color:var(--text2);font-family:'Syne',sans-serif;font-weight:700;">#${g.position}</span>`:''}
              </div>
              ${g.subjects && g.subjects.length>0 ? `
              <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">
                ${g.subjects.map(s=>`<span style="font-size:0.62rem;padding:1px 6px;border-radius:20px;background:var(--bg4);color:var(--text2);">${s.name}: ${s.score}%</span>`).join('')}
              </div>` : ''}
              ${g.conduct ? `<div style="margin-top:4px;"><span style="font-size:0.62rem;padding:1px 6px;border-radius:20px;background:${g.conduct==='Excellent'||g.conduct==='Good'?'rgba(34,197,94,0.15)':g.conduct==='Satisfactory'?'rgba(250,204,21,0.15)':'rgba(239,68,68,0.15)'};color:${g.conduct==='Excellent'||g.conduct==='Good'?'#4ade80':g.conduct==='Satisfactory'?'#facc15':'#f87171'};">📋 ${g.conduct}</span></div>` : ''}
              ${g.teacherComment ? `<div style="font-size:0.72rem;color:var(--text3);margin-top:4px;font-style:italic;">"${g.teacherComment}"</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-family:'Syne',sans-serif;font-size:1.3rem;font-weight:800;color:${col};">${g.pct}%</span>
              ${currentUser.role!=='student'?`<button onclick="gradesData.splice(${g._idx},1);saveGradesData();renderGrades();" style="color:#f87171;background:none;border:none;cursor:pointer;font-size:0.9rem;">✕</button>`:''}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }).join('');
}

/* ═══════════════════════════════════════════
   WHATSAPP-STYLE PEER CHAT
═══════════════════════════════════════════ */
function initPeerChat() {
  renderContactList(FAKE_PEERS);
  // On desktop, show empty state; on mobile hide detail
  const detail = document.getElementById('chatDetailPanel');
  const list   = document.getElementById('chatListPanel');
  if (window.innerWidth >= 768) {
    detail.classList.remove('chat-hidden');
    showEmptyState();
  } else {
    detail.classList.add('chat-hidden');
    list.classList.remove('chat-hidden');
  }
}

function searchStudents() {
  const q = document.getElementById('searchStudent').value.toLowerCase();
  const filtered = FAKE_PEERS.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.level.toLowerCase().includes(q) ||
    p.gender.toLowerCase().includes(q)
  );
  renderContactList(filtered);
}

function renderContactList(peers) {
  const list = document.getElementById('studentList');
  list.innerHTML = peers.map(p => {
    const history = peerChatHistory[p.id] || [];
    const last = history[history.length - 1];
    const unread = history.filter(m => m.from === 'them' && m.unread).length;
    const isActive = currentChatPeer && currentChatPeer.id === p.id;
    return `<div class="wa-contact${isActive?' active':''}" onclick="openPeerChat('${p.id}')">
      <div class="wa-contact-avatar ${p.gender==='Female'?'female':'male'}">${p.emoji}</div>
      <div class="wa-contact-info">
        <div class="wa-contact-name">${p.name}</div>
        <div class="wa-contact-preview">
          ${last ? (last.from==='me'?'You: ':'')+last.text.substring(0,35)+(last.text.length>35?'…':'') : p.level+' · '+p.gender}
        </div>
      </div>
      <div class="wa-contact-meta">
        <div class="wa-contact-time">${last ? last.time : (p.online?'<span style="color:#4ade80;font-size:0.65rem;">● Online</span>':'')}</div>
        ${unread > 0 ? `<div class="wa-unread">${unread}</div>` : ''}
      </div>
    </div>`;
  }).join('');
}

function showEmptyState() {
  document.getElementById('chatEmptyState').style.display = 'flex';
  document.getElementById('chatWindowInner').style.display = 'none';
}

function openPeerChat(peerId) {
  const peer = FAKE_PEERS.find(p => p.id === peerId);
  if (!peer) return;
  currentChatPeer = peer;

  // Mark read
  if (peerChatHistory[peerId]) peerChatHistory[peerId].forEach(m => { m.unread = false; });

  // Update header
  document.getElementById('chatWith').textContent = peer.name;
  document.getElementById('chatPeerMeta').textContent = peer.level + ' · ' + peer.gender + ' · ' + (peer.online ? '🟢 Online' : '⚫ Offline');
  const av = document.getElementById('chatPeerAvatar');
  av.textContent = peer.emoji;
  av.className = 'wa-contact-avatar ' + (peer.gender==='Female'?'female':'male');

  // Show chat window
  document.getElementById('chatEmptyState').style.display = 'none';
  const win = document.getElementById('chatWindowInner');
  win.style.display = 'flex';

  // Mobile: hide list, show detail
  if (window.innerWidth < 768) {
    document.getElementById('chatListPanel').classList.add('chat-hidden');
    document.getElementById('chatDetailPanel').classList.remove('chat-hidden');
  }

  renderChatMessages(peerId);
  renderContactList(FAKE_PEERS);
}

function renderChatMessages(peerId) {
  const msgs = peerChatHistory[peerId] || [];
  const box = document.getElementById('chatMessages');
  if (msgs.length === 0) {
    box.innerHTML = `<div style="text-align:center;padding:30px 10px;color:#475569;font-size:0.82rem;">
      <div style="font-size:2rem;margin-bottom:8px;">${currentChatPeer.emoji}</div>
      Say hello to ${currentChatPeer.name}!
    </div>`;
  } else {
    box.innerHTML = msgs.map(m =>
      `<div class="${m.from==='me'?'wa-msg-me':'wa-msg-them'}">
        ${m.text}
        <div class="wa-msg-time">${m.time}</div>
       </div>`
    ).join('');
  }
  box.scrollTop = box.scrollHeight;
}

function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text || !currentChatPeer) return;
  const peerId = currentChatPeer.id;
  if (!peerChatHistory[peerId]) peerChatHistory[peerId] = [];
  const now = new Date();
  const time = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
  peerChatHistory[peerId].push({ from:'me', text, time, unread:false });
  input.value = '';
  renderChatMessages(peerId);
  renderContactList(FAKE_PEERS);

  if (currentChatPeer.online) {
    const indicator = document.getElementById('peerTypingIndicator');
    indicator.textContent = currentChatPeer.name + ' is typing…';
    indicator.classList.remove('hidden');
    const delay = 1200 + Math.random() * 1800;
    setTimeout(() => {
      indicator.classList.add('hidden');
      if (!peerReplyIdx[peerId]) peerReplyIdx[peerId] = 0;
      const reply = currentChatPeer.replies[peerReplyIdx[peerId] % currentChatPeer.replies.length];
      peerReplyIdx[peerId]++;
      const now2 = new Date();
      const time2 = now2.getHours().toString().padStart(2,'0') + ':' + now2.getMinutes().toString().padStart(2,'0');
      peerChatHistory[peerId].push({ from:'them', text: reply, time: time2, unread: false });
      renderChatMessages(peerId);
      renderContactList(FAKE_PEERS);
    }, delay);
  }
}

function closeChatDetail() {
  // Mobile back button — return to list
  document.getElementById('chatDetailPanel').classList.add('chat-hidden');
  document.getElementById('chatListPanel').classList.remove('chat-hidden');
  currentChatPeer = null;
}
// Keep old closeChat alias for any lingering references
function closeChat() { closeChatDetail(); }

/* ── AI Chat ── */
function sendAIQuery() {
  const input = document.getElementById('aiInput');
  const text = input.value.trim();
  if (!text) return;
  const box = document.getElementById('aiChat');
  box.innerHTML += `<div class="ai-msg-user">${text}</div>`;
  input.value = '';

  const reply = answerAssistantQuestion(text);
  box.innerHTML += `<div class="ai-msg-bot">${reply.replace(/\n/g,'<br>')}</div>`;
  box.scrollTop = box.scrollHeight;
}

/* ── Rule-based assistant ──
   Answers a small set of recognized question patterns using real data
   (grades, notifications, attendance) for the logged-in student, or the
   linked child if the user is a parent. This is NOT a general AI chat —
   it can't answer arbitrary questions, and says so honestly when asked
   something outside its scope. */
function answerAssistantQuestion(question) {
  const q = question.toLowerCase();
  loadGradesData();
  loadClassesFromLS();

  // Work out which student we're answering about
  let studentId = null, firstName = null, found = null;
  if (currentUser.role === 'parent') {
    studentId = currentUser.linkedStudentId;
    found = findStudentById(studentId);
    firstName = found ? found.student.firstName : 'your child';
  } else if (currentUser.role === 'student') {
    firstName = currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1);
    const myGrades = gradesData.filter(g => g.name.toLowerCase().includes(currentUser.name.toLowerCase()));
    studentId = myGrades[0]?.sid || null;
  } else {
    return "I can answer questions about a specific student's grades or notifications — try asking as a student or parent, or use the Grades tab to look up any student directly.";
  }

  const myGrades = gradesData.filter(g =>
    (studentId && g.sid && g.sid.trim().toLowerCase() === studentId.toLowerCase()) ||
    g.name.toLowerCase().includes((firstName||'').toLowerCase())
  );

  // Intent: low scores / failing / struggling
  if (/\bfail|\blow score|\blow mark|\bstruggl|\bbehind\b/.test(q)) {
    const passMark = parseFloat(schoolSettings.gradePass) || 50;
    const failing = [];
    myGrades.forEach(g => (g.subjects||[]).forEach(s => { if (parseFloat(s.score) < passMark) failing.push(s.name); }));
    if (failing.length === 0) return `Good news — no subjects currently below the ${passMark}% pass mark for ${firstName}.`;
    return `${firstName} is currently below the ${passMark}% pass mark in: ${[...new Set(failing)].join(', ')}.`;
  }

  // Intent: notifications
  if (/\b(notification|alert)\b/.test(q)) {
    const keys = [studentId, firstName].filter(Boolean);
    let notifs = [];
    keys.forEach(k => { notifs = notifs.concat(loadNotifications(k)); });
    const unread = notifs.filter(n => !n.read);
    if (unread.length === 0) return `No new notifications for ${firstName} right now.`;
    return unread.slice(0,5).map(n => n.message).join('\n');
  }

  // Intent: specific subject score — "how is X doing in Math" / "score in Science"
  const subjMatch = q.match(/(?:in|for)\s+([a-z ]+?)(?:\?|$)/);
  if (/\b(grade|score|mark|doing)\b/.test(q)) {
    if (subjMatch) {
      const subject = subjMatch[1].trim();
      for (const g of myGrades) {
        const hit = (g.subjects||[]).find(s => s.name.toLowerCase() === subject);
        if (hit) return `${firstName} scored ${hit.score}% in ${hit.name} (${g.cls || 'most recent report'}).`;
      }
      return `I don't have a recorded score for "${subject}" yet.`;
    }
    if (myGrades.length === 0) return `No grades have been recorded for ${firstName} yet.`;
    const latest = myGrades[myGrades.length - 1];
    const lines = (latest.subjects||[]).map(s => `${s.name}: ${s.score}%`);
    return `${firstName}'s most recent report (${latest.cls || 'Overall'}, ${latest.pct}%):\n` + lines.join('\n');
  }

  // Intent: attendance
  if (/\battendance\b/.test(q)) {
    if (found) {
      const liveAtt = found.cls?.liveAttendance?.[found.student.id] || {};
      const days = ['M','T','W','Th','F'];
      const present = days.filter(d => liveAtt[d] === 'present').length;
      const marked  = days.filter(d => liveAtt[d] && liveAtt[d] !== 'unmarked').length;
      if (marked === 0) return `No attendance recorded for ${firstName} yet this week.`;
      return `${firstName}'s attendance this week: ${Math.round(present/marked*100)}% (${present}/${marked} days present).`;
    }
    return `I can check attendance once your account is linked to a student record.`;
  }

  // Intent: position / class rank
  if (/\b(position|rank|place)\b/.test(q)) {
    const withPos = myGrades.filter(g => g.position);
    if (withPos.length === 0) return `No class position has been recorded for ${firstName} yet.`;
    const latest = withPos[withPos.length - 1];
    return `${firstName}'s most recent recorded position: #${latest.position} in ${latest.cls || 'class'}.`;
  }

  // Intent: conduct / behavior
  if (/\b(conduct|behav|discipline)\b/.test(q)) {
    const withConduct = myGrades.filter(g => g.conduct);
    if (withConduct.length === 0) return `No conduct/behavior remarks have been recorded for ${firstName} yet.`;
    const latest = withConduct[withConduct.length - 1];
    return `${firstName}'s most recent conduct remark: "${latest.conduct}"${latest.teacherComment ? ' — ' + latest.teacherComment : ''}`;
  }

  return "I can answer questions about grades, low scores, notifications, attendance, class position, or conduct — for example, try \"How is my child doing in Math?\" or \"Any low scores?\". General questions outside school records aren't supported yet.";
}

/* ── Calculator ── */
function toggleCalculator() {
  const el = document.getElementById('calculatorSection');
  el.classList.toggle('hidden');
}
function appendToCalc(v) {
  const d = document.getElementById('calcDisplay');
  d.value = d.value === '0' && v !== '.' ? v : d.value + v;
}
function clearCalc() { document.getElementById('calcDisplay').value = '0'; }
function deleteLast() {
  const d = document.getElementById('calcDisplay');
  d.value = d.value.length > 1 ? d.value.slice(0,-1) : '0';
}
function calculateResult() {
  const d = document.getElementById('calcDisplay');
  try { d.value = String(eval(d.value.replace(/×/g,'*').replace(/÷/g,'/'))); }
  catch(e) { d.value = 'Error'; }
}

/* ══════════════════════════════════════════════
   LIBRARY FEATURE
   - My Files: personal uploads per user (session + localStorage for small files)
   - Class Resources: staff share files tagged to a class; students see only their class
══════════════════════════════════════════════ */

// In-memory store (survives navigation, not page refresh for large files)
// Structure: { id, name, size, type, category, shared, targetClass,
//              uploadedBy, uploadedByRole, date, dataUrl, savedToLS }
let libraryFiles = [];
let libCurrentTab = 'my';
let libPendingFiles = []; // queue for multi-file upload
let libPendingIdx  = 0;
const LIB_LS_KEY   = 'campus_lms_library_v1';
const LIB_MAX_LS   = 4.5 * 1024 * 1024; // 4.5 MB localStorage budget

/* ── Init ── */
function initLibrary() {
  loadLibFromLS();
  libCurrentTab = 'my';
  renderLibTabs();
  updateLibStorage();
  renderLibFiles();

  // Show/hide share options based on role
  const isStaff = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const shareSection = document.getElementById('libShareSection');
  if (shareSection) shareSection.style.display = isStaff ? 'block' : 'none';

  // Students can't see the upload form for shared tab
  document.getElementById('libUploadSection').style.display = 'block';

  // Wire share checkbox
  const shareBox = document.getElementById('libShareFile');
  if (shareBox) {
    shareBox.onchange = () => {
      document.getElementById('libClassSection').classList.toggle('hidden', !shareBox.checked);
    };
  }
}

/* ── localStorage persistence ── */
function loadLibFromLS() {
  try {
    const raw = localStorage.getItem(LIB_LS_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Merge: add any saved entries not already in memory
      saved.forEach(f => {
        if (!libraryFiles.find(e => e.id === f.id)) libraryFiles.push(f);
      });
    }
  } catch(e) {}
}

function saveLibToLS() {
  try {
    // Only persist small files (savedToLS flag) to avoid quota errors
    const toSave = libraryFiles.filter(f => f.savedToLS);
    localStorage.setItem(LIB_LS_KEY, JSON.stringify(toSave));
  } catch(e) {
    console.warn('Library: localStorage quota exceeded, file kept in session only.');
  }
}

function getLibLSUsage() {
  try {
    const raw = localStorage.getItem(LIB_LS_KEY) || '[]';
    return new Blob([raw]).size;
  } catch(e) { return 0; }
}

/* ── Storage bar ── */
function updateLibStorage() {
  const used = getLibLSUsage();
  const pct  = Math.min(100, Math.round(used / LIB_MAX_LS * 100));
  const fill = document.getElementById('libStorageFill');
  const text = document.getElementById('libStorageText');
  const warn = document.getElementById('libStorageWarning');
  if (!fill) return;
  fill.style.width = pct + '%';
  fill.className = 'lib-storage-fill' + (pct >= 90 ? ' danger' : pct >= 70 ? ' warn' : '');
  text.textContent = formatBytes(used) + ' / ' + formatBytes(LIB_MAX_LS);
  warn.classList.toggle('hidden', pct < 80);
}

function formatBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1024*1024) return (b/1024).toFixed(1) + ' KB';
  return (b/(1024*1024)).toFixed(1) + ' MB';
}

/* ── Tab switching ── */
function switchLibTab(tab) {
  libCurrentTab = tab;
  renderLibTabs();
  renderLibFiles();
  // Hide upload form on shared tab for students
  const isStaff = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const uploadSection = document.getElementById('libUploadSection');
  if (tab === 'shared' && !isStaff) {
    uploadSection.style.display = 'none';
  } else {
    uploadSection.style.display = 'block';
  }
}

function renderLibTabs() {
  document.getElementById('libTabMy').classList.toggle('active', libCurrentTab === 'my');
  document.getElementById('libTabShared').classList.toggle('active', libCurrentTab === 'shared');
  // Label adjustments
  const isStaff = currentUser.role === 'teacher' || currentUser.role === 'admin';
  document.getElementById('libTabShared').textContent = isStaff ? '🏫 Shared Resources' : '🏫 Class Resources';
}

/* ── Drag & drop ── */
function libDragOver(e) {
  e.preventDefault();
  document.getElementById('libDropZone').classList.add('drag-over');
}
function libDragLeave(e) {
  document.getElementById('libDropZone').classList.remove('drag-over');
}
function libDrop(e) {
  e.preventDefault();
  document.getElementById('libDropZone').classList.remove('drag-over');
  handleLibFileSelect(e.dataTransfer.files);
}

/* ── File selection & upload form ── */
function handleLibFileSelect(files) {
  if (!files || files.length === 0) return;
  libPendingFiles = Array.from(files);
  libPendingIdx   = 0;
  showNextUploadForm();
}

function showNextUploadForm() {
  if (libPendingIdx >= libPendingFiles.length) {
    document.getElementById('libUploadForm').classList.add('hidden');
    document.getElementById('libFileInput').value = '';
    return;
  }
  const file = libPendingFiles[libPendingIdx];
  document.getElementById('libUploadFileName').textContent =
    `📎 ${file.name}  (${formatBytes(file.size)})`;
  document.getElementById('libUploadForm').classList.remove('hidden');
  // Reset form
  document.getElementById('libCategory').value = 'General';
  const shareBox = document.getElementById('libShareFile');
  if (shareBox) { shareBox.checked = false; }
  document.getElementById('libClassSection').classList.add('hidden');
}

function cancelLibUpload() {
  libPendingFiles = [];
  libPendingIdx   = 0;
  document.getElementById('libUploadForm').classList.add('hidden');
  document.getElementById('libFileInput').value = '';
}

function confirmLibUpload() {
  const file     = libPendingFiles[libPendingIdx];
  const category = document.getElementById('libCategory').value;
  const isStaff  = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const shareBox = document.getElementById('libShareFile');
  const shared   = isStaff && shareBox && shareBox.checked;
  const targetClass = shared
    ? (document.getElementById('libTargetClass').value || 'All')
    : '';

  const reader = new FileReader();
  reader.onload = function(e) {
    const dataUrl = e.target.result;
    const smallEnough = file.size < 1024 * 1024; // < 1MB → try localStorage
    const lsUsed = getLibLSUsage();
    const fitsInLS = smallEnough && (lsUsed + file.size < LIB_MAX_LS);

    const entry = {
      id:             'lib_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
      name:           file.name,
      size:           file.size,
      type:           file.type || 'application/octet-stream',
      category,
      shared,
      targetClass,
      uploadedBy:     currentUser.name,
      uploadedByRole: currentUser.role,
      date:           new Date().toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'}),
      dataUrl,
      savedToLS:      fitsInLS
    };

    libraryFiles.push(entry);

    if (fitsInLS) {
      saveLibToLS();
    } else if (smallEnough && !fitsInLS) {
      // Storage full warning already shown via bar
    }
    // Large files: kept in-memory only (dataUrl still works for download this session)

    updateLibStorage();

    libPendingIdx++;
    if (libPendingIdx < libPendingFiles.length) {
      showNextUploadForm();
    } else {
      document.getElementById('libUploadForm').classList.add('hidden');
      document.getElementById('libFileInput').value = '';
      libPendingFiles = [];
      libPendingIdx   = 0;
    }
    renderLibFiles();
  };
  reader.readAsDataURL(file);
}

/* ── File rendering ── */
function getFileIcon(type, name) {
  const ext = name.split('.').pop().toLowerCase();
  if (type.includes('pdf') || ext === 'pdf') return { emoji:'📄', cls:'pdf' };
  if (type.includes('word') || ext === 'docx' || ext === 'doc') return { emoji:'📝', cls:'docx' };
  if (['js','html','css','py','java','c','cpp','ts','json','xml','php','rb'].includes(ext)) return { emoji:'💻', cls:'code' };
  if (type.includes('image') || ['png','jpg','jpeg','gif','webp','svg'].includes(ext)) return { emoji:'🖼️', cls:'img' };
  if (['txt','md'].includes(ext)) return { emoji:'📃', cls:'other' };
  if (['pptx','ppt'].includes(ext)) return { emoji:'📊', cls:'docx' };
  if (['xlsx','xls','csv'].includes(ext)) return { emoji:'📈', cls:'code' };
  return { emoji:'📦', cls:'other' };
}

function renderLibFiles() {
  const list    = document.getElementById('libFileList');
  const isStaff = currentUser.role === 'teacher' || currentUser.role === 'admin';
  // Get student's class from profile (fall back to 'All')
  const studentClass = document.getElementById('pLevel')?.value?.replace('Grade ','').trim() || '';

  let files = [];

  if (libCurrentTab === 'my') {
    // Everyone sees their own uploaded files
    files = libraryFiles.filter(f => f.uploadedBy === currentUser.name && !f.shared);
  } else {
    // Shared tab
    if (isStaff) {
      // Staff see all shared files they uploaded
      files = libraryFiles.filter(f => f.shared);
    } else {
      // Students see shared files tagged to their class or 'All'
      files = libraryFiles.filter(f =>
        f.shared && (f.targetClass === 'All' || f.targetClass === studentClass || studentClass === '')
      );
    }
  }

  if (files.length === 0) {
    list.innerHTML = `<div class="lib-empty">
      <div class="lib-empty-icon">${libCurrentTab === 'my' ? '📂' : '🏫'}</div>
      <p style="font-weight:700;color:#94b4f0;font-family:'Syne',sans-serif;">${
        libCurrentTab === 'my'
          ? 'No files yet'
          : isStaff ? 'No shared files yet' : 'No class resources yet'
      }</p>
      <p>${
        libCurrentTab === 'my'
          ? 'Upload a file using the area above.'
          : isStaff ? 'Upload a file and tick "Share with class".' : 'Your teacher hasn\'t shared any resources yet.'
      }</p>
    </div>`;
    return;
  }

  list.innerHTML = files.map(f => {
    const icon = getFileIcon(f.type, f.name);
    const canDelete = f.uploadedBy === currentUser.name || currentUser.role === 'admin';
    return `<div class="lib-file-card" id="libcard_${f.id}">
      <div class="lib-file-icon ${icon.cls}">${icon.emoji}</div>
      <div class="lib-file-info">
        <div class="lib-file-name" title="${f.name}">${f.name}</div>
        <div class="lib-file-meta">
          <span>${formatBytes(f.size)}</span>
          <span>·</span>
          <span>${f.date}</span>
          ${f.category !== 'General' ? `<span class="lib-cat-tag">${f.category}</span>` : ''}
          ${f.shared ? `<span class="lib-shared-badge">✓ Shared${f.targetClass && f.targetClass !== 'All' ? ' · ' + f.targetClass : ''}</span>` : ''}
          ${!f.savedToLS ? `<span style="font-size:0.65rem;color:#f59e0b;">⚡ Session only</span>` : ''}
        </div>
        ${libCurrentTab === 'shared' && isStaff ? `<div style="font-size:0.7rem;color:#475569;margin-top:2px;">By: ${f.uploadedBy}</div>` : ''}
      </div>
      <div class="lib-file-actions">
        <button class="lib-action-btn" style="background:#1a3a2a;color:#4ade80;" onclick="downloadLibFile('${f.id}')">⬇ Open</button>
        ${canDelete ? `<button class="lib-action-btn" style="background:#450a0a;color:#f87171;" onclick="deleteLibFile('${f.id}')">✕</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

/* ── Download / open ── */
function downloadLibFile(id) {
  const f = libraryFiles.find(e => e.id === id);
  if (!f) return;
  const a = document.createElement('a');
  a.href     = f.dataUrl;
  a.download = f.name;
  a.click();
}

/* ── Delete ── */
function deleteLibFile(id) {
  libraryFiles = libraryFiles.filter(f => f.id !== id);
  saveLibToLS();
  updateLibStorage();
  renderLibFiles();
}

/* ── Profile helpers ── */
function _profileKey() { return 'campus_profile_' + currentUser.email; }

function initProfile() {
  const role    = currentUser.role;
  const campus  = currentUser.server ? currentUser.server.name : 'Campus LMS';
  const saved   = JSON.parse(localStorage.getItem(_profileKey()) || '{}');

  // Show correct field set
  document.getElementById('profileStudentFields').classList.toggle('hidden', role !== 'student');
  document.getElementById('profileStaffFields').classList.toggle('hidden',   role === 'student');

  // Populate fields from saved profile, fall back to currentUser defaults
  if (role === 'student') {
    document.getElementById('pName').value      = saved.name      || currentUser.name;
    document.getElementById('pAge').value       = saved.age       || '';
    document.getElementById('pGender').value    = saved.gender    || 'Male';
    document.getElementById('pLevel').value     = saved.level     || '';
    document.getElementById('pSubjects').value  = saved.subjects  || '';
    document.getElementById('pBio').value       = saved.bio       || '';
    document.getElementById('pEmail').value     = currentUser.email;
    document.getElementById('pSchool').value    = campus;
    // Student ID: use saved one or auto-generate if blank
    const autoId = 'TSS-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random()*9000));
    document.getElementById('pStudentId').value = saved.studentId || autoId;
    if (!saved.studentId) {
      // Persist the generated ID immediately so it stays stable
      saved.studentId = document.getElementById('pStudentId').value;
      localStorage.setItem(_profileKey(), JSON.stringify(saved));
    }
    currentUser.name = saved.name || currentUser.name;
  } else {
    document.getElementById('pStaffName').value   = saved.name    || currentUser.name;
    document.getElementById('pStaffAge').value    = saved.age     || '';
    document.getElementById('pStaffGender').value = saved.gender  || 'Male';
    document.getElementById('pStaffBio').value    = saved.bio     || '';
    document.getElementById('pStaffEmail').value  = currentUser.email;
    document.getElementById('pStaffSchool').value = campus;
    const autoStaffId = 'TSS-T-' + String(Math.floor(100 + Math.random()*900));
    document.getElementById('pStaffId').value     = saved.staffId || autoStaffId;
    if (!saved.staffId) {
      saved.staffId = document.getElementById('pStaffId').value;
      localStorage.setItem(_profileKey(), JSON.stringify(saved));
    }
    currentUser.name = saved.name || currentUser.name;
  }

  // Avatar
  const avatar = saved.avatar || '🎓';
  document.getElementById('profileAvatar').childNodes[0].textContent = avatar;

  // Header info
  document.getElementById('profileEmailDisplay').textContent  = currentUser.email;
  document.getElementById('profileDisplayName').textContent   = currentUser.name;

  // Role badge
  const badgeMap = { student:'🎓 Student', teacher:'🧑‍🏫 Teacher', admin:'🛡️ Admin' };
  const colorMap = { student:'badge-male',  teacher:'badge-teacher', admin:'badge-admin' };
  document.getElementById('profileRoleBadgeWrap').innerHTML =
    `<span class="badge ${colorMap[role]}">${badgeMap[role]}</span>`;

  // Streak badge (students only)
  const streakEl = document.getElementById('profileStreakBadge');
  if (streakEl && role === 'student') {
    const sessions = JSON.parse(localStorage.getItem('campus_sessions_' + currentUser.email) || '[]');
    const today    = new Date();
    let streak = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0,10);
      if (sessions.some(s => s.date === key)) streak++; else break;
    }
    streakEl.textContent = streak > 0 ? `🔥 ${streak}-day study streak` : '';
  } else if (streakEl) {
    streakEl.textContent = '';
  }
}

function toggleProfile() {
  document.getElementById('profilePanel').classList.toggle('open');
}

function toggleAvatarPicker() {
  const picker = document.getElementById('avatarPicker');
  picker.classList.toggle('hidden');
  picker.style.display = picker.classList.contains('hidden') ? 'none' : 'flex';
}

function pickAvatar(emoji) {
  // Update the avatar display (first text node, preserve the pencil span)
  document.getElementById('profileAvatar').childNodes[0].textContent = emoji;
  // Close picker
  const picker = document.getElementById('avatarPicker');
  picker.classList.add('hidden'); picker.style.display = 'none';
  // Persist immediately
  const saved = JSON.parse(localStorage.getItem(_profileKey()) || '{}');
  saved.avatar = emoji;
  localStorage.setItem(_profileKey(), JSON.stringify(saved));
  showToast('Avatar updated!', 'success', 1800);
}

function saveProfile() {
  const role  = currentUser.role;
  const saved = JSON.parse(localStorage.getItem(_profileKey()) || '{}');

  if (role === 'student') {
    saved.name      = document.getElementById('pName').value.trim()     || currentUser.name;
    saved.age       = document.getElementById('pAge').value;
    saved.gender    = document.getElementById('pGender').value;
    saved.level     = document.getElementById('pLevel').value.trim();
    saved.subjects  = document.getElementById('pSubjects').value.trim();
    saved.bio       = document.getElementById('pBio').value.trim();
    saved.studentId = document.getElementById('pStudentId').value.trim();
  } else {
    saved.name    = document.getElementById('pStaffName').value.trim()   || currentUser.name;
    saved.age     = document.getElementById('pStaffAge').value;
    saved.gender  = document.getElementById('pStaffGender').value;
    saved.bio     = document.getElementById('pStaffBio').value.trim();
    saved.staffId = document.getElementById('pStaffId').value.trim();
  }

  localStorage.setItem(_profileKey(), JSON.stringify(saved));
  currentUser.name = saved.name;

  // Reflect everywhere
  document.getElementById('profileDisplayName').textContent = currentUser.name;
  const dashName = document.getElementById('dashName');
  if (dashName) dashName.textContent = currentUser.name;
  const sidebarName = document.getElementById('sidebarUserName');
  if (sidebarName) sidebarName.textContent = currentUser.name;

  showToast('Profile saved! 💾', 'success');
  // If student just saved and is on the register tab, refresh their attendance view
  if (role === 'student' && currentTab === 'register') {
    renderStudentRegister();
  }
}
/* ═══════════════════════════════════════════
   LOGIN PAGE PARTICLES
═══════════════════════════════════════════ */
let particleRAF = null;
let particles = [];

function startParticles() {
  const canvas = document.getElementById('loginParticles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // Spawn particles
  particles = [];
  const COUNT = Math.min(55, Math.floor(window.innerWidth / 18));
  for (let i = 0; i < COUNT; i++) {
    particles.push({
      x:     Math.random() * canvas.width,
      y:     Math.random() * canvas.height,
      r:     1 + Math.random() * 2.2,
      vx:    (Math.random() - 0.5) * 0.45,
      vy:    -0.2 - Math.random() * 0.5,
      alpha: 0.15 + Math.random() * 0.5,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Get accent color from CSS variable
    const style = getComputedStyle(document.documentElement);
    const accent = style.getPropertyValue('--accent').trim() || '#4a7cf7';

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.pulse += 0.025;
      const a = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));
      if (p.y < -10) { p.y = canvas.height + 5; p.x = Math.random() * canvas.width; }
      if (p.x < -10) p.x = canvas.width + 5;
      if (p.x > canvas.width + 10) p.x = -5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.globalAlpha = a;
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Draw connecting lines between close particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 100) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = (1 - dist / 100) * 0.12;
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    particleRAF = requestAnimationFrame(draw);
  }
  draw();
}

function stopParticles() {
  if (particleRAF) { cancelAnimationFrame(particleRAF); particleRAF = null; }
  const canvas = document.getElementById('loginParticles');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}


// Auto-start particles on page load (login page is visible by default)
startParticles();

/* ══════════════════════════════════════════════════════════
   CLASSES FEATURE  —  Teacher / Admin only
   Data model:
     classesData = [
       {
         id, name, subject, year, createdBy,
         students: [
           { id, firstName, lastName, gender, age, studentId,
             address, parentName, parentPhone, parentPhone2,
             parentEmail, parentRelation, notes, photoDataUrl }
         ],
         savedRegisters: [
           { id, weekLabel, date, attendance: { studentId: {M,T,W,Th,F} } }
         ],
         liveAttendance: { studentId: {M,T,W,Th,F} }
       }
     ]
══════════════════════════════════════════════════════════ */

let classesData = [];
let currentClassId   = null;  // which class we're viewing
let currentClassTab  = 'roster';
let pendingStudentPhoto = null; // base64 dataUrl
let pendingParentPhoto = null; // base64 dataUrl, parent/guardian photo

const CLS_LS_KEY = 'campus_classes_v1';

/* ── Persistence ── */
function saveClassesToLS() {
  try {
    // Strip large photo dataUrls for storage-heavy classes (only keep < 200KB per photo)
    const slim = classesData.map(cls => ({
      ...cls,
      students: cls.students.map(s => ({
        ...s,
        photoDataUrl: s.photoDataUrl && s.photoDataUrl.length < 200000 ? s.photoDataUrl : null
      }))
    }));
    localStorage.setItem(CLS_LS_KEY + '_' + (currentUser?.email || 'guest'), JSON.stringify(slim));
  } catch(e) { console.warn('Classes: localStorage save failed', e); }
}

function loadClassesFromLS() {
  try {
    const role = currentUser?.role;
    if (role === 'student') {
      // Students read ALL class data across all teachers (scan localStorage for any campus_classes_v1_* key)
      let allClasses = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(CLS_LS_KEY + '_')) {
          try {
            const data = JSON.parse(localStorage.getItem(key) || '[]');
            allClasses = allClasses.concat(data);
          } catch(e) {}
        }
      }
      classesData = allClasses;
    } else {
      const raw = localStorage.getItem(CLS_LS_KEY + '_' + (currentUser?.email || 'guest'));
      if (raw) classesData = JSON.parse(raw);
      else classesData = [];
    }
  } catch(e) { classesData = []; }
}

/* ── Init ── */
function initClasses() {
  loadClassesFromLS();
  showClassesListScreen();
}

/* ── Screen navigation ── */
function showClassesListScreen() {
  document.getElementById('classesListScreen').classList.remove('hidden');
  document.getElementById('classDetailScreen').classList.add('hidden');
  document.getElementById('addStudentScreen').classList.add('hidden');
  renderClassCardGrid();
}

function showClassDetailScreen(classId) {
  currentClassId = classId;
  currentClassTab = 'roster';
  document.getElementById('classesListScreen').classList.add('hidden');
  document.getElementById('classDetailScreen').classList.remove('hidden');
  document.getElementById('addStudentScreen').classList.add('hidden');
  const cls = getClass(classId);
  if (!cls) return;
  document.getElementById('classDetailTitle').textContent = '🏫 ' + cls.name;
  document.getElementById('classDetailMeta').textContent =
    (cls.subject || 'No subject') + (cls.year ? ' · ' + cls.year : '') +
    ' · ' + cls.students.length + ' student' + (cls.students.length !== 1 ? 's' : '');
  switchClassTab('roster');
}

function backToClassList() {
  showClassesListScreen();
}

function showAddStudentScreen(studentId) {
  document.getElementById('classesListScreen').classList.add('hidden');
  document.getElementById('classDetailScreen').classList.add('hidden');
  document.getElementById('addStudentScreen').classList.remove('hidden');
  // Reset form
  ['sFirstName','sLastName','sAge','sStudentId','sAddress',
   'sParentName','sParentPhone','sParentPhone2','sParentEmail','sParentRelation','sNotes']
    .forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('sGender').value = 'Male';
  document.getElementById('editStudentId').value = studentId || '';
  document.getElementById('addStudentTitle').textContent = studentId ? 'Edit Student' : 'Add Student';
  pendingStudentPhoto = null;
  document.getElementById('studentPhotoEmoji').style.display = '';
  document.getElementById('studentPhotoImg').style.display   = 'none';
  pendingParentPhoto = null;
  document.getElementById('parentPhotoEmoji').style.display = '';
  document.getElementById('parentPhotoImg').style.display   = 'none';
  document.getElementById('parentPhotoImg').src = '';
  // Auto-generate student ID
  document.getElementById('sStudentId').value =
    'TSS-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random()*9000));

  // If editing, populate fields
  if (studentId) {
    const cls = getClass(currentClassId);
    const s = cls?.students.find(s => s.id === studentId);
    if (s) {
      document.getElementById('sFirstName').value      = s.firstName     || '';
      document.getElementById('sLastName').value       = s.lastName      || '';
      document.getElementById('sGender').value         = s.gender        || 'Male';
      document.getElementById('sAge').value            = s.age           || '';
      document.getElementById('sStudentId').value      = s.studentId     || '';
      document.getElementById('sAddress').value        = s.address       || '';
      document.getElementById('sParentName').value     = s.parentName    || '';
      document.getElementById('sParentPhone').value    = s.parentPhone   || '';
      document.getElementById('sParentPhone2').value   = s.parentPhone2  || '';
      document.getElementById('sParentEmail').value    = s.parentEmail   || '';
      document.getElementById('sParentRelation').value = s.parentRelation|| '';
      document.getElementById('sNotes').value          = s.notes         || '';
      if (s.photoDataUrl) {
        pendingStudentPhoto = s.photoDataUrl;
        document.getElementById('studentPhotoImg').src          = s.photoDataUrl;
        document.getElementById('studentPhotoImg').style.display = '';
        document.getElementById('studentPhotoEmoji').style.display = 'none';
      }
      if (s.parentPhotoDataUrl) {
        pendingParentPhoto = s.parentPhotoDataUrl;
        document.getElementById('parentPhotoImg').src          = s.parentPhotoDataUrl;
        document.getElementById('parentPhotoImg').style.display = '';
        document.getElementById('parentPhotoEmoji').style.display = 'none';
      }
    }
  }
}

function backToClassDetail() {
  document.getElementById('addStudentScreen').classList.add('hidden');
  document.getElementById('classDetailScreen').classList.remove('hidden');
  // Re-render to reflect any changes
  const cls = getClass(currentClassId);
  if (cls) {
    document.getElementById('classDetailMeta').textContent =
      (cls.subject || 'No subject') + (cls.year ? ' · ' + cls.year : '') +
      ' · ' + cls.students.length + ' student' + (cls.students.length !== 1 ? 's' : '');
  }
  switchClassTab(currentClassTab);
}

/* ── Helpers ── */
function getClass(id) { return classesData.find(c => c.id === id); }

/* ── Add Class ── */
function showAddClassForm() {
  document.getElementById('addClassForm').classList.toggle('hidden');
}

function saveNewClass() {
  const name    = document.getElementById('newClassName').value.trim();
  const subject = document.getElementById('newClassSubject').value.trim();
  const year    = document.getElementById('newClassYear').value.trim();
  if (!name) { showToast('Please enter a class name.', 'warn'); return; }
  const newCls = {
    id:              'cls_' + Date.now(),
    name,
    subject,
    year:            year || new Date().getFullYear().toString(),
    createdBy:       currentUser.email,
    students:        [],
    savedRegisters:  [],
    liveAttendance:  {}
  };
  classesData.push(newCls);
  saveClassesToLS();
  document.getElementById('newClassName').value    = '';
  document.getElementById('newClassSubject').value = '';
  document.getElementById('newClassYear').value    = '';
  document.getElementById('addClassForm').classList.add('hidden');
  renderClassCardGrid();
  showToast('Class "' + name + '" created! 🎉', 'success');
}

function deleteClass(classId) {
  if (!confirm('Delete this class and all its students? This cannot be undone.')) return;
  classesData = classesData.filter(c => c.id !== classId);
  saveClassesToLS();
  renderClassCardGrid();
  showToast('Class deleted.', 'info');
}

/* ── Class card grid ── */
function renderClassCardGrid() {
  const grid  = document.getElementById('classCardGrid');
  const empty = document.getElementById('classesEmptyState');
  if (classesData.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  grid.innerHTML = classesData.map(cls => {
    const count = cls.students.length;
    const saved = cls.savedRegisters.length;
    // Compute avg attendance across saved registers
    let avgAtt = '—';
    if (saved > 0 && count > 0) {
      const lastReg = cls.savedRegisters[cls.savedRegisters.length - 1];
      const days = ['M','T','W','Th','F'];
      let p = 0, total = 0;
      cls.students.forEach(s => {
        const a = lastReg.attendance[s.id] || {};
        days.forEach(d => {
          if (a[d] === 'present') p++;
          if (a[d] !== 'unmarked') total++;
        });
      });
      if (total > 0) avgAtt = Math.round(p/total*100) + '%';
    }
    return `
    <div class="card" style="padding:0;overflow:hidden;cursor:pointer;border:1px solid var(--border);transition:all 0.2s;"
         onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'"
         onclick="showClassDetailScreen('${cls.id}')">
      <!-- Colourful header strip -->
      <div style="background:linear-gradient(135deg,var(--accent),var(--accent2));padding:14px 14px 10px;position:relative;">
        <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.05rem;color:white;margin-bottom:2px;">${cls.name}</div>
        <div style="font-size:0.72rem;color:rgba(255,255,255,0.8);">${cls.subject || 'No subject'} · ${cls.year}</div>
        <!-- Delete btn -->
        <button onclick="event.stopPropagation();deleteClass('${cls.id}')"
          style="position:absolute;top:8px;right:10px;background:rgba(0,0,0,0.25);border:none;border-radius:6px;color:white;cursor:pointer;font-size:0.72rem;padding:3px 7px;font-family:'Syne',sans-serif;font-weight:700;">✕</button>
      </div>
      <div style="padding:10px 14px 12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <div style="display:flex;gap:14px;">
          <div style="text-align:center;">
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.3rem;color:var(--accent);">${count}</div>
            <div style="font-size:0.62rem;color:var(--text3);text-transform:uppercase;letter-spacing:0.05em;font-family:'Syne',sans-serif;font-weight:700;">Students</div>
          </div>
          <div style="text-align:center;">
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.3rem;color:${avgAtt==='—'?'var(--text3)':parseInt(avgAtt)>=80?'#4ade80':parseInt(avgAtt)>=60?'#facc15':'#f87171'};">${avgAtt}</div>
            <div style="font-size:0.62rem;color:var(--text3);text-transform:uppercase;letter-spacing:0.05em;font-family:'Syne',sans-serif;font-weight:700;">Avg Att.</div>
          </div>
          <div style="text-align:center;">
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.3rem;color:var(--text2);">${saved}</div>
            <div style="font-size:0.62rem;color:var(--text3);text-transform:uppercase;letter-spacing:0.05em;font-family:'Syne',sans-serif;font-weight:700;">Registers</div>
          </div>
        </div>
        <div style="font-size:0.72rem;color:var(--accent);font-family:'Syne',sans-serif;font-weight:700;">Open →</div>
      </div>
      <!-- Student photo strip -->
      ${count > 0 ? `
      <div style="padding:0 14px 12px;display:flex;gap:4px;overflow:hidden;">
        ${cls.students.slice(0,6).map(s => `
          <div style="width:28px;height:28px;border-radius:50%;background:${s.gender==='Female'?'linear-gradient(135deg,#3b1f40,#5a2d60)':'linear-gradient(135deg,#1e3a5f,#2d4a7a)'};border:2px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:0.65rem;font-weight:800;color:var(--text);overflow:hidden;flex-shrink:0;">
            ${s.photoDataUrl
              ? `<img src="${s.photoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"/>`
              : (s.firstName[0]||'?').toUpperCase()}
          </div>`).join('')}
        ${count > 6 ? `<div style="width:28px;height:28px;border-radius:50%;background:var(--bg4);border:2px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:0.6rem;color:var(--text3);font-family:'Syne',sans-serif;font-weight:700;">+${count-6}</div>` : ''}
      </div>` : ''}
    </div>`;
  }).join('');
}

/* ── Sub-tab switching ── */
function switchClassTab(tab) {
  currentClassTab = tab;
  document.getElementById('clsTabRoster').classList.toggle('active',   tab === 'roster');
  document.getElementById('clsTabRegister').classList.toggle('active', tab === 'register');
  document.getElementById('clsRosterPanel').classList.toggle('hidden',   tab !== 'roster');
  document.getElementById('clsRegisterPanel').classList.toggle('hidden', tab !== 'register');
  if (tab === 'roster')   renderClassRoster();
  if (tab === 'register') renderClassRegisterPanel();
}

/* ── Roster ── */
function renderClassRoster() {
  const cls  = getClass(currentClassId);
  const grid = document.getElementById('clsStudentGrid');
  const empty= document.getElementById('clsRosterEmpty');
  if (!cls || cls.students.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  grid.innerHTML = cls.students.map(s => {
    const initials = (s.firstName[0]||'') + (s.lastName[0]||'');
    return `
    <div class="card" style="padding:0;overflow:hidden;border:1px solid var(--border);">
      <!-- Student card header with photo/avatar -->
      <div style="background:${s.gender==='Female'?'linear-gradient(135deg,#3b1f40,#5a2d60)':'linear-gradient(135deg,#1e3a5f,#2d4a7a)'};padding:14px;text-align:center;position:relative;">
        <div style="width:56px;height:56px;border-radius:50%;background:rgba(0,0,0,0.25);border:2px solid rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:1.3rem;font-weight:800;color:white;margin:0 auto 6px;overflow:hidden;font-family:'Syne',sans-serif;">
          ${s.photoDataUrl
            ? `<img src="${s.photoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"/>`
            : initials.toUpperCase()}
        </div>
        <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.88rem;color:white;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.firstName} ${s.lastName}</div>
        <div style="font-size:0.65rem;color:rgba(255,255,255,0.7);margin-top:2px;">${s.studentId || '—'}</div>
        <!-- Actions -->
        <div style="position:absolute;top:6px;right:8px;display:flex;gap:4px;">
          <button onclick="event.stopPropagation();showAddStudentScreen('${s.id}')"
            style="background:rgba(255,255,255,0.15);border:none;border-radius:6px;color:white;cursor:pointer;font-size:0.7rem;padding:3px 7px;font-family:'Syne',sans-serif;font-weight:700;">✏️</button>
          <button onclick="event.stopPropagation();removeStudent('${s.id}')"
            style="background:rgba(220,38,38,0.35);border:none;border-radius:6px;color:#fca5a5;cursor:pointer;font-size:0.7rem;padding:3px 7px;font-family:'Syne',sans-serif;font-weight:700;">✕</button>
        </div>
      </div>
      <!-- Student info body -->
      <div style="padding:10px 12px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <span class="badge badge-${s.gender==='Female'?'female':s.gender==='Male'?'male':'male'}">${s.gender}</span>
          ${s.age ? `<span class="badge" style="background:var(--bg4);color:var(--text2);">Age ${s.age}</span>` : ''}
        </div>
        ${s.parentName ? `<div style="font-size:0.72rem;color:var(--text3);margin-bottom:2px;">👨‍👩‍👧 ${s.parentName}${s.parentRelation?' ('+s.parentRelation+')':''}</div>` : ''}
        ${s.parentPhone ? `<div style="font-size:0.72rem;color:var(--accent);font-family:'Syne',sans-serif;font-weight:600;">📞 ${s.parentPhone}</div>` : ''}
      </div>
    </div>`;
  }).join('');
}

/* ── Photo handling ── */
function handleStudentPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    pendingStudentPhoto = e.target.result;
    document.getElementById('studentPhotoImg').src           = e.target.result;
    document.getElementById('studentPhotoImg').style.display = '';
    document.getElementById('studentPhotoEmoji').style.display = 'none';
    document.getElementById('studentPhotoPreview').style.borderColor = 'var(--accent)';
  };
  reader.readAsDataURL(file);
}

function handleParentPhoto(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    pendingParentPhoto = e.target.result;
    document.getElementById('parentPhotoImg').src           = e.target.result;
    document.getElementById('parentPhotoImg').style.display = '';
    document.getElementById('parentPhotoEmoji').style.display = 'none';
    document.getElementById('parentPhotoPreview').style.borderColor = 'var(--accent)';
  };
  reader.readAsDataURL(file);
}

/* ── Save student ── */
function saveStudent() {
  const firstName = document.getElementById('sFirstName').value.trim();
  const lastName  = document.getElementById('sLastName').value.trim();
  if (!firstName) { showToast('First name is required.', 'warn'); return; }

  const editId  = document.getElementById('editStudentId').value;
  const cls     = getClass(currentClassId);
  if (!cls) return;

  const studentData = {
    id:             editId || 'stu_' + Date.now() + '_' + Math.random().toString(36).slice(2,5),
    firstName,
    lastName,
    gender:         document.getElementById('sGender').value,
    age:            document.getElementById('sAge').value,
    studentId:      document.getElementById('sStudentId').value.trim(),
    address:        document.getElementById('sAddress').value.trim(),
    parentName:     document.getElementById('sParentName').value.trim(),
    parentPhone:    document.getElementById('sParentPhone').value.trim(),
    parentPhone2:   document.getElementById('sParentPhone2').value.trim(),
    parentEmail:    document.getElementById('sParentEmail').value.trim(),
    parentRelation: document.getElementById('sParentRelation').value.trim(),
    notes:          document.getElementById('sNotes').value.trim(),
    photoDataUrl:       pendingStudentPhoto || null,
    parentPhotoDataUrl: pendingParentPhoto || null,
  };

  if (editId) {
    const idx = cls.students.findIndex(s => s.id === editId);
    if (idx >= 0) cls.students[idx] = studentData;
  } else {
    cls.students.push(studentData);
    // Seed live attendance for this student
    if (!cls.liveAttendance[studentData.id]) {
      cls.liveAttendance[studentData.id] = {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
    }
  }

  saveClassesToLS();
  showToast((editId ? 'Student updated' : firstName + ' added to class') + '! 🎉', 'success');
  backToClassDetail();
}

/* ── Remove student ── */
function removeStudent(studentId) {
  const cls = getClass(currentClassId);
  if (!cls) return;
  const s = cls.students.find(s => s.id === studentId);
  if (!s) return;
  if (!confirm('Remove ' + s.firstName + ' ' + s.lastName + ' from this class?')) return;
  cls.students = cls.students.filter(s => s.id !== studentId);
  delete cls.liveAttendance[studentId];
  saveClassesToLS();
  renderClassRoster();
  // Update meta
  document.getElementById('classDetailMeta').textContent =
    (cls.subject || 'No subject') + (cls.year ? ' · ' + cls.year : '') +
    ' · ' + cls.students.length + ' student' + (cls.students.length !== 1 ? 's' : '');
  showToast('Student removed.', 'info');
}

/* ── Register panel ── */
function renderClassRegisterPanel() {
  const cls = getClass(currentClassId);
  if (!cls) return;

  // Ensure all students have live attendance
  cls.students.forEach(s => {
    if (!cls.liveAttendance[s.id]) {
      cls.liveAttendance[s.id] = {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
    }
  });

  if (cls.students.length === 0) {
    document.getElementById('clsRegisterBody').innerHTML =
      '<tr><td colspan="7" style="color:#64748b;padding:20px;text-align:center;">No students in this class yet. Add students in the Roster tab.</td></tr>';
  } else {
    renderClsRegisterTable();
  }

  renderClsSavedRegisters();
}

function renderClsRegisterTable() {
  const cls  = getClass(currentClassId);
  const days = ['M','T','W','Th','F'];
  const dayLabels = { M:'Mon',T:'Tue',W:'Wed',Th:'Thu',F:'Fri' };

  document.getElementById('clsRegisterBody').innerHTML = cls.students.map((s, i) => {
    const att = cls.liveAttendance[s.id] || {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
    const present = days.filter(d => att[d] === 'present').length;
    const marked  = days.filter(d => att[d] !== 'unmarked').length;
    const pct     = marked > 0 ? Math.round(present / marked * 100) : 0;
    const pctColor = pct >= 80 ? '#4ade80' : pct >= 60 ? '#facc15' : '#f87171';
    const initials = ((s.firstName[0]||'')+(s.lastName[0]||'')).toUpperCase();

    return `<tr>
      <td style="text-align:left;">
        <div style="display:flex;align-items:center;gap:7px;">
          <div style="width:26px;height:26px;border-radius:50%;background:${s.gender==='Female'?'linear-gradient(135deg,#3b1f40,#5a2d60)':'linear-gradient(135deg,#1e3a5f,#2d4a7a)'};border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:0.65rem;font-weight:800;color:white;overflow:hidden;flex-shrink:0;">
            ${s.photoDataUrl ? `<img src="${s.photoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"/>` : initials}
          </div>
          <div><span style="font-weight:600;font-size:0.78rem;">${i+1}. ${s.firstName} ${s.lastName}</span></div>
        </div>
      </td>
      ${days.map(d => `<td><button class="att-btn ${att[d]}" onclick="toggleClsAtt('${s.id}','${d}')">${att[d]==='present'?'✓':att[d]==='absent'?'✗':'–'}</button></td>`).join('')}
      <td style="font-family:'Syne',sans-serif;font-weight:700;color:${marked>0?pctColor:'#64748b'};">${marked>0?pct+'%':'—'}</td>
    </tr>`;
  }).join('');
}

function toggleClsAtt(studentId, day) {
  const cls = getClass(currentClassId);
  if (!cls) return;
  if (!cls.liveAttendance[studentId]) cls.liveAttendance[studentId] = {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
  const cur = cls.liveAttendance[studentId][day] || 'unmarked';
  cls.liveAttendance[studentId][day] = cur === 'unmarked' ? 'present' : cur === 'present' ? 'absent' : 'unmarked';
  renderClsRegisterTable();
}

function clsMarkAll(status) {
  const cls  = getClass(currentClassId);
  const days = ['M','T','W','Th','F'];
  if (!cls) return;
  cls.students.forEach(s => {
    cls.liveAttendance[s.id] = { M:status, T:status, W:status, Th:status, F:status };
  });
  renderClsRegisterTable();
}

/* ── Save register ── */
function saveClsRegister() {
  const cls   = getClass(currentClassId);
  const label = document.getElementById('clsWeekLabel').value.trim();
  if (!cls) return;
  if (!label) { showToast('Please enter a week label (e.g. Week 1 · Term 1).', 'warn'); return; }
  if (cls.students.length === 0) { showToast('No students in this class.', 'warn'); return; }

  // Deep copy live attendance
  const attCopy = {};
  cls.students.forEach(s => {
    attCopy[s.id] = { ...(cls.liveAttendance[s.id] || {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'}) };
  });

  const reg = {
    id:         'reg_' + Date.now(),
    weekLabel:  label,
    date:       new Date().toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric'}),
    attendance: attCopy,
  };

  cls.savedRegisters.push(reg);
  saveClassesToLS();
  document.getElementById('clsWeekLabel').value = '';
  document.getElementById('clsRegisterSaveMsg').textContent = '✓ Register saved as "' + label + '"';
  setTimeout(() => { document.getElementById('clsRegisterSaveMsg').textContent = ''; }, 3000);
  renderClsSavedRegisters();
  showToast('Register saved! 📋', 'success');

  // Reset live attendance for a fresh week
  cls.students.forEach(s => {
    cls.liveAttendance[s.id] = {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
  });
  renderClsRegisterTable();
}

/* ── Render saved registers ── */
function renderClsSavedRegisters() {
  const cls  = getClass(currentClassId);
  const wrap = document.getElementById('clsSavedRegisters');
  const none = document.getElementById('clsNoSavedRegisters');
  if (!cls || cls.savedRegisters.length === 0) {
    wrap.innerHTML = '';
    none.style.display = 'block';
    return;
  }
  none.style.display = 'none';

  wrap.innerHTML = cls.savedRegisters.slice().reverse().map(reg => {
    // Compute summary stats
    const days  = ['M','T','W','Th','F'];
    let p = 0, total = 0;
    cls.students.forEach(s => {
      const a = reg.attendance[s.id] || {};
      days.forEach(d => {
        if (a[d] === 'present') p++;
        if (a[d] !== 'unmarked') total++;
      });
    });
    const avgPct = total > 0 ? Math.round(p / total * 100) : 0;
    const pctColor = avgPct >= 80 ? '#4ade80' : avgPct >= 60 ? '#facc15' : '#f87171';

    return `
    <div class="card" style="margin-bottom:10px;padding:0;overflow:hidden;">
      <!-- Saved register header -->
      <div style="background:var(--bg4);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;cursor:pointer;"
           onclick="toggleSavedReg('${reg.id}')">
        <div>
          <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.9rem;">📋 ${reg.weekLabel}</div>
          <div style="font-size:0.7rem;color:var(--text3);">Saved ${reg.date}</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="text-align:right;">
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.1rem;color:${total>0?pctColor:'var(--text3)'};">${total>0?avgPct+'%':'No data'}</div>
            <div style="font-size:0.62rem;color:var(--text3);">Avg attendance</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button onclick="event.stopPropagation();deleteClsRegister('${reg.id}')"
              style="background:var(--bg4);border:1px solid var(--border2);border-radius:6px;color:#f87171;cursor:pointer;font-size:0.7rem;padding:4px 8px;font-family:'Syne',sans-serif;font-weight:700;">✕ Delete</button>
            <span style="color:var(--text3);font-size:0.8rem;padding:4px;">▾</span>
          </div>
        </div>
      </div>
      <!-- Expandable table -->
      <div id="savedRegContent_${reg.id}" class="hidden" style="padding:12px 14px;">
        <div class="table-scroll">
          <table class="register-table" style="min-width:420px;">
            <thead><tr>
              <th style="text-align:left;min-width:130px;">Student</th>
              <th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>% Att.</th>
            </tr></thead>
            <tbody>
              ${cls.students.map((s,i) => {
                const att   = reg.attendance[s.id] || {M:'unmarked',T:'unmarked',W:'unmarked',Th:'unmarked',F:'unmarked'};
                const pres  = days.filter(d => att[d] === 'present').length;
                const mar   = days.filter(d => att[d] !== 'unmarked').length;
                const spct  = mar > 0 ? Math.round(pres/mar*100) : 0;
                const sc    = spct >= 80 ? '#4ade80' : spct >= 60 ? '#facc15' : '#f87171';
                const init  = ((s.firstName[0]||'')+(s.lastName[0]||'')).toUpperCase();
                return `<tr>
                  <td style="text-align:left;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <div style="width:22px;height:22px;border-radius:50%;background:${s.gender==='Female'?'linear-gradient(135deg,#3b1f40,#5a2d60)':'linear-gradient(135deg,#1e3a5f,#2d4a7a)'};display:flex;align-items:center;justify-content:center;font-size:0.6rem;font-weight:800;color:white;overflow:hidden;flex-shrink:0;">
                        ${s.photoDataUrl ? `<img src="${s.photoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"/>` : init}
                      </div>
                      <span>${s.firstName} ${s.lastName}</span>
                    </div>
                  </td>
                  ${days.map(d => `<td><div class="att-dot ${att[d]}">${att[d]==='present'?'✓':att[d]==='absent'?'✗':'–'}</div></td>`).join('')}
                  <td style="font-family:'Syne',sans-serif;font-weight:700;color:${mar>0?sc:'#64748b'};">${mar>0?spct+'%':'—'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
  }).join('');
}

function toggleSavedReg(regId) {
  const el = document.getElementById('savedRegContent_' + regId);
  if (el) el.classList.toggle('hidden');
}

function deleteClsRegister(regId) {
  const cls = getClass(currentClassId);
  if (!cls) return;
  if (!confirm('Delete this saved register? This cannot be undone.')) return;
  cls.savedRegisters = cls.savedRegisters.filter(r => r.id !== regId);
  saveClassesToLS();
  renderClsSavedRegisters();
  showToast('Register deleted.', 'info');
}

/* ══════════════════════════════════════════
   ADMIN — STATE & STORAGE
══════════════════════════════════════════ */
let adminUsers        = [];
let adminAnnouncements = [];
let adminAuditLog     = [];
let schoolSettings    = {};

function loadAdminData() {
  try { adminUsers         = JSON.parse(localStorage.getItem('campus_adminUsers') || '[]'); } catch(e){ adminUsers=[]; }
  try { adminAnnouncements = JSON.parse(localStorage.getItem('campus_announcements') || '[]'); } catch(e){ adminAnnouncements=[]; }
  try { adminAuditLog      = JSON.parse(localStorage.getItem('campus_auditLog') || '[]'); } catch(e){ adminAuditLog=[]; }
  try { schoolSettings     = JSON.parse(localStorage.getItem('campus_schoolSettings') || '{}'); } catch(e){ schoolSettings={}; }

  // Seed demo users if empty
  if (adminUsers.length === 0) {
    adminUsers = [
      { id:'u001', name:'Mr. Patrick Banda',   email:'banda@school.edu',   role:'teacher', gender:'Male',   cls:'Grade 11M',  status:'active',  joined:'Jan 2025' },
      { id:'u002', name:'Ms. Chola Mwansa',    email:'mwansa@school.edu',  role:'teacher', gender:'Female', cls:'Grade 10S',  status:'active',  joined:'Mar 2024' },
      { id:'u003', name:'Natasha Mwamba',      email:'natasha@school.edu', role:'student', gender:'Female', cls:'Grade 11',   status:'active',  joined:'Jan 2026' },
      { id:'u004', name:'Chibuike Okafor',     email:'chibuike@school.edu',role:'student', gender:'Male',   cls:'Grade 12',   status:'active',  joined:'Jan 2026' },
      { id:'u005', name:'Amara Diallo',        email:'amara@school.edu',   role:'student', gender:'Female', cls:'Grade 10',   status:'active',  joined:'Jan 2026' },
      { id:'u006', name:'Tendai Moyo',         email:'tendai@school.edu',  role:'student', gender:'Male',   cls:'Grade 11',   status:'active',  joined:'Jan 2026' },
      { id:'u007', name:'Esi Asante',          email:'esi@school.edu',     role:'student', gender:'Female', cls:'Grade 12',   status:'suspended', joined:'Jan 2026' },
      { id:'u008', name:'Kwame Boateng',       email:'kwame@school.edu',   role:'student', gender:'Male',   cls:'Grade 11',   status:'active',  joined:'Jan 2026' },
    ];
    saveAdminData();
  }
  if (adminAuditLog.length === 0) {
    const now = Date.now();
    adminAuditLog = [
      { id:'al001', type:'login',  actor:'admin@school.edu',  action:'Admin login',                        time: now - 60000,   level:'info' },
      { id:'al002', type:'data',   actor:'banda@school.edu',  action:'Saved register for Grade 11M — Week 1',  time: now - 3600000, level:'info' },
      { id:'al003', type:'admin',  actor:'admin@school.edu',  action:'Created user: Kwame Boateng',        time: now - 7200000, level:'info' },
      { id:'al004', type:'warn',   actor:'system',            action:'Storage nearing limit for user esi@school.edu', time: now - 86400000, level:'warn' },
      { id:'al005', type:'login',  actor:'mwansa@school.edu', action:'Teacher login',                      time: now - 90000,   level:'info' },
      { id:'al006', type:'data',   actor:'mwansa@school.edu', action:'Added grade: Amara Diallo — 88%',    time: now - 120000,  level:'info' },
    ];
    saveAdminData();
  }
}

function saveAdminData() {
  localStorage.setItem('campus_adminUsers', JSON.stringify(adminUsers));
  localStorage.setItem('campus_announcements', JSON.stringify(adminAnnouncements));
  localStorage.setItem('campus_auditLog', JSON.stringify(adminAuditLog));
  localStorage.setItem('campus_schoolSettings', JSON.stringify(schoolSettings));
}

function addAuditEvent(type, action, level='info') {
  const actor = currentUser ? currentUser.email : 'system';
  adminAuditLog.unshift({ id:'al_'+Date.now(), type, actor, action, time: Date.now(), level });
  if (adminAuditLog.length > 200) adminAuditLog = adminAuditLog.slice(0, 200);
  saveAdminData();
}

function fmtTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff/60) + 'm ago';
  if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
  return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'});
}

/* ── ADMIN DASHBOARD ── */
function renderAdminDashboard() {
  loadAdminData();
  document.getElementById('adminLastSyncTime').textContent = 'Last synced ' + new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});

  // KPI cards
  document.getElementById('adminStatUsers').textContent = adminUsers.length;
  document.getElementById('adminStatAnnounce').textContent = adminAnnouncements.length;
  document.getElementById('adminStatAudit').textContent = adminAuditLog.length;

  // School-wide attendance from class registers
  loadClassesFromLS();
  const days = ['M','T','W','Th','F'];
  let totalP=0, totalM=0;
  classesData.forEach(cls => {
    if (!cls.savedRegisters.length) return;
    const last = cls.savedRegisters[cls.savedRegisters.length-1];
    cls.students.forEach(s => {
      const a = last.attendance[s.id] || {};
      days.forEach(d => {
        if (a[d]==='present') totalP++;
        if (a[d]!=='unmarked') totalM++;
      });
    });
  });
  const attPct = totalM > 0 ? Math.round(totalP/totalM*100) : null;
  const attEl = document.getElementById('adminStatAtt');
  attEl.textContent = attPct !== null ? attPct + '%' : '—';
  attEl.style.color = attPct >= 80 ? '#4ade80' : attPct >= 60 ? '#facc15' : '#f87171';

  // Latest announcements preview
  const da = document.getElementById('adminDashAnnounce');
  if (adminAnnouncements.length === 0) {
    da.innerHTML = '<p style="font-size:0.82rem;color:#64748b;">No announcements posted yet.</p>';
  } else {
    da.innerHTML = adminAnnouncements.slice(-3).reverse().map(a => `
      <div style="padding:8px 0;border-bottom:1px solid #1e2a45;display:flex;align-items:flex-start;gap:8px;">
        <span style="font-size:1rem;flex-shrink:0;">${a.priority==='urgent'?'🚨':a.priority==='important'?'⚠️':'📌'}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.title}</div>
          <div style="font-size:0.7rem;color:#64748b;">${a.audience === 'all' ? 'Everyone' : a.audience} · ${fmtTime(a.time)}</div>
        </div>
      </div>`).join('');
  }

  // Audit feed preview
  const af = document.getElementById('adminDashAuditFeed');
  af.innerHTML = adminAuditLog.slice(0,5).map(e => `
    <div style="padding:7px 0;border-bottom:1px solid #1e2a45;display:flex;align-items:center;gap:8px;">
      <span style="font-size:0.9rem;flex-shrink:0;">${e.level==='warn'?'⚠️':e.type==='login'?'🔑':e.type==='admin'?'🛡️':'📝'}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e.action}</div>
        <div style="font-size:0.68rem;color:#64748b;">${e.actor} · ${fmtTime(e.time)}</div>
      </div>
    </div>`).join('');
}

/* ── USER MANAGEMENT ── */
/* ── ANALYTICS ── */
function initAdminAnalytics() {
  loadAdminData();
  loadClassesFromLS();
  renderAnalytics();
}

function renderAnalytics() {
  // Grade distribution from gradesData
  const bands = [
    { label:'Distinction (80%+)', min:80, max:101, color:'#4ade80', bg:'#14532d' },
    { label:'Merit (65–79%)',     min:65, max:80,  color:'#facc15', bg:'#3a2a00' },
    { label:'Pass (50–64%)',      min:50, max:65,  color:'#60a5fa', bg:'#1e3a5f' },
    { label:'Fail (<50%)',        min:0,  max:50,  color:'#f87171', bg:'#450a0a' },
  ];
  const chart = document.getElementById('gradeDistChart');
  if (gradesData.length === 0) {
    chart.innerHTML = '<p style="color:#64748b;font-size:0.82rem;text-align:center;padding:16px;">No grade data available yet.</p>';
  } else {
    const total = gradesData.length;
    chart.innerHTML = bands.map(b => {
      const count = gradesData.filter(g => g.pct >= b.min && g.pct < b.max).length;
      const pct   = Math.round(count/total*100);
      return `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:3px;">
          <span style="font-family:'Syne',sans-serif;font-weight:600;color:${b.color};">${b.label}</span>
          <span style="font-family:'Syne',sans-serif;font-weight:700;color:${b.color};">${count} student${count!==1?'s':''} (${pct}%)</span>
        </div>
        <div style="height:10px;background:#1a2340;border-radius:6px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${b.color};border-radius:6px;transition:width 0.4s;"></div>
        </div>
      </div>`;
    }).join('');
  }

  // Attendance by class
  const attChart = document.getElementById('attByClassChart');
  if (classesData.length === 0) {
    attChart.innerHTML = '<p style="color:#64748b;font-size:0.82rem;text-align:center;padding:16px;">No class data available yet. Teachers need to save registers first.</p>';
  } else {
    const days = ['M','T','W','Th','F'];
    attChart.innerHTML = classesData.map(cls => {
      let p=0, m=0;
      if (cls.savedRegisters.length > 0) {
        const last = cls.savedRegisters[cls.savedRegisters.length-1];
        cls.students.forEach(s => {
          const a = last.attendance[s.id]||{};
          days.forEach(d => { if(a[d]==='present') p++; if(a[d]!=='unmarked') m++; });
        });
      }
      const pct   = m > 0 ? Math.round(p/m*100) : 0;
      const hasData = m > 0;
      const col = pct>=80?'#4ade80':pct>=60?'#facc15':'#f87171';
      return `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:3px;align-items:center;">
          <span style="font-family:'Syne',sans-serif;font-weight:700;">${cls.name} <span style="font-weight:400;color:#64748b;">${cls.students.length} students</span></span>
          <span style="font-family:'Syne',sans-serif;font-weight:700;color:${hasData?col:'#64748b'};">${hasData?pct+'%':'No data'}</span>
        </div>
        <div style="height:8px;background:#1a2340;border-radius:5px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:${col};border-radius:5px;transition:width 0.4s;"></div>
        </div>
      </div>`;
    }).join('');
  }

  // Top performers from grades
  const top = document.getElementById('topPerformers');
  if (gradesData.length === 0) {
    top.innerHTML = '<p style="color:#64748b;font-size:0.82rem;">No grade data yet.</p>';
  } else {
    const sorted = [...gradesData].sort((a,b) => b.pct - a.pct).slice(0,5);
    top.innerHTML = sorted.map((g,i) => {
      const medals = ['🥇','🥈','🥉','4️⃣','5️⃣'];
      return `<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid #1e2a45;">
        <span style="font-size:1.1rem;flex-shrink:0;">${medals[i]}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.85rem;">${g.name}</div>
          <div style="font-size:0.7rem;color:#64748b;">${g.cls}</div>
        </div>
        <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:${g.pct>=80?'#4ade80':g.pct>=65?'#facc15':'#60a5fa'};">${g.pct}%</span>
      </div>`;
    }).join('');
  }

  // At-risk (attendance < 70%)
  const days2 = ['M','T','W','Th','F'];
  const atRisk = [];
  classesData.forEach(cls => {
    if (!cls.savedRegisters.length) return;
    const last = cls.savedRegisters[cls.savedRegisters.length-1];
    cls.students.forEach(s => {
      const a = last.attendance[s.id]||{};
      const p = days2.filter(d=>a[d]==='present').length;
      const m = days2.filter(d=>a[d]!=='unmarked').length;
      if (m > 0 && Math.round(p/m*100) < 70) {
        atRisk.push({ name: s.firstName + ' ' + s.lastName, cls: cls.name, pct: Math.round(p/m*100) });
      }
    });
  });
  const ar = document.getElementById('atRiskStudents');
  if (atRisk.length === 0) {
    ar.innerHTML = '<p style="color:#4ade80;font-size:0.82rem;">✅ No students with attendance concerns right now.</p>';
  } else {
    ar.innerHTML = atRisk.map(s => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #1e2a45;">
        <div>
          <div style="font-size:0.85rem;font-family:'Syne',sans-serif;font-weight:700;">${s.name}</div>
          <div style="font-size:0.7rem;color:#64748b;">${s.cls}</div>
        </div>
        <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:0.95rem;color:#f87171;">${s.pct}%</span>
      </div>`).join('');
  }
}

/* ── ANNOUNCEMENTS ── */
function initAdminAnnounce() {
  loadAdminData();
  renderAnnouncements();
}

function postAnnouncement() {
  const title    = document.getElementById('announceTitle').value.trim();
  const body     = document.getElementById('announceBody').value.trim();
  const audience = document.getElementById('announceAudience').value;
  const priority = document.getElementById('announcePriority').value;
  if (!title || !body) { showToast('Title and message are required.', 'warn'); return; }
  const a = {
    id:       'ann_' + Date.now(),
    title, body, audience, priority,
    author:   currentUser.name,
    time:     Date.now(),
    date:     new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}),
  };
  adminAnnouncements.unshift(a);
  saveAdminData();
  addAuditEvent('admin', 'Posted announcement: ' + title);
  document.getElementById('announceTitle').value = '';
  document.getElementById('announceBody').value  = '';
  renderAnnouncements();
  renderAdminDashboardIfActive();
  updateAnnounceBell();
  showToast('Announcement posted! 📢', 'success');
}

function renderAdminDashboardIfActive() {
  if (currentTab === 'dashboard') renderAdminDashboard();
}

function renderAnnouncements() {
  const list  = document.getElementById('announceList');
  const empty = document.getElementById('announceEmpty');
  if (adminAnnouncements.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  list.innerHTML = adminAnnouncements.map(a => {
    const prioColor = a.priority==='urgent'?'#f87171':a.priority==='important'?'#facc15':'#94b4f0';
    const prioBg    = a.priority==='urgent'?'#450a0a':a.priority==='important'?'#3a2a00':'#1a2340';
    const audLabel  = a.audience==='all'?'Everyone':a.audience==='students'?'Students':'Teachers';
    return `
    <div class="card" style="margin-bottom:10px;padding:0;overflow:hidden;">
      <div style="background:#1a2340;padding:10px 14px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px;">
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
            <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:0.9rem;">${a.title}</span>
            <span style="background:${prioBg};color:${prioColor};padding:1px 7px;border-radius:12px;font-size:0.62rem;font-family:'Syne',sans-serif;font-weight:700;">${a.priority.toUpperCase()}</span>
          </div>
          <div style="font-size:0.68rem;color:#64748b;">To: ${audLabel} · Posted ${a.date} by ${a.author}</div>
        </div>
        <button onclick="deleteAnnouncement('${a.id}')" style="background:none;border:1px solid #450a0a;border-radius:6px;color:#f87171;cursor:pointer;font-size:0.7rem;padding:4px 8px;font-family:'Syne',sans-serif;font-weight:700;flex-shrink:0;">✕</button>
      </div>
      <div style="padding:10px 14px;font-size:0.85rem;line-height:1.55;color:#cbd5e1;">${a.body}</div>
    </div>`;
  }).join('');
}

function deleteAnnouncement(id) {
  if (!confirm('Delete this announcement?')) return;
  adminAnnouncements = adminAnnouncements.filter(a => a.id !== id);
  saveAdminData();
  addAuditEvent('admin', 'Deleted announcement', 'warn');
  renderAnnouncements();
  showToast('Announcement deleted.', 'info');
}

/* ── SCHOOL SETTINGS ── */
function initAdminSettings() {
  loadAdminData();
  // Populate fields from saved settings
  const s = schoolSettings;
  document.getElementById('settingSchoolName').value   = s.schoolName   || 'Twalumba Secondary School';
  document.getElementById('settingSchoolMotto').value  = s.motto        || '';
  document.getElementById('settingPrincipal').value    = s.principal    || '';
  document.getElementById('settingPhone').value        = s.phone        || '';
  document.getElementById('settingAddress').value      = s.address      || '';
  document.getElementById('settingEmail').value        = s.email        || '';
  document.getElementById('settingYear').value         = s.year         || '2026';
  document.getElementById('settingCurrentTerm').value  = s.currentTerm  || '1';
  document.getElementById('t1Start').value = s.t1Start || '';
  document.getElementById('t1End').value   = s.t1End   || '';
  document.getElementById('t2Start').value = s.t2Start || '';
  document.getElementById('t2End').value   = s.t2End   || '';
  document.getElementById('t3Start').value = s.t3Start || '';
  document.getElementById('t3End').value   = s.t3End   || '';
  document.getElementById('gradeDistinction').value = s.gradeDistinction || '80';
  document.getElementById('gradeMerit').value        = s.gradeMerit      || '65';
  document.getElementById('gradePass').value         = s.gradePass       || '50';
  document.getElementById('prefPeerChat').checked    = s.prefPeerChat    !== false;
  document.getElementById('prefStudentGrades').checked = s.prefStudentGrades !== false;
  document.getElementById('prefAI').checked          = s.prefAI          !== false;
  document.getElementById('prefDailyAtt').checked    = !!s.prefDailyAtt;

  // Logo
  if (s.logoDataUrl) {
    const ld = document.getElementById('schoolLogoDisplay');
    ld.innerHTML = `<img src="${s.logoDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;"/>`;
  }

  // Show admin code
  const codeEl = document.getElementById('adminCodeDisplay');
  if (codeEl && currentUser?.server?.adminCode) {
    codeEl.textContent = currentUser.server.adminCode;
  }
}

function handleSchoolLogo(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    schoolSettings.logoDataUrl = e.target.result;
    const ld = document.getElementById('schoolLogoDisplay');
    ld.innerHTML = `<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;"/>`;
  };
  reader.readAsDataURL(file);
}

function saveSchoolSettings() {
  schoolSettings = {
    ...schoolSettings,
    schoolName:       document.getElementById('settingSchoolName').value.trim(),
    motto:            document.getElementById('settingSchoolMotto').value.trim(),
    principal:        document.getElementById('settingPrincipal').value.trim(),
    phone:            document.getElementById('settingPhone').value.trim(),
    address:          document.getElementById('settingAddress').value.trim(),
    email:            document.getElementById('settingEmail').value.trim(),
    year:             document.getElementById('settingYear').value,
    currentTerm:      document.getElementById('settingCurrentTerm').value,
    t1Start: document.getElementById('t1Start').value,
    t1End:   document.getElementById('t1End').value,
    t2Start: document.getElementById('t2Start').value,
    t2End:   document.getElementById('t2End').value,
    t3Start: document.getElementById('t3Start').value,
    t3End:   document.getElementById('t3End').value,
    gradeDistinction: parseInt(document.getElementById('gradeDistinction').value) || 80,
    gradeMerit:       parseInt(document.getElementById('gradeMerit').value) || 65,
    gradePass:        parseInt(document.getElementById('gradePass').value) || 50,
    prefPeerChat:     document.getElementById('prefPeerChat').checked,
    prefStudentGrades:document.getElementById('prefStudentGrades').checked,
    prefAI:           document.getElementById('prefAI').checked,
    prefDailyAtt:     document.getElementById('prefDailyAtt').checked,
  };
  saveAdminData();
  addAuditEvent('admin', 'Updated school settings');
  const msg = document.getElementById('settingsSaveMsg');
  msg.textContent = '✓ Settings saved successfully';
  setTimeout(() => msg.textContent = '', 3000);
  showToast('School settings saved! ⚙️', 'success');
}

/* ── AUDIT LOG ── */
function initAdminAudit() {
  loadAdminData();
  // Log this admin visit
  addAuditEvent('admin', 'Viewed audit log');
  renderAuditLog();
}

function renderAuditLog() {
  const filter  = document.getElementById('auditTypeFilter')?.value || 'all';
  const entries = filter === 'all' ? adminAuditLog : adminAuditLog.filter(e => e.type === filter);
  const list    = document.getElementById('auditLogList');
  const empty   = document.getElementById('auditEmpty');
  if (entries.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  const typeIcons = { login:'🔑', data:'📝', admin:'🛡️', warn:'⚠️' };
  const typeColors= { login:'#60a5fa', data:'#94b4f0', admin:'#c084fc', warn:'#fb923c' };
  list.innerHTML = entries.map(e => `
    <div class="card" style="padding:10px 14px;margin-bottom:6px;display:flex;align-items:flex-start;gap:10px;">
      <div style="width:32px;height:32px;border-radius:8px;background:${e.level==='warn'?'#3a1a00':'#1a2340'};display:flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0;">${typeIcons[e.type]||'📋'}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.85rem;font-family:'Syne',sans-serif;font-weight:700;color:${typeColors[e.type]||'#94b4f0'};margin-bottom:1px;">${e.action}</div>
        <div style="font-size:0.7rem;color:#64748b;display:flex;flex-wrap:wrap;gap:8px;">
          <span>👤 ${e.actor}</span>
          <span>🕐 ${fmtTime(e.time)}</span>
          <span style="text-transform:uppercase;font-family:'Syne',sans-serif;font-weight:700;font-size:0.62rem;color:${typeColors[e.type]||'#64748b'};">${e.type}</span>
        </div>
      </div>
    </div>`).join('');
}

function clearAuditLog() {
  if (!confirm('Clear the entire audit log? This cannot be undone.')) return;
  adminAuditLog = [];
  saveAdminData();
  addAuditEvent('admin', 'Audit log cleared', 'warn');
  renderAuditLog();
  showToast('Audit log cleared.', 'info');
}

function copyAdminCode() {
  const code = currentUser?.server?.adminCode;
  if (!code) return;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(() => showToast('Admin code copied! 📋', 'success', 2000));
  } else {
    showToast('Code: ' + code, 'info', 5000);
  }
}

function changeAdminCode() {
  const newCode = document.getElementById('newAdminCodeInput').value.trim();
  if (!newCode || newCode.length < 4) {
    showToast('New code must be at least 4 characters.', 'warn');
    return;
  }
  const allServers = loadServers();
  if (allServers.find(s => s.adminCode === newCode && s.id !== currentUser.server.id)) {
    showToast('That code is already used by another school.', 'error');
    return;
  }

  // Update in the servers list (custom servers are saved; defaults need an override layer)
  const customOverrides = JSON.parse(localStorage.getItem('campus_serverOverrides') || '{}');
  customOverrides[currentUser.server.id] = { ...customOverrides[currentUser.server.id], adminCode: newCode };
  localStorage.setItem('campus_serverOverrides', JSON.stringify(customOverrides));

  // If it's a custom (non-default) server, also patch it directly in saved list
  const saved = JSON.parse(localStorage.getItem('campus_servers') || '[]');
  const idx = saved.findIndex(s => s.id === currentUser.server.id);
  if (idx >= 0) { saved[idx].adminCode = newCode; localStorage.setItem('campus_servers', JSON.stringify(saved)); }

  currentUser.server.adminCode = newCode;
  document.getElementById('adminCodeDisplay').textContent = newCode;
  document.getElementById('newAdminCodeInput').value = '';
  document.getElementById('changeAdminCodeForm').classList.add('hidden');
  addAuditEvent('admin', 'Changed admin access code', 'warn');
  showToast('Admin code updated! New code: ' + newCode, 'success', 5000);
}

function handleGenerateParentLinkCode() {
  const studentId = document.getElementById('parentLinkStudentIdInput').value.trim();
  if (!studentId) { showToast('Enter a Student ID first.', 'warn'); return; }
  loadClassesFromLS();
  const found = findStudentById(studentId);
  if (!found) {
    document.getElementById('parentLinkCodeResult').innerHTML =
      `<div style="color:#f87171;font-size:0.8rem;">No student found with that ID. Double-check it and try again.</div>`;
    return;
  }
  const code = generateParentLinkCode(studentId);
  addAuditEvent('admin', `Generated parent link code for ${found.student.firstName} ${found.student.lastName}`);
  document.getElementById('parentLinkCodeResult').innerHTML = `
    <div style="text-align:center;">
      <div style="font-family:'Syne',monospace;font-weight:800;font-size:1.3rem;letter-spacing:0.1em;color:#4a7cf7;background:#0d1324;border:1px dashed #2d4a7a;border-radius:8px;padding:10px;margin-bottom:6px;">${code}</div>
      <div style="font-size:0.72rem;color:#64748b;">For ${found.student.firstName} ${found.student.lastName} (${studentId}) · works once only</div>
    </div>`;
  document.getElementById('parentLinkStudentIdInput').value = '';
}

/* ══════════════════════════════════════════
   ANNOUNCEMENT BELL (Student & Teacher)
══════════════════════════════════════════ */
let announceBellOpen = false;
let lastSeenAnnounceCount = 0;

function initAnnounceBell() {
  // Only show for non-admin roles
  if (!currentUser || currentUser.role === 'admin') {
    document.getElementById('announceBell')?.remove();
    document.getElementById('announceDrawer')?.remove();
    return;
  }

  // Create bell FAB if not already present
  if (!document.getElementById('announceBell')) {
    const fab = document.createElement('button');
    fab.id = 'announceBell';
    fab.title = 'School Announcements';
    fab.onclick = toggleAnnounceBell;
    fab.innerHTML = `🔔<span id="announceBadge" style="display:none;position:absolute;top:-3px;right:-3px;background:#f87171;color:white;border-radius:50%;width:16px;height:16px;font-size:0.6rem;font-family:'Syne',sans-serif;font-weight:800;display:none;align-items:center;justify-content:center;"></span>`;
    fab.style.cssText = `position:fixed;bottom:76px;right:16px;width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,#d97706,#f59e0b);border:2px solid #92400e;cursor:pointer;z-index:198;display:none;align-items:center;justify-content:center;font-size:1.2rem;box-shadow:0 4px 20px rgba(217,119,6,0.4);transition:transform 0.2s;`;
    document.body.appendChild(fab);
  }

  // Create drawer if not already present
  if (!document.getElementById('announceDrawer')) {
    const drawer = document.createElement('div');
    drawer.id = 'announceDrawer';
    drawer.style.cssText = `position:fixed;bottom:132px;right:12px;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 160px);overflow-y:auto;background:var(--bg2);border:1px solid var(--border3);border-radius:18px;padding:16px;z-index:197;box-shadow:0 8px 40px rgba(0,0,0,0.6);transform:translateY(24px) scale(0.95);opacity:0;pointer-events:none;transition:transform 0.28s cubic-bezier(0.34,1.56,0.64,1),opacity 0.2s;`;
    drawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;">📢 Announcements</div>
        <button onclick="toggleAnnounceBell()" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:0.78rem;font-family:'Syne',sans-serif;font-weight:600;">✕ Close</button>
      </div>
      <div id="announceDrawerList"></div>
      <div id="announceDrawerEmpty" style="text-align:center;padding:20px;color:#64748b;font-size:0.82rem;">No announcements yet.</div>`;
    document.body.appendChild(drawer);
  }

  const fab = document.getElementById('announceBell');
  fab.style.display = 'flex';
  updateAnnounceBell();
}

function updateAnnounceBell() {
  loadAdminData();
  const fab    = document.getElementById('announceBell');
  const badge  = document.getElementById('announceBadge');
  if (!fab) return;

  const role = currentUser?.role;
  const visible = adminAnnouncements.filter(a =>
    a.audience === 'all' ||
    (a.audience === 'students' && role === 'student') ||
    (a.audience === 'teachers' && role === 'teacher')
  );

  const savedSeen = parseInt(localStorage.getItem('campus_seenAnnounce_' + (currentUser?.email||'')) || '0');
  const unread = visible.filter(a => a.time > savedSeen).length;

  if (badge) {
    if (unread > 0) {
      badge.style.display = 'flex';
      badge.textContent = unread > 9 ? '9+' : unread;
      // Pulse animation on the bell
      fab.style.animation = 'bellPulse 1.5s ease-in-out 3';
    } else {
      badge.style.display = 'none';
      fab.style.animation = '';
    }
  }
}

function toggleAnnounceBell() {
  announceBellOpen = !announceBellOpen;
  const drawer = document.getElementById('announceDrawer');
  if (!drawer) return;
  if (announceBellOpen) {
    drawer.style.transform = 'translateY(0) scale(1)';
    drawer.style.opacity   = '1';
    drawer.style.pointerEvents = 'all';
    renderAnnounceDrawer();
    // Mark all as seen
    localStorage.setItem('campus_seenAnnounce_' + (currentUser?.email||''), Date.now());
    updateAnnounceBell();
  } else {
    drawer.style.transform = 'translateY(24px) scale(0.95)';
    drawer.style.opacity   = '0';
    drawer.style.pointerEvents = 'none';
  }
}

function renderAnnounceDrawer() {
  loadAdminData();
  const role = currentUser?.role;
  const visible = adminAnnouncements.filter(a =>
    a.audience === 'all' ||
    (a.audience === 'students' && role === 'student') ||
    (a.audience === 'teachers' && role === 'teacher')
  );

  const list  = document.getElementById('announceDrawerList');
  const empty = document.getElementById('announceDrawerEmpty');
  if (!list) return;

  if (visible.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  const savedSeen = parseInt(localStorage.getItem('campus_seenAnnounce_' + (currentUser?.email||'')) || '0');

  list.innerHTML = visible.map(a => {
    const isNew   = a.time > savedSeen;
    const prioIcon = a.priority==='urgent'?'🚨':a.priority==='important'?'⚠️':'📌';
    const prioColor= a.priority==='urgent'?'#f87171':a.priority==='important'?'#facc15':'#94b4f0';
    return `
    <div style="padding:10px 12px;border-radius:12px;margin-bottom:8px;background:var(--bg4);border:1px solid ${isNew?'var(--border3)':'var(--border)'};position:relative;${isNew?'box-shadow:0 0 10px rgba(74,124,247,0.15);':''}">
      ${isNew?'<div style="position:absolute;top:8px;right:10px;font-size:0.6rem;background:#4a7cf7;color:white;padding:1px 5px;border-radius:8px;font-family:\'Syne\',sans-serif;font-weight:700;">NEW</div>':''}
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;padding-right:${isNew?'36px':'0'};">
        <span style="font-size:1rem;">${prioIcon}</span>
        <span style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.88rem;color:${prioColor};">${a.title}</span>
      </div>
      <div style="font-size:0.82rem;color:var(--text);line-height:1.5;margin-bottom:6px;">${a.body}</div>
      <div style="font-size:0.68rem;color:var(--text3);">From Admin · ${fmtTime(a.time)}</div>
    </div>`;
  }).join('');
}

// Close announce drawer on outside click
document.addEventListener('click', e => {
  const drawer = document.getElementById('announceDrawer');
  const bell   = document.getElementById('announceBell');
  if (announceBellOpen && drawer && bell && !drawer.contains(e.target) && !bell.contains(e.target)) {
    announceBellOpen = false;
    drawer.style.transform = 'translateY(24px) scale(0.95)';
    drawer.style.opacity   = '0';
    drawer.style.pointerEvents = 'none';
  }
}, true);
// Patch _doLogin to record admin audit events after login
(function() {
  const orig = window._doLogin;
  if (!orig) return;
  // Note: We'll hook via the existing _doLogin indirectly through addAuditEvent
})();


/* ══════════════════════════════════════════════════════════
   ADMIN: CLASSES & TEACHERS  (adminUsers tab)
══════════════════════════════════════════════════════════ */

const ADMIN_CLASSES_KEY  = 'campus_admin_classes_v1_';
const ADMIN_TEACHERS_KEY = 'campus_admin_teachers_v1_';

let adminClasses  = [];
let adminTeachers = [];
let currentAdminUserTab = 'classes';

// Timetable constants — matches the photo: 8 periods + BREAK between 4&5
const TT_DAYS    = ['Mo','Tu','We','Th','Fr'];
const TT_PERIODS = [1,2,3,4,'BREAK',5,6,7,8,'END'];
const DEFAULT_TIMES = ['07:00','07:45','08:30','09:15','','10:15','11:00','11:45','12:30',''];

/* ── Persistence ── */
function saveAdminClasses()  { try { localStorage.setItem(ADMIN_CLASSES_KEY  + (currentUser?.email||''), JSON.stringify(adminClasses));  } catch(e){} }
function saveAdminTeachers() { try { localStorage.setItem(ADMIN_TEACHERS_KEY + (currentUser?.email||''), JSON.stringify(adminTeachers)); } catch(e){} }
function loadAdminClasses()  { try { adminClasses  = JSON.parse(localStorage.getItem(ADMIN_CLASSES_KEY  + (currentUser?.email||'')) || '[]'); } catch(e){ adminClasses=[]; } }
function loadAdminTeachers() { try { adminTeachers = JSON.parse(localStorage.getItem(ADMIN_TEACHERS_KEY + (currentUser?.email||'')) || '[]'); } catch(e){ adminTeachers=[]; } }

/* ── Init ── */
function initAdminUsers() {
  loadAdminClasses();
  loadAdminTeachers();
  currentAdminUserTab = 'classes';
  document.getElementById('adminTabClasses').classList.add('active');
  document.getElementById('adminTabTeachers').classList.remove('active');
  document.getElementById('adminClassesPanel').classList.remove('hidden');
  document.getElementById('adminTeachersPanel').classList.add('hidden');
  renderAdminClassList();
  renderAdminTeacherList();
}

// (legacy reference removed — openTab is the single source of truth)


/* ── Sub-tab switching ── */
function switchAdminUserTab(tab) {
  currentAdminUserTab = tab;
  document.getElementById('adminTabClasses').classList.toggle('active',   tab==='classes');
  document.getElementById('adminTabTeachers').classList.toggle('active',  tab==='teachers');
  document.getElementById('adminClassesPanel').classList.toggle('hidden',  tab!=='classes');
  document.getElementById('adminTeachersPanel').classList.toggle('hidden', tab!=='teachers');
}

/* ══ TIMETABLE GRID BUILDER ══ */
function buildTimetableGrid(existingData) {
  /* existingData = { periodTimes:[...10], cells:{ 'Mo_1': {subject,teacher}, ... } } */
  const data = existingData || { periodTimes: [...DEFAULT_TIMES], cells: {} };

  // Header row — period numbers
  const headerRow = document.querySelector('#ttGrid thead tr:first-child');
  if (headerRow) {
    // Remove existing period headers (keep Day th)
    while (headerRow.children.length > 1) headerRow.removeChild(headerRow.lastChild);
    TT_PERIODS.forEach((p,i) => {
      const th = document.createElement('th');
      const isSpecial = (p === 'BREAK' || p === 'END');
      th.style.cssText = `background:${isSpecial?'#2a1500':'#1a2340'};padding:5px 4px;border:1px solid #2a3a5c;font-family:'Syne',sans-serif;text-align:center;font-size:0.68rem;color:${isSpecial?'#f59e0b':'#94b4f0'};white-space:nowrap;min-width:${isSpecial?'44px':'68px'};`;
      th.textContent = isSpecial ? p : 'P' + p;
      headerRow.appendChild(th);
    });
  }

  // Time row
  const timeRow = document.getElementById('ttTimeRow');
  if (timeRow) {
    while (timeRow.children.length > 1) timeRow.removeChild(timeRow.lastChild);
    TT_PERIODS.forEach((p,i) => {
      const td = document.createElement('td');
      const isSpecial = (p === 'BREAK' || p === 'END');
      td.style.cssText = 'background:#0d1324;padding:2px 3px;border:1px solid #2a3a5c;';
      if (isSpecial) {
        td.innerHTML = `<span style="font-size:0.62rem;color:#f59e0b;">${p}</span>`;
      } else {
        td.innerHTML = `<input type="time" value="${data.periodTimes[i]||''}"
          style="margin:0;padding:2px 3px;font-size:0.62rem;background:#0d1324;border:none;color:#94b4f0;width:70px;text-align:center;"
          onchange="ttData.periodTimes[${i}]=this.value"/>`;
      }
      timeRow.appendChild(td);
    });
  }

  // Body rows (days)
  const tbody = document.getElementById('ttBody');
  if (tbody) {
    tbody.innerHTML = '';
    TT_DAYS.forEach(day => {
      const tr = document.createElement('tr');
      // Day label cell
      const dayTd = document.createElement('td');
      dayTd.style.cssText = 'background:#1a2340;padding:5px 6px;border:1px solid #2a3a5c;font-family:\'Syne\',sans-serif;font-weight:700;font-size:0.78rem;color:#94b4f0;text-align:center;white-space:nowrap;';
      dayTd.textContent = day;
      tr.appendChild(dayTd);

      TT_PERIODS.forEach((p,pi) => {
        const td = document.createElement('td');
        const isSpecial = (p === 'BREAK' || p === 'END');
        if (isSpecial) {
          td.style.cssText = 'background:#1a0f00;border:1px solid #2a3a5c;text-align:center;';
          td.innerHTML = `<span style="font-size:0.6rem;color:#f59e0b;writing-mode:${p==='END'?'vertical-rl':'horizontal-tb'};transform:${p==='END'?'rotate(180deg)':'none'};display:inline-block;">${p}</span>`;
        } else {
          const key = day + '_' + p;
          const cell = data.cells[key] || {subject:'',teacher:''};
          td.style.cssText = 'background:#0d1324;border:1px solid #1e2a45;padding:3px;min-width:68px;vertical-align:top;';
          td.innerHTML = `
            <input value="${cell.subject}" placeholder="Subject" title="Subject"
              style="margin:0 0 2px;padding:3px 4px;font-size:0.7rem;background:#141b2d;border:1px solid #1e2a45;color:#e2e8f0;border-radius:4px;width:100%;"
              onchange="ttData.cells['${key}']=(ttData.cells['${key}']||{});ttData.cells['${key}'].subject=this.value;colorTTCell(this.closest('td'),'${key}')"/>
            <input value="${cell.teacher}" placeholder="Teacher" title="Teacher"
              style="margin:0;padding:3px 4px;font-size:0.62rem;background:#141b2d;border:1px solid #1e2a45;color:#64748b;border-radius:4px;width:100%;"
              onchange="ttData.cells['${key}']=(ttData.cells['${key}']||{});ttData.cells['${key}'].teacher=this.value"/>`;
          if (cell.subject) colorTTCell(td, key);
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  window.ttData = data;
}

const SUBJECT_COLORS = ['#1e3a5f','#14532d','#3b1f40','#2a1500','#0e3a5a','#1a1040','#2d1500','#0a2a1a'];
function colorTTCell(td, key) {
  const subj = (window.ttData?.cells?.[key]?.subject || '').toLowerCase();
  if (!subj) { td.style.background = '#0d1324'; return; }
  // Simple hash for color
  let h = 0; for (const c of subj) h = (h*31 + c.charCodeAt(0)) & 0xff;
  td.style.background = SUBJECT_COLORS[h % SUBJECT_COLORS.length];
}

/* ── Class form ── */
function showAdminClassForm(editId) {
  const form = document.getElementById('adminClassForm');
  form.classList.remove('hidden');
  document.getElementById('editAdminClassId').value = editId || '';
  document.getElementById('adminClassFormTitle').textContent = editId ? '✏️ Edit Class' : '✏️ New Class';

  if (editId) {
    const cls = adminClasses.find(c=>c.id===editId);
    if (cls) {
      document.getElementById('acName').value        = cls.name        || '';
      document.getElementById('acYear').value        = cls.year        || '';
      document.getElementById('acClassTeacher').value= cls.classTeacher|| '';
      buildTimetableGrid(cls.timetable || null);
    }
  } else {
    document.getElementById('acName').value         = '';
    document.getElementById('acYear').value         = new Date().getFullYear();
    document.getElementById('acClassTeacher').value = '';
    buildTimetableGrid(null);
  }
  form.scrollIntoView({behavior:'smooth',block:'start'});
}

function closeAdminClassForm() {
  document.getElementById('adminClassForm').classList.add('hidden');
  window.ttData = null;
}

function saveAdminClass() {
  const name = document.getElementById('acName').value.trim();
  if (!name) { showToast('Class name is required.','warn'); return; }
  const editId = document.getElementById('editAdminClassId').value;
  const entry = {
    id:          editId || 'acls_' + Date.now(),
    name,
    year:        document.getElementById('acYear').value.trim() || new Date().getFullYear().toString(),
    classTeacher:document.getElementById('acClassTeacher').value.trim(),
    timetable:   window.ttData ? JSON.parse(JSON.stringify(window.ttData)) : null,
    createdAt:   new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}),
  };
  if (editId) {
    const idx = adminClasses.findIndex(c=>c.id===editId);
    if (idx>=0) adminClasses[idx] = entry; else adminClasses.push(entry);
  } else {
    adminClasses.push(entry);
  }
  saveAdminClasses();
  closeAdminClassForm();
  renderAdminClassList();
  showToast('Class "' + name + '" saved! 🏫', 'success');
}

function deleteAdminClass(id) {
  if (!confirm('Delete this class? This cannot be undone.')) return;
  adminClasses = adminClasses.filter(c=>c.id!==id);
  saveAdminClasses();
  renderAdminClassList();
  showToast('Class deleted.','info');
}

/* ── Render class list ── */
function renderAdminClassList() {
  const list  = document.getElementById('adminClassList');
  const empty = document.getElementById('adminClassEmpty');
  const count = document.getElementById('adminClassCount2');
  if (count) count.textContent = adminClasses.length + ' class' + (adminClasses.length!==1?'es':'');
  if (adminClasses.length === 0) {
    if (list)  list.innerHTML  = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  list.innerHTML = adminClasses.map(cls => {
    const hasTT = cls.timetable && Object.keys(cls.timetable.cells||{}).length > 0;
    return `
    <div class="card" style="padding:0;overflow:hidden;margin-bottom:10px;">
      <div style="background:linear-gradient(135deg,#1a0f2e,#2d1154);padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <div>
          <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:white;">${cls.name}</div>
          <div style="font-size:0.72rem;color:rgba(255,255,255,0.7);">${cls.year}${cls.classTeacher?' · Class Teacher: '+cls.classTeacher:''}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button onclick="toggleAdminClassTT('${cls.id}')" class="btn btn-auto btn-sm" style="background:rgba(255,255,255,0.1);color:white;border:1px solid rgba(255,255,255,0.2);">${hasTT?'📅 View TT':'📅 No TT'}</button>
          <button onclick="showAdminClassForm('${cls.id}')" class="btn btn-auto btn-sm" style="background:rgba(74,124,247,0.3);color:white;border:1px solid #4a7cf7;">✏️</button>
          <button onclick="deleteAdminClass('${cls.id}')" class="btn btn-auto btn-sm" style="background:rgba(239,68,68,0.2);color:#f87171;border:1px solid #7a2a2a;">✕</button>
        </div>
      </div>
      <!-- Timetable expand -->
      <div id="adminTT_${cls.id}" class="hidden" style="padding:10px 12px;overflow-x:auto;">
        ${renderTimetableReadonly(cls.timetable)}
      </div>
    </div>`;
  }).join('');
}

function toggleAdminClassTT(id) {
  const el = document.getElementById('adminTT_' + id);
  if (el) el.classList.toggle('hidden');
}

function renderTimetableReadonly(ttData) {
  if (!ttData || Object.keys(ttData.cells||{}).length===0) return '<p style="color:#64748b;font-size:0.82rem;">No timetable entered yet.</p>';
  const periods = TT_PERIODS;
  const days    = TT_DAYS;
  const times   = ttData.periodTimes || DEFAULT_TIMES;

  let html = '<div style="overflow-x:auto;border-radius:8px;border:1px solid #1e2a45;"><table style="border-collapse:collapse;min-width:500px;font-size:0.68rem;">';
  // Header
  html += '<thead><tr><th style="background:#1a2340;padding:5px 6px;border:1px solid #2a3a5c;color:#94b4f0;">Day</th>';
  periods.forEach((p,i) => {
    const isS = (p==='BREAK'||p==='END');
    html += `<th style="background:${isS?'#2a1500':'#1a2340'};padding:5px 4px;border:1px solid #2a3a5c;color:${isS?'#f59e0b':'#94b4f0'};text-align:center;min-width:${isS?'36px':'60px'};">${isS?p:'P'+p}</th>`;
  });
  html += '</tr>';
  // Time row
  html += '<tr><td style="background:#0d1324;padding:3px 5px;border:1px solid #2a3a5c;color:#475569;font-size:0.62rem;text-align:center;">Time</td>';
  periods.forEach((p,i) => {
    const isS = (p==='BREAK'||p==='END');
    html += `<td style="background:#0d1324;padding:3px 4px;border:1px solid #2a3a5c;text-align:center;color:#475569;">${isS?'':times[i]||''}</td>`;
  });
  html += '</tr></thead><tbody>';
  // Day rows
  days.forEach(day => {
    html += `<tr><td style="background:#1a2340;padding:5px 6px;border:1px solid #2a3a5c;font-family:'Syne',sans-serif;font-weight:700;color:#94b4f0;text-align:center;">${day}</td>`;
    periods.forEach((p,pi) => {
      const isS = (p==='BREAK'||p==='END');
      if (isS) {
        html += `<td style="background:#1a0f00;border:1px solid #2a3a5c;text-align:center;"><span style="color:#f59e0b;font-size:0.6rem;">${p}</span></td>`;
      } else {
        const key  = day + '_' + p;
        const cell = ttData.cells?.[key] || {};
        let h = 0; for (const c of (cell.subject||'').toLowerCase()) h=(h*31+c.charCodeAt(0))&0xff;
        const bg = cell.subject ? SUBJECT_COLORS[h % SUBJECT_COLORS.length] : '#0d1324';
        html += `<td style="background:${bg};border:1px solid #1e2a45;padding:4px 3px;vertical-align:top;">
          ${cell.subject?`<div style="font-family:'Syne',sans-serif;font-weight:700;color:white;font-size:0.68rem;">${cell.subject}</div>`:''}
          ${cell.teacher?`<div style="color:rgba(255,255,255,0.65);font-size:0.6rem;">${cell.teacher}</div>`:''}
        </td>`;
      }
    });
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

/* ── Teacher form ── */
function showAdminTeacherForm(editId) {
  const form = document.getElementById('adminTeacherForm');
  form.classList.remove('hidden');
  document.getElementById('editAdminTeacherId').value = editId || '';
  if (editId) {
    const t = adminTeachers.find(t=>t.id===editId);
    if (t) {
      document.getElementById('atFirstName').value = t.firstName || '';
      document.getElementById('atLastName').value  = t.lastName  || '';
      document.getElementById('atGender').value    = t.gender    || 'Male';
      document.getElementById('atPhone').value     = t.phone     || '';
      document.getElementById('atEmail').value     = t.email     || '';
      document.getElementById('atSubjects').value  = t.subjects  || '';
      document.getElementById('atClass').value     = t.cls       || '';
      document.getElementById('atStaffId').value   = t.staffId   || '';
    }
  } else {
    ['atFirstName','atLastName','atPhone','atEmail','atSubjects','atClass','atStaffId'].forEach(id=>{ document.getElementById(id).value=''; });
    document.getElementById('atGender').value = 'Male';
    document.getElementById('atStaffId').value = 'TSS-T-' + String(Math.floor(100+Math.random()*900));
  }
  form.scrollIntoView({behavior:'smooth',block:'start'});
}

function closeAdminTeacherForm() {
  document.getElementById('adminTeacherForm').classList.add('hidden');
}

function saveAdminTeacher() {
  const firstName = document.getElementById('atFirstName').value.trim();
  const lastName  = document.getElementById('atLastName').value.trim();
  if (!firstName) { showToast('First name is required.','warn'); return; }
  const editId = document.getElementById('editAdminTeacherId').value;
  const entry = {
    id:        editId || 'atcr_' + Date.now(),
    firstName, lastName,
    gender:    document.getElementById('atGender').value,
    phone:     document.getElementById('atPhone').value.trim(),
    email:     document.getElementById('atEmail').value.trim(),
    subjects:  document.getElementById('atSubjects').value.trim(),
    cls:       document.getElementById('atClass').value.trim(),
    staffId:   document.getElementById('atStaffId').value.trim(),
    addedAt:   new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}),
  };
  if (editId) {
    const idx = adminTeachers.findIndex(t=>t.id===editId);
    if (idx>=0) adminTeachers[idx]=entry; else adminTeachers.push(entry);
  } else {
    adminTeachers.push(entry);
  }
  saveAdminTeachers();
  closeAdminTeacherForm();
  renderAdminTeacherList();
  showToast(firstName + ' added to staff list! 🧑‍🏫', 'success');
}

function deleteAdminTeacher(id) {
  if (!confirm('Remove this teacher from the directory?')) return;
  adminTeachers = adminTeachers.filter(t=>t.id!==id);
  saveAdminTeachers();
  renderAdminTeacherList();
  showToast('Teacher removed.','info');
}

function renderAdminTeacherList() {
  const list  = document.getElementById('adminTeacherList');
  const empty = document.getElementById('adminTeacherEmpty');
  const count = document.getElementById('adminTeacherCountLabel');
  if (!list) return;
  const q = (document.getElementById('teacherSearchInput')?.value||'').toLowerCase();
  const filtered = adminTeachers.filter(t =>
    (t.firstName+' '+t.lastName).toLowerCase().includes(q) ||
    (t.subjects||'').toLowerCase().includes(q) ||
    (t.cls||'').toLowerCase().includes(q)
  );
  if (count) count.textContent = adminTeachers.length + ' teacher' + (adminTeachers.length!==1?'s':'');
  if (filtered.length === 0) {
    list.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  list.innerHTML = filtered.map(t => {
    const initials = ((t.firstName[0]||'')+(t.lastName[0]||'')).toUpperCase();
    const gColor   = t.gender==='Female' ? 'linear-gradient(135deg,#3b1f40,#5a2d60)' : 'linear-gradient(135deg,#1e3a5f,#2d4a7a)';
    return `
    <div class="card" style="padding:12px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
      <div style="width:44px;height:44px;border-radius:50%;background:${gColor};display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:800;font-size:1rem;color:white;flex-shrink:0;">${initials}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.9rem;">${t.firstName} ${t.lastName}
          <span class="badge badge-teacher" style="margin-left:5px;font-size:0.62rem;">Teacher</span>
        </div>
        ${t.subjects?`<div style="font-size:0.75rem;color:#94b4f0;margin-top:2px;">📚 ${t.subjects}</div>`:''}
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:3px;font-size:0.72rem;color:#64748b;">
          ${t.cls?`<span>🏫 ${t.cls}</span>`:''}
          ${t.phone?`<span>📞 ${t.phone}</span>`:''}
          ${t.email?`<span>✉️ ${t.email}</span>`:''}
          ${t.staffId?`<span style="color:#475569;">${t.staffId}</span>`:''}
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button onclick="showAdminTeacherForm('${t.id}')" class="btn btn-auto btn-sm" style="background:#1a2a50;color:#4a7cf7;border:1px solid #2d4a7a;">✏️</button>
        <button onclick="deleteAdminTeacher('${t.id}')" class="btn btn-auto btn-sm" style="background:#1a0a0a;color:#f87171;border:1px solid #450a0a;">✕</button>
      </div>
    </div>`;
  }).join('');
}
