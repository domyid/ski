// ============================================================
//  main.js — Pengatur utama aplikasi Ujian Seru SKI
// ============================================================
import { THEMES, QUESTIONS, REWARDS, POINTS_PER_CORRECT, QUIZ_LENGTH, TOPIC_LABELS } from './data.js';
import { celebrate, playCorrect, playWrong, playFinish } from './effects.js';

// ---------- STATE ----------
const state = {
  name: '',
  theme: 'cinnamoroll',
  grade: 2,
  questions: [],
  current: 0,
  correct: 0,
  points: 0,
  locked: false,       // soal sudah dijawab?
  answers: [],         // {qi, chosen, isCorrect}
};

// ---------- HELPER DOM ----------
const $ = (id) => document.getElementById(id);
const screens = {
  start: $('screenStart'),
  quiz: $('screenQuiz'),
  result: $('screenResult'),
};

function showScreen(name) {
  Object.values(screens).forEach((s) => s.classList.remove('is-active'));
  screens[name].classList.add('is-active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Acak urutan elemen array (Fisher-Yates)
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pilih soal untuk satu ujian: JAMIN tiap topik kisi-kisi muncul minimal 1 soal,
// lalu sisa kuota diisi soal acak dari topik mana pun. Urutan akhir diacak.
function pickQuestions(grade) {
  const bank = QUESTIONS[grade];
  const n = QUIZ_LENGTH > 0 ? Math.min(QUIZ_LENGTH, bank.length) : bank.length;

  // kelompokkan per topik
  const byTopic = {};
  bank.forEach((q) => {
    (byTopic[q.topic] = byTopic[q.topic] || []).push(q);
  });

  const chosen = [];
  const used = new Set();

  // 1) satu soal acak dari tiap topik (urutan topik diacak agar adil saat kuota mepet)
  shuffle(Object.keys(byTopic)).forEach((topic) => {
    if (chosen.length >= n) return;
    const pick = shuffle(byTopic[topic])[0];
    chosen.push(pick);
    used.add(pick);
  });

  // 2) isi sisa kuota dengan soal acak yang belum terpakai
  const rest = shuffle(bank.filter((q) => !used.has(q)));
  for (const q of rest) {
    if (chosen.length >= n) break;
    chosen.push(q);
  }

  return shuffle(chosen);
}

// ---------- TEMA ----------
function applyTheme(theme) {
  state.theme = theme;
  document.body.dataset.theme = theme;
  const t = THEMES[theme];
  $('startMascot').textContent = t.emoji.slice(0, 2); // emoji karakter
  $('quizMascot').textContent = t.emoji.slice(0, 2);
  renderDecor(t.decor);
  // tandai pilihan aktif
  document.querySelectorAll('.theme-pick').forEach((b) => {
    b.classList.toggle('is-selected', b.dataset.theme === theme);
  });
}

function renderDecor(emojis) {
  const box = $('bgDecor');
  box.innerHTML = '';
  for (let i = 0; i < 14; i++) {
    const span = document.createElement('span');
    span.className = 'bg-decor__item';
    span.textContent = emojis[i % emojis.length];
    span.style.left = `${Math.random() * 100}%`;
    span.style.animationDelay = `${Math.random() * 8}s`;
    span.style.animationDuration = `${8 + Math.random() * 8}s`;
    span.style.fontSize = `${1.2 + Math.random() * 1.8}rem`;
    box.appendChild(span);
  }
}

// ---------- START SCREEN ----------
function initStart() {
  // pilih tema
  document.querySelectorAll('.theme-pick').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
  });

  // pilih kelas
  document.querySelectorAll('.grade-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.grade = Number(btn.dataset.grade);
      document.querySelectorAll('.grade-pick').forEach((b) =>
        b.classList.toggle('is-selected', b === btn)
      );
    });
  });

  // default terpilih
  applyTheme('cinnamoroll');
  document.querySelector('.grade-pick[data-grade="2"]').classList.add('is-selected');

  $('startBtn').addEventListener('click', startQuiz);
  $('nameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startQuiz();
  });
}

