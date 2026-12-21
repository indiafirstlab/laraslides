import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function QrCode({ value }: { value: string }) {
    const [image, setImage] = useState<string | null>(null);

    useEffect(() => {
        let isCurrent = true;

        void QRCode.toDataURL(value, {
            margin: 0,
            width: 640,
            color: { dark: '#131c36', light: '#ffffff' },
        }).then((url) => {
            if (isCurrent) {
                setImage(url);
            }
        });

        return () => {
            isCurrent = false;
        };
    }, [value]);

    return image ? (
        <img
            className="aspect-square w-full"
            src={image}
            alt="QR code that opens the remote on your phone"
        />
    ) : (
        <div className="aspect-square w-full" />
    );
}
