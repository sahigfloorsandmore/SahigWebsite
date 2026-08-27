import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import Script from "next/script";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://sahig.ca"),
  title: {
    default: "Sahig Floors and More | Premium Flooring & Renovation in Abbotsford, BC",
    template: "%s | Sahig Floors and More"
  },
  description: "Professional flooring installation, renovation, remodelling, design & build, mechanical, and landscaping services across Metro Vancouver and the Fraser Valley by Sahig.",
  keywords: [
    "flooring installation", "hardwood floors", "LVP flooring", "tile installation", "renovation",
    "remodelling", "design and build", "mechanical", "landscaping", "Abbotsford", "Vancouver",
    "Surrey", "Burnaby", "Richmond", "Langley", "Coquitlam", "Lower Mainland", "Fraser Valley", "Sahig"
  ],
  authors: [{ name: "Sahig" }],
  creator: "Sahig",
  publisher: "Sahig Floors and More",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: "https://sahig.ca",
    siteName: "Sahig Floors and More",
    title: "Sahig Floors and More | Premium Flooring & Renovation in Metro Vancouver & Fraser Valley",
    description: "Professional flooring, renovation, remodelling, design & build, mechanical, and landscaping services in Metro Vancouver and the Fraser Valley.",
    images: [
      {
        url: "/images/branding/og-image.png",
        width: 1200,
        height: 630,
        alt: "Sahig Floors and More - Premium Flooring & Renovation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sahig Floors and More | Premium Flooring & Renovation",
    description: "Professional flooring, renovation, remodelling, design & build, mechanical, and landscaping in BC.",
    images: ["/images/branding/og-image.png"],
  },
  alternates: {
    canonical: "https://sahig.ca",
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

const serviceCities = [
  "Vancouver", "Burnaby", "Surrey", "White Rock", "Richmond", "Delta",
  "North Vancouver", "West Vancouver", "Coquitlam", "Port Coquitlam",
  "Port Moody", "New Westminster", "Langley", "Abbotsford", "Maple Ridge",
  "Pitt Meadows", "Mission", "Chilliwack"
];

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "name": "Sahig Floors and More",
  "url": "https://sahig.ca",
  "telephone": "+1-778-956-7287",
  "description": "Professional flooring, renovation, remodelling, design & build, mechanical, and landscaping contracting services across Metro Vancouver and the Fraser Valley.",
  "address": {
    "@type": "PostalAddress",
    "addressLocality": "Abbotsford",
    "addressRegion": "BC",
    "addressCountry": "CA"
  },
  "areaServed": serviceCities.map(city => ({
    "@type": "AdministrativeArea",
    "name": `${city}, BC`
  })),
  "sameAs": ["https://www.google.com/maps"],
  "priceRange": "$$",
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "Sahig Contracting Services",
    "itemListElement": [
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Hardwood & LVP Flooring Installation" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Custom Tile & Stone Installation" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Subfloor Levelling & Concrete Prep" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Full Home Renovations & Suite Conversions" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Kitchen & Bathroom Remodelling" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Design and Build Architectural Planning" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Mechanical & Hydronic Radiant Heating" }},
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Landscaping, Hardscaping & Drainage" }}
    ]
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://img.logo.dev" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                window.addEventListener('error', function(e) {
                  var isChunkError = e && (
                    (e.message && (e.message.indexOf('Loading chunk') !== -1 || e.message.indexOf('Failed to load resource') !== -1)) ||
                    (e.target && e.target.tagName === 'SCRIPT' && e.target.src && e.target.src.indexOf('/_next/static/') !== -1)
                  );
                  if (isChunkError) {
                    var retryKey = 'chunk_reload_' + (e.target && e.target.src ? e.target.src : 'failed');
                    if (!sessionStorage.getItem(retryKey)) {
                      sessionStorage.setItem(retryKey, 'true');
                      window.location.reload();
                    }
                  }
                }, true);
              })();
            `
          }}
        />
      </head>
      <body>
        {children}
        <Script
          id="local-business-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
      </body>
    </html>
  );
}
