# Reactor — Design Spec

> Pre-launch your post against a simulated audience before you publish.

## Concept

Reactor lets a creator paste a launch post/copy and run it against a
simulated population of followers (cloned from bios, interests and
engagement styles). Each clone "reacts" with a comment, a score and an
objection. Two variants can be A/B-tested against the same audience.
Public demo ships with preloaded demo audiences — zero data friction.

Inspiration: Signal (Groq Hackathon 2nd place) — but the "living graph"
is delivered as a visualization, not as the engine.

## Audience personas

Preloaded demo audiences (~30 followers each), X/Twitter world:

1. **Indie Hackers** — solo builders, pricing-focused, skeptical of
   hype, love revenue numbers.
2. **SaaS Founders** — growth-first, compare against tools, care about
   onboarding and churn.
3. **AI Enthusiasts** — early adopters, technical, reward novel demos,
   punish vague claims.

Each audience renders as a cluster graph (visual only): followers grouped
by interest segments so users see WHO is reacting.

## User flow

1. **Choose audience** — pick one of the 3 demo audiences; see the
   cluster graph.
2. **Write your launch** — paste copy; up to 2 variants for A/B.
3. **Simulate** — each clone streams in a reaction: comment + score
   0-100 + objection. NDJSON streaming, same pattern as the Growth Agent
   Orchestrator.
4. **Results panel** — average score per variant, objection clusters,
   engagement prediction per segment, best variant + rewrite.

## Data model

- `FollowerProfile`: id, name, handle, bio, interests[], tone,
  engagementStyle, objectionStyle, segment. Static JSON — no LLM on load.
- `Audience`: id, name, description, followers[].
- `Reaction`: followerId, score 0-100, comment, objection.
- `SimulationResult`: variantId, reactions[], avgScore, objectionClusters,
  bestVariant, rewrite.

## LLM pipeline

- 30 clones batched into ~3 LLM calls per variant (not 1 call per clone).
- One final rewrite agent recommends the winning variant + a polished
  version.
- Stream NDJSON events: `reaction`, `objection`, `complete`.
- **Fallback**: if the LLM fails, deterministic reaction generated from
  profile keywords + score. Same robust pattern as the orchestrator.

## Stack

- Next.js + Vercel + Claude. Apple-grade design system per CLAUDE.md.
- Single repo in this workspace, deployed to Vercel on push.

## Out of scope (v1)

- User accounts, real follower upload, run history. These are v2.