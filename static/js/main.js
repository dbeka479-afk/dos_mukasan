// static/js/main.js

// --- Мобильное меню ---
const toggle  = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

toggle?.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

// --- Плавная прокрутка к якорям ---
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    document.querySelector(a.getAttribute('href'))
      ?.scrollIntoView({ behavior: 'smooth' });
  });
});

// --- Появление элементов при скролле ---
const observer = new IntersectionObserver(
  entries => entries.forEach(en => {
    if (en.isIntersecting) {
      en.target.classList.add('visible');
      observer.unobserve(en.target);
    }
  }),
  { threshold: 0.12 }
);

document.querySelectorAll(
  '.album-card, .member-card, .news-card, .timeline-item'
).forEach(el => {
  el.style.opacity  = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 500ms ease, transform 500ms ease';
  observer.observe(el);
});

// CSS для класса .visible
const style = document.createElement('style');
style.textContent = `.visible { opacity: 1 !important; transform: none !important; }`;
document.head.appendChild(style);

// --- Фильтрация галереи ---
document.querySelectorAll('.gallery-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.gallery-filter-btn')
      .forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});