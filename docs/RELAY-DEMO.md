# Magangkuy Relay: a four-week gap

[Open the English demo](https://magangkuy-staging.mlar.workers.dev/relay?lang=en&weeks=16) · [Buka dalam bahasa Indonesia](https://magangkuy-staging.mlar.workers.dev/relay?weeks=16)

A student wants sixteen weeks of work experience. The internship offers twelve. Is an extension possible, and who will supervise the work? Relay separates what a listing says from what the student still needs to ask.

## 1. Check the listing before applying

Select **Product Designer**. Switch the minimum from 16 weeks to 12 and back. The listing stays at 12 weeks. The four-week gap disappears and returns, while supervision remains unconfirmed. The minimum is a personal preference, not a university rule.

![Product Designer: twelve weeks offered against a sixteen-week target](relay-gallery/duration.png)

Turn on **Only roles meeting my target**. Ten of the fifteen paid examples meet the 16-week target on the simulation date. Search for `Product Designer` to see an empty result. **Reset filters** restores the list without resetting the target.

## 2. Prepare a question, not an application

Search for `remote SQL`, choose **Data Engineer**, set **20 weeks**, then check **SQL** and **I have a work sample**. Read the draft below. It asks about the missing four weeks and supervision. You decide whether to use it. Relay does not contact the employer.

![Data Engineer preparation with SQL selected and an unsent question about supervision](relay-gallery/preparation.png)

## 3. Share the facts, keep the checklist private

Open **Share comparison** and copy the link. If clipboard access is unavailable, select the text manually. Open it in a new tab, or [try the captured link](https://magangkuy-staging.mlar.workers.dev/relay?job=a0000000-0000-4000-8000-000000000009&weeks=20&lang=en). The same 16-week position and 20-week target appear. The search is blank and SQL is unchecked. Reloading clears preparation choices.

![Shared comparison on mobile: Data Engineer, no deadline listed, four weeks short](relay-gallery/shared-mobile.png)

## What the browser agent can see

The steps above use synthetic data and local calculations. They need no account or model key. The optional assistant may incur provider charges. Use sample data only.

> Compare the selected role with my 12- and 16-week preferences. Which facts are missing? Draft one question without contacting anyone.

`relay_guide` can call `website_read_comparison` for the selected role, target and filtered public options. The action excludes checklist answers and raw search text. The filtered options can still reveal preferences. The **Last agent run** panel shows which networks actually replied. A reply does not establish that the answer is correct.

[Manifest](https://magangkuy-staging.mlar.workers.dev/agent-manifest.json) · [Network](https://magangkuy-staging.mlar.workers.dev/relay.network.json) · [Peer links](https://magangkuy-staging.mlar.workers.dev/links.json) · [Test guide](RELAY-HANDOFF.md)

The three peer networks share one publisher. The screenshots show the manual workflow on staging at `4f9a64f`, not a live model exchange or an endorsement by an employer or university.