function startQuiz() {
  const name = $('nameInput').value.trim();
  if (!name) {
    $('nameHint').textContent = 'Tulis namamu dulu ya 😊';
    $('nameInput').focus();
    $('nameInput').classList.add('shake');
    setTimeout(() => $('nameInput').classList.remove('shake'), 500);
    return;
  }
  state.name = name;
  // Ambil soal dengan jaminan tiap topik kisi-kisi muncul (lihat pickQuestions)
  state.questions = pickQuestions(state.grade);
  state.current = 0;
  state.correct = 0;
  state.points = 0;
  state.answers = [];

  $('quizName').textContent = `Hai, ${state.name}! 👋`;
  $('quizMeta').textContent = `Kelas ${state.grade} • ${THEMES[state.theme].name}`;
  $('qTotal').textContent = state.questions.length;

  showScreen('quiz');
  renderQuestion();
}

// ---------- QUIZ ----------
function renderQuestion() {
  state.locked = false;
  const q = state.questions[state.current];

  $('qIndex').textContent = state.current + 1;
  const topicLabel = TOPIC_LABELS[q.topic] || '';
  $('qTag').textContent = topicLabel ? `Soal ${state.current + 1} • ${topicLabel}` : `Soal ${state.current + 1}`;
  $('questionText').textContent = q.q;
  $('quizPoints').textContent = state.points;
  $('progressFill').style.width = `${(state.current / state.questions.length) * 100}%`;

  $('feedback').className = 'feedback';
  $('feedback').textContent = '';
  $('nextBtn').disabled = true;
  $('nextBtn').textContent =
    state.current === state.questions.length - 1 ? 'Lihat Hasil 🎉' : 'Lanjut ➡️';

  const box = $('optionsBox');
  box.innerHTML = '';
  const labels = ['A', 'B', 'C', 'D'];
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option';
    btn.innerHTML = `<span class="option__label">${labels[i]}</span><span class="option__text">${opt}</span>`;
    btn.addEventListener('click', () => chooseAnswer(i, btn));
    box.appendChild(btn);
  });
}

function chooseAnswer(chosen, btn) {
  if (state.locked) return;
  state.locked = true;

  const q = state.questions[state.current];
  const isCorrect = chosen === q.answer;
  const buttons = [...$('optionsBox').children];

  buttons.forEach((b, i) => {
    b.classList.add('is-disabled');
    if (i === q.answer) b.classList.add('is-correct');
  });

  state.answers.push({ q: q.q, chosen, answer: q.answer, options: q.options, explain: q.explain, isCorrect });

  const fb = $('feedback');
  if (isCorrect) {
    state.correct += 1;
    state.points += POINTS_PER_CORRECT;
    $('quizPoints').textContent = state.points;
    fb.className = 'feedback feedback--good';
    fb.innerHTML = `🎉 Benar! +${POINTS_PER_CORRECT} poin<br><small>${q.explain}</small>`;
    celebrate(false, THEMES[state.theme].decor);
    playCorrect();
  } else {
    btn.classList.add('is-wrong');
    fb.className = 'feedback feedback--bad';
    fb.innerHTML = `💡 Belum tepat. Jawaban: <b>${q.options[q.answer]}</b><br><small>${q.explain}</small>`;
    playWrong();
  }

  $('nextBtn').disabled = false;
}

function nextQuestion() {
  if (!state.locked) return; // harus jawab dulu
  state.current += 1;
  if (state.current >= state.questions.length) {
    showResult();
  } else {
    renderQuestion();
  }
}

