export const meta = {
  name: 'feature-dag',
  description:
    'Plan and build one feature for the parking-booking app via Requirements -> Research -> parallel(Build API, Build UI) -> independent Verify.',
  whenToUse:
    'Use for a non-trivial feature request in this repo (parking-booking Next.js app) that touches multiple files or both UI and data logic. Pass the feature request as `args` (a plain-text description). Skip for one-line tweaks — just edit directly instead.',
  phases: [
    { title: 'Requirements', detail: 'Opus agent turns the request into a concrete, unambiguous spec' },
    { title: 'Research', detail: 'Sonnet agent maps the spec onto exact files/functions in this repo' },
    { title: 'Build', detail: 'Sonnet agents implement API and UI in parallel from the same spec+map' },
    { title: 'Verify', detail: 'Independent Sonnet agent checks + fixes — never the orchestrator itself' }
  ]
};

const advisorModel = 'opus';

const REQUIREMENTS_SCHEMA = {
  type: 'object',
  properties: {
    spec: {
      type: 'string',
      description: 'Concrete functional spec: what the feature does, inputs/outputs, edge cases, UX copy in Thai where user-facing.'
    },
    needsApi: {
      type: 'boolean',
      description:
        'True only if this feature genuinely requires a server-side API route / persistence beyond the existing client-side React state in lib/parking.ts. This app currently has NO backend — default to false unless the request clearly cannot be done with client state.'
    },
    apiContract: {
      type: 'string',
      description: 'If needsApi is true: the exact endpoint(s), request/response shapes. Empty string if needsApi is false.'
    },
    filesToTouch: {
      type: 'array',
      items: { type: 'string' },
      description: 'Best-guess list of repo-relative files that will need to change or be created.'
    }
  },
  required: ['spec', 'needsApi', 'filesToTouch']
};

const BUILD_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    filesChanged: { type: 'array', items: { type: 'string' } }
  },
  required: ['summary', 'filesChanged']
};

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    passed: { type: 'boolean' },
    findings: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' }
  },
  required: ['passed', 'summary']
};

if (!args || typeof args !== 'string' || !args.trim()) {
  log('No feature request passed via `args` — nothing to plan. Invoke with args: "<feature description>".');
  throw new Error('feature-dag requires a non-empty string `args` describing the feature to build.');
}

const featureRequest = args.trim();

phase('Requirements');
const requirements = await agent(
  `You are scoping one new feature for "parking-booking", a Thai-language parking-spot reservation demo. ` +
    `Stack: Next.js (App Router, TypeScript), Tailwind CSS v4, React state only, no real backend today — ` +
    `all data (\`spots\`, \`bookings\`) lives in \`components/ParkingApp.tsx\` React state, with pure logic/types in \`lib/parking.ts\`. ` +
    `Read \`CLAUDE.md\` at the repo root first for the full architecture and coding-style rules, then skim \`lib/parking.ts\` and \`components/*.tsx\`. ` +
    `\n\nFeature request from the user: "${featureRequest}"\n\n` +
    `Produce a concrete, unambiguous spec a different engineer could implement without asking you anything else: exact behavior, edge cases, ` +
    `and Thai-language copy for any new user-facing text (existing UI strings are Thai; code/identifiers stay English). ` +
    `Only mark needsApi true if this truly cannot be done with client-side React state extending the existing mock-data pattern — ` +
    `this is a demo app, prefer extending client state over inventing a backend. List the files you expect to touch.`,
  { label: 'requirements', phase: 'Requirements', model: advisorModel, schema: REQUIREMENTS_SCHEMA }
);

log(`Requirements ready. needsApi=${requirements.needsApi}. Files expected: ${requirements.filesToTouch.join(', ') || '(none listed)'}`);

phase('Research');
const research = await agent(
  `Given this feature spec for the parking-booking Next.js repo:\n\n${requirements.spec}\n\n` +
    `${requirements.needsApi ? `API contract to support:\n${requirements.apiContract}\n\n` : 'No API/backend work is needed for this feature.\n\n'}` +
    `Candidate files: ${requirements.filesToTouch.join(', ') || '(none listed — find them yourself)'}\n\n` +
    `Read the actual current code relevant to this feature (start from \`lib/parking.ts\`, \`components/ParkingApp.tsx\`, \`components/BookingWizard.tsx\`, ` +
    `\`components/StatusView.tsx\`, \`components/Header.tsx\`, \`tests/booking.spec.js\`, and \`CLAUDE.md\`'s coding-style section). ` +
    `Do NOT write any code. Produce a concrete implementation map: exact functions/types/state to add or change, exact insertion points ` +
    `(file + surrounding context so it's unambiguous), existing naming/styling conventions to follow, and which existing tests need updating. ` +
    `This map is handed directly to build agents who will not re-derive it themselves, so be specific — file paths and symbol names, not vague guidance.`,
  { label: 'research', phase: 'Research', model: 'sonnet' }
);

