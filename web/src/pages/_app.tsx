import type { AppProps } from "next/app";
import Head from "next/head";
import "@/styles/globals.css";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content="#03c75a" />
        <link rel="manifest" href="/manifest.json" />
        <title>그라시움워치 | 고덕그라시움 시세 추적</title>
      </Head>
      <Component {...pageProps} />
    </>
  );
}
