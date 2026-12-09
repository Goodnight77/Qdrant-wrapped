const labels = {
  'Vector Architect': 'features',
  'Bug Hunter': 'fixes',
  'Speed Seeker': 'performance',
  'Memory Keeper': 'storage',
  'Index Engineer': 'indexing',
  'Relevance Tuner': 'search',
  'Bridge Builder': 'integrations',
  'Client Champion': 'clients',
  'Knowledge Architect': 'docs',
  'Vector Storyteller': 'articles',
  Pathfinder: 'tutorials',
  'Experience Designer': 'site & UX',
  'Quality Guardian': 'tests',
  'Release Pilot': 'delivery',
  'Other contributions': 'other',
};
const colors = ['#dc244c', '#6047ff', '#9989ff', '#ff8ba6', '#c5bdf4'];

/** Collapse small categories and allocate whole percentages that add up to 100. */
export function workBreakdown(categories) {
  const ranked = categories
    .map(([name, count]) => ({ label: labels[name] || 'other', count }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);
  const total = ranked.reduce((sum, item) => sum + item.count, 0);
  if (!total) return [];
  let groups = ranked;
  if (ranked.length > 5) {
    const main = ranked.filter((item) => item.label !== 'other').slice(0, 4);
    groups = [
      ...main,
      { label: 'other', count: total - main.reduce((sum, item) => sum + item.count, 0) },
    ];
  }
  const portions = groups.map((item, index) => ({
    ...item,
    color: colors[index],
    percent: Math.floor((item.count / total) * 100),
    fraction: ((item.count / total) * 100) % 1,
  }));
  const remaining = 100 - portions.reduce((sum, item) => sum + item.percent, 0);
  const remainders = [...portions].sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < remaining; i++) remainders[i].percent++;
  let angle = 0;
  return portions.map(({ fraction, ...item }) => {
    const start = angle;
    angle += (item.count / total) * 360;
    return { ...item, start, end: angle };
  });
}
