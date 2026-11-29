/**
 * Compare live WebMCP upstream signals to docs/webmcp-upstream-snapshot.json.
 *
 * Sources (no dedicated Google WebMCP RSS exists):
 * - Chrome Status feature API (milestones / OT / shipping)
 * - webmachinelearning/webmcp GitHub (spec commits)
 * - Chrome Developers blog Atom feed (entries mentioning WebMCP)
 *
 * Flags:
 *   --write          refresh snapshot on disk
 *   --report <path>  write a Markdown issue body (previous vs current)
 *   --json           dump { changed, current, previous }
 *
 * Exit 1 when changes detected without --write.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SNAPSHOT_PATH = join(ROOT, "docs", "webmcp-upstream-snapshot.json");

const CHROME_STATUS_URL =
	"https://chromestatus.com/api/v0/features/5117755740913664";
const WEBMCP_REPO = "webmachinelearning/webmcp";
const CHROME_BLOG_FEED = "https://developer.chrome.com/static/blog/feed.xml";

const write = process.argv.includes("--write");
const jsonOut = process.argv.includes("--json");
const reportIdx = process.argv.indexOf("--report");
const reportPath =
	reportIdx >= 0 ? process.argv[reportIdx + 1] : null;

function stripXssi(text) {
	return text.replace(/^\)\]\}'\n?/, "");
}

async function fetchJson(url) {
	const res = await fetch(url, {
		headers: {
			Accept: "application/json",
			"User-Agent": "ui5-webmcp-upstream-check",
		},
	});
	if (!res.ok) {
		throw new Error(`${url} → HTTP ${res.status}`);
	}
	const text = await res.text();
	return JSON.parse(stripXssi(text));
}

async function fetchText(url) {
	const res = await fetch(url, {
		headers: {
			Accept: "application/xml,text/xml,*/*",
			"User-Agent": "ui5-webmcp-upstream-check",
		},
	});
	if (!res.ok) {
		throw new Error(`${url} → HTTP ${res.status}`);
	}
	return res.text();
}

function stageMilestones(feature) {
	const byType = {};
	for (const stage of feature.stages || []) {
		byType[stage.stage_type] = {
			desktop_first: stage.desktop_first ?? null,
			desktop_last: stage.desktop_last ?? null,
			android_first: stage.android_first ?? null,
			android_last: stage.android_last ?? null,
			webview_first: stage.webview_first ?? null,
			webview_last: stage.webview_last ?? null,
			ot_chromium_trial_name: stage.ot_chromium_trial_name ?? null,
			intent_thread_url: stage.intent_thread_url ?? null,
		};
	}
	return byType;
}

async function buildSnapshot() {
	const feature = await fetchJson(CHROME_STATUS_URL);
	const commitsUrl = `https://api.github.com/repos/${WEBMCP_REPO}/commits?per_page=1`;
	const commitRes = await fetch(commitsUrl, {
		headers: {
			Accept: "application/vnd.github+json",
			"User-Agent": "ui5-webmcp-upstream-check",
			...(process.env.GITHUB_TOKEN
				? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
				: {}),
		},
	});
	if (!commitRes.ok) {
		throw new Error(`GitHub commits → HTTP ${commitRes.status}`);
	}
	const [latestCommit] = await commitRes.json();

	const feedXml = await fetchText(CHROME_BLOG_FEED);
	const blogHits = [];
	const entryRe =
		/<entry>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>[\s\S]*?<id>([\s\S]*?)<\/id>[\s\S]*?<updated>([\s\S]*?)<\/updated>[\s\S]*?<\/entry>/gi;
	let m;
	while ((m = entryRe.exec(feedXml)) !== null) {
		const title = m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim();
		const id = m[2].trim();
		const updated = m[3].trim();
		if (/webmcp/i.test(title) || /webmcp/i.test(id)) {
			blogHits.push({ title, id, updated });
		}
	}

	const chrome = feature.browsers?.chrome || {};
	return {
		checkedAt: new Date().toISOString(),
		sources: {
			chromeStatus: {
				url: "https://chromestatus.com/feature/5117755740913664",
				api: CHROME_STATUS_URL,
				featureId: feature.id,
				name: feature.name,
				updatedWhen: feature.updated?.when ?? null,
				shippingYear: feature.shipping_year ?? null,
				activeStageId: feature.active_stage_id ?? null,
				chromeDesktop: chrome.desktop ?? null,
				chromeAndroid: chrome.android ?? null,
				chromeWebview: chrome.webview ?? null,
				statusText: chrome.status?.text ?? null,
				milestonesByStageType: stageMilestones(feature),
			},
			specRepo: {
				url: `https://github.com/${WEBMCP_REPO}`,
				latestCommitSha: latestCommit?.sha ?? null,
				latestCommitMessage: (latestCommit?.commit?.message || "")
					.split("\n")[0]
					.slice(0, 200),
				latestCommitDate: latestCommit?.commit?.committer?.date ?? null,
			},
			chromeBlogWebmcp: {
				feed: CHROME_BLOG_FEED,
				entries: blogHits.slice(0, 10),
			},
		},
	};
}

