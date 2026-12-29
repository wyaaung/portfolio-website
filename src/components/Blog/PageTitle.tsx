import type React from 'react';

interface Props {
	children: React.ReactNode;
}

const PageTitle = ({ children }: Props) => {
	return (
		<h1 className='text-2xl leading-9 font-extrabold tracking-tight text-white sm:text-4xl sm:leading-10 md:text-5xl md:leading-14'>
			{children}
		</h1>
	);
};

export default PageTitle;
