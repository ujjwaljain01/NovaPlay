//components/icons/index.tsx
import type { ComponentType, ReactNode } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import {
	ArrowLeft,
	ArrowUpRight,
	Bell,
	Bookmark,
	CalendarDays,
	Camera,
	Captions,
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	CircleAlert,
	CircleCheck,
	CircleHelp,
	CirclePlay,
	CirclePlus,
	Clock,
	Compass,
	Copy,
	Ellipsis,
	EllipsisVertical,
	ExternalLink,
	Eye,
	EyeOff,
	Feather,
	Film,
	Flag,
	Flame,
	Gamepad2,
	Globe2,
	Hash,
	Heart,
	History,
	House,
	Image,
	KeyRound,
	List,
	ListVideo,
	Lock,
	LogIn,
	LogOut,
	Menu,
	MessageCircle,
	MessageSquareText,
	MessagesSquare,
	Monitor,
	MonitorPlay,
	Moon,
	MoonStar,
	Music2,
	Newspaper,
	Palette,
	Pencil,
	Play,
	Plus,
	RefreshCw,
	Search,
	Send,
	Settings,
	Share2,
	Sparkles,
	Sun,
	ThumbsDown,
	ThumbsUp,
	Trash2,
	Trophy,
	Upload,
	User,
	UserRound,
	UserRoundPlus,
	Users,
	UsersRound,
	Video,
	X,
} from 'lucide-react';

export type IconWeight =
	| 'thin'
	| 'light'
	| 'regular'
	| 'medium'
	| 'bold'
	| 'fill'
	| 'duotone';
export type IconProps = LucideProps & { weight?: IconWeight };
export type Icon = ComponentType<IconProps>;

function normalizeSvgPaths(node: SVGSVGElement | null) {
	if (!node) return;
	const primitives = node.querySelectorAll(
		'path, circle, rect, line, polyline, polygon',
	);
	for (const el of primitives) {
		if (el.getAttribute('pathLength') !== '100') {
			el.setAttribute('pathLength', '100');
		}
	}
}

