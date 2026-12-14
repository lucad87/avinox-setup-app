/* SEO surface: what a crawler reads before it runs any JavaScript.
   These assertions are about the HTML served, not about the UI. */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { app } from './server';

const SITE = 'https://avinox-calculator.lucad.cloud';

let server: Server;
let baseUrl: string;

before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
    server.close();
});

const get = (path: string, init: RequestInit = {}) => fetch(baseUrl + path, init);

async function jsonLd(path: string) {
    const html = await (await get(path)).text();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(blocks.length > 0, `no JSON-LD in ${path}`);
    const graphs = blocks.map((block) => JSON.parse(block[1]));
    const nodes: Record<string, any>[] = [];
    for (const graph of graphs) {
        if (Array.isArray(graph['@graph'])) nodes.push(...graph['@graph']);
        else nodes.push(graph);
    }
    return { nodes, html };
}

test('the landing page has a keyword title, a canonical and a robots meta', async () => {
    const html = await (await get('/')).text();

    assert.match(html, /<title>Avinox Calc — DJI Avinox Setup Calculator for M2, M2S &amp; M1<\/title>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/avinox-calculator\.lucad\.cloud\/">/);
    assert.match(html, /<meta name="robots" content="index, follow/);
    assert.match(html, /<meta name="description" content="Avinox Calc: free DJI Avinox setup calculator/);
});

function countH1(html: string) {
    /* Comments may quote markup; only real tags count. */
    return (html.replace(/<!--[\s\S]*?-->/g, '').match(/<h1[\s>]/g) ?? []).length;
}

test('the landing page has exactly one h1 and it is the brand heading', async () => {
    const html = await (await get('/')).text();

    assert.equal(countH1(html), 1);
    assert.match(html, /<h1 class="brand">/);
    // The heading must carry text, not only images.
    assert.match(html, /<h1 class="brand">[\s\S]*?<span class="sr-only">Avinox Calc — DJI Avinox setup calculator[\s\S]*?<\/h1>/);
});

test('the landing page declares the web app as structured data', async () => {
    const { nodes } = await jsonLd('/');
    const types = nodes.map((node) => node['@type']);

    assert.ok(types.includes('WebApplication'));
    assert.ok(types.includes('WebSite'));

    const webApp = nodes.find((node) => node['@type'] === 'WebApplication');
    assert.equal(webApp?.url, `${SITE}/`);
    assert.equal(webApp?.isAccessibleForFree, true);
    assert.ok(Array.isArray(webApp?.featureList) && webApp.featureList.length > 0);
});

function plainText(fragment: string) {
    /* Text a visitor reads: tags stripped, common entities decoded, spacing collapsed. */
    return fragment
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

test('the guide marks up the FAQ it actually shows', async () => {
    const { nodes, html } = await jsonLd('/welcome');
    const faq = nodes.find((node) => node['@type'] === 'FAQPage');

    assert.ok(faq, 'no FAQPage node');
    const questions: { name: string; acceptedAnswer: { text: string } }[] = faq.mainEntity;
    assert.equal(questions.length, 5);

    /* Structured data must describe exactly the visible questions and answers:
       same order, same words (HTML markup aside). A mismatch -- stale copy,
       cloud wording on the public base, paraphrased answers -- fails here. */
    const visible = [...html.matchAll(/<details class="card l-qa"[^>]*>([\s\S]*?)<\/details>/g)].map((match) => {
        const block = match[1];
        const summary = block.match(/<summary>([\s\S]*?)<\/summary>/);
        const answer = block.match(/<p>([\s\S]*?)<\/p>/);
        assert.ok(summary && answer, 'each FAQ entry needs a summary and a paragraph');
        return { name: plainText(summary[1]), text: plainText(answer[1]) };
    });
    const structured = questions.map((question) => ({
        name: question.name,
        text: question.acceptedAnswer.text,
    }));
    assert.deepEqual(structured, visible);
});

test('the guide is canonical, indexable and one page', async () => {
    const html = await (await get('/welcome')).text();

    assert.match(html, /<link rel="canonical" href="https:\/\/avinox-calculator\.lucad\.cloud\/welcome">/);
    assert.match(html, /<meta name="robots" content="index, follow/);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1);
    assert.doesNotMatch(html, /M1 is not supported/i);
    assert.match(html, /Avinox M2S, M2 and M1/);
});

test('the .html paths redirect to the canonical ones', async () => {
    const index = await get('/index.html', { redirect: 'manual' });
    assert.equal(index.status, 301);
    assert.equal(index.headers.get('location'), '/');

    const welcome = await get('/welcome.html', { redirect: 'manual' });
    assert.equal(welcome.status, 301);
    assert.equal(welcome.headers.get('location'), '/welcome');
});

test('robots.txt points at the sitemap and leaves the API fetchable', async () => {
    const res = await get('/robots.txt');
    const body = await res.text();

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/plain/);
    assert.match(body, /^User-agent: \*/m);
    assert.match(body, /^Allow: \/$/m);
    /* The API stays crawlable so a crawler can see its X-Robots-Tag: noindex.
       Blocking it in robots.txt would hide the directive instead. */
    assert.doesNotMatch(body, /^Disallow:/m);
    assert.match(body, new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, 'm'));
});

test('the sitemap lists both indexable pages and nothing else', async () => {
    const res = await get('/sitemap.xml');
    const body = await res.text();

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /xml/);
    assert.match(body, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);

    const locations = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(locations.sort(), [`${SITE}/`, `${SITE}/welcome`]);
});

test('API responses are noindex but still reachable', async () => {
    const res = await get('/api/version');

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('the server does not advertise its framework', async () => {
    const res = await get('/');
    assert.equal(res.headers.get('x-powered-by'), null);
});

test('HTML is cacheable by the CDN with a short, revalidated window', async () => {
    const res = await get('/');
    const cache = res.headers.get('cache-control') ?? '';

    assert.match(cache, /s-maxage=\d+/);
    assert.match(cache, /stale-while-revalidate/);
});
