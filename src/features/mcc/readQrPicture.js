import decodeQR from 'qr/decode.js';

// Phone screenshots are about this tall; anything bigger only takes longer
const MAX_SIDE = 3000;
// A small code on a big screen reads better enlarged, a blurry photo reads better reduced
const SCALES = [1, 2, 0.5];

const pixels = (bitmap, scale) => {
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff'; // behind a see-through picture
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    return context.getImageData(0, 0, width, height);
};

/**
 * The text of the QR code in a picture, or null when there is none. Reads it here in the browser:
 * the picture never leaves the page. Throws when the file isn't a picture the browser can open.
 */
export const readQrPicture = async (file) => {
    const bitmap = await createImageBitmap(file);
    try {
        const longest = Math.max(bitmap.width, bitmap.height);
        const tried = new Set();
        for (const wanted of SCALES) {
            const scale = Math.min(wanted, MAX_SIDE / longest);
            if (tried.has(scale)) continue;
            tried.add(scale);
            try {
                return decodeQR(pixels(bitmap, scale));
            } catch {
                // No code found at this size
            }
        }
        return null;
    } finally {
        bitmap.close();
    }
};
