import { listTelegramBotGrants } from '@/core/services/mcpApi';
import { notifyTelegramBotConnected, notifyTelegramBotWaitEnded } from '@/core/utils/events';

const CHECK_EVERY_MS = 10 * 1000;
const GIVE_UP_AFTER_MS = 5 * 60 * 1000;

let current = null; // the wait in progress: { uid, stop }

/**
 * Connecting the bot finishes in Telegram, and the new connection can take about a minute to be
 * listed. Call this when they leave to connect: it keeps checking while this page is visible, which
 * it stays when Telegram is open beside it, then tells the page through onTelegramBotConnected, or
 * onTelegramBotWaitEnded when it gives up.
 */
export const waitForTelegramBot = (uid) => {
    current?.stop();
    const until = Date.now() + GIVE_UP_AFTER_MS;
    let checking = false;

    const giveUp = () => {
        wait.stop();
        notifyTelegramBotWaitEnded();
    };

    const check = async () => {
        if (Date.now() > until) return giveUp();
        if (checking || document.visibilityState !== 'visible') return;
        checking = true;
        try {
            const grants = await listTelegramBotGrants();
            if (current !== wait) return;
            if (grants === null) return giveUp(); // not available on this API
            if (grants.length) {
                wait.stop();
                notifyTelegramBotConnected({ uid, grants });
            }
        } catch {
            // Try again at the next check
        } finally {
            checking = false;
        }
    };

    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    const wait = {
        uid,
        stop: () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', check);
            if (current === wait) current = null;
        },
    };
    current = wait;
};

/** Ends a wait that another account started, so its result can't show up in this one */
export const stopWaitingForOthers = (uid) => {
    if (current && current.uid !== uid) current.stop();
};
