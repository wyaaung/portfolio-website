/**
 * The Author's record, for About and the home page: edit it here to change what they say. Dates
 * come from repository history. lib/profile-schema.ts says what each field is for, and a mistake
 * fails the build with the path to the bad entry. author.ts takes who the Author is and the contact
 * details from here.
 */
import { type Profile, parseProfile } from '../lib/profile-schema.ts';

export const profile = parseProfile({
	name: 'Wai Yan Aung',
	alternateName: 'William Aung',
	jobTitle: 'Software Engineer',
	focus: 'Platform Engineering, Edge Infrastructure & Cloud',
	tagline: ['Product taste. Platform depth.', 'Pragmatism decides.'],
	intro: [
		'I am a software engineer who likes the hard parts: running other people’s code safely, keeping one platform going on two clouds, and shipping new versions without dropping a request.',
		'I have a first-class degree in computer science and fourteen certifications, Kubernetes security among them. Most days I work with Kubernetes, Terraform, TypeScript and Java.',
		'By night, I build things of my own, from tiny tools to full-blown startups. Away from software, products and platforms, I am at the table tennis table.',
	],
	plainly: {
		about:
			'This page says who Wai Yan Aung is: a software engineer who keeps large web systems up and safe. It lists the tools, the degree and the certificates. Home projects and table tennis fill the time after work.',
	},
	pages: {
		about: {
			description:
				'About Wai Yan Aung: a software engineer working on edge platforms, cloud infrastructure, identity and backend services.',
			headings: {
				education: 'Education',
				toolbox: 'Tech stack',
				credentials: 'Certifications',
			},
			verified: 'Verified on [CertDirectory](https://certdirectory.io/profile/wyaaung).',
		},
	},
	education: {
		year: '2023',
		school: 'The University of Manchester',
		degree: 'BSc (Hons) Computer Science, First Class',
		url: 'https://www.manchester.ac.uk',
	},
	toolbox: [
		{
			area: 'Languages',
			items: 'TypeScript, Java, Go, Rust (working), Python, SQL',
		},
		{
			area: 'Platform',
			items: 'Kubernetes, Helm, Envoy and xDS, Terraform and CDK for Terraform, GitHub Actions',
		},
		{
			area: 'Cloud',
			items: 'GCP, Azure, AWS',
		},
		{
			area: 'Services',
			items:
				'NestJS, Javalin, Spring Boot, GraphQL, Prisma, PostgreSQL, SQL Server, Redis, Pub/Sub',
		},
		{
			area: 'Interfaces',
			items: 'Angular, React, Next.js, Astro',
		},
		{
			area: 'Operations',
			items: 'OpenTelemetry, Prometheus, Grafana, Cloud Monitoring, Sentry',
		},
	],
	credentials: [
		{
			group: 'Kubernetes (CNCF)',
			items: [
				'Certified Kubernetes Security Specialist (CKS)',
				'Certified Kubernetes Administrator (CKA)',
				'Certified Kubernetes Application Developer (CKAD)',
				'Kubernetes and Cloud Native Security Associate (KCSA)',
				'Kubernetes and Cloud Native Associate (KCNA)',
			],
		},
		{
			group: 'AWS',
			items: [
				'Solutions Architect – Associate',
				'Developer – Associate',
				'Machine Learning Engineer – Associate',
			],
		},
		{
			group: 'Microsoft Azure',
			items: ['Azure Administrator Associate (AZ-104)', 'Azure Developer Associate (AZ-204)'],
		},
		{
			group: 'Microsoft data and tooling',
			items: [
				'Fabric Data Engineer Associate (DP-700)',
				'Fabric Analytics Engineer Associate (DP-600)',
				'Power BI Data Analyst Associate (PL-300)',
				'GitHub Copilot (GH-300)',
			],
		},
	],
	contact: {
		email: 'wya.aung@gmail.com',
		github: 'https://github.com/wyaaung',
		linkedin: 'https://www.linkedin.com/in/wyaaung16',
	},
	knowsAbout: [
		'Platform engineering',
		'Edge computing',
		'Kubernetes',
		'Multi-cloud infrastructure',
		'Identity and access management',
		'Distributed systems',
	],
} satisfies Profile);

export const { tagline, intro, plainly, pages, toolbox, credentials } = profile;
