import { HashtagText } from '@/components/common/HashtagText';

interface Props {
	content: string;
}

export function TweetContent({ content }: Props) {
	return (
		<p className="ml-12 mt-0.5 line-clamp-6 whitespace-pre-line break-words text-[14.5px] leading-[1.58] text-foreground">
			<HashtagText text={content} />
		</p>
	);
}
