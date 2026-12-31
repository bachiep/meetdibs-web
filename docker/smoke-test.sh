#!/bin/sh
# Checks what Nginx does, from the outside, with any API behind it.
# Pass "fake" as the second argument when that API is fake-api.mjs, to also check what reaches it.
set -eu
url=$1

expect() { # name, expected text, actual text
  case $3 in
    *"$2"*) echo "ok   $1" ;;
    *) echo "FAIL $1: expected '$2' in: $3"; exit 1 ;;
  esac
}
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

expect 'web page' 'id="root"' "$(curl -s "$url/")"
expect 'deep link opens the web page' 'id="root"' "$(curl -s "$url/users")"
expect 'missing file is not the web page' 404 "$(status "$url/assets/none.js")"
expect 'health check is private' 404 "$(status "$url/health/ready")"
# In lower case: a proxy in front may write the names of headers its own way.
page=$(curl -sI "$url/" | tr '[:upper:]' '[:lower:]')
api=$(curl -s -D - -o /dev/null "$url/api/v1/auth/me" | tr '[:upper:]' '[:lower:]')
expect 'API is reached' 'application/json' "$api"
expect 'security headers on the page' 'content-security-policy' "$page"
expect 'security headers on the API' 'content-security-policy' "$api"
expect 'API answers are not stored' 'no-store' "$api"

if [ "${2:-}" = fake ]; then
  seen=$(curl -s -H 'X-Forwarded-For: 1.1.1.1' "$url/api/v1/auth/me")
  expect 'the path is unchanged' '"path":"/api/v1/auth/me"' "$seen"
  expect 'the API is told an address' '"x-forwarded-for":"' "$seen"
  case $seen in
    *1.1.1.1*) echo "FAIL a made-up address reaches the API: $seen"; exit 1 ;;
    *) echo 'ok   a made-up address does not reach the API' ;;
  esac
fi
