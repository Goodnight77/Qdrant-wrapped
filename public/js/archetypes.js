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
    /\b(index|indexing|hnsw|segment)\b/i,
  ],
  [
    'Relevance Tuner',
    'You help the right results rise to the top.',
    /\b(relevance|ranking|rerank(er|ers|ing)?|recall|hybrid|fusion|rrf|retrieval|sparse|splade|minicoil|bm25|bm42|colbert|evaluation|search quality)\b/i,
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
    /\b(articles?|blogs?|posts?|course|webinar|diagrams?|charts?)\b/i,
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
];
// Docs PRs are common across the Qdrant org, so they count half when picking the archetype.
const weight = { 'Knowledge Architect': 0.5, 'Other contributions': 0 };

export function summarize(prs, issueCount) {
  const counts = new Map();
  // One category per PR. The technical topic wins over the content format (article, docs),
  // and both win over generic feat/fix prefixes.
  const priority = [2, 3, 4, 5, 6, 7, 10, 11, 9, 15, 8, 1, 0];
  for (const pr of prs) {
    const index = priority.find((i) => archetypes[i][2].test(pr.title));
    const name = index === undefined ? 'Other contributions' : archetypes[index][0];
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const categories = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const score = ([name, n]) => n * (weight[name] ?? 1);
  const dominant = [...categories]
    .filter((c) => score(c) > 0)
    .sort((a, b) => score(b) - score(a) || a[0].localeCompare(b[0]))[0];
  const archetype = dominant
    ? archetypes.find((a) => a[0] === dominant[0])
    : archetypes[issueCount ? 12 : 14];
  return {
    categories,
    archetype: archetype.slice(0, 2),
    evidence: dominant
      ? `${dominant[1]} of ${prs.length} sampled PR titles match this theme.`
      : issueCount
        ? `${issueCount} public issues opened in this timeframe.`
        : 'No classifiable PR titles in this timeframe. Your next chapter is yours to write.',
  };
}
