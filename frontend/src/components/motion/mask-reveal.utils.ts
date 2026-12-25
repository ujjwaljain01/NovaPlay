export type MaskRevealDirection = 'up' | 'down' | 'left' | 'right' | 'center';

export function getMaskClipPath(
	direction: MaskRevealDirection,
	revealed: boolean,
): string {
	if (revealed) {
		return 'inset(0% 0% 0% 0%)';
	}
	switch (direction) {
		case 'down':
			return 'inset(0% 0% 100% 0%)';
		case 'left':
			return 'inset(0% 0% 0% 100%)';
		case 'right':
			return 'inset(0% 100% 0% 0%)';
		case 'center':
			return 'inset(50% 0% 50% 0%)';
		case 'up':
		default:
			return 'inset(100% 0% 0% 0%)';
	}
}