const solidGeometry = {
	house: (
		<path
			fillRule="evenodd"
			d="M2.6 10.1 12 2.4l9.4 7.7v9.2a1.7 1.7 0 0 1-1.7 1.7h-5.1v-6.2H9.4V21H4.3a1.7 1.7 0 0 1-1.7-1.7v-9.2Z"
		/>
	),
	play: <path d="M7.1 3.6a1.8 1.8 0 0 0-2.7 1.6v13.6a1.8 1.8 0 0 0 2.7 1.6l11.4-6.8a1.8 1.8 0 0 0 0-3.1L7.1 3.6Z" />,
	feather: (
		<path
			d="M20.5 3.5a6.8 6.8 0 0 0-9.6 0L3 11.4V21h9.6l7.9-7.9a6.8 6.8 0 0 0 0-9.6ZM5.7 18.3l5.1-5.1H7.4l-1.7 1.7v3.4Zm4.5 0 9-9a4.2 4.2 0 0 0-5.7-5.7l-5 5h5.2L8.5 13.8h4.2l-2.9 2.9-1.3 1.6h1.7Z"
		/>
	),
	subtitles: (
		<path
			fillRule="evenodd"
			d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2.2 4v2h5V7h-5Zm6.6 0v2h5V7h-5Zm-6.6 5v2h3v-2h-3Zm4.6 0v2h7v-2h-7Z"
		/>
	),
	fire: <path d="M13.5 2.5c.7 4.1-1.1 5.7-2.9 7.4-.4-2.1-1.5-3.7-3-4.9C8 9.7 3 11.4 3 16.2a9 9 0 0 0 18 0c0-5.4-3.7-9.6-7.5-13.7ZM12 20a4 4 0 0 1-4-4c0-1.4.7-2.5 2.2-3.8.2 1.5 1.1 2.6 2.4 3.2.4-1.1.8-2 1.8-2.8.9 1.1 1.6 2.3 1.6 3.4a4 4 0 0 1-4 4Z" />,
	gamepad: (
		<path
			fillRule="evenodd"
			d="M7 6h10a5 5 0 0 1 4.8 3.6l1.1 4.2a4 4 0 0 1-6.7 3.9l-1.7-1.6h-5l-1.7 1.6a4 4 0 0 1-6.7-3.9l1.1-4.2A5 5 0 0 1 7 6Zm1 3H6v2H4v2h2v2h2v-2h2v-2H8V9Zm7 1a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm3 3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"
		/>
	),
	trophy: (
		<path
			d="M7 3h10v3h4v3a6 6 0 0 1-5.2 5.9A5 5 0 0 1 13 17v2h4v2H7v-2h4v-2a5 5 0 0 1-2.8-2.1A6 6 0 0 1 3 9V6h4V3Zm0 5H5v1a4 4 0 0 0 2.7 3.8A8 8 0 0 1 7 8Zm10 0a8 8 0 0 1-.7 4.8A4 4 0 0 0 19 9V8h-2Z"
		/>
	),
	music: <path d="M14 3v10.2a4 4 0 1 1-2-3.5V6.1l9-2.2v9.3a4 4 0 1 1-2-3.5V3l-5 1.2V3ZM8 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />,
	newspaper: (
		<path
			fillRule="evenodd"
			d="M4 3h16a2 2 0 0 1 2 2v15a1 1 0 0 1-1 1H4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm2 4v5h5V7H6Zm7 0v2h5V7h-5Zm0 4v2h5v-2h-5Zm-7 4v2h12v-2H6Z"
		/>
	),
	user: <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-5 0-9 2.5-9 5.5V21h18v-1.5c0-3-4-5.5-9-5.5Z" />,
	history: (
		<path
			fillRule="evenodd"
			d="M3 7V3l4 4-4 4V8.5A9 9 0 1 1 3.8 16h2.4A6.7 6.7 0 1 0 5.5 9H9V7H3Zm8 1h2v4.1l3 1.8-1 1.7-4-2.5V8Z"
		/>
	),
	playlist: (
		<path
			d="M3 4h12v2H3V4Zm0 5h12v2H3V9Zm0 5h7v2H3v-2Zm12-1.8v8.6l7-4.3-7-4.3Z"
		/>
	),
	video: <path d="M3 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2l5-3v16l-5-3v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5Z" />,
	clock: (
		<path
			fillRule="evenodd"
			d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15ZM11 6h2v5.4l3.5 2.1-1 1.7-4.5-2.7V6Z"
		/>
	),
	thumbsUp: <path d="M2 10h4v12H2V10Zm6 12V10l5-8 1.6 1.1c.7.5 1 1.4.8 2.2L14.5 9H20a2 2 0 0 1 2 2l-1.5 8.5a3 3 0 0 1-3 2.5H8Z" />,
	plusCircle: (
		<path
			fillRule="evenodd"
			d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM11 7h2v4h4v2h-4v4h-2v-4H7v-2h4V7Z"
		/>
	),
	settings: (
		<path
			fillRule="evenodd"
			d="m19.4 13 .1-1-.1-1 2-1.6-2-3.5-2.4 1a7 7 0 0 0-1.7-1L15 3h-6l-.4 2.9a7 7 0 0 0-1.7 1l-2.4-1-2 3.5 2 1.6-.1 1 .1 1-2 1.6 2 3.5 2.4-1a7 7 0 0 0 1.7 1L9 22h6l.4-2.9a7 7 0 0 0 1.7-1l2.4 1 2-3.5-2.1-1.6ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
		/>
	),
	question: (
		<path
			fillRule="evenodd"
			d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 3.5a4 4 0 0 0-4 4h2.4a1.6 1.6 0 1 1 2.7 1.2c-.8.7-2.3 1.6-2.3 3.8h2.4c0-1.1.7-1.7 1.7-2.6A3.8 3.8 0 0 0 12 5.5Zm-1.2 11v2.4h2.4v-2.4h-2.4Z"
		/>
	),
	flag: <path d="M5 2h2v2h12l-2 4 2 4H7v10H5V2Z" />,
	sun: <path d="M12 6.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6ZM11 1h2v3h-2V1Zm0 19h2v3h-2v-3ZM1 11h3v2H1v-2Zm19 0h3v2h-3v-2ZM3.5 4.9 4.9 3.5 7 5.6 5.6 7 3.5 4.9Zm13.5 13.5 1.4-1.4 2.1 2.1-1.4 1.4-2.1-2.1ZM19.1 3.5l1.4 1.4-2.1 2.1L17 5.6l2.1-2.1ZM5.6 17 7 18.4l-2.1 2.1-1.4-1.4L5.6 17Z" />,
	moon: <path d="M20.5 15.8A8.7 8.7 0 0 1 8.2 3.5 9.5 9.5 0 1 0 20.5 15.8Z" />,
	moonStars: <path d="M17.8 14.5A7.7 7.7 0 0 1 9.5 6.2 8.5 8.5 0 1 0 17.8 14.5ZM18 2l.8 2.2L21 5l-2.2.8L18 8l-.8-2.2L15 5l2.2-.8L18 2Zm3 8 .6 1.4L23 12l-1.4.6L21 14l-.6-1.4L19 12l1.4-.6L21 10Z" />,
	monitor: (
		<path
			fillRule="evenodd"
			d="M3 3h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7v2h3v2H7v-2h3v-2H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v12h18V5H3Z"
		/>
	),
	messageText: (
		<path
			fillRule="evenodd"
			d="M4 3h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-6 3V5a2 2 0 0 1 2-2Zm3 4v2h10V7H7Zm0 4v2h7v-2H7Z"
		/>
	),
	heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
	thumbsDown: <path d="M2 2h4v12H2V2Zm6 0v12l5 8 1.6-1.1c.7-.5 1-1.4.8-2.2l-.9-3.7H20a2 2 0 0 0 2-2L20.5 4.5a3 3 0 0 0-3-2.5H8Z" />,
	sparkles: <path d="m12 2 1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2Zm7 12 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 15l1.1 2.9L9 19l-2.9 1.1L5 23l-1.1-2.9L1 19l2.9-1.1L5 15Z" />,
	alert: (
		<path
			fillRule="evenodd"
			d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 4h2.4v7h-2.4V6Zm0 9h2.4v2.4h-2.4V15Z"
		/>
	),
	checkCircle: (
		<path
			fillRule="evenodd"
			d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2ZM10.7 16.6l-4-4 1.7-1.7 2.3 2.3 5.2-5.2 1.7 1.7-6.9 6.9Z"
		/>
	),
	messages: (
		<path
			fillRule="evenodd"
			d="M4 3h13a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H9l-5 3v-3a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm4 5v2h9V8H8Zm0 4v2h6v-2H8Z"
		/>
	),
} satisfies Record<string, ReactNode>;