function comparable(snapshot) {
	const { checkedAt: _c, ...rest } = snapshot;
	return JSON.stringify(rest, null, 2);
}

function loadPrevious() {
	if (!existsSync(SNAPSHOT_PATH)) {
		return null;
	}
	return JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8"));
}

function fmt(value) {
	if (value === null || value === undefined) {
		return "—";
	}
	if (typeof value === "object") {
		return `\`${JSON.stringify(value)}\``;
	}
	return String(value);
}

function fieldChange(label, before, after) {
	if (JSON.stringify(before) === JSON.stringify(after)) {
		return null;
	}
	return `| ${label} | ${fmt(before)} | ${fmt(after)} |`;
}

function buildMarkdownReport(previous, current, changed) {
	const lines = [];
	const date = current.checkedAt.slice(0, 10);

	if (!changed) {
		lines.push(`No upstream WebMCP signal drift detected (${date}).`);
		lines.push("");
		lines.push(
			`Spec HEAD: \`${current.sources.specRepo.latestCommitSha?.slice(0, 7) ?? "?"}\` — ${current.sources.specRepo.latestCommitMessage}`
		);
		return `${lines.join("\n")}\n`;
	}

	lines.push(
		`Automated weekly check found **upstream WebMCP signal changes** (${date}).`
	);
	lines.push("");
	lines.push(
		"Review whether `ui5.webmcp` types, APIs, demos, or README need updates."
	);
	lines.push("");
	lines.push("## What changed");
	lines.push("");

	const prevCs = previous?.sources?.chromeStatus;
	const curCs = current.sources.chromeStatus;
	const csRows = [
		fieldChange("Chrome Status `updatedWhen`", prevCs?.updatedWhen, curCs.updatedWhen),
		fieldChange("Status text", prevCs?.statusText, curCs.statusText),
		fieldChange("Shipping year", prevCs?.shippingYear, curCs.shippingYear),
		fieldChange("Active stage id", prevCs?.activeStageId, curCs.activeStageId),
		fieldChange("Chrome desktop milestone", prevCs?.chromeDesktop, curCs.chromeDesktop),
		fieldChange("Chrome Android milestone", prevCs?.chromeAndroid, curCs.chromeAndroid),
		fieldChange("Chrome WebView milestone", prevCs?.chromeWebview, curCs.chromeWebview),
		fieldChange(
			"Milestones by stage",
			prevCs?.milestonesByStageType,
			curCs.milestonesByStageType
		),
	].filter(Boolean);

	if (csRows.length) {
		lines.push("### Chrome Status");
		lines.push("");
		lines.push("| Field | Before | After |");
		lines.push("|-------|--------|-------|");
		lines.push(...csRows);
		lines.push("");
		lines.push(`Page: ${curCs.url}`);
		lines.push("");
	}

	const prevSpec = previous?.sources?.specRepo;
	const curSpec = current.sources.specRepo;
	const specRows = [
		fieldChange("Latest commit", prevSpec?.latestCommitSha, curSpec.latestCommitSha),
		fieldChange(
			"Commit message",
			prevSpec?.latestCommitMessage,
			curSpec.latestCommitMessage
		),
		fieldChange("Commit date", prevSpec?.latestCommitDate, curSpec.latestCommitDate),
	].filter(Boolean);

	if (specRows.length) {
		lines.push("### W3C WebMCP spec repo");
		lines.push("");
		lines.push("| Field | Before | After |");
		lines.push("|-------|--------|-------|");
		lines.push(...specRows);
		lines.push("");
		if (curSpec.latestCommitSha) {
			lines.push(
				`Commit: ${curSpec.url}/commit/${curSpec.latestCommitSha}`
			);
		}
		lines.push("");
	}

	const prevBlog = previous?.sources?.chromeBlogWebmcp?.entries || [];
	const curBlog = current.sources.chromeBlogWebmcp.entries || [];
	const prevIds = new Set(prevBlog.map((e) => e.id));
	const newPosts = curBlog.filter((e) => !prevIds.has(e.id));
	if (newPosts.length || prevBlog.length !== curBlog.length) {
		lines.push("### Chrome Developers blog (WebMCP hits)");
		lines.push("");
		if (newPosts.length) {
			lines.push("New / newly matched entries:");
			for (const post of newPosts) {
				lines.push(`- **${post.title}** — ${post.id} _(updated ${post.updated})_`);
			}
		} else {
			lines.push(
				`Entry list changed (${prevBlog.length} → ${curBlog.length}). See snapshot JSON.`
			);
		}
		lines.push("");
	}

	if (!csRows.length && !specRows.length && !newPosts.length) {
		if (!previous) {
			lines.push("_No previous snapshot on branch — this is the baseline seed._");
		} else {
			lines.push(
				"_Structured fields matched the quick diff, but the full snapshot JSON still differs — inspect `docs/webmcp-upstream-snapshot.json`._"
			);
		}
		lines.push("");
	}

	lines.push("## Current snapshot highlights");
	lines.push("");
	lines.push(`- **Checked at:** ${current.checkedAt}`);
	lines.push(
		`- **Chrome Status:** ${curCs.statusText}, desktop **${curCs.chromeDesktop}**, OT/shipping details in snapshot`
	);
	lines.push(
		`- **Spec HEAD:** \`${curSpec.latestCommitSha?.slice(0, 7) ?? "?"}\` — ${curSpec.latestCommitMessage}`
	);
	lines.push(`- **Blog WebMCP hits:** ${curBlog.length}`);
	lines.push("");
	lines.push("## Sources");
	lines.push("");
	lines.push(`- [Chrome Status — WebMCP](${curCs.url})`);
	lines.push(`- [W3C WebMCP spec repo](${curSpec.url})`);
	lines.push(`- [Chrome Developers blog feed](${CHROME_BLOG_FEED})`);
	lines.push("- [Chrome WebMCP docs](https://developer.chrome.com/docs/ai/webmcp)");
	lines.push(
		"- Snapshot: [`docs/webmcp-upstream-snapshot.json`](https://github.com/thorsten-wolf-neptune/ui5-webmcp/blob/main/docs/webmcp-upstream-snapshot.json)"
	);
	lines.push("");
	lines.push("## Suggested follow-up");
	lines.push("");
	lines.push(
		"- [ ] Skim Chrome Status / Intent links for API surface changes"
	);
	lines.push(
		"- [ ] Diff spec commit vs our `types/webmcp.d.ts` and `WebMcpTool`"
	);
	lines.push(
		"- [ ] If the surface moved: append an entry to [`docs/webmcp-changes.md`](https://github.com/thorsten-wolf-neptune/ui5-webmcp/blob/main/docs/webmcp-changes.md) (template at top of that file)"
	);
	lines.push(
		"- [ ] Update README / playgrounds if behaviour or milestones changed"
	);
	lines.push(
		"- [ ] Close this issue when reviewed (snapshot already advanced on `main`)"
	);
	lines.push("");
	lines.push("### What this check covers");
	lines.push("");
	lines.push(
		"Chrome Status feature fields, latest `webmachinelearning/webmcp` commit, Chrome blog entries whose title/id mention WebMCP. It does **not** parse Chromium IDL or npm `webmcp-types` releases (Dependabot watches the package)."
	);
	lines.push("");
	lines.push("---");
	lines.push("_Opened by `.github/workflows/webmcp-upstream.yml`_");
	return `${lines.join("\n")}\n`;
}

const current = await buildSnapshot();
const previous = loadPrevious();
const changed = !previous || comparable(previous) !== comparable(current);

if (jsonOut) {
	console.log(JSON.stringify({ changed, current, previous }, null, 2));
} else {
	console.log(`WebMCP upstream check @ ${current.checkedAt}`);
	console.log(
		`  Chrome Status updated: ${current.sources.chromeStatus.updatedWhen}`
	);
	console.log(
		`  Spec HEAD: ${current.sources.specRepo.latestCommitSha?.slice(0, 7)} — ${current.sources.specRepo.latestCommitMessage}`
	);
	console.log(
		`  Blog WebMCP hits: ${current.sources.chromeBlogWebmcp.entries.length}`
	);
	console.log(changed ? "  → CHANGES detected vs snapshot" : "  → unchanged");
}

if (reportPath) {
	writeFileSync(
		reportPath,
		buildMarkdownReport(previous, current, changed),
		"utf8"
	);
	console.log(`Wrote report ${reportPath}`);
}

if (write) {
	writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(current, null, 2)}\n`, "utf8");
	console.log(`Wrote ${SNAPSHOT_PATH}`);
}

if (changed && !write) {
	process.exitCode = 1;
}
