#!/bin/sh
cd "$(dirname "$0")" && exec node --no-warnings --env-file-if-exists=pengaturan.env server.js
