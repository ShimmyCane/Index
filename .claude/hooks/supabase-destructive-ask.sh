#!/usr/bin/env bash
# PreToolUse hook for the Supabase SQL tools.
# Any statement containing DELETE, TRUNCATE or DROP asks for permission every time.
# Everything else exits silently, so the allow rule in .claude/settings.json applies.
input=$(cat)
sql=$(printf '%s' "$input" | jq -r '.tool_input.query // .tool_input.sql // ""' 2>/dev/null)
if printf '%s' "$sql" | grep -Eiq '\b(delete|truncate|drop)\b'; then
  jq -n --arg r "Destructive SQL (DELETE, TRUNCATE or DROP) needs a yes for this statement. Check the statement and row count before approving." \
    '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: $r}}'
fi
exit 0
