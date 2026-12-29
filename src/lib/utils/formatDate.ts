import { siteMetaData } from '@/data/siteMetaData';

const formatDate = (date: Date) =>
	date.toLocaleDateString(siteMetaData.locale, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC',
	});

export default formatDate;
