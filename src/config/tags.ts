/** The fixed set of Tags; the content schema rejects any other. */
export const TAGS = {
	kubernetes: {
		label: 'Kubernetes',
		description:
			'Running production services on Kubernetes: rollouts, shutdown, network policy, and keeping capacity up while pods and nodes come and go.',
	},
	java: {
		label: 'Java',
		description:
			'Java on large shared codebases: modular platforms, shared libraries, and the builds that hold them together.',
	},
} as const satisfies Record<string, { label: string; description: string }>;

export type Tag = keyof typeof TAGS;

export const TAG_SLUGS = Object.keys(TAGS) as [Tag, ...Tag[]];