function withIcon(Component: LucideIcon, solid?: ReactNode): Icon {
	return function UnifiedIcon({ weight, fill, ref, ...props }: IconProps) {
		const handleRef = (node: SVGSVGElement | null) => {
			normalizeSvgPaths(node);
			if (typeof ref === 'function') {
				ref(node);
			} else if (ref && typeof ref === 'object') {
				ref.current = node;
			}
		};

		if (weight === 'fill' && solid) {
			const { size = 24, ...svgProps } = props;

			return (
				<svg
					{...svgProps}
					ref={handleRef}
					width={size}
					height={size}
					viewBox="0 0 24 24"
					fill={fill ?? 'currentColor'}
					stroke="none"
					data-icon-variant="solid"
				>
					{solid}
				</svg>
			);
		}

		return (
			<Component
				{...props}
				ref={handleRef}
				strokeWidth={1.75}
				fill={fill ?? 'none'}
			/>
		);
	};
}

export const ArrowClockwiseIcon = withIcon(RefreshCw);
export const ArrowLeftIcon = withIcon(ArrowLeft);
export const ArrowSquareOutIcon = withIcon(ExternalLink);
export const ArrowUpRightIcon = withIcon(ArrowUpRight);
export const BellIcon = withIcon(Bell);
export const BookmarkSimpleIcon = withIcon(Bookmark);
export const CalendarBlankIcon = withIcon(CalendarDays);
export const CameraIcon = withIcon(Camera);
export const CaretDownIcon = withIcon(ChevronDown);
export const CaretLeftIcon = withIcon(ChevronLeft);
export const CaretRightIcon = withIcon(ChevronRight);
export const CaretUpIcon = withIcon(ChevronUp);
export const ChatCircleDotsIcon = withIcon(MessagesSquare, solidGeometry.messages);
export const ChatCircleIcon = withIcon(MessageCircle);
export const ChatsTeardropIcon = withIcon(MessagesSquare, solidGeometry.messages);
export const ChatTeardropTextIcon = withIcon(MessageSquareText, solidGeometry.messageText);
export const ChatTextIcon = withIcon(MessageSquareText, solidGeometry.messageText);
export const CheckCircleIcon = withIcon(CircleCheck, solidGeometry.checkCircle);
export const CheckIcon = withIcon(Check);
export const ClockCounterClockwiseIcon = withIcon(History, solidGeometry.history);
export const ClockIcon = withIcon(Clock, solidGeometry.clock);
export const CompassIcon = withIcon(Compass);
export const CopyIcon = withIcon(Copy);
export const DesktopIcon = withIcon(Monitor, solidGeometry.monitor);
export const DotsThreeIcon = withIcon(Ellipsis);
export const DotsThreeVerticalIcon = withIcon(EllipsisVertical);
export const EyeIcon = withIcon(Eye);
export const EyeSlashIcon = withIcon(EyeOff);
export const FeatherIcon = withIcon(Feather, solidGeometry.feather);
export const FilmStripIcon = withIcon(Film);
export const FireIcon = withIcon(Flame, solidGeometry.fire);
export const FlagIcon = withIcon(Flag, solidGeometry.flag);
export const GameControllerIcon = withIcon(Gamepad2, solidGeometry.gamepad);
export const GearIcon = withIcon(Settings, solidGeometry.settings);
export const GlobeIcon = withIcon(Globe2);
export const HashIcon = withIcon(Hash);
export const HeartIcon = withIcon(Heart, solidGeometry.heart);
export const HouseIcon = withIcon(House, solidGeometry.house);
export const ImageIcon = withIcon(Image);
export const ListIcon = withIcon(List);
export const LockIcon = withIcon(Lock);
export const LockKeyIcon = withIcon(KeyRound);
export const MagnifyingGlassIcon = withIcon(Search);
export const MenuIcon = withIcon(Menu);
export const MonitorPlayIcon = withIcon(MonitorPlay);
export const MoonIcon = withIcon(Moon, solidGeometry.moon);
export const MoonStarsIcon = withIcon(MoonStar, solidGeometry.moonStars);
export const MusicNotesIcon = withIcon(Music2, solidGeometry.music);
export const NewspaperIcon = withIcon(Newspaper, solidGeometry.newspaper);
export const PaletteIcon = withIcon(Palette);
export const PaperPlaneRightIcon = withIcon(Send);
export const PencilSimpleIcon = withIcon(Pencil);
export const PlayCircleIcon = withIcon(CirclePlay);
export const PlayIcon = withIcon(Play, solidGeometry.play);
export const PlaylistIcon = withIcon(ListVideo, solidGeometry.playlist);
export const PlusCircleIcon = withIcon(CirclePlus, solidGeometry.plusCircle);
export const PlusIcon = withIcon(Plus);
export const QuestionIcon = withIcon(CircleHelp, solidGeometry.question);
export const ShareNetworkIcon = withIcon(Share2);
export const SignInIcon = withIcon(LogIn);
export const SignOutIcon = withIcon(LogOut);
export const SparkleIcon = withIcon(Sparkles, solidGeometry.sparkles);
export const SubtitlesIcon = withIcon(Captions, solidGeometry.subtitles);
export const SunDimIcon = withIcon(Sun, solidGeometry.sun);
export const ThumbsDownIcon = withIcon(ThumbsDown, solidGeometry.thumbsDown);
export const ThumbsUpIcon = withIcon(ThumbsUp, solidGeometry.thumbsUp);
export const TrashIcon = withIcon(Trash2);
export const TrophyIcon = withIcon(Trophy, solidGeometry.trophy);
export const UploadSimpleIcon = withIcon(Upload);
export const UserCircleIcon = withIcon(UserRound);
export const UserIcon = withIcon(User, solidGeometry.user);
export const UserPlusIcon = withIcon(UserRoundPlus);
export const UsersIcon = withIcon(Users);
export const UsersThreeIcon = withIcon(UsersRound);
export const VideoCameraIcon = withIcon(Video, solidGeometry.video);
export const VideoIcon = withIcon(Video, solidGeometry.video);
export const WarningCircleIcon = withIcon(CircleAlert, solidGeometry.alert);
export const XIcon = withIcon(X);

type GoogleLogoIconProps = Omit<IconProps, 'weight' | 'strokeWidth' | 'fill'>;

export function GoogleLogoIcon({ size = 18, ...props }: GoogleLogoIconProps) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 48 48"
			width={size}
			height={size}
			fill="none"
			{...props}
		>
			<path
				fill="#4285F4"
				d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.9Z"
			/>
			<path
				fill="#34A853"
				d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5c-1.8 1.2-4.1 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.1H5.9v5.2A20 20 0 0 0 24 44Z"
			/>
			<path
				fill="#FBBC05"
				d="M12.8 28a12 12 0 0 1 0-7.6v-5.2H5.9a20 20 0 0 0 0 18Z"
			/>
			<path
				fill="#EA4335"
				d="M24 12.2c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.9 15.2l6.9 5.2c1.6-4.7 6-8.2 11.2-8.2Z"
			/>
		</svg>
	);
}
