// src/instrumentation-client.js
// Firebase Crashlytics for web is a preview release. Next.js runs this file in
// the browser before hydration, so the SDK registers its global `error` and
// `unhandledrejection` listeners before any application code executes.
import { getCrashlytics } from 'firebase/crashlytics';
import { firebaseApp } from '@/firebase';

const appVersion = process.env.NEXT_PUBLIC_APP_VERSION;

getCrashlytics(firebaseApp, appVersion ? { appVersion } : undefined);
