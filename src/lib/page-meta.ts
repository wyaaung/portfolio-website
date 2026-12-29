import { absoluteUrl, GLOSSARY_PATH, SITE } from '../config/site.ts';
import { TAGS } from '../config/tags.ts';
import { author, sameAs } from '../data/author.ts';
import { pages } from '../data/profile.ts';
import type { BlogEntry, Blogs } from './blog.ts';
import { BLOGS_PATH, blogPath, pathOf, TAGS_PATH } from './paths.ts';

export type Card = {
	title: string;
	byline: string;
};

export const CARD_SIZE = { width: 1200, height: 630 } as const;

export interface Crumb {
	name: string;
	path: string;
}

type Subject = { kind: 'site' } | { kind: 'profile' } | { kind: 'blog'; blog: BlogEntry };

export interface PageMeta {
	readonly path: string;
	readonly title: string | undefined;
	readonly description: string;
	readonly noindex: boolean;
	readonly cardRoute: string;
	readonly card: Card;
	readonly trail: readonly Crumb[];
	readonly subject: Subject | undefined;
}

type Declaration = {
	path: string;
	title?: string;
	description: string;
	parent?: PageMeta;
	noindex?: boolean;
	subject?: Subject;
} & ({ card: Card } | { sharesCardOf: PageMeta });

const cardRouteOf = (path: string) => (path === '/' ? 'home' : path.slice(1));
const cardPath = (route: string) => `/og/${route}.png`;

function declare(page: Declaration): PageMeta {
	const crumb = { name: page.title ?? 'Home', path: page.path };
	return {
		path: page.path,
		title: page.title,
		description: page.description,
		noindex: page.noindex ?? false,
		cardRoute: 'card' in page ? cardRouteOf(page.path) : page.sharesCardOf.cardRoute,
		card: 'card' in page ? page.card : page.sharesCardOf.card,
		trail: [...(page.parent?.trail ?? []), crumb],
		subject: page.subject,
	};
}

const JOB = author.jobTitle;

const home = declare({
	path: '/',
	description: `${author.name} is a software engineer working on edge platforms, cloud infrastructure across GCP and Azure, identity and backend services.`,
	card: { title: author.name, byline: JOB },
	subject: { kind: 'site' },
});

const blogs = declare({
	path: BLOGS_PATH,
	title: 'Blogs',
	description:
		'Technical write-ups on Kubernetes and Java: what each part does, how it works and when to use it.',
	card: { title: 'Blogs on Kubernetes and Java', byline: author.name },
	parent: home,
});

export const PAGES = {
	home,
	blogs,
	tags: declare({
		path: TAGS_PATH,
		title: 'Tags',
		description: 'Every blog, grouped by topic.',
		card: { title: 'Every blog, grouped by topic', byline: author.name },
		parent: blogs,
	}),
	about: declare({
		path: '/about',
		title: 'About',
		description: pages.about.description,
		card: { title: `About ${author.name}`, byline: JOB },
		parent: home,
		subject: { kind: 'profile' },
	}),
	glossary: declare({
		path: GLOSSARY_PATH,
		title: 'Glossary',
		description:
			'What the technical words and short forms in the blogs mean, each in a line of plain words.',
		card: { title: 'Glossary', byline: author.name },
		parent: home,
	}),
	notFound: declare({
		path: '/404',
		title: 'Page not found',
		description: 'This page doesn’t exist.',
		sharesCardOf: home,
		noindex: true,
	}),
} as const satisfies Record<string, PageMeta>;

export function blogPage(blog: BlogEntry): PageMeta {
	const { title, description } = blog.data;
	return declare({
		path: blogPath(blog),
		title,
		description,
		card: { title, byline: author.name },
		parent: blogs,
		subject: { kind: 'blog', blog },
	});
}

export function tagPage(tag: { path: string; label: string; description: string }): PageMeta {
	return declare({
		path: tag.path,
		title: tag.label,
		description: tag.description,
		card: { title: tag.label, byline: author.name },
		parent: PAGES.tags,
	});
}

export function sitePages(blogs: Blogs): PageMeta[] {
	return [...Object.values(PAGES), ...blogs.all.map(blogPage), ...blogs.tags.map(tagPage)];
}

export function cards(blogs: Blogs): { route: string; card: Card }[] {
	const byRoute = new Map(sitePages(blogs).map((page) => [page.cardRoute, page.card]));
	return [...byRoute].map(([route, card]) => ({ route, card }));
}

