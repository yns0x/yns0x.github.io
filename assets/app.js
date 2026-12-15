// Index des dépôts publics.
// Les textes viennent de data/projects.json (curés à la main) ; l'API GitHub fournit les liens,
// les étoiles, les dates et la liste des dépôts publics. Un projet curé dont le dépôt n'est pas
// (ou plus) public n'est pas affiché ; tout dépôt public non curé apparaît en bas de page.
'use strict';

const CACHE_KEY = 'gh-repos-v1';
const CACHE_MS = 60 * 60 * 1000;

const LANG_COLORS = {
  Python: '#3572A5', Java: '#b07219', C: '#555555', JavaScript: '#f1e05a', HTML: '#e34c26',
  CSS: '#563d7c', TypeScript: '#3178c6', Shell: '#89e051', PHP: '#4F5D95', 'C++': '#f34b7d',
};

/** Crée un élément sans jamais passer par innerHTML. */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

async function loadJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${url} : HTTP ${response.status}`);
  return response.json();
}

/** Dépôts publics de l'utilisateur, mis en cache une heure (limite de 60 appels/h sans jeton). */
async function loadRepos(user) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.user === user && Date.now() - cached.at < CACHE_MS) return cached.repos;
  } catch { /* cache illisible : on l'ignore */ }
  const repos = await loadJson(`https://api.github.com/users/${user}/repos?per_page=100&type=owner&sort=pushed`);
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ user, at: Date.now(), repos })); } catch { /* quota */ }
  return repos;
}

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
function since(iso) {
  const days = Math.round((new Date(iso) - Date.now()) / 86400000);
  if (Math.abs(days) < 31) return relative.format(days, 'day');
  if (Math.abs(days) < 365) return relative.format(Math.round(days / 30), 'month');
  return relative.format(Math.round(days / 365), 'year');
}

function demoUrl(project, repo, user) {
  if (project.demo === 'pages') return repo && repo.has_pages ? `https://${user}.github.io/${repo.name}/` : null;
  return project.demo || (repo && repo.homepage) || null;
}

function linkButton(label, href, primary = false) {
  return el('a', { class: primary ? 'btn btn--primary' : 'btn', href, rel: 'noopener' }, label);
}

function meta(repo) {
  if (!repo) return null;
  return el('p', { class: 'meta' },
    repo.language ? el('span', { class: 'lang' },
      el('span', { class: 'lang-dot', style: `background:${LANG_COLORS[repo.language] || '#8b949e'}`, 'aria-hidden': 'true' }),
      repo.language) : null,
    repo.stargazers_count ? el('span', { title: 'Étoiles' }, `★ ${repo.stargazers_count}`) : null,
    el('span', {}, `mis à jour ${since(repo.pushed_at)}`));
}

function card(project, repo, ctx, featured) {
  const url = repo ? repo.html_url : `https://github.com/${ctx.user}/${project.repo}`;
  const demo = demoUrl(project, repo, ctx.user);
  return el('article', { class: featured ? 'card card--featured' : 'card', 'data-category': project.category },
    el('p', { class: 'kicker' },
      el('span', { class: `badge badge--${project.category}` }, ctx.categories[project.category] || project.category),
      el('span', {}, [project.context, project.year].filter(Boolean).join(' · '))),
    el('h3', {}, el('a', { href: url, rel: 'noopener' }, project.title)),
    el('p', { class: 'pitch' }, project.pitch),
    featured && project.highlights ? el('ul', { class: 'highlights' }, project.highlights.map((h) => el('li', {}, h))) : null,
    el('ul', { class: 'tags', 'aria-label': 'Technologies' }, (project.tags || []).map((t) => el('li', {}, t))),
    el('div', { class: 'card-foot' },
      el('div', { class: 'actions' },
        linkButton('Code', url, !demo),
        demo ? linkButton('Démo', demo, true) : null),
      meta(repo)));
}

