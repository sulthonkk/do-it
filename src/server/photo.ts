import { Buffer } from "node:buffer";
import { decode, encode } from "jpeg-js";
export const sanitizePhoto = (source: string) => {
	if (typeof source !== "string" || source.length > 1_200_000) {
		throw new Error("Invalid photo size.");
	}
	const bytes = Buffer.from(source, "base64");
	if (bytes[0] !== 255 || bytes[1] !== 216) {
		throw new Error("Invalid JPEG.");
	}
	const { data, width, height } = decode(bytes, {
		useTArray: true,
		tolerantDecoding: false,
		maxMemoryUsageInMB: 32,
		maxResolutionInMP: 1,
	});
	if (width > 960 || height > 960) {
		throw new Error("Photo dimensions too large.");
	}
	return encode({ data, width, height }, 82).data.toString("base64");
};

export const selectPrivatePhoto =
	"SELECT jpeg FROM private_images WHERE user_id=? AND id=?";
