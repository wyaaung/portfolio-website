/** The fixed set of Tags; the content schema rejects any other. */
export const TAGS = {
	kubernetes: {
		label: 'Kubernetes',
		description:
			'The core parts of Kubernetes and how they keep an application running: pods and nodes, Services, health probes, replicas and autoscaling.',
	},
	java: {
		label: 'Java',
		description:
			'Modern Java in everyday backend code: records, the boilerplate they remove, and the limits of their immutability.',
	},
} as const satisfies Record<string, { label: string; description: string }>;

export type Tag = keyof typeof TAGS;

export const TAG_SLUGS = Object.keys(TAGS) as [Tag, ...Tag[]];
