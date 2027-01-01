# Reading the play tracker

For the tutor. Athena's world (V3, `ShimmyCane/Athena-s-world`) counts where play time goes. This page says how to read it and what not to do with it. No counts go in this file: the repo is public.

**What is counted:** by player, day, device and area: seconds, times opened, questions answered, how many were right before any wrong tap, and activities finished. The clock stops after two minutes without a touch. Nothing typed or drawn is counted.

**Where:** table `athena_play` in the Family project. Only signed-in play gets there; the rest stays on its device, and the "Copy for the tutor" button on `tracker.html` gives the same numbers to paste.

```sql
select area, sum(seconds) / 60 as minutes, count(distinct day) as days, sum(opens) as opened,
       sum(tries) as answered, sum(firsts) as first_time, sum(finished) as finished
from public.athena_play
where player = '<player>' and day >= current_date - 30
group by area order by minutes desc;
```

## How to read it

| Seen | It may mean | Do |
|---|---|---|
| Came back on several days | real interest | offer the off-screen version of it |
| Long time, few finished | fun, or stuck | ask; never guess from the number alone |
| Opened once, left quickly | not now, or unclear | let it rest; look at the page before blaming the topic |
| Right first time nearly always | it is easy now | offer the next step |
| Right first time rarely | too hard, or a badly written question | check the question first |

A number is *seen*, not *said*. If it goes into an observation, mark it "inferred" with its source, and ask before treating it as a fact.

## Rules

- One person at a time. Never put two players side by side.
- Do not aim for more minutes. Less time, and something made away from the screen, is a good result.
- No streaks, targets or rewards built on these numbers.
- Tell the players it is there. The switch is in ⚙️.

**When:** at the four-week review, and when someone asks.
