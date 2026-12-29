/**
 * The glossary: what each technical word and short form on the site means, in plain words, for a
 * reader who isn't an engineer (WCAG 3.1.3 and 3.1.4). /glossary shows it, and every page's footer
 * links there. glossary.test.ts checks that every short form the site's text uses is here. Ordered
 * as a reader looks a word up: by letter, whatever its case.
 */
export const glossary: Readonly<Record<string, string>> = {
	AKS: 'Azure Kubernetes Service: Kubernetes, run by Microsoft.',
	API: 'Application programming interface: a set way for one program to ask another for something.',
	AWS: 'Amazon Web Services: computers and tools rented from Amazon.',
	Azure: 'Computers and tools rented from Microsoft.',
	Cache: 'A saved copy, kept close so that it can be used again.',
	CDK: 'Cloud development kit: a way to plan rented computers in code.',
	Cloud: 'Computers rented from a company, not owned.',
	Cluster: 'A group of computers that work as one.',
	CNCF: 'Cloud Native Computing Foundation: the group that looks after Kubernetes.',
	'Control plane': 'The part of a system that gives orders to the other parts.',
	CPU: 'Central processing unit: the part of a computer that does the work.',
	Deploy: 'To put a new version of a program to work.',
	DTO: 'Data transfer object: a set shape for data that two parts of a program share.',
	Edge: 'Computers close to the person who visits a page.',
	Endpoint: 'An address where a program answers.',
	Envoy: 'A program that takes requests and passes each one to the right place.',
	GCP: 'Google Cloud Platform: computers and tools rented from Google.',
	GKE: 'Google Kubernetes Engine: Kubernetes, run by Google.',
	GraphQL: 'A way for a page to ask for just the data it needs.',
	Helm: 'A tool that sets up programs on Kubernetes.',
	HTTP: 'Hypertext Transfer Protocol: the rules that browsers and sites use to talk.',
	IP: 'Internet Protocol. An IP address is a number that says where a computer is on a network. IPv4 is the older kind and IPv6 the newer.',
	JSON: 'JavaScript Object Notation: a simple way to write data as text.',
	Kubernetes: 'A system that starts, stops and watches programs on many computers.',
	NestJS: 'A kit for building the part of an app that people do not see.',
	Node: 'One computer in a cluster.',
	OpenTelemetry: 'A shared way to write down what programs do.',
	Pod: 'The smallest thing that Kubernetes runs: one copy of a program.',
	Pragmatism: 'Choosing what works in practice over what is perfect on paper.',
	Probe: 'A test that runs again and again to show that something still works.',
	'Pub/Sub':
		'Publish and subscribe: one part sends a message, and each part that asked gets a copy.',
	Redis: 'A fast store that keeps data in memory.',
	Replica: 'A second copy of a program or a database.',
	Rollout: 'Putting a new version to work, a few copies at a time.',
	Sandbox: 'A safe place to run code that is not trusted.',
	SQL: 'Structured Query Language: a way to ask a database for data.',
	Terraform: 'A tool that sets up rented computers from a written plan.',
	xDS: 'The way Envoy gets new settings while it runs.',
	YAML: 'A simple way to write settings as text.',
};
