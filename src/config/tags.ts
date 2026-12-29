/** The fixed set of Tags; the content schema rejects any other. */
export const TAGS = {
	edge: {
		label: 'Edge computing',
		description:
			'Running code close to the user: isolate runtimes, the edge layer in front of them, and what happens to a request on the way through.',
	},
	kubernetes: {
		label: 'Kubernetes',
		description:
			'Running production services on Kubernetes: rollouts, shutdown, network policy, and keeping capacity up while pods and nodes come and go.',
	},
	reliability: {
		label: 'Reliability',
		description:
			'Keeping systems up while they change: deploys that drop no requests, failures that stay contained, and tests that prove it.',
	},
	security: {
		label: 'Security',
		description:
			'Defending platforms that run tenant code or vouch for identity: threat models, layered controls, and checks that keep proving they hold.',
	},
	sandboxing: {
		label: 'Sandboxing',
		description:
			'Running untrusted tenant code safely: isolates, egress filtering, memory caps, and secrets handed over as bindings.',
	},
	identity: {
		label: 'Identity',
		description:
			'How apps learn who a user is: signed tokens, signing keys, JWKS, claims, and one sign-in shared across many apps.',
	},
	java: {
		label: 'Java',
		description:
			'Java on large shared codebases: modular platforms, shared libraries, and the builds that hold them together.',
	},
	'platform-engineering': {
		label: 'Platform engineering',
		description:
			'Building what other teams ship on: infrastructure, delivery pipelines, shared libraries and the tooling around them.',
	},
} as const satisfies Record<string, { label: string; description: string }>;

export type Tag = keyof typeof TAGS;

export const TAG_SLUGS = Object.keys(TAGS) as [Tag, ...Tag[]];
