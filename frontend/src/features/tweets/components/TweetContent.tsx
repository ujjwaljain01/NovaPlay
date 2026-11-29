import { HashtagText } from '@/components/common/HashtagText';

interface Props {
	content: string;
}

export function TweetContent({ content }: Props) {
	return (
		<p className="ml-12 line-clamp-6 text-[15px] leading-relaxed text-foreground/90 whitespace-pre-line break-words">
			<HashtagText text={content} />
		</p>
	);
}
