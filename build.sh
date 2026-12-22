#!/bin/sh
# src/ の4つのファイルを1つのページ docs/index.html にまとめる
cd "$(dirname "$0")" || exit 1
{ cat src/head.html; echo '<script id="eng">'; cat src/engine.js; echo '</script><script>'; cat src/import.js; echo '</script><script>'; cat src/app.js; echo '</script></body></html>'; } > docs/index.html
