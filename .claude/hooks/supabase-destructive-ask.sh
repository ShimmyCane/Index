#!/usr/bin/env bash
# PreToolUse hook for the Supabase SQL tools.
# Serious edits and deletions ask for permission every time: DELETE, TRUNCATE, DROP, ALTER,
# REVOKE, and turning row-level security off. Routine reads and writes (select, insert, update,
# create table, create policy, grants on new tables) run without a prompt.
# Everything else exits silently, so the allow rule in .claude/settings.json applies.
input=$(cat)
sql=$(printf '%s' "$input" | jq -r '.tool_input.query // .tool_input.sql // ""' 2>/dev/null)
if printf '%s' "$sql" | grep -Eiq '\b(delete|truncate|drop|alter|revoke)\b|disable[[:space:]]+row[[:space:]]+level[[:space:]]+security'; then
  jq -n --arg r "Serious SQL (DELETE, TRUNCATE, DROP, ALTER, REVOKE or turning off row-level security) needs a yes for this statement. Check the statement and the rows or objects it touches before approving." \
    '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: $r}}'
fi
exit 0