function renderProfile(profile, repos) {
  document.getElementById('handle').textContent = profile.github;
  document.getElementById('name').textContent = profile.name;
  document.getElementById('role').textContent = profile.role;
  document.getElementById('bio').textContent = profile.bio;
  if (profile.status) {
    document.getElementById('status-text').textContent = profile.status;
    document.getElementById('status').hidden = false;
  }
  document.getElementById('links').replaceChildren(
    ...profile.links.map((l, i) => linkButton(l.label, l.url, i === 0)));
  if (repos) {
    const counts = {};
    for (const r of repos) if (r.language && !r.fork) counts[r.language] = (counts[r.language] || 0) + 1;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l]) => l);
    document.getElementById('stats').textContent =
      `${repos.length} dépôts publics${top.length ? ` · ${top.join(', ')}` : ''}`;
  }
}

function renderFilters(ctx, others) {
  const present = [...new Set(others.map((o) => o.project.category))];
  const filters = document.getElementById('filters');
  const list = document.getElementById('others-list');
  const empty = document.getElementById('others-empty');
  const options = [['all', 'Tous'], ...present.map((c) => [c, ctx.categories[c] || c])];
  const buttons = options.map(([value, label]) => {
    const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': value === 'all' ? 'true' : 'false' }, label);
    b.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === b));
      let shown = 0;
      for (const node of list.children) {
        const visible = value === 'all' || node.dataset.category === value;
        node.hidden = !visible;
        if (visible) shown += 1;
      }
      empty.hidden = shown > 0;
    });
    return b;
  });
  filters.replaceChildren(...(present.length > 1 ? buttons : []));
}

function renderExtra(repos, used, hidden) {
  const extra = repos.filter((r) => !used.has(r.name.toLowerCase()) && !hidden.has(r.name.toLowerCase()));
  if (!extra.length) return;
  document.getElementById('extra-list').replaceChildren(...extra.map((r) => el('li', {},
    el('a', { href: r.html_url, rel: 'noopener' }, r.name),
    r.description ? el('span', { class: 'extra-desc' }, ` · ${r.description}`) : null,
    meta(r))));
  document.getElementById('extra').hidden = false;
}

async function main() {
  const data = await loadJson('data/projects.json');
  const ctx = { user: data.profile.github, categories: data.categories || {} };

  const hidden = new Set((data.hidden || []).map((n) => n.toLowerCase()));
  let repos = null;
  try { repos = await loadRepos(ctx.user); } catch (err) { console.warn('API GitHub indisponible :', err); }
  renderProfile(data.profile, repos && repos.filter((r) => !hidden.has(r.name.toLowerCase())));

  const byName = new Map((repos || []).map((r) => [r.name.toLowerCase(), r]));
  const used = new Set();
  const entries = [];
  for (const project of data.projects) {
    const names = [project.repo, ...(project.aliases || [])].map((n) => n.toLowerCase());
    const key = names.find((n) => byName.has(n));
    const repo = key ? byName.get(key) : null;
    if (repo) used.add(key);
    // Si l'API a répondu et ne connaît pas le dépôt, il n'est pas public : on ne l'affiche pas.
    if (repos && !repo) continue;
    entries.push({ project, repo });
  }

  const featured = entries.filter((e) => e.project.featured);
  const others = entries.filter((e) => !e.project.featured);
  document.getElementById('featured-list').replaceChildren(...featured.map((e) => card(e.project, e.repo, ctx, true)));
  document.getElementById('others-list').replaceChildren(...others.map((e) => card(e.project, e.repo, ctx, false)));
  document.getElementById('featured').hidden = !featured.length;
  document.getElementById('others').hidden = !others.length;
  renderFilters(ctx, others);
  if (repos) renderExtra(repos, used, hidden);
}

main().catch((err) => {
  console.error(err);
  document.getElementById('featured-list').replaceChildren(
    el('p', { class: 'empty' }, 'Impossible de charger la liste des projets. ',
      el('a', { href: 'https://github.com/yns0x?tab=repositories' }, 'Voir les dépôts sur GitHub')));
});
