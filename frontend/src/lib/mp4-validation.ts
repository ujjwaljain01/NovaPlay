const FTYP_MAGIC = [0x66, 0x74, 0x79, 0x70] as const; // "ftyp"
const QUICKTIME_BRAND = 'qt  ';

export interface Mp4ValidationResult {
	valid: boolean;
	reason?: string;
}

/**
 * Checks whether the first 12 bytes of a buffer contain an ISO BMFF MP4 `ftyp` header
 * (size >= 12, bytes 4..7 === "ftyp", printable non-QuickTime major brand in bytes 8..11).
 */
export const hasValidMp4FtypBytes = (bytes: Uint8Array): boolean => {
	if (!(bytes instanceof Uint8Array) || bytes.byteLength < 12) {
		return false;
	}

	const boxSize =
		((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
	if (boxSize < 12) {
		return false;
	}

	for (let i = 0; i < FTYP_MAGIC.length; i += 1) {
		if (bytes[4 + i] !== FTYP_MAGIC[i]) {
			return false;
		}
	}

	let brand = '';
	for (let i = 8; i < 12; i += 1) {
		const code = bytes[i];
		if (code < 0x20 || code > 0x7e) {
			return false;
		}
		brand += String.fromCharCode(code);
	}

	return brand !== QUICKTIME_BRAND;
};

/**
 * Reads the first 12 bytes of a Blob/File and validates its MP4 `ftyp` header
 * before requesting any presigned upload URL.
 */
export const validateMp4Header = async (
	file: Blob,
): Promise<Mp4ValidationResult> => {
	if (!file || typeof file.slice !== 'function') {
		return {
			valid: false,
			reason: 'Please select a valid MP4 video file.',
		};
	}

	try {
		const buffer = await file.slice(0, 12).arrayBuffer();
		const bytes = new Uint8Array(buffer);
		if (!hasValidMp4FtypBytes(bytes)) {
			return {
				valid: false,
				reason:
					'Invalid MP4 file header. Only genuine MP4 (ISO BMFF) video files are supported.',
			};
		}
		return { valid: true };
	} catch {
		return {
			valid: false,
			reason: 'Unable to read the selected MP4 file.',
		};
	}
};
