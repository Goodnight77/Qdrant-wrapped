export const archetypes = [
  [
    'Vector Architect',
    'You turn ideas into new capabilities.',
    /\b(feat|feature|implement|support)\b/i,
  ],
  ['Bug Hunter', 'You make the unexpected behave.', /\b(fix|bug|regression|crash)\b/i],
  [
    'Speed Seeker',
    'You help every query move faster.',
    /\b(perf|performance|latency|benchmark|speed)\b/i,
  ],
  [
    'Memory Keeper',
    'You make room for more possibilities.',
    /\b(memory|storage|allocation|compression|disk)\b/i,
  ],
  [
    'Index Engineer',
    'You build the paths that connect the vectors.',
    /\b(indexing|hnsw|(payload|vector|sparse) index(es)?)\b/i,
  ],
  [
    'Relevance Tuner',
    'You help the right results rise to the top.',
    /\b(relevance|ranking|rerank(er|ers|ing)?|recall|hybrid (?:search|retrieval|queries|query)|fusion|rrf|retrieval|sparse|splade|minicoil|bm25|bm42|colbert|evaluation|search quality|(semantic|neural|multimodal) search|semantic cache|colpali|colqwen)\b/i,
  ],
  [
    'Bridge Builder',
    'You connect Qdrant to a wider world.',
    /\b(integration|connector|langchain|haystack|llamaindex)\b/i,
  ],
  ['Client Champion', 'You make Qdrant easier to build with.', /\b(sdk|client|grpc|openapi)\b/i],
  [
    'Knowledge Architect',
    'You turn complex ideas into clear paths. The next builder goes further because you showed the way.',
    /\b(docs?|document|documentation|typo|readme|guides?|learn|glossary|faq|snippets?|links?|reference)\b/i,
  ],
  [
    'Vector Storyteller',
    'You turn hard-won lessons into stories the whole community learns from.',
    /\b(articles?|blogs?|posts?|webinar|diagrams?|charts?)\b/i,
  ],
  [
    'Quality Guardian',
    'You give the community confidence to ship.',
    /\b(test|tests|testing|coverage)\b/i,
  ],
  [
    'Release Pilot',
    'You keep the journey from code to production moving.',
    /\b(ci|build|release|deploy|docker|workflow)\b/i,
  ],
  ['Community Scout', 'Your questions and reports open new paths.', null],
  ['Code Companion', 'You help others make their code better.', null],
  ['Vector Explorer', 'Every contribution story starts somewhere.', null],
  [
    'Pathfinder',
    'You build the hands-on paths other builders follow.',
    /\b(tutorials?|notebooks?|examples?|demo|course|runnable|walkthrough)\b/i,
  ],
  [
    'Experience Designer',
    'You shape how every builder meets Qdrant.',
    /\b(nav|navigation|menus?|homepage|hero|footer|llms\.txt|support page|ui|ux|design|brand|layout|landing page)\b/i,
  ],
];
// Docs PRs are common across the Qdrant org, so they count half when picking the archetype.
const weight = { 'Knowledge Architect': 0.5, 'Other contributions': 0 };
const named = (name) => archetypes.find((a) => a[0] === name);
const repoOf = (pr) => (pr.repository_url || '').split('/repos/')[1]?.toLowerCase() || '';

// The repo is the strongest signal. Content repos still let the title pick the format.
const repoRules = [
  [/^qdrant\/(qdrant-web-ui|qdrant-brand-kit)$/, 'Experience Designer'],
  [
    /^qdrant\/(qdrant-client|go-client|rust-client|qdrant-js|java-client|qdrant-dotnet)$/,
    'Client Champion',
  ],
  [/^qdrant\/vector-db-benchmark$/, 'Speed Seeker'],
  [/^qdrant\/fastembed$/, 'Relevance Tuner'],
  [/integration|^qdrant\/mcp-server-qdrant$|haystack|langchain|llama/, 'Bridge Builder'],
  [/^qdrant\/(examples|qdrant-cookbook)$/, 'Pathfinder'],
  [/^qdrant\/(landing_page|qdrant\.tech|docs)$/, 'Knowledge Architect'],
];
const contentRepo = new Set(['Pathfinder', 'Knowledge Architect']);
// In a content repo the title can only move the PR to a more specific format.
const contentFormats = {
  Pathfinder: ['Vector Storyteller'],
  'Knowledge Architect': ['Experience Designer', 'Vector Storyteller', 'Pathfinder'],
};