phase('Build');
const buildUiPrompt =
  `Implement the UI/state side of this feature in the parking-booking Next.js repo (root: current working directory). ` +
  `Follow CLAUDE.md's coding style exactly (2-space indent, single quotes, Tailwind utility classes only, Thai user-facing text, English code). ` +
  `\n\nSpec:\n${requirements.spec}\n\nImplementation map from research:\n${research}\n\n` +
  (requirements.needsApi
    ? `A separate agent is building the API in parallel against this contract — call it, don't reimplement it:\n${requirements.apiContract}\n\n`
    : '') +
  `Implement it for real (edit/create files, don't just describe it). Update or add a Playwright test in tests/ covering the new behavior, ` +
  `per CLAUDE.md's testing rules. Run \`npm run lint\` and \`npm run format\` when done and fix anything they flag. ` +
  `Return a summary of what changed and the list of files you touched.`;

const buildApiPrompt = requirements.needsApi
  ? `Implement the API side of this feature in the parking-booking Next.js repo (root: current working directory) as Next.js route handlers ` +
    `under app/api/, following the App Router conventions. Follow CLAUDE.md's coding style. ` +
    `\n\nSpec:\n${requirements.spec}\n\nContract to implement exactly:\n${requirements.apiContract}\n\n` +
    `Implementation map from research:\n${research}\n\n` +
    `A separate agent is building the UI in parallel against this same contract — implement the contract exactly as specified so it can call you. ` +
    `Implement it for real (edit/create files, don't just describe it). Run \`npm run lint\` and \`npm run format\` when done and fix anything they flag. ` +
    `Return a summary of what changed and the list of files you touched.`
  : null;

const buildResults = requirements.needsApi
  ? await parallel([
      () => agent(buildApiPrompt, { label: 'build-api', phase: 'Build', model: 'sonnet', schema: BUILD_SCHEMA }),
      () => agent(buildUiPrompt, { label: 'build-ui', phase: 'Build', model: 'sonnet', schema: BUILD_SCHEMA })
    ])
  : [await agent(buildUiPrompt, { label: 'build-ui', phase: 'Build', model: 'sonnet', schema: BUILD_SCHEMA })];

const builds = buildResults.filter(Boolean);
const filesChanged = builds.flatMap((b) => b.filesChanged || []);

phase('Verify');
const verification = await agent(
  `You are the independent verifier for a feature just implemented in the parking-booking Next.js repo. ` +
    `You were NOT involved in planning or building it, so verify from scratch — do not trust the summaries below at face value.\n\n` +
    `Original feature request: "${featureRequest}"\n\nIntended spec:\n${requirements.spec}\n\n` +
    `Build summaries (unverified claims):\n${builds.map((b) => `- ${b.summary}`).join('\n')}\n\n` +
    `Do all of the following: read the actual current diff (\`git diff\` / \`git status\`) and the changed files, run \`npm run lint\`, ` +
    `\`npm run build\`, and \`npm test\`, and check the implementation against the spec above and against CLAUDE.md's coding-style and testing rules. ` +
    `If you find bugs, lint/build/test failures, missed edge cases, or spec mismatches, FIX them directly (you have full file access) and re-run checks ` +
    `until everything passes, rather than just reporting them. Only report passed=false if something remains broken that you could not safely fix. ` +
    `Report concrete findings with file:line references, not vague impressions.`,
  { label: 'verify', phase: 'Verify', model: 'sonnet', schema: VERIFY_SCHEMA }
);

log(verification.passed ? 'Verification passed.' : `Verification found unresolved issues: ${verification.findings.join('; ')}`);

return {
  feature: featureRequest,
  needsApi: requirements.needsApi,
  spec: requirements.spec,
  filesChanged: [...new Set(filesChanged)],
  buildSummaries: builds.map((b) => b.summary),
  verification
};
