"use client";

import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Paper, Typography } from '@mui/material';
import { QrCode2 } from '@mui/icons-material';
import Link from '@/shared/components/NextLink';
import { useAuth } from '@/core/providers/AuthContext';
import { REGIONS, useRegion } from '@/core/providers/RegionContext';
import { fetchMCC } from '@/core/services/api';
import { parsePaymentQr } from '../paymentQr';

// Unlike the site's other amounts, this one shows paise and cents: it's what will be paid.
// en-US writes "SGD 12.80", which can't be taken for US dollars.
const formatAmount = ({ amount, currency }) => {
    const minimumFractionDigits = Number.isInteger(amount) ? 0 : 2;
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
        minimumFractionDigits,
        maximumFractionDigits: 2,
        ...(currency && { style: 'currency', currency }),
    }).format(amount);
};

const bestCardPath = ({ mcc, amount, currency }) => {
    const params = new URLSearchParams({ mcc });
    // An amount without its currency could be read as another one
    if (amount && currency) {
        params.set('amount', amount);
        params.set('currency', currency);
    }
    return `/best-card?${params}`;
};

const firstPicture = (files) => [...(files ?? [])].find((file) => file.type.startsWith('image/'));

/**
 * Reads the merchant's category code from a picture of a payment QR: pasted anywhere on the page,
 * dropped here or chosen. Only the 4-digit code is ever sent, to look up its category name.
 */
const QrPictureReader = () => {
    const { user } = useAuth();
    const { region } = useRegion();
    const [isReading, setIsReading] = useState(false);
    const [isOver, setIsOver] = useState(false);
    const [message, setMessage] = useState('');
    const [merchant, setMerchant] = useState(null); // from parsePaymentQr, with an mcc
    const [category, setCategory] = useState(null); // { mcc, region, name }
    const inputRef = useRef(null);
    // Only the latest picture may change the page
    const latest = useRef(0);

    const read = async (file) => {
        const id = ++latest.current;
        setIsReading(true);
        setMessage('');
        setMerchant(null);
        let found = null;
        let problem = '';
        try {
            // Loaded on first use: most visitors only search by name
            const { readQrPicture } = await import('../readQrPicture');
            const text = await readQrPicture(file);
            found = text === null ? null : parsePaymentQr(text);
            if (text === null) problem = "We couldn't find a QR code in this picture. Try a sharper or closer one.";
            else if (!found) problem = "This isn't a payment QR code. UPI and Singapore payment codes work here.";
            else if (!found.mcc) problem = "This QR code has no merchant category code, so it isn't a merchant's code. It may belong to a person.";
        } catch {
            problem = "We couldn't open this file. Try a PNG or JPEG picture.";
        }
        if (id !== latest.current) return;
        setIsReading(false);
        setMessage(problem);
        if (!problem) setMerchant(found);
    };
    const readRef = useRef(read);
    readRef.current = read;

    useEffect(() => {
        // Text pasted into the search box has no picture and goes there as usual
        const handlePaste = (event) => {
            const picture = firstPicture(event.clipboardData?.files);
            if (!picture) return;
            event.preventDefault();
            readRef.current(picture);
        };
        document.addEventListener('paste', handlePaste);
        return () => document.removeEventListener('paste', handlePaste);
    }, []);

    const mcc = merchant?.mcc;
    useEffect(() => {
        if (!mcc || !user || !region) return undefined;
        const controller = new AbortController();
        fetchMCC(mcc, controller.signal).then(
            (options) => {
                const match = Array.isArray(options) && options.find((option) => option.mcc === mcc);
                if (match && !controller.signal.aborted) setCategory({ mcc, region, name: match.name });
            },
            () => {} // the code itself is what matters
        );
        return () => controller.abort();
    }, [mcc, user, region]);
    const categoryName = category?.mcc === mcc && category?.region === region ? category?.name : null;

    const handleDrop = (event) => {
        event.preventDefault();
        setIsOver(false);
        const file = firstPicture(event.dataTransfer.files);
        if (file) {
            read(file);
        } else {
            latest.current += 1;
            setIsReading(false);
            setMerchant(null);
            setMessage('Drop a picture file, such as a screenshot.');
        }
    };

    const otherCountry = merchant?.country && region && merchant.country !== region ? merchant.country : null;

    return (
        <Paper
            component="section"
            aria-labelledby="qr-picture-title"
            variant="outlined"
            onDragOver={(event) => {
                event.preventDefault(); // or the browser opens the picture instead
                setIsOver(true);
            }}
            onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setIsOver(false);
            }}
            onDrop={handleDrop}
            // The merchant can be a person's name: keep it out of Clarity's recordings
            data-clarity-mask="true"
            sx={{
                p: { xs: 2, sm: 3 },
                mb: 3,
                borderRadius: 2,
                borderStyle: 'dashed',
                borderColor: isOver ? 'primary.main' : 'divider',
                bgcolor: isOver ? 'action.hover' : 'background.paper',
            }}
        >
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
                <QrCode2 color="primary" sx={{ fontSize: 40 }} />
                <Box sx={{ flex: '1 1 260px' }}>
                    <Typography id="qr-picture-title" component="h2" variant="subtitle1" sx={{ fontWeight: 700 }}>
                        Have a payment QR code?
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        Paste, drop or choose a screenshot of it to see its category code. The picture stays on your device.
                    </Typography>
                </Box>
                <Button variant="outlined" loading={isReading} onClick={() => inputRef.current?.click()}>
                    Choose picture
                </Button>
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    hidden
                    aria-label="Picture of a payment QR code"
                    onChange={(event) => {
                        const [file] = event.target.files;
                        event.target.value = ''; // so the same picture can be chosen again
                        if (file) read(file);
                    }}
                />
            </Box>

            {/* Always there, so screen readers announce what appears in it */}
            <Box role="status">
                {message && <Alert severity="warning" sx={{ mt: 2 }}>{message}</Alert>}
                {merchant && (
                    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                        <Typography variant="h6" component="p">{merchant.name ?? 'Merchant'}</Typography>
                        <Typography>
                            Category code: <strong>{merchant.mcc}</strong>
                            {categoryName && ` (${categoryName})`}
                        </Typography>
                        {merchant.amount && <Typography>Amount: {formatAmount(merchant)}</Typography>}
                    </Box>
                )}
            </Box>
            {merchant && (
                <Box sx={{ mt: 2 }}>
                    {otherCountry && (
                        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
                            This code is from {REGIONS[otherCountry] ?? 'another country'}, and Best Card compares your cards for {REGIONS[region] ?? region}.
                        </Typography>
                    )}
                    <Button variant="contained" component={Link} href={bestCardPath(merchant)}>
                        Find my best card
                    </Button>
                </Box>
            )}
        </Paper>
    );
};

export default QrPictureReader;
