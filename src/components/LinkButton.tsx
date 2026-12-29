import type React from 'react';

const LinkButton = ({
	href,
	...rest
}: React.DetailedHTMLProps<React.AnchorHTMLAttributes<HTMLAnchorElement>, HTMLAnchorElement>) => {
	return (
		<a
			className='cursor-pointer bg-linear-to-r from-cyan-500 to-cyan-500 bg-size-[100%_0.2em] bg-position-[0_100%] bg-no-repeat no-underline hover:bg-size-[100%_100%] hover:text-white focus:bg-size-[100%_100%] motion-safe:transition-all motion-safe:duration-300 dark:from-cyan-500 dark:to-cyan-500'
			href={href}
			{...rest}
		/>
	);
};

export default LinkButton;
