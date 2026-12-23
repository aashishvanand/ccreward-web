import { commonMetadata } from "./metadataConfig";

export function generateMetadata({
    title = commonMetadata.defaultTitle,
    description = commonMetadata.defaultDescription,
    path = "",
    alternateLanguages = null,
}) {
    const url = `${commonMetadata.baseUrl}${path}`;

    const alternates = { canonical: url };
    if (alternateLanguages) {
        alternates.languages = alternateLanguages;
    }

    const metadata = {
        title,
        description,
        openGraph: {
            title,
            description,
            url,
            siteName: "ccreward",
            type: "website",
            images: [{
                url: commonMetadata.defaultOgImage,
                width: 1200,
                height: 630,
                type: "image/png",
            }],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [commonMetadata.defaultOgImage],
        },
        alternates,
        keywords: commonMetadata.keywords,
        applicationName: "ccreward",
        appleWebApp: {
            title: "ccreward",
            statusBarStyle: "default",
        },
        formatDetection: {
            telephone: false,
        },
        itunes: {
            appId: commonMetadata.appInfo.iosAppId,
        },
        verification: {
            other: {
                "google-adsense-account": "ca-pub-3745126880980552",
            },
        }
    };

    return metadata;
}