// GitHub labels and conventional-commit prefixes, when the repo does not decide.
const labelRules = [
  [/^(performance|perf)$/, 'Speed Seeker'],
  [/^(bug|regression)$/, 'Bug Hunter'],
  [/^(documentation|docs)$/, 'Knowledge Architect'],
  [/^(tests?|testing)$/, 'Quality Guardian'],
  [/^(ci|build|release)$/, 'Release Pilot'],
  [/^(enhancement|feature|feat)$/, 'Vector Architect'],
];
const prefixRules = {
  feat: 'Vector Architect',
  fix: 'Bug Hunter',
  docs: 'Knowledge Architect',
  test: 'Quality Guardian',
  tests: 'Quality Guardian',
  perf: 'Speed Seeker',
  ci: 'Release Pilot',
  build: 'Release Pilot',
};
// Title topics, most specific first: technical topic, then content format, then feat/fix.
const priority = [2, 3, 4, 5, 6, 7, 10, 11, 16, 9, 15, 8, 1, 0];
const byTitle = (title) => {
  const i = priority.find((i) => archetypes[i][2].test(title));
  return i === undefined ? null : archetypes[i][0];
};

export function classify(pr) {
  const title = pr.title || '';
  const repo = repoOf(pr);
  const fromRepo = repoRules.find(([re]) => re.test(repo))?.[1];
  if (fromRepo && contentRepo.has(fromRepo)) {
    // A technical topic (speed, memory, index, relevance) says more than the content format.
    const topic = [2, 3, 4, 5].find((i) => archetypes[i][2].test(title));
    if (topic !== undefined) return archetypes[topic][0];
    const format = contentFormats[fromRepo].find((name) => named(name)[2].test(title));
    return format || fromRepo;
  }
  if (fromRepo) return fromRepo;
  const topic = byTitle(title);
  // A specific technical topic in the title beats a generic label or prefix.
  if (topic && !['Vector Architect', 'Bug Hunter'].includes(topic)) return topic;
  const labels = (pr.labels || []).map((l) => String(l.name || l).toLowerCase());
  const fromLabel = labelRules.find(([re]) => labels.some((l) => re.test(l)))?.[1];
  if (fromLabel) return fromLabel;
  const prefix = /^(\w+)(\([^)]*\))?!?:/.exec(title)?.[1]?.toLowerCase();
  return prefixRules[prefix] || topic || 'Other contributions';
}

export function summarize(prs, issueCount) {
  const counts = new Map();
  const repos = new Map();
  for (const pr of prs) {
    const name = classify(pr);
    counts.set(name, (counts.get(name) || 0) + 1);
    const key = `${name}|${repoOf(pr)}`;
    repos.set(key, (repos.get(key) || 0) + 1);
  }
  const categories = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const score = ([name, n]) => n * (weight[name] ?? 1);
  const dominant = [...categories]
    .filter((c) => score(c) > 0)
    .sort((a, b) => score(b) - score(a) || a[0].localeCompare(b[0]))[0];
  const archetype = dominant ? named(dominant[0]) : archetypes[issueCount ? 12 : 14];
  const topRepo = dominant
    ? [...repos].filter(([k]) => k.startsWith(dominant[0] + '|')).sort((a, b) => b[1] - a[1])[0]
    : null;
  const where = topRepo?.[0].split('|')[1];
  return {
    categories,
    archetype: archetype.slice(0, 2),
    evidence: dominant
      ? `${dominant[1]} of ${prs.length} PRs${where ? `, mostly in ${where}` : ''}`
      : issueCount
        ? `${issueCount} public issues opened in this timeframe.`
        : 'No classifiable PRs in this timeframe. Your next chapter is yours to write.',
  };
}
