import Link from 'next/link';

import kebabCase from '@/lib/utils/kebabCase';

interface Props {
	text: string;
}

export default function Tag({ text }: Props) {
	return (
		<Link
			href={`/tags/${kebabCase(text)}`}
			className='mr-3 text-sm font-medium text-cyan-500 uppercase hover:text-cyan-600 dark:text-cyan-500 dark:hover:text-cyan-400'
		>
			{text.split(' ').join('-')}
		</Link>
	);
}