// ---------- RESULT ----------
function showResult() {
  const total = state.questions.length;
  const score = Math.round((state.correct / total) * 100);

  $('progressFill').style.width = '100%';
  $('resultName').textContent = `${state.name} • Kelas ${state.grade}`;
  $('scoreNum').textContent = score;
  $('statCorrect').textContent = state.correct;
  $('statWrong').textContent = total - state.correct;
  $('statPoints').textContent = state.points;
  $('resultMascot').textContent = THEMES[state.theme].emoji.slice(0, 2);

  // animasi cincin skor
  $('scoreRing').style.setProperty('--pct', `${score}%`);

  // headline sesuai nilai
  let headline;
  if (score === 100) headline = 'Sempurna! Kamu Juara! 🏆';
  else if (score >= 80) headline = 'Hebat sekali! 🌟';
  else if (score >= 60) headline = 'Bagus! Terus semangat! 💪';
  else headline = 'Kerja bagus! Ayo coba lagi ya 🤗';
  $('resultHeadline').textContent = headline;

  // hadiah
  const earned = REWARDS.filter((r) => state.points >= r.poin);
  const best = earned[earned.length - 1];
  $('rewardMain').textContent = best
    ? `Kamu mengumpulkan ${state.points} poin! Kamu bisa menukar dengan: ${best.text}`
    : `Kamu mengumpulkan ${state.points} poin! Kumpulkan lebih banyak untuk hadiah seru 💝`;

  const list = $('rewardList');
  list.innerHTML = '';
  REWARDS.forEach((r) => {
    const li = document.createElement('li');
    const unlocked = state.points >= r.poin;
    li.className = unlocked ? 'reward__item is-unlocked' : 'reward__item';
    li.innerHTML = `<span>${r.text}</span><span class="reward__cost">${r.poin} poin ${unlocked ? '✅' : '🔒'}</span>`;
    list.appendChild(li);
  });

  // pembahasan
  buildReview();
  $('reviewBox').hidden = true;

  showScreen('result');
  setTimeout(() => {
    celebrate(true, THEMES[state.theme].decor);
    playFinish();
  }, 200);
}

function buildReview() {
  const box = $('reviewList');
  box.innerHTML = '';
  const labels = ['A', 'B', 'C', 'D'];
  state.answers.forEach((a, idx) => {
    const div = document.createElement('div');
    div.className = `review-item ${a.isCorrect ? 'review-item--good' : 'review-item--bad'}`;
    const chosenTxt = a.chosen >= 0 ? `${labels[a.chosen]}. ${a.options[a.chosen]}` : '-';
    div.innerHTML = `
      <p class="review-item__q">${idx + 1}. ${a.q}</p>
      <p class="review-item__a">Jawabanmu: <b>${chosenTxt}</b> ${a.isCorrect ? '✅' : '❌'}</p>
      ${a.isCorrect ? '' : `<p class="review-item__correct">Jawaban benar: <b>${labels[a.answer]}. ${a.options[a.answer]}</b></p>`}
      <p class="review-item__exp">💡 ${a.explain}</p>`;
    box.appendChild(div);
  });
}

// ---------- SHARE WHATSAPP ----------
function shareWhatsApp() {
  const total = state.questions.length;
  const score = Math.round((state.correct / total) * 100);
  const emoji = THEMES[state.theme].cheer;
  const text =
    `${emoji} *Hasil Ujian Seru SKI* ${emoji}\n\n` +
    `👧 Nama: ${state.name}\n` +
    `📚 Kelas: ${state.grade} (Sejarah Kebudayaan Islam)\n` +
    `📝 Benar: ${state.correct} dari ${total} soal\n` +
    `💯 Nilai: ${score}\n` +
    `⭐ Poin terkumpul: ${state.points}\n\n` +
    `Alhamdulillah, ${state.name} sudah siap ujian besok! 🤲✨`;
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}

// ---------- RESULT ACTIONS ----------
function initResultActions() {
  $('shareBtn').addEventListener('click', shareWhatsApp);
  $('retryBtn').addEventListener('click', () => showScreen('start'));
  $('reviewBtn').addEventListener('click', () => {
    const box = $('reviewBox');
    box.hidden = !box.hidden;
    if (!box.hidden) box.scrollIntoView({ behavior: 'smooth' });
  });
}

// ---------- INIT ----------
$('nextBtn').addEventListener('click', nextQuestion);
initStart();
initResultActions();
