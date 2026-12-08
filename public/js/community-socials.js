// Publicly linked profiles, plus manually confirmed mappings. Not an exhaustive maintainer roster.
// Checked 2026-12-09. GitHub public organization membership does not establish maintainer status.
export const communitySocials = [
  {
    github: 'anush008',
    linkedin: 'https://www.linkedin.com/in/anush008/',
    source: 'https://api.github.com/users/anush008/social_accounts',
  },
  {
    github: 'szabosteve',
    linkedin: 'https://www.linkedin.com/in/szabosteve/',
    source: 'Confirmed 2026-12-09',
  },
  { github: 'azayarni', x: 'andre_z', source: 'https://api.github.com/users/azayarni' },
  { github: 'generall', x: 'generall931', source: 'https://api.github.com/users/generall' },
  {
    github: 'hossainemruz',
    x: 'hossainemruz',
    source: 'https://api.github.com/users/hossainemruz',
  },
  { github: 'KShivendu', x: 'KShivendu_', source: 'https://api.github.com/users/KShivendu' },
  { github: 'timvisee', x: 'likecaffeinated', source: 'https://api.github.com/users/timvisee' },
  {
    github: 'Dylancouzon',
    name: 'Dylan Couzon',
    x: 'DylanCouzon',
    source: 'Confirmed 2026-12-09',
  },
  {
    github: null,
    name: 'Evgeniya Sukhodolskaya',
    x: 'krotenWanderung',
    source: 'Confirmed 2026-12-09; GitHub identity not yet matched',
  },
];
export const publicMembersWithoutLinkedX = [
  'abdonpijpelink',
  'agourlay',
  'anush008',
  'dstdfx',
  'joein',
  'JojiiOfficial',
  'josep-qdrant',
  'ninodafonte',
  'xzfc',
];
export function reviewerXHandle(login, profileHandle = '') {
  if (typeof profileHandle === 'string' && /^[a-z\d_]{1,15}$/i.test(profileHandle))
    return profileHandle;
  return (
    communitySocials.find((person) => person.github?.toLowerCase() === login?.toLowerCase())?.x ||
    ''
  );
}

export function reviewerProfiles(login, xHandle = '', linkedin = '') {
  const known = communitySocials.find(
    (person) => person.github?.toLowerCase() === login?.toLowerCase(),
  );
  const x = reviewerXHandle(login, xHandle);
  const candidate = linkedin || known?.linkedin || '';
  let linkedinUrl = '';
  try {
    const url = new URL(candidate);
    if (
      url.protocol === 'https:' &&
      ['linkedin.com', 'www.linkedin.com'].includes(url.hostname) &&
      url.pathname.startsWith('/in/')
    )
      linkedinUrl = url.href;
  } catch {}
  return { x: x ? `https://x.com/${x}` : '', linkedin: linkedinUrl };
}
