import type { ComponentType } from 'react';
import type {
	Icon as PhosphorIconComponent,
	IconProps as PhosphorIconProps,
} from '@phosphor-icons/react';

import { ArrowClockwiseIcon as ArrowClockwise } from '@phosphor-icons/react/dist/csr/ArrowClockwise';
import { ArrowLeftIcon as ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { ArrowSquareOutIcon as ArrowSquareOut } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { ArrowUpRightIcon as ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight';
import { BellIcon as Bell } from '@phosphor-icons/react/dist/csr/Bell';
import { BookmarkSimpleIcon as BookmarkSimple } from '@phosphor-icons/react/dist/csr/BookmarkSimple';
import { CalendarBlankIcon as CalendarBlank } from '@phosphor-icons/react/dist/csr/CalendarBlank';
import { CameraIcon as Camera } from '@phosphor-icons/react/dist/csr/Camera';
import { CaretDownIcon as CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretLeftIcon as CaretLeft } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon as CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { CaretUpIcon as CaretUp } from '@phosphor-icons/react/dist/csr/CaretUp';
import { ChatCircleDotsIcon as ChatCircleDots } from '@phosphor-icons/react/dist/csr/ChatCircleDots';
import { ChatCircleIcon as ChatCircle } from '@phosphor-icons/react/dist/csr/ChatCircle';
import { ChatsTeardropIcon as ChatsTeardrop } from '@phosphor-icons/react/dist/csr/ChatsTeardrop';
import { ChatTeardropTextIcon as ChatTeardropText } from '@phosphor-icons/react/dist/csr/ChatTeardropText';
import { ChatTextIcon as ChatText } from '@phosphor-icons/react/dist/csr/ChatText';
import { CheckCircleIcon as CheckCircle } from '@phosphor-icons/react/dist/csr/CheckCircle';
import { CheckIcon as Check } from '@phosphor-icons/react/dist/csr/Check';
import { ClockCounterClockwiseIcon as ClockCounterClockwise } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise';
import { ClockIcon as Clock } from '@phosphor-icons/react/dist/csr/Clock';
import { CompassIcon as Compass } from '@phosphor-icons/react/dist/csr/Compass';
import { CopyIcon as Copy } from '@phosphor-icons/react/dist/csr/Copy';
import { DesktopIcon as Desktop } from '@phosphor-icons/react/dist/csr/Desktop';
import { DotsSixVerticalIcon as DotsSixVertical } from '@phosphor-icons/react/dist/csr/DotsSixVertical';
import { DotsThreeIcon as DotsThree } from '@phosphor-icons/react/dist/csr/DotsThree';
import { DotsThreeVerticalIcon as DotsThreeVertical } from '@phosphor-icons/react/dist/csr/DotsThreeVertical';
import { EyeIcon as Eye } from '@phosphor-icons/react/dist/csr/Eye';
import { EyeSlashIcon as EyeSlash } from '@phosphor-icons/react/dist/csr/EyeSlash';
import { FastForwardIcon as FastForward } from '@phosphor-icons/react/dist/csr/FastForward';
import { FeatherIcon as Feather } from '@phosphor-icons/react/dist/csr/Feather';
import { FilmStripIcon as FilmStrip } from '@phosphor-icons/react/dist/csr/FilmStrip';
import { FireIcon as Fire } from '@phosphor-icons/react/dist/csr/Fire';
import { FlagIcon as Flag } from '@phosphor-icons/react/dist/csr/Flag';
import { GameControllerIcon as GameController } from '@phosphor-icons/react/dist/csr/GameController';
import { GearIcon as Gear } from '@phosphor-icons/react/dist/csr/Gear';
import { GlobeIcon as Globe } from '@phosphor-icons/react/dist/csr/Globe';
import { HashIcon as Hash } from '@phosphor-icons/react/dist/csr/Hash';
import { HeartIcon as Heart } from '@phosphor-icons/react/dist/csr/Heart';
import { HouseIcon as House } from '@phosphor-icons/react/dist/csr/House';
import { ImageIcon as Image } from '@phosphor-icons/react/dist/csr/Image';
import { ListIcon as List } from '@phosphor-icons/react/dist/csr/List';
import { LockIcon as Lock } from '@phosphor-icons/react/dist/csr/Lock';
import { KeyIcon as Key } from '@phosphor-icons/react/dist/csr/Key';
import { MagnifyingGlassIcon as MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { MonitorPlayIcon as MonitorPlay } from '@phosphor-icons/react/dist/csr/MonitorPlay';
import { MoonIcon as Moon } from '@phosphor-icons/react/dist/csr/Moon';
import { MoonStarsIcon as MoonStars } from '@phosphor-icons/react/dist/csr/MoonStars';
import { MusicNotesIcon as MusicNotes } from '@phosphor-icons/react/dist/csr/MusicNotes';
import { NewspaperIcon as Newspaper } from '@phosphor-icons/react/dist/csr/Newspaper';
import { PaletteIcon as Palette } from '@phosphor-icons/react/dist/csr/Palette';
import { PaperPlaneRightIcon as PaperPlaneRight } from '@phosphor-icons/react/dist/csr/PaperPlaneRight';
import { PencilSimpleIcon as PencilSimple } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { PlayCircleIcon as PlayCircle } from '@phosphor-icons/react/dist/csr/PlayCircle';
import { PlayIcon as Play } from '@phosphor-icons/react/dist/csr/Play';
import { PlaylistIcon as Playlist } from '@phosphor-icons/react/dist/csr/Playlist';
import { PlusCircleIcon as PlusCircle } from '@phosphor-icons/react/dist/csr/PlusCircle';
import { PlusIcon as Plus } from '@phosphor-icons/react/dist/csr/Plus';
import { QuestionIcon as Question } from '@phosphor-icons/react/dist/csr/Question';
import { RewindIcon as Rewind } from '@phosphor-icons/react/dist/csr/Rewind';
import { ShareNetworkIcon as ShareNetwork } from '@phosphor-icons/react/dist/csr/ShareNetwork';
import { SignInIcon as SignIn } from '@phosphor-icons/react/dist/csr/SignIn';
import { SignOutIcon as SignOut } from '@phosphor-icons/react/dist/csr/SignOut';
import { SparkleIcon as Sparkle } from '@phosphor-icons/react/dist/csr/Sparkle';
import { SubtitlesIcon as Subtitles } from '@phosphor-icons/react/dist/csr/Subtitles';
import { SunDimIcon as SunDim } from '@phosphor-icons/react/dist/csr/SunDim';
import { ThumbsDownIcon as ThumbsDown } from '@phosphor-icons/react/dist/csr/ThumbsDown';
import { ThumbsUpIcon as ThumbsUp } from '@phosphor-icons/react/dist/csr/ThumbsUp';
import { TrashIcon as Trash } from '@phosphor-icons/react/dist/csr/Trash';
import { TrophyIcon as Trophy } from '@phosphor-icons/react/dist/csr/Trophy';
import { UploadSimpleIcon as UploadSimple } from '@phosphor-icons/react/dist/csr/UploadSimple';
import { UserCircleIcon as UserCircle } from '@phosphor-icons/react/dist/csr/UserCircle';
import { UserIcon as User } from '@phosphor-icons/react/dist/csr/User';
import { UserPlusIcon as UserPlus } from '@phosphor-icons/react/dist/csr/UserPlus';
import { UsersIcon as Users } from '@phosphor-icons/react/dist/csr/Users';
import { UsersThreeIcon as UsersThree } from '@phosphor-icons/react/dist/csr/UsersThree';
import { VideoCameraIcon as VideoCamera } from '@phosphor-icons/react/dist/csr/VideoCamera';
import { VideoIcon as Video } from '@phosphor-icons/react/dist/csr/Video';
import { WarningCircleIcon as WarningCircle } from '@phosphor-icons/react/dist/csr/WarningCircle';
import { XIcon as X } from '@phosphor-icons/react/dist/csr/X';

export type IconWeight = 'regular' | 'fill';
export type IconSize = 14 | 16 | 18 | 20 | 24 | 40;
export type IconProps = Omit<PhosphorIconProps, 'size' | 'weight'> & {
	size?: IconSize;
	weight?: IconWeight;
};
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

function withIcon(Component: PhosphorIconComponent): Icon {
	return function UnifiedIcon({
		weight = 'regular',
		size = 24,
		ref,
		...props
	}: IconProps) {
		const handleRef = (node: SVGSVGElement | null) => {
			normalizeSvgPaths(node);
			if (typeof ref === 'function') {
				ref(node);
			} else if (ref && typeof ref === 'object') {
				ref.current = node;
			}
		};

		return (
			<Component
				{...props}
				ref={handleRef}
				size={size}
				weight={weight}
				data-icon-weight={weight}
			/>
		);
	};
}

export const ArrowClockwiseIcon = withIcon(ArrowClockwise);
export const ArrowLeftIcon = withIcon(ArrowLeft);
export const ArrowSquareOutIcon = withIcon(ArrowSquareOut);
export const ArrowUpRightIcon = withIcon(ArrowUpRight);
export const BellIcon = withIcon(Bell);
export const BookmarkSimpleIcon = withIcon(BookmarkSimple);
export const CalendarBlankIcon = withIcon(CalendarBlank);
export const CameraIcon = withIcon(Camera);
export const CaretDownIcon = withIcon(CaretDown);
export const CaretLeftIcon = withIcon(CaretLeft);
export const CaretRightIcon = withIcon(CaretRight);
export const CaretUpIcon = withIcon(CaretUp);
export const ChatCircleDotsIcon = withIcon(ChatCircleDots);
export const ChatCircleIcon = withIcon(ChatCircle);
export const ChatsTeardropIcon = withIcon(ChatsTeardrop);
export const ChatTeardropTextIcon = withIcon(ChatTeardropText);
export const ChatTextIcon = withIcon(ChatText);
export const CheckCircleIcon = withIcon(CheckCircle);
export const CheckIcon = withIcon(Check);
export const ClockCounterClockwiseIcon = withIcon(ClockCounterClockwise);
export const ClockIcon = withIcon(Clock);
export const CompassIcon = withIcon(Compass);
export const CopyIcon = withIcon(Copy);
export const DesktopIcon = withIcon(Desktop);
export const DotsSixVerticalIcon = withIcon(DotsSixVertical);
export const DotsThreeIcon = withIcon(DotsThree);
export const DotsThreeVerticalIcon = withIcon(DotsThreeVertical);
export const EyeIcon = withIcon(Eye);
export const EyeSlashIcon = withIcon(EyeSlash);
export const FastForwardIcon = withIcon(FastForward);
export const FeatherIcon = withIcon(Feather);
export const FilmStripIcon = withIcon(FilmStrip);
export const FireIcon = withIcon(Fire);
export const FlagIcon = withIcon(Flag);
export const GameControllerIcon = withIcon(GameController);
export const GearIcon = withIcon(Gear);
export const GlobeIcon = withIcon(Globe);
export const HashIcon = withIcon(Hash);
export const HeartIcon = withIcon(Heart);
export const HouseIcon = withIcon(House);
export const ImageIcon = withIcon(Image);
export const ListIcon = withIcon(List);
export const LockIcon = withIcon(Lock);
export const LockKeyIcon = withIcon(Key);
export const MagnifyingGlassIcon = withIcon(MagnifyingGlass);
export const MenuIcon = withIcon(List);
export const MonitorPlayIcon = withIcon(MonitorPlay);
export const MoonIcon = withIcon(Moon);
export const MoonStarsIcon = withIcon(MoonStars);
export const MusicNotesIcon = withIcon(MusicNotes);
export const NewspaperIcon = withIcon(Newspaper);
export const PaletteIcon = withIcon(Palette);
export const PaperPlaneRightIcon = withIcon(PaperPlaneRight);
export const PencilSimpleIcon = withIcon(PencilSimple);
export const PlayCircleIcon = withIcon(PlayCircle);
export const PlayIcon = withIcon(Play);
export const PlaylistIcon = withIcon(Playlist);
export const PlusCircleIcon = withIcon(PlusCircle);
export const PlusIcon = withIcon(Plus);
export const QuestionIcon = withIcon(Question);
export const RewindIcon = withIcon(Rewind);
export const ShareNetworkIcon = withIcon(ShareNetwork);
export const SignInIcon = withIcon(SignIn);
export const SignOutIcon = withIcon(SignOut);
export const SparkleIcon = withIcon(Sparkle);
export const SubtitlesIcon = withIcon(Subtitles);
export const SunDimIcon = withIcon(SunDim);
export const ThumbsDownIcon = withIcon(ThumbsDown);
export const ThumbsUpIcon = withIcon(ThumbsUp);
export const TrashIcon = withIcon(Trash);
export const TrophyIcon = withIcon(Trophy);
export const UploadSimpleIcon = withIcon(UploadSimple);
export const UserCircleIcon = withIcon(UserCircle);
export const UserIcon = withIcon(User);
export const UserPlusIcon = withIcon(UserPlus);
export const UsersIcon = withIcon(Users);
export const UsersThreeIcon = withIcon(UsersThree);
export const VideoCameraIcon = withIcon(VideoCamera);
export const VideoIcon = withIcon(Video);
export const WarningCircleIcon = withIcon(WarningCircle);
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