interface Head {
	title: string;
	description: string;
	canonical: string;
	noindex: boolean;
	type: 'website' | 'article' | 'profile';
	ogTitle: string;
	image: string;
	article: { published: string; modified: string | undefined; author: string } | undefined;
	jsonLd: string | undefined;
}

interface Rendering {
	pathname: string;
	portrait: () => Promise<string>;
}

export async function headOf(page: PageMeta, { pathname, portrait }: Rendering): Promise<Head> {
	// The 404 page is served at whatever path was missing.
	if (page.path !== PAGES.notFound.path && pathOf(pathname) !== page.path) {
		throw new Error(`${pathname} was given the metadata of ${page.path}.`);
	}
	const fullTitle = page.title
		? `${page.title} · ${author.name}`
		: `${author.name} · ${author.jobTitle}`;
	const canonical = absoluteUrl(page.path);
	const image = absoluteUrl(cardPath(page.cardRoute));
	const { lead, type, article } = await subjectHead(page.subject, canonical, image, portrait);
	const nodes = page.trail.length > 1 ? [...lead, breadcrumbs(page.trail)] : lead;

	return {
		title: fullTitle,
		description: page.description,
		canonical,
		noindex: page.noindex,
		type,
		ogTitle: page.title ?? fullTitle,
		image,
		article,
		jsonLd: nodes.length > 0 ? graph(...nodes) : undefined,
	};
}

async function subjectHead(
	subject: Subject | undefined,
	canonical: string,
	image: string,
	portrait: Rendering['portrait'],
): Promise<{ lead: Thing[]; type: Head['type']; article: Head['article'] }> {
	switch (subject?.kind) {
		case 'site':
			return { lead: [website(), person(await portrait())], type: 'website', article: undefined };
		case 'profile':
			return {
				lead: [profilePage(canonical, await portrait())],
				type: 'profile',
				article: undefined,
			};
		case 'blog': {
			const blog = subject.blog.data;
			return {
				lead: [blogPosting(blog, canonical, image)],
				type: 'article',
				article: {
					published: blog.published.toISOString(),
					modified: blog.updated?.toISOString(),
					author: absoluteUrl(PAGES.about.path),
				},
			};
		}
		case undefined:
			return { lead: [], type: 'website', article: undefined };
	}
}

type Thing = Record<string, unknown>;

const personRef: Thing = {
	'@type': 'Person',
	'@id': absoluteUrl('/#person'),
	name: author.name,
	url: absoluteUrl('/'),
};

const websiteRef: Thing = {
	'@type': 'WebSite',
	'@id': absoluteUrl('/#website'),
	name: author.name,
	url: absoluteUrl('/'),
};

function person(imageUrl: string): Thing {
	return {
		...personRef,
		alternateName: author.alternateName,
		image: absoluteUrl(imageUrl),
		jobTitle: author.jobTitle,
		alumniOf: {
			'@type': 'CollegeOrUniversity',
			name: author.education.school,
			url: author.education.url,
		},
		knowsAbout: author.knowsAbout,
		sameAs,
	};
}

function website(): Thing {
	return { ...websiteRef, inLanguage: SITE.locale, publisher: personRef };
}

function profilePage(url: string, imageUrl: string): Thing {
	return {
		'@type': 'ProfilePage',
		url,
		name: `About ${author.name}`,
		mainEntity: person(imageUrl),
	};
}

function breadcrumbs(items: readonly Crumb[]): Thing {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: absoluteUrl(item.path),
		})),
	};
}

function blogPosting(blog: BlogEntry['data'], url: string, image: string): Thing {
	const { title, description, published, updated, tags } = blog;
	return {
		'@type': 'BlogPosting',
		keywords: tags.map((tag) => TAGS[tag].label),
		headline: title,
		description,
		url,
		mainEntityOfPage: url,
		image,
		datePublished: published.toISOString(),
		dateModified: (updated ?? published).toISOString(),
		articleSection: 'Blogs',
		inLanguage: SITE.locale,
		author: personRef,
		publisher: personRef,
		isPartOf: websiteRef,
	};
}

function graph(...nodes: Thing[]): string {
	// Escapes "<" so a value can't close the <script>.
	return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(
		/</g,
		'\\u003c',
	);
}
